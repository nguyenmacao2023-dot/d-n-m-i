// Kiểm thử Cơ quan & Dịch vụ công và Giải trí & Sự kiện. Chạy: node --test tests/co-quan-su-kien.test.mjs   (không gọi mạng)
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)) };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
const G = await import('../js/data/gov-places.js');
const K = await import('../js/data/gov-tasks.js');
const { civicPhoto, CIVIC_IDS } = await import('../js/data/civic-photos.js');
const { getArticle } = await import('../js/data/law.js');
const T = await import('../js/core/event-time.js');
const S = await import('../js/services/events.js');
const W = await import('../js/data/event-words.js');
const V = await import('../js/data/venues.js');
const A = await import('../api/events.mjs');
const { pickOffices } = await import('../js/pages/agencies.js');
const { pickEvents } = await import('../js/pages/events.js');
const { inMacao } = await import('../js/services/bus.js');
const { routeUrl } = await import('../js/ui/directions.js');
const file = (path) => new URL(`../${path}`, import.meta.url);
const OFFICIAL = /^https:\/\/([a-z0-9-]+\.)*(gov\.mo|macaotourism\.gov\.mo)(\/|$)/;
const at = (macaoTime) => Date.parse(`${macaoTime}:00+08:00`);

test('cơ quan: mã không trùng, đủ tên, đủ nguồn chính thức, có ngày đối chiếu', () => {
  assert.equal(new Set(G.OFFICES.map((p) => p.id)).size, G.OFFICES.length);
  for (const p of G.OFFICES) {
    assert.ok(p.name && p.zh && p.cn && p.en, p.id);
    assert.ok(p.types.length && p.types.every((x) => G.TYPES.includes(x)), p.id);
    assert.ok(['peninsula', 'taipa', 'cotai', 'coloane', 'other'].includes(p.area), p.id);
    assert.match(p.checked, /^20\d\d-\d\d-\d\d$/, p.id);
    if (p.reused) { assert.match(p.href, /^#\/dia-diem\//); continue; }
    assert.ok(p.urls.length && p.urls.every((u) => OFFICIAL.test(u)), p.id);
    assert.ok(p.does.length || p.about || p.note, `${p.id}: phải nói được nơi này làm gì hoặc nói rõ chưa có nguồn`);
    if (p.web) assert.match(p.web, OFFICIAL, p.id);
    for (const [n] of p.tel) assert.match(n, /^(\d{4} \d{4}|999|993|119|120|116)$/, `${p.id} ${n}`);
  }
  for (const k of G.TYPES) assert.ok(G.OFFICES.some((p) => p.types.includes(k)), `nhóm ${k} trống`);
});
test('cơ quan: tọa độ nằm trong Macao và đúng khu; chưa xác minh thì để trống chứ không đoán', () => {
  for (const p of G.OFFICES) {
    if (p.lat === null) { assert.equal(p.lng, null, p.id); continue; }
    assert.ok(inMacao(p), `${p.id} ${p.lat},${p.lng}`);
    const area = V.areaAt(p);
    if (!p.reused) assert.equal(area, p.area, `${p.id}: tọa độ thuộc ${area}`);
    assert.ok(routeUrl({ lat: 22.1938, lng: 113.54 }, p, 'transit').includes(`destination=${p.lat}%2C${p.lng}`), p.id);
  }
  assert.ok(G.OFFICES.filter((p) => p.lat === null).length <= 6);
});
test('cơ quan: ảnh có tệp, có tác giả; mọi ảnh trong kho đều được dùng', () => {
  for (const p of G.OFFICES.filter((x) => x.photo)) { assert.ok(existsSync(file(p.photo.src)) && existsSync(file(p.photo.small)), p.id); assert.ok(p.photo.by && p.photo.license && p.photo.page, p.id); }
  const credits = readFileSync(file('assets/photos/CREDITS.md'), 'utf8');
  const code = ['js/data/gov-places.js', 'js/data/venues.js', 'js/pages/discover.js'].map((f) => readFileSync(file(f), 'utf8')).join('');
  for (const id of CIVIC_IDS) { assert.ok(existsSync(file(civicPhoto(id).src)) && existsSync(file(civicPhoto(id).small)), id); assert.ok(credits.includes(`\`${id}.webp\``), `CREDITS thiếu ${id}`); assert.ok(code.includes(`'${id}'`), `${id} không dùng`); }
  for (const [, id] of G.OFFICES.toString() && readFileSync(file('js/data/gov-places.js'), 'utf8').matchAll(/photo: '([a-z-]+)'/g)) assert.ok(civicPhoto(id), `không có ảnh ${id}`);
});
test('việc cần làm: đủ ba thứ tiếng, nơi làm có thật, liên kết pháp luật còn sống', () => {
  for (const x of K.TASKS) {
    assert.equal(x.titles.filter(Boolean).length, 3, x.id);
    assert.ok(x.who && x.steps.length, x.id);
    assert.match(x.url, /^https:\/\/www\.gov\.mo\/zh-hant\/services\/ps-\d+\//);
    for (const id of x.at) assert.ok(G.getOffice(id), `${x.id} → ${id}`);
    for (const id of x.law) assert.ok(getArticle(id, '2026-12-24'), `${x.id} → ${id}`);
    assert.ok(x.need.every((n) => K.NEEDS.some((y) => y.id === n)), x.id);
  }
  for (const p of G.OFFICES) for (const id of p.law) assert.ok(getArticle(id, '2026-12-24'), `${p.id} → ${id}`);
  const source = readFileSync(file('js/data/gov-tasks.js'), 'utf8');
  for (const [, vi, cn, en] of source.matchAll(/(?:docs|steps): \[(\[[^\]]*\]), (\[[^\]]*\]), (\[[^\]]*\])\]/g)) { const n = [vi, cn, en].map((s) => (0, eval)(s).length); assert.ok(n[0] === n[1] && n[1] === n[2], `số dòng lệch: ${vi.slice(0, 60)} ${n}`); }
});
test('số khẩn cấp tách khỏi số hỏi đáp', () => {
  assert.deepEqual(G.SOS_LINES.map(([n]) => n), ['999', '120', '119', '993', '116']);
  for (const [, , url] of G.SOS_LINES) assert.match(url, OFFICIAL);
  assert.ok(!G.SOS_LINES.some(([n]) => /\d{4} \d{4}/.test(n)));
});
test('tìm cơ quan: không dấu, chữ Hán hai lối, tiếng Anh, số điện thoại, tên thủ tục', () => {
  const ids = (q) => pickOffices({ q }).map((p) => p.id);
  assert.ok(ids('benh vien').slice(0, 4).every((x) => x.startsWith('benh-vien')));
  assert.deepEqual(ids('圖書館').slice(0, 3), ids('图书馆').slice(0, 3));
  assert.equal(ids('28370777')[0], 'can-cuoc');
  assert.equal(ids('Labour Affairs')[0], 'lao-dong');
  assert.ok(ids('mất hộ chiếu').includes('xuat-nhap-canh'));
  assert.equal(ids('DSAL')[0], 'lao-dong');
  assert.ok(ids('水坑尾').includes('cong-vu'));
  assert.deepEqual(ids('zzzz'), []);
  assert.equal(ids('   ').length, G.OFFICES.length);
});
test('chọn theo nhu cầu và theo khoảng cách', () => {
  const ids = (s, from) => pickOffices(s, from).map((p) => p.id);
  assert.equal(ids({ can: 'stay' })[0], 'xuat-nhap-canh');
  assert.equal(ids({ can: 'work' })[0], 'lao-dong');
  assert.deepEqual(ids({ can: 'er' }), ['benh-vien-nhan-ba-tuoc'], 'chỉ nơi nguồn ghi rõ có cấp cứu');
  assert.ok(pickOffices({ can: 'park' }).every((p) => p.types.includes('park')));
  const near = pickOffices({ can: 'park' }, { lat: 22.1564, lng: 113.557 });
  assert.equal(near[0].id, 'cv-hoa-thanh');
  assert.ok(near.every((p, i) => !i || near[i - 1].far <= p.far));
  assert.ok(pickOffices({ gan: true }, { lat: 22.19, lng: 113.54 }).every((p) => p.lat !== null), 'nơi chưa có tọa độ không tính khoảng cách');
  assert.ok(pickOffices({ khu: 'taipa', loai: 'clinic' }).every((p) => p.area === 'taipa' && p.types.includes('clinic')));
});

