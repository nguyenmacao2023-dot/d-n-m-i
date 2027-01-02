// Kiểm thử đợt nối thuật toán mới: quick-rules, viet-tin/chuan, gợi ý 2 chiều + feed,
// mặt bằng giá & lương, Sen mặt bằng giá, sở thích trên máy, cảnh báo tỷ giá + Sáng nay,
// và bộ 3 đề xuất SQL saved_searches_smart.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
  clear: () => { mem.clear(); },
};
globalThis.window = Object.assign(new EventTarget(), { localStorage: globalThis.localStorage, location: { hash: '', hostname: '' } });

const { guessQuick } = await import('../js/services/quick-rules.js');
const { readPosts } = await import('../supabase/functions/viet-tin/chuan.js');
const { summarizePrices, summarizeRooms, summarizeJobs, compareToMarket } = await import('../js/core/gia-thi-truong.js');
const { marketAsked } = await import('../js/core/sen-gia.js');
const { recordInterest, getPreferences, preferredArea, preferredCategories, recentQueries, clearPreferences } = await import('../js/core/so-thich.js');
const { validateRateAlert, listRateAlerts, saveRateAlert, removeRateAlert, evaluateRateAlerts } = await import('../js/core/canh-bao-ty-gia.js');
const { buildMorning } = await import('../js/core/sang-nay.js');
const { matchListings } = await import('../js/data/goi-y.js');
const { qualityScore, rankFeed } = await import('../js/services/ranking.js');

const NOW = Date.parse('2027-01-02T08:00:00Z');

test('1. quick-rules: tích hợp assessListingRisk, từ chối rủi ro cao và cảnh báo crypto', () => {
  const bad = guessQuick('Tuyển phục vụ, giữ hộ chiếu khi vào làm ở Taipa');
  assert.equal(bad.verdict, 'reject');
  assert.equal(bad.risk.level, 'high');

  const crypto = guessQuick('Kiếm tiền online đầu tư USDT lợi nhuận ngày ở Taipa giá 500 mop');
  assert.equal(crypto.verdict, 'ask');
  assert.equal(crypto.risk.level, 'caution');
  assert.ok(crypto.warnings.some((w) => /tiền mã hóa/i.test(w)));

  const normal = guessQuick('Pass quạt bàn cũ Taipa 150 mop');
  assert.equal(normal.risk.level, 'safe');
});

test('2. viet-tin/chuan: ép reject khi bài rủi ro cao dù AI chấm ready, bài thường giữ nguyên', () => {
  const risky = readPosts(JSON.stringify({
    posts: [{ verdict: 'ready', category: 'viec-lam', title: 'Tuyển nhân viên', description: 'Nộp phí hồ sơ nhận việc trước khi đi làm', price: '10000', currency: 'MOP', area: 'taipa', warnings: [], crops: [], shots: [] }],
  }), ['viec-lam'], 0);
  assert.equal(risky[0].verdict, 'reject');
  assert.ok(risky[0].warnings.some((w) => /thu phí/i.test(w)));

  const ok = readPosts(JSON.stringify({
    posts: [{ verdict: 'ready', category: 'thanh-ly', title: 'Bán ghế gỗ', description: 'Còn mới, xem ở Taipa', price: '200', currency: 'MOP', area: 'taipa', warnings: [], crops: [], shots: [] }],
  }), ['thanh-ly'], 0);
  assert.equal(ok[0].verdict, 'ready');
});

