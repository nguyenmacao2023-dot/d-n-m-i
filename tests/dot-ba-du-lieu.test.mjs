// Kiểm thử đợt 4: sao lưu cục bộ, đi lại đa phương thức, điểm tin cậy khách quan, vòng dữ liệu sở thích/rủi ro, nhắc hạn nền và gói SQL.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

// Giả lập tối thiểu môi trường trình duyệt trước khi nhập các mô-đun chạm storage/supabase.
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
  clear: () => { mem.clear(); },
  key: (i) => [...mem.keys()][i] ?? null,
  get length() { return mem.size; },
};
globalThis.window = Object.assign(new EventTarget(), {
  localStorage: globalThis.localStorage,
  location: { hash: '', hostname: '' },
});

const { hasFeature } = await import('../js/core/config.js');
const { readStore, writeStore } = await import('../js/core/storage.js');
const { exportLocalBackup, parseLocalBackup, importLocalBackup, BACKUP_VERSION } = await import('../js/core/sao-luu.js');
const { writePapers, readPapers, writeGoal, readGoal, addSenNote, readSenNotes } = await import('../js/core/mine.js');
const { saveRateAlert, listRateAlerts } = await import('../js/core/canh-bao-ty-gia.js');
const { recordInterest, getPreferences, clearPreferences } = await import('../js/core/so-thich.js');
const { parseBus } = await import('../js/services/bus.js');
const { isPeakClock, isLrtOpen, compareTransitOptions } = await import('../js/core/di-chuyen.js');
const { scoreListingTrust } = await import('../js/core/tin-cay.js');
const { evaluateListingTrust } = await import('../js/services/tin-cay.js');
const { checkListingRisk } = await import('../js/services/lua-dao.js');
const {
  isBackgroundAlertsLocalPreview,
  listCloudPaperReminders, saveCloudPaperReminder, deleteCloudPaperReminder,
  listCloudRateAlerts, saveCloudRateAlert, deleteCloudRateAlert,
} = await import('../js/services/nhac-nen.js');

const resetMem = () => { mem.clear(); clearPreferences(); };

test('sao-luu.js: xuất/đọc/nhập merge và replace, không chạm auth/demo, bỏ ảnh ghim mặc định', () => {
  resetMem();
  writeStore('auth', 'secret-token');
  writeStore('demo', true);
  writePapers([{ id: 'pp1', kind: 'blue-card', date: '2027-06-01', name: 'Thẻ xanh' }]);
  writeGoal({ name: 'Mua xe', target: 10000, currency: 'MOP', sends: [{ id: 's1', date: '2026-12-01', amount: 2000 }] });
  addSenNote('Ở gần Taipa');
  saveRateAlert({ id: 'fx1', code: 'MOP', to: 'VND', direction: 'above', target: 3200 });
  recordInterest({ area: 'taipa', category: 'tim-tro', query: 'phòng trọ' });
  const pinPhoto = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
  writeStore('my-pins', [{
    id: 'pin1', title: 'Quán phở quen', kind: 'quan-quen', note: 'Ngon',
    lat: 22.155, lng: 113.556, area: 'taipa', photo: pinPhoto,
  }]);

  const backupNoPhoto = exportLocalBackup();
  assert.equal(backupNoPhoto.v, BACKUP_VERSION);
  assert.equal(backupNoPhoto.data.pins.length, 1);
  assert.equal(backupNoPhoto.data.pins[0].photo, undefined);
  assert.ok(!('auth' in backupNoPhoto.data) && !('demo' in backupNoPhoto.data));

  const backupWithPhoto = exportLocalBackup({ includePhotos: true });
  assert.equal(backupWithPhoto.data.pins[0].photo, pinPhoto);

  // Kiểm tra lỗi định dạng
  assert.equal(parseLocalBackup('{bad').ok, false);
  assert.equal(parseLocalBackup({ v: 99, data: {} }).ok, false);

  // Merge không làm mất auth/demo hay dữ liệu đang có
  resetMem();
  writeStore('auth', 'new-token');
  writeStore('demo', 'keep');
  writePapers([{ id: 'pp2', kind: 'passport', date: '2028-01-01', name: 'Hộ chiếu' }]);
  const merged = importLocalBackup(JSON.stringify(backupWithPhoto), { mode: 'merge' });
  assert.equal(merged.ok, true);
  assert.equal(readPapers().length, 2);
  assert.equal(readSenNotes()[0].text, 'Ở gần Taipa');
  assert.equal(listRateAlerts().length, 1);
  assert.equal(readStore('auth', ''), 'new-token');
  assert.equal(readStore('demo', ''), 'keep');
  assert.ok(getPreferences().areas.taipa > 0);

  // Replace ghi đè các mục có trong gói
  const replaced = importLocalBackup(backupNoPhoto, { mode: 'replace' });
  assert.equal(replaced.ok, true);
  assert.deepEqual(readPapers().map((p) => p.id), ['pp1']);
  assert.equal(readGoal()?.name, 'Mua xe');
  assert.equal(readGoal()?.sends.length, 1);
  assert.equal(readStore('my-pins', [])[0].photo, undefined);
});