test('sự kiện: trạng thái theo giờ Macao, kể cả qua nửa đêm và qua năm', () => {
  const e = (ranges, time, more) => ({ ranges, time: time && { zh: time }, ...more });
  const night = e([['2026-12-31', '2026-12-31']], '晚上10時至翌日凌晨零時10分');
  assert.deepEqual(['2026-12-29T12:00', '2026-12-30T12:00', '2026-12-31T21:59', '2026-12-31T22:00', '2027-01-01T00:05', '2027-01-01T00:15'].map((x) => T.statusOf(night, at(x))), ['soon', 'tomorrow', 'today', 'now', 'now', 'past']);
  const long = e([['2026-12-20', '2027-01-05']], '上午10時至晚上7時');
  assert.deepEqual(['2026-12-20T09:00', '2026-12-20T10:00', '2026-12-24T03:00', '2027-01-05T18:59', '2027-01-05T19:00'].map((x) => T.statusOf(long, at(x))), ['today', 'now', 'now', 'now', 'past']);
  assert.equal(T.statusOf(e([['2026-12-24', '2026-12-24']]), at('2026-12-24T23:00')), 'today', 'không rõ giờ thì chỉ nói hôm nay');
  assert.equal(T.statusOf(e([['2026-12-24', '2026-12-24']], null, { changed: 'cancelled' }), at('2026-12-24T10:00')), 'cancelled');
  assert.equal(T.statusOf(e([], null, { unsure: true, month: '2027-02' }), at('2026-12-24T10:00')), 'unsure');
  assert.equal(T.statusOf(e([], null, { always: true }), at('2026-12-24T10:00')), 'always');
  assert.equal(T.macaoDay(Date.parse('2026-12-31T16:30:00Z')), '2027-01-01');
  assert.deepEqual(T.windowOf('month', at('2026-12-24T01:00')), ['2026-12-24', '2026-12-31']);
  assert.deepEqual(T.windowOf('next', at('2026-12-24T01:00')), ['2027-01-01', '2027-01-31']);
  assert.deepEqual(T.windowOf('week', at('2026-12-28T01:00')), ['2026-12-28', '2027-01-03']);
});
test('sự kiện: đọc một mục của Cục Du lịch, chỉ lấy điều nguồn có ghi', () => {
  const raw = { id: '14001', types: [{ value: '2' }], name: '測試音樂會<Unplugged>', eventDateRange: [['2026-12-26', '2026-12-27']], shortDesc: '簡介。 時間｜晚上8時 地點｜澳門文化中心 票價｜澳門幣200元 主辦機構｜測試機構', location: [{ name: '澳門文化中心', coordinate: ['113.555471', '22.188946'] }, { name: '海外會場', coordinate: ['114.1', '22.3'] }] };
  const e = A.readItem(raw, null, null, '2026-12');
  assert.equal(e.name.zh, '測試音樂會<Unplugged>');
  assert.equal(e.type, 'show'); assert.equal(e.paid, true); assert.equal(e.free, undefined);
  assert.deepEqual([e.time.zh, e.price.zh, e.by.zh], ['晚上8時', '澳門幣200元', '測試機構']);
  assert.equal(e.place[1].lat, undefined, 'tọa độ ngoài Macao thì bỏ');
  const bare = A.readItem({ id: '2', name: '無資料活動', eventDateRange: [['2026-12-26', '2026-12-26']], shortDesc: '', location: [] }, null, null, '2026-12');
  assert.deepEqual([bare.time, bare.price, bare.free, bare.paid, bare.by], [undefined, undefined, undefined, undefined, undefined]);
  assert.equal(A.readItem({ id: '3', name: '沒有日期', eventDateRange: [], shortDesc: '' }, null, null, '2026-12'), null);
  assert.equal(A.readItem({ ...raw, name: '測試音樂會（取消）' }, null, null, '2026-12').changed, 'cancelled');
});
test('sự kiện: bỏ trùng giữa hai tháng và giữa hai nguồn', () => {
  const one = (ranges, en = 'Big Winter Music Night') => ({ key: 'abc', src: 'mgto', name: { zh: '甲', cn: '甲', en }, ranges });
  const all = A.merge([[one([['2026-12-20', '2026-12-31']])], [one([['2027-01-01', '2027-01-05']])]], [{ key: 'gov-1', src: 'gov', name: { zh: 'x', cn: 'x', en: 'Big Winter Music Night' }, ranges: [['2026-12-20', '2026-12-31']] }]);
  assert.equal(all.length, 1);
  assert.deepEqual(all[0].ranges, [['2026-12-20', '2027-01-05']]);
});
test('sự kiện: ứng dụng loại dữ liệu hỏng, giữ bản cũ của nguồn đang lỗi', () => {
  const good = { key: 'abc123', id: 1, src: 'mgto', url: 'https://www.macaotourism.gov.mo/zh-hant/events/whatson/1', name: { zh: '甲' }, ranges: [['2026-12-24', '2026-12-25']], place: [] };
  const body = (items, more = {}) => ({ items, months: ['2026-12'], unread: [], readAt: '2026-12-24T00:00:00Z', ...more });
  const now = Date.parse('2026-12-24T00:10:00Z');
  const list = S.parseEvents(body([good, { ...good, key: 'x1y', url: 'javascript:alert(1)' }, { ...good, key: 'x2y', ranges: [['2026-13-01', 'x']] }, { ...good, key: '<b>' }, null]), now).items;
  assert.deepEqual(list.map((x) => x.key), ['abc123']);
  assert.equal(S.parseEvents(body([good], { readAt: '2027-12-24T00:00:00Z' }), now), null, 'giờ đọc ở tương lai là dữ liệu hỏng');
  assert.equal(S.parseEvents(null), null);
  const before = S.parseEvents(body([good, { ...good, key: 'gov-9', src: 'gov', url: 'https://www.gov.mo/en/event/9/' }]), now);
  assert.deepEqual(S.keepUnread(S.parseEvents(body([good], { unread: ['gov'] }), now), before).items.map((x) => x.key), ['abc123', 'gov-9']);
  assert.deepEqual(S.keepUnread(S.parseEvents(body([good]), now), before).items.map((x) => x.key), ['abc123'], 'nguồn đọc được mà đã gỡ thì bỏ');
});
test('sự kiện: lọc theo mốc, loại, khu, giá; đã qua thì sang mục Đã diễn ra', () => {
  const e = (key, ranges, more = {}) => ({ key, src: 'mgto', name: { zh: key, cn: key, en: key }, ranges, place: [], tags: [], type: 'other', ...more });
  const items = [e('qua', [['2026-12-01', '2026-12-10']]), e('nay', [['2026-12-24', '2026-12-24']], { free: true }), e('mai', [['2026-12-25', '2026-12-25']], { paid: true, type: 'show', place: [{ zh: 'A', cn: 'A', en: 'A', lat: 22.157, lng: 113.556 }] }), e('thang sau', [['2027-01-20', '2027-01-20']]), e('quanh nam', [], { always: true })];
  const now = at('2026-12-24T10:00');
  const f = (s) => pickEvents({ khi: '', loai: '', khu: '', gia: '', tt: '', xep: '', ngay: '', q: '', ...s }, { items }, now).map((x) => x.key);
  assert.deepEqual(f({}), ['nay', 'mai', 'thang sau']);
  assert.deepEqual(f({ khi: 'today' }), ['nay']); assert.deepEqual(f({ khi: 'week' }), ['nay', 'mai']); assert.deepEqual(f({ khi: 'next' }), ['thang sau']);
  assert.deepEqual(f({ khi: 'past' }), ['qua']); assert.deepEqual(f({ khi: 'always' }), ['quanh nam']); assert.deepEqual(f({ khi: 'day', ngay: '2026-12-25' }), ['mai']);
  assert.deepEqual(f({ gia: 'free' }), ['nay']); assert.deepEqual(f({ gia: 'paid' }), ['mai']); assert.deepEqual(f({ khu: 'taipa' }), ['mai']); assert.deepEqual(f({ q: 'thang' }), ['thang sau']); assert.deepEqual(f({ tt: 'soon' }), ['mai', 'thang sau']);
});
test('giờ đổi sang tiếng Việt theo quy tắc, không dịch được thì để nguyên gốc', () => {
  assert.match(W.sayTime('上午10時至晚上7時', 'vi'), /10:00.*19:00/);
  assert.equal(W.sayTime('按照場館公佈', 'vi'), null);
  assert.equal(T.span('逢星期六下午3時'), null);
});
test('ảnh sự kiện là ảnh đúng nơi tổ chức, không khớp thì không có ảnh', () => {
  assert.equal(V.venuePhoto([{ zh: '澳門文化中心綜合劇院' }]).src, 'assets/photos/macao/dd-trung-tam-van-hoa.webp');
  assert.equal(V.venuePhoto([{ zh: '某某商場' }]), null);
});
test('api/events: chỉ nhận yêu cầu hợp lệ', async () => {
  const call = async (url, method = 'GET') => { const r = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; } }; await A.default({ url, method }, r); return r; };
  assert.equal((await call('/api/events?id=https://x.vn')).statusCode, 400);
  assert.equal((await call('/api/events?part=la')).statusCode, 400);
  assert.equal((await call('/api/events', 'POST')).statusCode, 405);
  for (const [url, to] of [['/api/events?a=1', '/api/events'], ['/api/events?part=past&a=1', '/api/events?part=past'], ['/api/events?part=&a', '/api/events'], ['/api/events?id=14264&a=1', '/api/events?id=14264']]) { const r = await call(url); assert.deepEqual([r.statusCode, r.headers.Location], [308, to], url); }
  assert.equal((await call('/api/events?id=../1')).headers['Cache-Control'], 'no-store');
});
test('ba ngôn ngữ có cùng bộ chữ', async () => {
  const load = async (l) => Object.values(await import(`../js/i18n/${l}.js`))[0];
  const [vi, cn, en] = await Promise.all(['vi', 'zh-CN', 'en'].map(load));
  assert.deepEqual(Object.keys(cn).sort(), Object.keys(vi).sort()); assert.deepEqual(Object.keys(en).sort(), Object.keys(vi).sort());
  const holes = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  for (const k of Object.keys(vi).filter((x) => /^(gov|evt|dc)\./.test(x))) { assert.ok(vi[k] && cn[k] && en[k], k); assert.equal(holes(cn[k]), holes(vi[k]), k); assert.equal(holes(en[k]), holes(vi[k]), k); }
  const used = ['js/pages/agencies.js', 'js/pages/events.js', 'js/pages/discover.js', 'js/ui/near-stops.js'].flatMap((f) => [...readFileSync(file(f), 'utf8').matchAll(/\bt\('([a-zA-Z.]+)'/g)].map((m) => m[1]));
  for (const k of used) assert.ok(vi[k], `thiếu chữ ${k}`);
  for (const [, k] of G.OFFICES.flatMap((p) => p.tel).filter((x) => x[1])) assert.ok(vi[`gov.tel.${k}`], k);
});
test('sự kiện: máy chạy chậm vài giờ vẫn nhận được dữ liệu', () => {
  const body = { items: [], months: ['2026-12'], unread: [], readAt: '2026-12-24T05:00:00Z' };
  assert.ok(S.parseEvents(body, Date.parse('2026-12-24T00:00:00Z')));
});