test('3. gia-thi-truong: mặt bằng phòng trọ, lương quy đổi tháng + payReport, so sánh deal/fair/high', () => {
  assert.equal(summarizePrices([3000, 3500]).enough, false);
  const s = summarizePrices([3000, 3500, 4000, 4500, 5000]);
  assert.equal(s.enough, true);
  assert.equal(s.mid, 4000);

  const rooms = [
    { category: 'tim-tro', area: 'taipa', currency: 'MOP', price: 3000, attributes: { roomKind: 'Cho thuê', roomType: 'Phòng riêng', payPer: 'tháng' } },
    { category: 'tim-tro', area: 'taipa', currency: 'MOP', price: 3500, attributes: { roomKind: 'Cho thuê', roomType: 'Phòng riêng', payPer: 'tháng' } },
    { category: 'tim-tro', area: 'taipa', currency: 'MOP', price: 4000, attributes: { roomKind: 'Cho thuê', roomType: 'Phòng riêng', payPer: 'tháng' } },
    { category: 'tim-tro', area: 'taipa', currency: 'MOP', price: 9999, attributes: { roomKind: 'Cần thuê', roomType: 'Phòng riêng', payPer: 'tháng' } },
  ];
  const rb = summarizeRooms(rooms, { area: 'taipa', roomType: 'Phòng riêng' });
  assert.equal(rb.enough, true);
  assert.equal(rb.mid, 3500);
  assert.equal(rb.fallback, false);

  const rbFallback = summarizeRooms(rooms, { area: 'coloane', roomType: 'Căn hộ' });
  assert.equal(rbFallback.enough, true);
  assert.equal(rbFallback.fallback, true);

  const jobs = [
    { category: 'viec-lam', area: 'taipa', currency: 'MOP', price: 50, title: 'Tuyển phụ bếp', attributes: { jobKind: 'Tuyển người', payPer: 'giờ' } },
    { category: 'viec-lam', area: 'taipa', currency: 'MOP', price: 11000, title: 'Tuyển phụ bếp', attributes: { jobKind: 'Tuyển người', payPer: 'tháng' } },
    { category: 'viec-lam', area: 'taipa', currency: 'MOP', price: 12000, title: 'Tuyển phụ bếp', attributes: { jobKind: 'Tuyển người', payPer: 'tháng' } },
  ];
  const jb = summarizeJobs(jobs, { area: 'taipa', keyword: 'phụ bếp' });
  assert.equal(jb.enough, true);
  assert.equal(jb.mid, 11000);

  const jbReport = summarizeJobs([], { area: 'taipa', payReport: { enough: true, count: 6, low: 10000, mid: 12000, high: 14000, area: 'taipa' } });
  assert.equal(jbReport.source, 'reports');
  assert.equal(jbReport.mid, 12000);

  assert.equal(compareToMarket(2500, rb).verdict, 'deal');
  assert.equal(compareToMarket(3600, rb).verdict, 'fair');
  assert.equal(compareToMarket(5500, rb).verdict, 'high');
  assert.equal(compareToMarket(3500, { enough: false }).verdict, 'unknown');
});

test('4. sen-gia: nhận đúng câu hỏi mặt bằng giá/lương và không cướp câu lương tối thiểu hay tìm tin thường', () => {
  assert.deepEqual(marketAsked('phòng riêng ở Taipa tầm bao nhiêu'), { kind: 'room', area: 'taipa', roomType: 'Phòng riêng' });
  assert.deepEqual(marketAsked('phụ bếp lương mặt bằng bao nhiêu'), { kind: 'job', area: '', job: 'bep', keyword: 'phu bep' });
  assert.equal(marketAsked('lương tối thiểu bao nhiêu'), null);
  assert.equal(marketAsked('tìm phòng trọ Taipa'), null);
  assert.equal(marketAsked('thuê phòng ở đâu'), null);
});

test('5. so-thich: ghi nhận, suy giảm, lọc số điện thoại khỏi từ khóa và xóa sạch', () => {
  localStorage.clear();
  recordInterest({ area: 'taipa', category: 'tim-tro', query: 'phòng trọ 6612 3456' }, NOW);
  recordInterest({ area: 'taipa', category: 'viec-lam', query: 'phụ bếp' }, NOW + 1000);
  recordInterest({ area: 'peninsula', category: 'tim-tro' }, NOW + 2000);
  assert.equal(preferredArea(NOW + 2000), 'taipa');
  assert.equal(preferredCategories(1, NOW + 2000)[0], 'tim-tro');
  assert.ok(!recentQueries(5).some((q) => q.includes('6612')));
  const later = getPreferences(NOW + 60 * 86400000);
  assert.ok(later.areas.taipa < 1);
  clearPreferences();
  assert.equal(preferredArea(NOW), '');
});

test('6. canh-bao-ty-gia + sang-nay: lưu mốc, đánh giá chạm ngưỡng và tạo thẻ rateAlert', () => {
  localStorage.clear();
  assert.equal(validateRateAlert({ code: 'MOP', to: 'VND', direction: 'above', target: -1 }).ok, false);
  const saved = saveRateAlert({ code: 'MOP', to: 'VND', direction: 'above', target: 3250 });
  assert.equal(saved.ok, true);
  assert.equal(listRateAlerts().length, 1);

  const rates = { MOP: 1, HKD: 0.97, CNY: 0.9, USD: 0.125, VND: 3262, PHP: 7.1, IDR: 2050 };
  const hits = evaluateRateAlerts(listRateAlerts(), rates);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].current, 3262);

  const withoutAlerts = buildMorning({ now: NOW, rates: { code: 'MOP', to: 'VND', today: { d: '2027-01-02', r: rates }, updatedAt: NOW, history: [] } });
  assert.ok(!withoutAlerts.cards.some((c) => c.id === 'rateAlert'));

  const withAlerts = buildMorning({
    now: NOW,
    rates: { code: 'MOP', to: 'VND', today: { d: '2027-01-02', r: rates }, updatedAt: NOW, history: [] },
    rateAlerts: listRateAlerts(),
  });
  const card = withAlerts.cards.find((c) => c.id === 'rateAlert');
  assert.ok(card);
  assert.equal(card.tone, 'good');
  assert.equal(card.href, '#/ty-gia');
  assert.equal(removeRateAlert(saved.item.id).length, 0);
});