test('di-chuyen.js: giờ cao điểm, giờ LRT, ngoài Macao, đi bộ/buýt/LRT/buýt+LRT và nhãn', () => {
  assert.equal(isPeakClock('08:15'), true);
  assert.equal(isPeakClock('18:00'), true);
  assert.equal(isPeakClock('13:00'), false);
  assert.equal(isLrtOpen('06:30'), true);
  assert.equal(isLrtOpen('23:30', false), false);
  assert.equal(isLrtOpen('23:30', true), true);

  assert.deepEqual(compareTransitOptions({ from: { lat: 10.77, lng: 106.7 }, to: { lat: 22.155, lng: 113.556 } }), []);

  // Dữ liệu xe buýt tối thiểu để kiểm cả đi thẳng, đổi tuyến và bus+LRT.
  const bus = parseBus({
    version: '2026.12.29',
    stops: [
      ['M1/1', '關閘總站', 22.214, 113.549],
      ['T1/1', '排角', 22.1515, 113.5545],
      ['M2/1', '亞馬喇前地', 22.19, 113.542],
      ['T2/1', '廣東大馬路', 22.154, 113.555],
      ['T3/1', '科技大學', 22.153, 113.5706],
    ],
    routes: [
      { id: '25X', dirs: [{ stops: [0, 2, 1] }], times: [['每日', '06:00', '23:59', 8, 12]] },
      { id: '33', dirs: [{ stops: [0, 2] }], times: [['每日', '06:00', '23:59', 10, 15]] },
      { id: 'MT1', dirs: [{ stops: [2, 3, 4] }], times: [['每日', '06:00', '23:59', 10, 14]] },
    ],
  });

  // Ngắn + gần LRT: có walk và lrt.
  const shortTrip = compareTransitOptions({
    from: { lat: 22.1837, lng: 113.5295 }, // Barra
    to: { lat: 22.1511, lng: 113.5548 }, // Pai Kok
    when: { clock: '10:00' },
  });
  assert.ok(shortTrip.some((o) => o.mode === 'lrt'));
  assert.ok(shortTrip[0].badges.includes('fastest') || shortTrip.some((o) => o.badges.includes('fastest')));
  assert.ok(shortTrip.some((o) => o.badges.includes('cheapest')));
  assert.ok(shortTrip.some((o) => o.badges.includes('least_walk')));

  // Rất gần: có walk (chi phí 0).
  const walkTrip = compareTransitOptions({
    from: { lat: 22.154, lng: 113.552 },
    to: { lat: 22.156, lng: 113.553 },
    when: { clock: '23:15' },
  });
  assert.ok(walkTrip.some((o) => o.mode === 'walk' && o.cost.mop === 0));
  assert.ok(walkTrip.every((o) => o.badges.includes('night')));

  // Xa (Quan Áp -> Pai Kok) có cả bus thẳng tuyến X (4 MOP), bus đổi tuyến và bus_lrt trong giờ cao điểm.
  const multi = compareTransitOptions({
    from: { lat: 22.214, lng: 113.549 }, // xa LRT
    to: { lat: 22.1515, lng: 113.5545 }, // sát ga Pai Kok
    bus,
    when: { clock: '08:15' },
    maxOptions: 6,
  });
  const express = multi.find((o) => o.mode === 'bus' && o.transfers === 0 && o.steps[0].route === '25X');
  assert.ok(express);
  assert.equal(express.cost.mop, 4);
  assert.equal(express.cost.cashMop, 6);
  assert.ok(express.badges.includes('peak'));
  // Thử bus_lrt từ Quan Áp (xa LRT) -> Airport (gần LRT).
  const combo = compareTransitOptions({
    from: { lat: 22.214, lng: 113.549 },
    to: { lat: 22.1594, lng: 113.5746 },
    bus,
    when: { clock: '08:15' },
    maxOptions: 6,
  });
  assert.ok(combo.some((o) => o.mode === 'bus_lrt'));
});

