// Kiểm thử khu Khám phá Macao: xe buýt, tin gov.mo, bài pháp luật, địa điểm. Chạy: node --test tests/kham-pha-macao.test.mjs   (không gọi mạng)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)) };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
const B = await import('../js/services/bus.js');
const T = await import('../js/data/bus-text.js');
const N = await import('../js/services/news.js');
const L = await import('../js/data/law.js');
const P = await import('../js/data/places.js');
const S = await import('../js/services/rules.js');
const api = await import('../api/news.mjs');
const raw = JSON.parse(readFileSync(new URL('../assets/data/bus.json', import.meta.url)));
const bus = B.parseBus(raw);
const inMacao = ({ lat, lng }) => lat > 22.105 && lat < 22.22 && lng > 113.525 && lng < 113.61;

test('xe buýt: dữ liệu đầy đủ, tọa độ nằm trong Macao, mỗi tuyến có trạm và giờ', () => {
  assert.equal(bus.date, '2026-12-11');
  assert.equal(bus.routes.length, 91);
  assert.ok(bus.stops.length > 400);
  for (const s of bus.stops) assert.ok(inMacao(s), `${s.id} ${s.lat},${s.lng}`);
  for (const r of bus.routes) { assert.ok(r.dirs.length >= 1 && r.dirs.length <= 2, r.id); assert.ok(r.dirs.every((d) => d.stops.length > 1), r.id); assert.ok(B.timetable(r).length > 0, r.id); }
  assert.throws(() => B.parseBus({ stops: [], routes: [] }));
  assert.throws(() => B.parseBus(null));
});
test('xe buýt: tìm theo số tuyến, chữ Việt không dấu, giản thể, mã trạm', () => {
  const find = (q) => B.findBus(bus, q);
  assert.ok(find('60').routes.some((r) => r.id === '60'));
  assert.equal(find('25').stops.length, 0, 'số tuyến không ra mã trạm');
  assert.ok(find('san bay').stops.some((s) => s.zh.includes('機場')));
  assert.deepEqual(find('关闸').stops.map((s) => s.id), find('關閘').stops.map((s) => s.id));
  assert.ok(find('hac sa').stops.length > 0 && find('hac sa').stops.every((s) => !/khách sạn/i.test(s.name) || /hac sa/i.test(s.name)));
  assert.equal(find('M1').stops[0].id.startsWith('M1'), true);
  assert.deepEqual(find('   '), { routes: [], stops: [] });
  assert.equal(find('zzzz').stops.length, 0);
});
test('xe buýt: tuyến đi thẳng tới nơi cần đến và trạm gần nhất', () => {
  const gate = bus.stops.find((s) => s.zh.startsWith('關閘總站'));
  const direct = B.routesAt(gate, 'san bay');
  assert.ok(direct.length > 0);
  for (const r of direct) assert.ok(r.target.zh.includes('機場') && r.count > 0);
  const near = B.nearest(bus, { lat: 22.1938, lng: 113.54 }, 5);
  assert.equal(near.length, 5);
  assert.ok(near[0].far < 250 && near.every((n, i) => !i || n.far >= near[i - 1].far));
  assert.ok(Math.abs(B.metres({ lat: 22.19, lng: 113.54 }, { lat: 22.2, lng: 113.54 }) - 1112) < 3);
});
test('xe buýt: mọi kỳ chạy và tên trong bảng dịch đều dùng được, không hàm nào tính phút chờ', () => {
  const periods = new Set(bus.routes.flatMap((r) => r.times.map((t) => t[0])));
  for (const p of periods) assert.ok(T.PERIODS[p]?.length === 3, p);
  for (const [zh, names] of Object.entries(T.NAMES)) assert.ok(names.length >= 2 && names.every(Boolean), zh);
  const code = ['js/services/bus.js', 'js/pages/bus.js'].map((f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('');
  assert.doesNotMatch(code, /setInterval|Math\.random/);
});
test('xe buýt: thông báo tạm tự hết hạn, số tuyến không nhầm với ngày giờ', () => {
  assert.equal(B.changesFor('60', '2027-03-01').length, 1);
  assert.equal(B.changesFor('3', '2026-12-24').length, 1);
  assert.equal(B.changesFor('3', '2026-12-25').length, 0);
  assert.equal(B.mentions('60及61路線巴士12日起延伸', '61'), true);
  assert.equal(B.mentions('60及61路線巴士12日起延伸', '12'), false);
  assert.equal(B.mentions('8條日間巴士路線', '8'), false);
});

const PAGE = `<ul class="filter-results list"><li><a href="https://www.gov.mo/zh-hant/news/1/">外地僱員 &amp; <b>逗留</b></a><time datetime="2026-12-20 09:30:00"></time></li><li><a href="https://www.gov.mo/zh-hant/news/2/">訪澳代表團</a><time datetime="2026-12-19 09:30:00"></time></li></ul>`;
test('tin gov.mo phía máy chủ: đọc danh sách, gắn nhãn, trang lạ thì báo lỗi chứ không trả danh sách rỗng', async () => {
  assert.deepEqual(api.readList(PAGE, 'CPSP')[0], { id: 1, url: 'https://www.gov.mo/zh-hant/news/1/', title: '外地僱員 & 逗留', at: '2026-12-20T09:30:00+08:00', agency: 'CPSP' });
  assert.throws(() => api.readList('<html>bảo trì</html>', 'CPSP'));
  assert.equal(api.tagOf('law', 'CPSP', '外地僱員逗留'), 'entry');
  assert.equal(api.tagOf('law', 'DSI', '身份證明局舉行火警演習'), null);
  assert.equal(api.tagOf('bus', 'DSAT', '26A巴士改道'), 'route');
  const real = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => (url.includes('entity_id=424') ? { ok: true, text: async () => PAGE } : { ok: false, status: 503 });
    const got = await api.readNews('law', Date.parse('2026-12-23T00:00:00Z'));
    assert.deepEqual([got.items.length, got.unread], [1, ['DSAL', 'DSI', 'PJ', 'DSAT']]);
    globalThis.fetch = async () => { throw new Error('mất mạng'); };
    assert.equal(await api.readNews('bus'), null);
    const answer = async (method, topic) => { const res = { setHeader() {}, end() {} }; await api.default({ method, url: `/api/news?topic=${topic}` }, res); return res.statusCode; };
    assert.deepEqual([await answer('GET', 'khac'), await answer('GET', '__proto__'), await answer('POST', 'law'), await answer('GET', 'law')], [400, 400, 405, 502]);
  } finally { globalThis.fetch = real; }
});
test('tin gov.mo phía trình duyệt: bỏ liên kết lạ, nhãn lạ, ngày tương lai; "Tin mới" không tính tin lừa đảo', () => {
  const now = Date.parse('2026-12-23T10:00:00Z');
  const item = { id: 5, url: 'https://www.gov.mo/zh-hant/news/5/', title: 'x', at: '2026-12-22T09:00:00+08:00', agency: 'CPSP', tag: 'entry' };
  const { items } = N.parseNews({ readAt: '2026-12-23T09:59:00Z', items: [item, { ...item, url: 'https://evil.example/5' }, { ...item, tag: 'khac' }, { ...item, at: '2027-01-05T00:00:00Z' }, null] }, 'law', now);
  assert.equal(items.length, 1);
  assert.equal(N.parseNews({ items: [] }, 'law', now), null);
  assert.equal(N.parseNews({ readAt: '2026-12-25T00:00:00Z', items: [] }, 'law', now), null);
  assert.ok(N.freshest(items, 7, now));
  assert.equal(N.freshest(items, 7, now + 10 * 86400000), null);
  assert.equal(N.freshest([{ ...item, tag: 'scam' }], 7, now), null);
});

test('pháp luật: trạng thái theo ngày Macao, sắp có hiệu lực xếp trước', () => {
  const by = (id, day) => L.getArticle(id, day).status;
  assert.deepEqual(['2026-12-31', '2027-01-01'].map((d) => by('le-phi-bang-lai', d)), ['soon', 'active']);
  assert.deepEqual(['2026-07-27', '2026-12-31', '2027-01-01'].map((d) => by('phep-nam-thai-san', d)), ['soon', 'partly', 'active']);
  assert.ok(['soon', 'partly'].includes(L.listArticles('2026-12-23')[0].status));
  assert.equal(L.getArticle('khong-co', '2026-12-23'), null);
});
test('pháp luật: mỗi bài đủ ba thứ tiếng, có cơ quan, ngày kiểm tra và chỉ dẫn nguồn chính phủ Macao', () => {
  assert.equal(new Set(L.ALL.map((a) => a.id)).size, L.ALL.length);
  for (const a of L.ALL) {
    assert.ok(a.sources.length && a.sources.every((u) => /^https:\/\/www\.(gov|dsal\.gov)\.mo\//.test(u)), a.id);
    assert.match(a.checked, /^\d{4}-\d{2}-\d{2}$/);
    for (const l of ['vi', 'zh-CN', 'en']) { const x = a.text[l]; assert.ok(x.title && x.change && x.who && x.todo.length, `${a.id} ${l}`); assert.equal(x.todo.length, a.text.vi.todo.length, `${a.id} ${l}`); }
  }
});

test('địa điểm: tọa độ trong Macao, đủ tên và mô tả, giờ mở cửa luôn kèm trang chính thức và ngày của trang', () => {
  assert.ok(P.PLACES.length >= 20);
  assert.equal(new Set(P.PLACES.map((p) => p.id)).size, P.PLACES.length);
  for (const p of P.PLACES) {
    assert.ok(inMacao(p), p.id);
    assert.ok(['vi', 'en', 'zh', 'cn'].every((k) => p.names[k]) && p.about, p.id);
    assert.ok(p.osm || p.official, `${p.id} phải có nguồn tọa độ`);
    if (p.hours || p.price || p.stay || p.note) assert.ok(p.official?.startsWith('https://www.macaotourism.gov.mo/') && p.asOf, p.id);
    if (p.photo) { assert.ok(p.photo.by && p.photo.license && p.photo.page.startsWith('https://commons.wikimedia.org/wiki/File:'), p.id); const file = new URL(`../${p.photo.src}`, import.meta.url); assert.ok(existsSync(file) && statSync(file).size < 130000, p.id); }
  }
});
test('góc ảnh: điểm quan tâm chỉ từ lượt thích và bình luận; đủ 5 bài mới gọi là đang thịnh hành', () => {
  const now = Date.parse('2026-12-23T00:00:00Z');
  const post = (likeCount, commentCount, ago = 1) => ({ likeCount, commentCount, createdAt: new Date(now - ago * 86400000).toISOString() });
  assert.equal(S.interest(post(3, 2)), 7);
  assert.equal(S.isTrending(Array(4).fill(post(9, 9)), now), false);
  assert.equal(S.isTrending(Array(5).fill(post(5, 0)), now), true);
  assert.equal(S.isTrending(Array(5).fill(post(5, 0, 9)), now), false);
});
