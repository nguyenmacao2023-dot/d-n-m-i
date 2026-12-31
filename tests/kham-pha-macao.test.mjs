// Kiểm thử khu Khám phá Macao: xe buýt, tin gov.mo, bài pháp luật, địa điểm. Chạy: node --test tests/kham-pha-macao.test.mjs   (không gọi mạng)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)) };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
const B = await import('../js/services/bus.js');
const T = await import('../js/data/bus-text.js');
const { NAMES } = await import('../js/data/bus-names.js');
const D = await import('../js/ui/directions.js');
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
  for (const [zh, names] of Object.entries(NAMES)) assert.ok(names.length >= 2 && names.every(Boolean), zh);
  const code = ['js/services/bus.js', 'js/pages/bus.js'].map((f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('');
  assert.doesNotMatch(code, /setInterval|Math\.random/);
});
test('xe buýt: thông báo tạm tự hết hạn, số tuyến không nhầm với ngày giờ', () => {
  assert.equal(B.changesFor('60', '2027-03-01').length, 1);
  assert.equal(B.changesFor('3', '2026-12-24').length, 1);
  assert.equal(B.changesFor('3', '2026-12-25').length, 1); // xe chạy tới 1 giờ sáng ngày 25, thông báo phải còn qua nửa đêm
  assert.equal(B.changesFor('3', '2026-12-26').length, 0);
  assert.equal(B.mentions('60及61路線巴士12日起延伸', '61'), true);
  assert.equal(B.mentions('60及61路線巴士12日起延伸', '12'), false);
  assert.equal(B.mentions('8條日間巴士路線', '8'), false);
});