test('tin-cay.js: chấm điểm khách quan high/limited và evaluateListingTrust ngoại tuyến', async () => {
  const now = Date.parse('2027-01-02T00:00:00Z');
  const good = scoreListingTrust({
    title: 'Phòng trọ Taipa sáng sủa',
    description: 'Phòng sạch sẽ gần bến xe buýt, đầy đủ nội thất, có điều hòa và máy giặt.',
    images: ['a.jpg'],
    price: 5500,
    area: 'taipa',
    store: { isVerified: true },
    attributes: { roomType: 'Phòng riêng', payPer: 'tháng' },
    publishedAt: '2027-01-01T00:00:00Z',
  }, {
    risk: { level: 'safe' },
    priceComparison: { verdict: 'fair' },
    authorCreatedAt: '2026-01-01T00:00:00Z',
    now,
  });
  assert.equal(good.tier, 'high');
  assert.ok(good.score >= 75);
  assert.ok(good.signals.every((s) => s.key.startsWith('trust.')));

  const bad = scoreListingTrust({ title: 'VIỆC NHẸ LƯƠNG CAO!!!!' }, {
    risk: { level: 'high' },
    priceComparison: { verdict: 'high' },
    isDuplicate: true,
    now,
  });
  assert.equal(bad.tier, 'limited');
  assert.ok(bad.score < 45);
  assert.ok(bad.signals.some((s) => s.code === 'risk_high' && !s.positive));

  const evaluated = await evaluateListingTrust({
    id: 'r1',
    category: 'tim-tro',
    area: 'taipa',
    currency: 'MOP',
    price: 5500,
    title: 'Cho thuê phòng riêng Taipa',
    description: 'Phòng có sẵn giường tủ, gần siêu thị, xem phòng trực tiếp mới đặt cọc.',
    images: ['x.jpg'],
    attributes: { roomType: 'Phòng riêng', payPer: 'tháng' },
    publishedAt: '2027-01-01T00:00:00Z',
  }, {
    listings: [
      { category: 'tim-tro', area: 'taipa', currency: 'MOP', price: 5200, attributes: { roomType: 'Phòng riêng', payPer: 'tháng' } },
      { category: 'tim-tro', area: 'taipa', currency: 'MOP', price: 5500, attributes: { roomType: 'Phòng riêng', payPer: 'tháng' } },
      { category: 'tim-tro', area: 'taipa', currency: 'MOP', price: 5800, attributes: { roomType: 'Phòng riêng', payPer: 'tháng' } },
    ],
    now,
  });
  assert.equal(evaluated.priceComparison.verdict, 'fair');
  assert.equal(evaluated.risk.level, 'safe');
  assert.ok(evaluated.score >= 50);
});