test('7. goi-y matchListings: hỗ trợ danh sách ứng viên cho suggestedOffers', () => {
  const base = { status: 'published', isHidden: false, isAnon: false, available: true, currency: 'MOP' };
  const wanted = { ...base, id: 'w1', category: 'tim-tro', area: 'taipa', price: 4000, attributes: { roomKind: 'Cần thuê', payPer: 'tháng', roomType: 'Phòng riêng' } };
  const good = { ...base, id: 'o1', category: 'tim-tro', area: 'taipa', price: 3800, attributes: { roomKind: 'Cho thuê', payPer: 'tháng', roomType: 'Phòng riêng' } };
  const far = { ...base, id: 'o2', category: 'tim-tro', area: 'coloane', price: 7000, attributes: { roomKind: 'Cho thuê', payPer: 'tháng', roomType: 'Ở ghép' } };
  const ranked = matchListings(wanted, [far, good], { now: NOW });
  assert.equal(ranked[0].listing.id, 'o1');
  assert.ok(ranked[0].score > (ranked[1]?.score ?? 0));
});

test('8. saved_searches_smart: đủ bộ 3 tệp SQL đề xuất và có đăng ký trong run_local.sh', () => {
  const up = readFileSync(new URL('../supabase/proposals/saved_searches_smart.sql', import.meta.url), 'utf8');
  const down = readFileSync(new URL('../supabase/proposals/saved_searches_smart_rollback.sql', import.meta.url), 'utf8');
  const sqlTest = readFileSync(new URL('../supabase/proposals/saved_searches_smart_test.sql', import.meta.url), 'utf8');
  const runner = readFileSync(new URL('../supabase/tests/run_local.sh', import.meta.url), 'utf8');
  assert.match(up, /private\.search_synonyms/);
  assert.match(up, /waiter/);
  assert.match(up, /服務員/);
  assert.match(down, /drop function if exists private\.search_synonyms/i);
  assert.match(sqlTest, /LỖI:/);
  assert.match(sqlTest, /public\.save_listing/);
  assert.match(runner, /saved_searches_smart/);
});

test('9. ranking hồi quy: Cho tặng được tính có giá, phòng/việc giá 0 không tính, maxGap chặn đẩy tin rủi ro lên trên tin mới', () => {
  assert.ok(qualityScore({ category: 'rao-vat', price: null, attributes: { adType: 'Cho tặng' } }, NOW).signals.includes('has_price'));
  assert.ok(!qualityScore({ category: 'tim-tro', price: 0 }, NOW).signals.includes('has_price'));
  assert.ok(!qualityScore({ category: 'viec-lam', price: 0 }, NOW).signals.includes('has_price'));

  const fresh = (id, authorId, cat) => ({
    id, type: 'listing', media: [], likeCount: 0, commentCount: 0, createdAt: new Date(NOW).toISOString(),
    author: { id: authorId, isFollowed: false },
    listing: { id, ownerId: authorId, category: cat, area: 'taipa', images: ['x.jpg'], description: 'Mô tả đủ dài cho tin đăng mới.', price: 100, publishedAt: new Date(NOW).toISOString() },
  });
  const risky = {
    id: 'risky', type: 'listing', media: [], likeCount: 0, commentCount: 0, createdAt: new Date(NOW - 48 * 3600000).toISOString(),
    author: { id: 'other', isFollowed: false },
    listing: { id: 'risky', ownerId: 'other', category: 'viec-lam', area: 'coloane', images: [], description: 'Nộp phí trước', price: 0, publishedAt: new Date(NOW - 48 * 3600000).toISOString() },
  };
  const ranked = rankFeed([fresh('1', 'a1', 'tim-tro'), fresh('2', 'a1', 'tim-tro'), fresh('3', 'a1', 'tim-tro'), risky], {
    now: NOW,
    riskPenalty: (p) => (p.id === 'risky' ? 20 : 0),
  });
  assert.deepEqual(ranked.map((p) => p.id), ['1', '2', '3', 'risky']);
});