test('xe buýt: mọi trạm có tên Việt và tên trên biển, không hai trạm nào trùng cả tên lẫn chữ Hán', () => {
  const seen = new Map();
  for (const s of bus.stops) {
    assert.ok(s.name && !/undefined|null/.test(s.name), `${s.id} ${s.zh}`);
    assert.match(s.zh, /[\u4e00-\u9fff]/, s.id);
    assert.ok(B.signName(s.zh), `${s.id} ${s.zh} thiếu tên Bồ hoặc Anh`);
    const same = seen.get(s.name) ?? [];
    for (const o of same) assert.notEqual(o.zh, s.zh, `${s.id} và ${o.id} cùng tên ${s.name}`);
    seen.set(s.name, [...same, s]);
  }
});
/* 40 cách gọi, bốn kiểu: chữ Hán, tiếng Anh hoặc Bồ, tiếng Việt, tiếng Việt không dấu. Mỗi cách phải ra đúng trạm có chữ Hán đó. */
const LOOKUP = [['san ma lo', '新馬路'], ['新馬路', '新馬路'], ['Tháp Macao', '旅遊塔'], ['macau tower', '旅遊塔'], ['旅遊塔', '旅遊塔'], ['cua khau quan ap', '關閘'], ['border gate', '關閘'], ['关闸', '關閘'], ['sân bay', '機場'], ['airport', '機場'], ['機場', '機場'], ['Venetian', '威尼斯人'], ['威尼斯人', '威尼斯人'], ['Parisian', '巴黎人'], ['pho cunha', '官也街'], ['官也街', '官也街'], ['Coloane', '路環'], ['路环', '路環'], ['hac sa', '黑沙'], ['黑沙', '黑沙'], ['Cheoc Van', '竹灣'], ['竹灣', '竹灣'], ['a-ma', '媽閣'], ['媽閣', '媽閣'], ['Camões', '白鴿巢'], ['白鴿巢', '白鴿巢'], ['Seac Pai Van', '石排灣'], ['石排灣', '石排灣'], ['gau truc', '石排灣郊野公園'], ['Sai Van', '西灣湖'], ['西灣湖', '西灣湖'], ['Fai Chi Kei', '筷子基'], ['筷子基', '筷子基'], ['cho do', '紅街市'], ['red market', '紅街市'], ['紅街市', '紅街市'], ['ben pha', '碼頭'], ['ferry', '碼頭'], ['Wynn Palace', '永利皇宮'], ['Nobre de Carvalho', '嘉樂庇']];
test('xe buýt: tìm trạm bằng chữ Hán, tiếng Anh, tiếng Việt đều ra đúng nơi', () => {
  const ids = new Set();
  for (const [q, zh] of LOOKUP) {
    const hit = B.findBus(bus, q).stops.filter((s) => s.zh.includes(zh));
    assert.ok(hit.length, `“${q}” phải ra trạm ${zh}`);
    hit.forEach((s) => ids.add(s.id));
  }
  assert.ok(ids.size >= 30, `mới thử ${ids.size} trạm`);
});
test('chỉ đường: luôn có điểm đi và điểm đến trong Macao, thiếu thì không tạo liên kết', () => {
  const from = { lat: 22.2152, lng: 113.549 };
  for (const p of P.PLACES) {
    for (const mode of ['transit', 'walking', 'driving']) {
      const q = new URL(D.routeUrl(from, p, mode)).searchParams;
      assert.deepEqual([q.get('api'), q.get('origin'), q.get('destination'), q.get('travelmode')], ['1', '22.2152,113.549', `${p.lat},${p.lng}`, mode], p.id);
    }
    assert.equal(new URL(D.spotUrl(p)).searchParams.get('query'), `${p.lat},${p.lng}`);
  }
  const ruins = P.getPlace('tan-tich-thanh-phaolo');
  assert.equal(new URL(D.routeUrl({ text: '關閘 & Quan Áp' }, ruins, 'transit')).searchParams.get('origin'), '關閘 & Quan Áp, Macau');
  assert.equal(D.routeUrl(null, ruins, 'transit'), null, 'không có điểm đi');
  assert.equal(D.routeUrl({ lat: 21.03, lng: 105.85 }, ruins, 'transit'), null, 'điểm đi ngoài Macao');
  for (const bad of [{}, { lat: null, lng: null }, { lat: NaN, lng: 113.5 }, { lat: 0, lng: 0 }, { lat: 113.54, lng: 22.19 }]) assert.equal(D.routeUrl(from, bad, 'transit'), null);
});
test('chỉ đường: tuyến đi thẳng lên trước xuống sau, trạm gần hai đầu', () => {
  const gate = { lat: 22.2152, lng: 113.549 };
  let some = 0;
  for (const p of P.PLACES) for (const r of B.directRoutes(bus, gate, p)) { some++; assert.ok(r.stops > 0 && r.walkOn < 800 && r.walkOff < 800, `${p.id} ${r.route.id}`); }
  assert.ok(some > 40);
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
    assert.deepEqual(await api.readNews('bus'), { failed: { DSAT: 'mất mạng' } });
    const answer = async (method, topic) => { const res = { setHeader() {}, end() {} }; await api.default({ method, url: `/api/news?topic=${topic}` }, res); return res.statusCode; };
    const full = async (url) => { const out = { head: {}, setHeader: (k, v) => { out.head[k] = v; }, end: (b) => { out.body = b; } }; await api.default({ method: 'GET', url }, out); return out; };
    globalThis.fetch = async () => { throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNRESET' } }); };
    const down = await full('/api/news?topic=bus');
    assert.deepEqual([down.statusCode, JSON.parse(down.body)], [502, { error: 'source_unavailable', why: { DSAT: 'fetch failed: ECONNRESET' } }], 'nói rõ vì sao hỏng');
    // Tham số lạ không được đi vòng qua bộ đệm để hỏi dồn trang nguồn.
    let asked = 0;
    globalThis.fetch = async () => { asked += 1; return { ok: true, text: async () => PAGE }; };
    for (const url of ['/api/news?topic=bus&x=1', '/api/news?x=1&topic=bus', '/api/news?topic=bus&topic=law']) { const r = await full(url); assert.deepEqual([r.statusCode, r.head.Location], [308, '/api/news?topic=bus'], url); }
    assert.equal(asked, 0);
    assert.equal((await full('/api/news?topic=bus')).statusCode, 200);
    globalThis.fetch = async () => { throw new Error('mất mạng'); };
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
test('pháp luật: bài chỉ nói về một năm hết hạn thì ghi số liệu năm cũ và xếp cuối; bài không giới hạn năm thì không đổi', () => {
  const by = (day) => L.getArticle('thue-luong-2026', day).status;
  assert.deepEqual(['2025-12-31', '2026-01-01', '2026-12-31', '2027-01-01', '2030-06-01'].map(by), ['soon', 'active', 'active', 'past', 'past']);
  for (const newest of [false, true]) assert.equal(L.listArticles('2027-01-01', { newest }).at(-1).id, 'thue-luong-2026');
  assert.deepEqual(L.listArticles('2027-01-01').filter((a) => a.status === 'past').map((a) => a.id), ['thue-luong-2026']);
});
test('pháp luật: bài thuế năm 2027 nối tiếp bài 2026; bài năm cũ dẫn sang bài năm sau', () => {
  const by = (day) => L.getArticle('thue-luong-2027', day).status;
  assert.deepEqual(['2026-12-30', '2027-01-01', '2027-12-31', '2028-01-01'].map(by), ['soon', 'active', 'active', 'past']);
  assert.ok(L.getArticle('thue-luong-2027', '2026-12-30').fresh, 'ngày thông qua trong 30 ngày thì có nhãn Mới');
  // Đúng ngày bài 2026 thành số liệu năm cũ thì bài 2027 phải đang áp dụng, không để trống một ngày nào.
  assert.deepEqual(['thue-luong-2026', 'thue-luong-2027'].map((id) => L.getArticle(id, '2027-01-01').status), ['past', 'active']);
  for (const a of L.ALL.filter((x) => x.next)) {
    const next = L.ALL.find((x) => x.id === a.next);
    assert.ok(next, `${a.id}: bài kế tiếp không có`);
    assert.ok(a.until && next.until > a.until && next.topic === a.topic && next.country === a.country, a.id);
    assert.ok(next.from.some(([day]) => day > a.until), `${a.id}: bài kế tiếp phải bắt đầu sau khi bài này hết hạn`);
  }
  assert.equal(L.getArticle('thue-luong-2026', '2027-01-01').next, 'thue-luong-2027');
});
test('pháp luật: mỗi bài đủ ba thứ tiếng, có nước áp dụng, ngày kiểm tra và nguồn chính phủ đúng nước đó', () => {
  const SITES = { mo: /^https:\/\/([a-z]+\.)*gov\.(mo|hk|cn)\//, vn: /^https:\/\/([a-z]+\.)*(chinhphu|baochinhphu|bocongan\.gov)\.vn\// };
  assert.equal(new Set(L.ALL.map((a) => a.id)).size, L.ALL.length);
  for (const a of L.ALL) {
    assert.ok(SITES[a.country], `${a.id} thiếu nước áp dụng`);
    assert.ok(a.sources.length && a.sources.every((u) => SITES[a.country].test(u)), a.id);
    assert.match(a.checked, /^\d{4}-\d{2}-\d{2}$/);
    for (const l of ['vi', 'zh-CN', 'en']) { const x = a.text[l]; assert.ok(x.title && x.change && x.who && x.todo.length, `${a.id} ${l}`); assert.equal(x.todo.length, a.text.vi.todo.length, `${a.id} ${l}`); }
  }
});
test('pháp luật: lọc theo nước không lẫn, xếp mới nhất đúng thứ tự, "Mới" chỉ khi có ngày trong 30 ngày', () => {
  const day = '2026-12-23';
  const [mo, vn, all] = ['mo', 'vn', ''].map((country) => L.listArticles(day, { country }));
  assert.ok(mo.length >= 10 && vn.length >= 10);
  assert.ok(mo.every((a) => a.country === 'mo') && vn.every((a) => a.country === 'vn'));
  assert.equal(all.length, mo.length + vn.length);
  const dates = L.listArticles(day, { newest: true }).map((a) => a.issued ?? a.updated ?? '');
  const known = dates.filter(Boolean);
  assert.deepEqual(dates, [...dates].sort().reverse(), 'mới nhất lên trước');
  assert.equal(new Set(all.map((a) => a.id)).size, all.length);
  assert.ok(known.length > 5);
  for (const a of all.filter((x) => x.fresh)) { const near = [a.issued, ...a.from.map(([d]) => d)].filter(Boolean).some((d) => Math.abs(Date.parse(day) - Date.parse(d)) <= 31 * 86400000); assert.ok(near, a.id); }
});

test('địa điểm: tọa độ trong Macao, đủ tên và mô tả, giờ mở cửa luôn kèm trang chính thức và ngày của trang', () => {
  assert.ok(P.PLACES.length >= 30);
  assert.ok(P.PLACES.reduce((n, p) => n + p.photos.length, 0) >= 100, 'bộ ảnh');
  for (const area of ['peninsula', 'taipa', 'cotai', 'coloane']) assert.ok(P.PLACES.some((p) => p.area === area), area);
  assert.equal(new Set(P.PLACES.map((p) => p.id)).size, P.PLACES.length);
  for (const p of P.PLACES) {
    assert.ok(inMacao(p), p.id);
    assert.ok(['vi', 'en', 'zh', 'cn'].every((k) => p.names[k]) && p.about, p.id);
    assert.ok(p.osm || p.official, `${p.id} phải có nguồn tọa độ`);
    if (p.hours || p.price || p.stay || p.note) assert.ok(p.official?.startsWith('https://www.macaotourism.gov.mo/') && p.asOf, p.id);
    assert.ok(p.photos.length >= 2 && p.types.length, p.id);
    for (const x of p.photos) { assert.ok(x.by && x.license && x.page.startsWith('https://commons.wikimedia.org/wiki/File:'), x.src); const file = new URL(`../${x.src}`, import.meta.url); assert.ok(existsSync(file) && statSync(file).size < 130000, x.src); }
    assert.ok(existsSync(new URL(`../${p.photo.small}`, import.meta.url)), p.id);
  }
});
test('địa điểm: bài giới thiệu, lý do và mẹo đủ ba thứ tiếng, loại nơi hợp lệ', async () => {
  const { MORE, TYPES } = await import('../js/data/place-more.js');
  assert.deepEqual(Object.keys(MORE).sort(), P.PLACES.map((p) => p.id).sort());
  for (const [id, [types, ...texts]] of Object.entries(MORE)) {
    assert.ok(types.length && types.every((x) => TYPES.includes(x)), id);
    assert.equal(texts.length, 3, id);
    for (const [vi, zh, en] of texts) { assert.match(vi, /[à-ỹđ]/i, id); assert.match(zh, /[\u4e00-\u9fff]/, id); assert.ok(en && !/[\u4e00-\u9fff]/.test(en), id); }
  }
});
test('địa điểm: tìm theo tên ba thứ tiếng, không khớp giữa chừng một từ', () => {
  const first = (q) => P.findPlaces(q)[0]?.id;
  for (const [q, id] of [['quan ap', 'cong-bien-gioi'], ['關閘', 'cong-bien-gioi'], ['关闸', 'cong-bien-gioi'], ['大三巴', 'tan-tich-thanh-phaolo'], ['di tich thanh phaolo', 'tan-tich-thanh-phaolo'], ['ruins', 'tan-tich-thanh-phaolo'], ['thap macao', 'thap-macao'], ['a-ma', 'mieu-a-ma'], ['Lou Kau', 'nha-lou-kau'], ['đàm công', 'mieu-tam-kong']]) assert.equal(first(q), id, q);
  assert.equal(P.findPlaces('').length, P.PLACES.length);
  assert.equal(P.findPlaces('!!!').length, 0);
});
test('góc ảnh: điểm quan tâm chỉ từ lượt thích và bình luận; đủ 5 bài mới gọi là đang thịnh hành', () => {
  const now = Date.parse('2026-12-23T00:00:00Z');
  const post = (likeCount, commentCount, ago = 1) => ({ likeCount, commentCount, createdAt: new Date(now - ago * 86400000).toISOString() });
  assert.equal(S.interest(post(3, 2)), 7);
  assert.equal(S.isTrending(Array(4).fill(post(9, 9)), now), false);
  assert.equal(S.isTrending(Array(5).fill(post(5, 0)), now), true);
  assert.equal(S.isTrending(Array(5).fill(post(5, 0, 9)), now), false);
});

test('bài có ngày áp dụng viết bằng ngày cụ thể: tới ngày thì nội dung không tự thành sai (7-3)', async () => {
  const { VN_LAWS } = await import('../js/data/law-vn.js').then((m) => ({ VN_LAWS: Object.values(m).find(Array.isArray) }));
  const { readFileSync } = await import('node:fs');
  assert.ok(VN_LAWS.length > 5);
  const dated = ['law.js', 'law-vn.js', 'law-doi-song.js'].flatMap((f) => readFileSync(new URL(`../js/data/${f}`, import.meta.url), 'utf8').split(/\n  \{ /).slice(1)).filter((item) => /from: \[\[/.test(item));
  assert.ok(dated.length > 8);
  for (const item of dated) assert.doesNotMatch(item, /hiện chưa|năm nay|目前尚未|今年|not yet in force|this year/i, item.slice(0, 60));
});
test('một mã ký tự sai trong tiêu đề không làm hỏng cả nguồn (7-6)', async () => {
  const { clean } = await import('../api/events.mjs');
  assert.equal(clean('A &#99999999; B &#xFFFFFFF; C &#8211; D'), 'A B C – D');
  const { readFileSync } = await import('node:fs');
  for (const f of ['news', 'events']) assert.doesNotMatch(readFileSync(new URL(`../api/${f}.mjs`, import.meta.url), 'utf8'), /=> String\.fromCodePoint/, `${f}: đổi mã thẳng, không qua charOf`);
});
test('tin gov.mo: máy chạy chậm vài giờ vẫn nhận được tin', () => {
  assert.ok(N.parseNews({ readAt: '2026-12-23T15:00:00Z', items: [] }, 'law', Date.parse('2026-12-23T10:00:00Z')));
});