test('so-thich và lua-dao: an toàn khi ngoại tuyến và bỏ qua số điện thoại trong từ khóa', async () => {
  resetMem();
  recordInterest({ area: 'cotai', category: 'viec-lam', query: 'gọi 66123456 tìm phục vụ' });
  const prefs = getPreferences();
  assert.ok(prefs.areas.cotai > 0);
  assert.ok(!prefs.queries.some((q) => q.includes('66123456')));

  const risk = await checkListingRisk({
    category: 'viec-lam',
    title: 'Tuyển nhân viên thu ngân giữ hộ chiếu',
    description: 'Nộp phí hồ sơ trước khi phỏng vấn.',
    currency: 'MOP',
    price: 15000,
  }, { useMarket: false });
  assert.equal(risk.level, 'high');
});

test('nhac-nen.js: fallback cục bộ khi chưa bật cloud hoặc chưa đăng nhập', async () => {
  resetMem();
  assert.equal(isBackgroundAlertsLocalPreview(), true);

  const savedPaper = await saveCloudPaperReminder({ local_id: 'p1', name: 'Thẻ xanh', kind: 'blue-card', due_on: '2027-05-01' });
  assert.equal(savedPaper.isLocalPreview, true);
  assert.equal((await listCloudPaperReminders()).items.length, 1);
  assert.equal((await deleteCloudPaperReminder('p1')).items, true);
  assert.equal((await listCloudPaperReminders()).items.length, 0);

  const savedFx = await saveCloudRateAlert({ local_id: 'fx1', code: 'MOP', to: 'VND', direction: 'above', target: 3250 });
  assert.equal(savedFx.isLocalPreview, true);
  assert.equal((await listCloudRateAlerts()).items.length, 1);
  assert.equal((await deleteCloudRateAlert('fx1')).items, true);
  assert.equal((await listCloudRateAlerts()).items.length, 0);

  const { syncBackgroundAlertsToCloud } = await import('../js/services/nhac-nen.js');
  const synced = await syncBackgroundAlertsToCloud();
  assert.equal(synced.ok, false);
  assert.equal(synced.isLocalPreview, true);
});

test('personal_alerts_push: đủ 3 tệp SQL theo quy chuẩn, CB047, rate_alerts_wake và dot_moi_all trong run_local.sh', async () => {
  const base = new URL('../supabase/proposals/', import.meta.url);
  for (const name of ['personal_alerts_push.sql', 'personal_alerts_push_rollback.sql', 'personal_alerts_push_test.sql']) {
    assert.ok(existsSync(new URL(name, base)), name);
  }
  const sql = readFileSync(new URL('personal_alerts_push.sql', base), 'utf8');
  assert.match(sql, /\bbegin;/);
  assert.match(sql, /\bcommit;/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on private\.paper_reminders from public, anon, authenticated/);
  assert.match(sql, /CB047/);
  assert.ok(!sql.includes('CB040'));
  assert.match(sql, /private\.rate_alerts_wake\(\)/);
  assert.match(sql, /v17-rate-alerts-check/);

  const sqlTest = readFileSync(new URL('personal_alerts_push_test.sql', base), 'utf8');
  assert.ok(!sqlTest.includes('t.khoa()'));
  assert.match(sqlTest, /:'khoa'/);
  assert.match(sqlTest, /delete from auth\.users/);
  assert.match(sqlTest, /delete from private\.throttle/);
  assert.match(sqlTest, /đạt, .*lỗi/);

  const runner = readFileSync(new URL('../supabase/tests/run_local.sh', import.meta.url), 'utf8');
  assert.match(runner, /db=personal_alerts_push;/);
  assert.match(runner, /db=dot_moi_all;/);

  const adminSrc = readFileSync(new URL('../js/services/admin.js', import.meta.url), 'utf8');
  assert.match(adminSrc, /export const hideGroup =/);
  assert.equal(hasFeature('nhacNen', 'live'), true);
  assert.equal(hasFeature('nhacNen', 'staging'), true);
});
