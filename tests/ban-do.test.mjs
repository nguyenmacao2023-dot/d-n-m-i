// Kiểm thử Bản đồ Macao. Chạy: node --test tests/ban-do.test.mjs   (không gọi mạng)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)) };
const M = await import('../js/services/vn-map.js');
const { DEMO_PLACES } = await import('../js/data/map-demo.js');
const { STORE_TYPES } = await import('../js/services/rules.js');
const { eager } = await import('../tools/tai-truoc.mjs');
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const store = (more = {}) => ({ id: 's1', ownerId: 'u1', name: 'Phở Hà Nội', storeType: 'Quán ăn', description: 'Phở bò', logo: null, cover: null, area: 'taipa', address: 'Rua do Cunha 1', latitude: 22.1535, longitude: 113.5571, openingHours: null, isOpen: null, isVerified: false, isHidden: false, contacts: { phone: '+85312345678' }, ...more });

test('mọi nơi đều thuộc ít nhất một nhóm có thật và có biểu tượng riêng', () => {
  const all = M.allPlaces(STORE_TYPES.map((storeType, i) => store({ id: `s${i}`, storeType, isVerified: true })), []);
  assert.ok(all.length > 120);
  for (const p of all) { assert.ok(p.groups.length && p.groups.every((g) => M.GROUP_IDS.includes(g)), p.name); assert.notEqual(M.kindIcon(p.kind), 'map-pin', p.kind); }
  assert.ok(M.DEFAULT_GROUPS.every((g) => M.GROUP_IDS.includes(g)));
  assert.equal(M.GROUP_IDS.length, 13);
});
test('nhãn trạng thái không gộp chung và không tự cấp', () => {
  assert.equal(M.fromStore(store({ isVerified: true })).status, 'owner');
  assert.ok(M.usefulOffices().every((p) => p.status === 'checked'));
  assert.ok(DEMO_PLACES.every((p) => !('status' in p) && !('isVerified' in p)));
});
test('người dùng thật không thấy địa điểm mẫu', () => {
  assert.equal(M.showDemo, false); // không có location: giống tên miền Production, không khớp localhost hay bản Preview
  assert.deepEqual(M.demoPlaces(), []);
  assert.ok(!M.allPlaces([store({ isVerified: true })]).some((p) => p.status === 'demo'));
});
test('địa điểm mẫu: ghi rõ là mẫu, trong Macao, không có số điện thoại hay đánh giá', () => {
  for (const p of DEMO_PLACES) {
    assert.match(p.name, /mẫu/); assert.match(p.id, /^mau-/);
    assert.ok(p.lat > 22.105 && p.lat < 22.222 && p.lng > 113.525 && p.lng < 113.605, p.id);
    assert.ok(!('phone' in p) && !('rating' in p) && !('contacts' in p));
  }
  assert.equal(new Set(DEMO_PLACES.map((p) => p.id)).size, DEMO_PLACES.length);
});
test('cửa hàng ẩn hoặc chưa xác minh không lên bản đồ; liên hệ không bị kéo theo; tọa độ thiếu hoặc ngoài Macao thì không có ghim', () => {
  const on = (more) => M.allPlaces([store({ storeType: 'Nhà hàng Việt Nam', isVerified: true, ...more })], []).some((p) => p.id === 's1');
  assert.ok(on({}));
  for (const bad of [{ isHidden: true }, { isVerified: false }, { storeType: 'Dịch vụ tại nhà' }]) assert.ok(!on(bad), JSON.stringify(bad));
  assert.ok(on({ storeType: 'Dịch vụ tại nhà', areaOnly: true }), 'đã tích làm tại nhà thì lên bản đồ theo khu');
  assert.doesNotMatch(JSON.stringify(M.fromStore(store())), /85312345678/);
  for (const bad of [{ latitude: null, longitude: null }, { latitude: 10.77, longitude: 106.7 }, { latitude: 'x', longitude: 1 }]) assert.equal(M.fromStore(store(bad)).lat, null);
});
test('tìm không dấu theo tên, loại, địa chỉ; kết hợp với bộ lọc', () => {
  const all = [store(), store({ id: 's2', name: 'Tiệm tóc Lan', storeType: 'Làm đẹp', area: 'peninsula', address: 'Areia Preta' })].map(M.fromStore);
  const ids = (o) => M.findOnMap(all, o).map((p) => p.id);
  assert.deepEqual(ids({ q: 'pho ha noi' }), ['s1']);
  assert.deepEqual(ids({ q: 'lam dep' }), ['s2']);
  assert.deepEqual(ids({ q: 'areia' }), ['s2']);
  assert.deepEqual(ids({ q: 'areia', on: new Set(['cua-hang']) }), []);
  assert.deepEqual(ids({ q: 'areia', on: new Set(['cua-hang', 'viet']) }), ['s2']);
  assert.deepEqual(ids({ khu: 'peninsula' }), ['s2']);
  assert.deepEqual(ids({ khu: 'taipa', on: new Set(['dich-vu']) }), []);
  assert.deepEqual(ids({}), ['s1', 's2']);
  assert.deepEqual(ids({ q: '<script>' }), []);
});
test('có vị trí thì gần trước, nơi chưa ghim ở cuối và không có khoảng cách', () => {
  const all = [store({ id: 'none', latitude: null, longitude: null }), store({ id: 'far', latitude: 22.21, longitude: 113.55 }), store({ id: 'near' })].map(M.fromStore);
  const list = M.findOnMap(all, {}, { lat: 22.1536, lng: 113.557 });
  assert.deepEqual(list.map((p) => p.id), ['near', 'far', 'none']);
  assert.equal(list[2].far, null);
  assert.ok(M.findOnMap(all, {}).every((p) => p.far === undefined), 'chưa có vị trí thì không ghi khoảng cách');
});
test('gộp ghim sát nhau, không làm mất ghim nào', () => {
  const g = M.groupPins([{ x: 0, y: 0 }, { x: 10, y: 5 }, { x: 300, y: 0 }]);
  assert.deepEqual(g.map((x) => x.items.length), [2, 1]);
});
test('bản đồ chỉ đọc, không nằm trong phần tải khi mở ứng dụng, không xin vị trí khi chưa bấm', () => {
  const code = ['js/pages/vn-map.js', 'js/services/vn-map.js', 'js/ui/map-view.js'].map(read).join('');
  assert.doesNotMatch(code, /saveStore|deleteStore|api\.(rpc|insert|update|remove)|supabase\.js/);
  assert.equal(code.match(/getCurrentPosition/g).length, 1);
  assert.ok(!eager().some((x) => /vn-map|map-view|map-demo|leaflet/.test(x)));
});
test('ảnh nền bản đồ được CSP cho phép và có ghi nguồn; tệp Leaflet kèm giấy phép', () => {
  assert.match(read('index.html'), /img-src [^;]*https:\/\/tile\.openstreetmap\.org/);
  assert.match(read('js/ui/map-view.js'), /openstreetmap\.org\/copyright/);
  for (const f of ['leaflet.js', 'leaflet.css', 'LICENSE']) assert.ok(existsSync(new URL(`../assets/vendor/leaflet/${f}`, import.meta.url)));
});
test('nền pastel: CSP cho phép ở cả hai lớp, có ghi nguồn, thư viện kèm giấy phép', () => {
  for (const f of ['index.html', 'js/boot.js']) assert.match(read(f), /connect-src [^;]*https:\/\/tiles\.openfreemap\.org/, f);
  assert.match(read('js/ui/map-view.js'), /openfreemap\.org[^]*openmaptiles\.org/);
  for (const f of ['maplibre-gl.js', 'maplibre-gl-worker.js', 'leaflet-maplibre-gl.js', 'LICENSE']) assert.ok(existsSync(new URL(`../assets/vendor/maplibre/${f}`, import.meta.url)));
  assert.ok(!eager().some((x) => /maplibre|map-style|khu-vuc/.test(x)));
});
test('các khu: mã không trùng, đủ tên, chữ nằm trong Macao, mỗi điểm chỉ thuộc một khu', async () => {
  const { ZONES } = await import('../js/data/khu-vuc.js');
  assert.equal(new Set(ZONES.map((z) => z.id)).size, 26);
  for (const z of ZONES) { assert.ok(z.vi && z.cn && z.zh && z.pt && z.ring.length > 5, z.id); for (const [lat, lng] of [z.at, ...z.ring]) assert.ok(lat > 22.105 && lat < 22.222 && lng > 113.525 && lng < 113.605, z.id); }
  const at = (lat, lng) => M.zoneOf({ lat, lng });
  assert.equal(at(22.2113, 113.5511), 'huu-han'); assert.equal(at(22.2092, 113.5562), 'hac-sa-hoan'); assert.equal(at(22.1535, 113.5566), 'pho-co');
  assert.equal(at(22.2004, 113.5761), null, 'đảo cửa khẩu không thuộc khu nào'); assert.equal(at(null, null), null);
  const all = M.allPlaces([], []);
  assert.ok(all.filter((p) => M.zoneOf(p)).length > all.length * 0.9);
  const ids = (q) => M.findOnMap(all, { q }).map((p) => p.id);
  assert.ok(ids('cho gia hon').length > 0); assert.deepEqual(ids('祐漢').filter((x) => !ids('cho gia hon').includes(x)), []);
  assert.ok(ids('pho co').length > ids('phở').length, 'phở không được khớp Phố cổ');
  const inPark = all.filter((p) => M.zoneOf(p) === 'thap-thach').map((p) => p.id);
  assert.ok(inPark.length && inPark.every((x) => ids('khu công viên núi').includes(x) && ids('công viên núi').includes(x)), 'tìm theo tên khu');
  assert.ok(!inPark.every((x) => ids('công viên').includes(x)), 'gõ công viên không được ra mọi nơi trong Khu Công Viên Núi');
  assert.equal(M.findOnMap(all, { vung: 'huu-han' }).every((p) => M.zoneOf(p) === 'huu-han'), true);
});
test('ba ngôn ngữ đủ chữ; trang Chợ đúng thứ tự: tìm, ba ô chính, Sen giúp bạn, bản đồ, mục phụ, tin mới, đăng tin, banner', async () => {
  const [vi, zh, en] = await Promise.all(['vi', 'zh-CN', 'en'].map((l) => import(`../js/i18n/${l}.js`).then((m) => m.default)));
  const keys = Object.keys(vi).filter((k) => /^(vm|room)\./.test(k) || /^(fav|person|push)\./.test(k));
  assert.ok(keys.length > 50);
  for (const k of keys) assert.ok(zh[k] && en[k], k);
  for (const [, k] of read('js/pages/vn-map.js').matchAll(/\bt\('([\w.-]+)'/g)) assert.ok(vi[k], k);
  const home = read('js/pages/home.js');
  const order = ['searchBar(', 'mainTiles()}', '${help}', 'mapCard()}', 'moreTiles()}', 'data-listings', '${help && quickPost()}', 'dayBanner()}'].map((x) => home.indexOf(x, home.indexOf('export async function homePage')));
  assert.ok(order.every((at, i) => at > 0 && (i === 0 || at > order[i - 1])), `Thứ tự trang Chợ: ${order}`);
});

test('nơi cộng đồng đề xuất: nhãn riêng, không bao giờ thành "Chủ đã xác minh"', () => {
  const row = { id: '1', name: 'Quán A', kind: 'quan-an', about: '', area: 'taipa', address: 'Rua 1', latitude: 22.15, longitude: 113.55, checked_at: null, is_verified: true, status: 'owner' };
  assert.equal(M.fromPlace(row).status, 'community');
  assert.equal(M.fromPlace({ ...row, checked_at: '2026-12-24T00:00:00Z' }).status, 'checked');
  assert.ok(M.allPlaces([], [row]).some((p) => p.id === '1'));
});
test('một nơi thuộc nhiều nhóm nhưng chỉ có một bản ghi; chưa rõ tiêu chí thì không vào Cộng đồng Việt', () => {
  const place = (more) => ({ id: 'p1', name: 'Chợ A', kind: 'cho-viet', about: '', area: 'taipa', address: 'Rua 1', latitude: 22.15, longitude: 113.55, checked_at: null, ...more });
  const groups = (stores, places) => { const all = M.allPlaces(stores, places); assert.equal(new Set(all.map((p) => p.id)).size, all.length, 'có mã hiện hai lần'); return all.find((p) => ['s1', 'p1'].includes(p.id))?.groups; };
  // Đã đến tận nơi xác minh thì cửa hàng nào cũng lên bản đồ người Việt.
  assert.deepEqual(groups([store({ isVerified: true, storeType: 'Nhà hàng Việt Nam' })], []), ['viet', 'cua-hang']);
  assert.deepEqual(groups([store({ isVerified: true })], []), ['viet', 'cua-hang']);
  assert.deepEqual(groups([store({ isVerified: true, storeType: 'Làm đẹp' })], []), ['viet', 'dich-vu']);
  assert.deepEqual(groups([], [place()]), ['viet'], 'chưa kiểm tra thông tin thì chưa vào nhóm chủ đề');
  assert.deepEqual(groups([], [place({ checked_at: '2026-12-24T00:00:00Z' })]), ['viet', 'cua-hang']);
  assert.deepEqual(groups([], [place({ checked_at: '2026-12-24T00:00:00Z', kind: 'cong-dong' })]), ['viet']);
});
test('11 điểm hỗ trợ nằm ở cả Cộng đồng Việt và Cơ quan & y tế; điểm tham quan, cửa khẩu đúng nhóm', () => {
  const all = M.allPlaces([], []);
  const useful = M.usefulOffices();
  assert.equal(useful.length, 11);
  for (const { id } of useful) assert.deepEqual(all.find((p) => p.id === id).groups, ['viet', 'co-quan'], id);
  assert.equal(all.filter((p) => p.groups.includes('viet')).length, 11);
  assert.ok(all.filter((p) => p.source === 'tour').every((p) => p.groups.join() === 'du-lich'));
  assert.ok(all.filter((p) => p.kind === 'di-lai').length >= 2 && all.filter((p) => p.kind === 'di-lai').every((p) => p.groups.join() === 'di-chuyen'));
  assert.ok(all.filter((p) => p.kind === 'y-te').every((p) => p.groups.includes('co-quan')));
  const only = (...on) => M.findOnMap(all, { on: new Set(on) });
  assert.equal(only().length, 0); assert.equal(only('viet').length, 11); assert.equal(only('nha-tro', 'viec-lam').length, 0);
  assert.equal(only(...M.GROUP_IDS).length, all.length);
  assert.equal(only('viet', 'co-quan').length, only('co-quan').length, 'bật thêm nhóm không đếm hai lần');
  assert.equal(only('co-quan').find((p) => p.id === useful[0].id).tone, 'co-quan'); assert.equal(only('viet', 'co-quan').find((p) => p.id === useful[0].id).tone, 'viet');
});
test('cùng tên và sát nhau thì chỉ hiện cửa hàng của chủ', () => {
  const s = store({ isVerified: true, storeType: 'Nhà hàng Việt Nam' });
  const p = (id, latitude) => ({ id, name: 'pho ha noi', kind: 'quan-an', about: '', area: 'taipa', address: 'x', latitude, longitude: 113.5571, checked_at: '2026-12-24' });
  const got = M.allPlaces([s], [p('sat', 22.1536), p('xa', 22.16)]).map((x) => x.id);
  assert.ok(got.includes('s1') && !got.includes('sat') && got.includes('xa'));
});
test('tin trọ và việc làm chỉ là số tin theo khu vực, đặt ở điểm giữa cố định', () => {
  const ads = M.areaAds({ 'tim-tro': { taipa: 3, '': 2, la: 9 }, 'viec-lam': { peninsula: 1, cotai: 0 } });
  assert.deepEqual(ads.map((a) => [a.id, a.count, a.href]), [['nha-tro:taipa', 3, '#/danh-muc/tim-tro?khu=taipa'], ['viec-lam:peninsula', 1, '#/danh-muc/viec-lam?khu=peninsula']]);
  assert.deepEqual(M.areaAds({ 'tim-tro': { taipa: 50 } })[0].lat, ads[0].lat, 'vị trí không phụ thuộc tin');
  assert.deepEqual(M.areaAds(undefined), []);
  assert.doesNotMatch(['js/pages/vn-map.js', 'js/services/vn-map.js'].map(read).join(''), /searchListings|getListing\b|category_data/);
  const code = read('js/services/live/marketplace.js');
  assert.doesNotMatch(code.slice(code.indexOf('export async function countAdsByArea'), code.indexOf('async function listingsById')), /category_data|LISTING|title/);
});
test('vị trí gần đúng của tin trọ: bỏ điểm thật trước khi gửi, không giữ liên kết, đọc lại không đổi', async () => {
  const { cleanPlace, nearby, placeUrl, listingFields } = await import('../js/services/rules.js');
  const { metres } = await import('../js/services/bus.js');
  for (let i = 0; i < 500; i += 1) {
    const at = { lat: 22.11 + Math.random() * 0.1, lng: 113.53 + Math.random() * 0.06 };
    const out = nearby(at);
    assert.ok(metres(at, out) < 250); assert.deepEqual(nearby(out), out);
  }
  const exact = { name: 'Gần chợ Đỏ', lat: 22.20561, lng: 113.54789, url: 'https://maps.app.goo.gl/abc', near: true };
  const sent = listingFields({ category: 'tim-tro', title: 'a', description: 'b', price: '', currency: 'MOP', area: '', phone: '1', attributes: {}, place: exact }).place;
  assert.deepEqual(sent, { name: 'Gần chợ Đỏ', lat: 22.206, lng: 113.547, near: true });
  assert.deepEqual(cleanPlace(sent), sent);
  assert.match(placeUrl(sent), /map_action=map/);
  assert.deepEqual(cleanPlace({ name: 'x', lat: 22.20561, lng: 113.54789 }), { name: 'x', lat: 22.20561, lng: 113.54789 }, 'tin cũ giữ nguyên');
  assert.deepEqual(cleanPlace({ lat: 22.20561, lng: 113.54789, exact: true }), { lat: 22.20561, lng: 113.54789, exact: true });
  for (const exact of [false, 'true', 1]) assert.ok(!('exact' in cleanPlace({ lat: 22.20561, lng: 113.54789, exact })));
  assert.ok(!('exact' in cleanPlace({ ...exact, exact: true })), 'gần đúng thắng chính xác');
});
test('đề xuất: kiểm tra từng ô, không nhận nhà trọ hay nơi ngoài Macao', async () => {
  globalThis.window ??= { addEventListener() {} };
  const { validatePlace, SUGGEST_KINDS } = await import('../js/services/places.js');
  const good = { name: 'Quán A', kind: 'quan-an', area: 'taipa', address: 'Rua do Cunha 1', at: { lat: 22.15, lng: 113.55 } };
  assert.deepEqual(validatePlace(good), {});
  assert.deepEqual(Object.keys(validatePlace({})), ['name', 'kind', 'area', 'pin']); // địa chỉ không bắt buộc, Thổ địa hỏi thêm sau
  assert.ok(validatePlace({ ...good, kind: 'nha-tro' }).kind && !SUGGEST_KINDS.includes('nha-tro'));
  assert.ok(validatePlace({ ...good, at: { lat: 21.03, lng: 105.85 } }).pin);
});

test('khu vực tính theo cạnh đường bao: bãi biển Hắc Sa thuộc khu Hắc Sa, đảo cửa khẩu thì không thuộc khu nào (5-5)', () => {
  const beach = M.allPlaces([]).find((p) => p.id === 'bien-hac-sa');
  assert.equal(M.zoneOf(beach), 'hac-sa');
  assert.equal(M.zoneOf({ lat: 22.2115, lng: 113.5745 }), null);
});
test('ô tìm bản đồ khớp từ đầu từ, gõ có dấu thì đúng dấu; tìm được theo mã và tên tiếng khác (5-1)', () => {
  const all = M.allPlaces([]);
  const find = (q) => M.findOnMap(all, { q });
  assert.deepEqual(find('quán ăn').map((p) => p.name), []);
  assert.ok(find('phở').length && find('phở').every((p) => /\bpho\b/i.test(`${p.name} ${p.also}`)), 'phở chỉ ra quán có chữ Pho, không ra Photography');
  for (const q of ['DSAL', 'DSI', 'hospital', 'bệnh viện', 'benh vien', 'Ruins of St. Paul', '劳工事务局']) assert.ok(find(q).length > 0 && find(q).length < 40, `${q}: ${find(q).length}`);
  assert.ok(find('già hòn').every((p) => p.area === 'peninsula'));
  // Tên quán viết không dấu: gõ đúng dấu vẫn ra, nhưng phải trọn chữ.
  const shop = (name) => ({ ...all[0], id: name, name, zh: '', also: '', type: '', address: '', area: null, lat: null, lng: null });
  const names = (q) => M.findOnMap(['Banh Mi 88', 'Pho Saigon', 'Phong Phu', 'Cơ quan thuế'].map(shop), { q }).map((p) => p.name);
  assert.deepEqual([names('bánh mì'), names('phở'), names('quán'), names('banh')], [['Banh Mi 88'], ['Pho Saigon'], [], ['Banh Mi 88']]);
});
test('gõ đúng tên nơi nào thì nơi đó đứng đầu', async () => {
  const { loadDirectory } = await import('../js/services/noi.js');
  await loadDirectory();
  const all = M.allPlaces([], []);
  for (const name of ['Galaxy Macau', 'The Venetian Macao', 'MGM Cotai', '澳門銀河']) {
    const [first] = M.findOnMap(all, { q: name });
    assert.ok([first?.name, first?.zh].includes(name), `${name}: ${first?.name}`);
  }
});

test('phòng trọ gộp theo khu, đặt giữa khu, không lộ chỗ của tin nào; 24 loại đều có nơi để bấm', async () => {
  const M = await import('../js/services/vn-map.js');
  const z = M.findZone('ba-den') ?? (await import('../js/data/khu-vuc.js')).ZONES[3];
  const at = { lat: z.at[0] + 0.0004, lng: z.at[1] + 0.0004 };
  const all = M.roomSpots([{ id: 'a', title: 'A', price: 2500, area: 'peninsula', at }, { id: 'b', title: 'B', price: 1800, area: 'peninsula', at }, { id: 'c', title: 'C', price: 0, area: 'taipa', at: null }, { id: 'd', title: 'D', price: 1, area: '', at: null }]);
  assert.deepEqual(all.map((p) => [p.count, p.from]), [[2, 1800], [1, null]]);
  assert.deepEqual([all[0].lat, all[0].lng], z.at);
  const tiles = M.KIND_GROUPS.flatMap(([, x]) => x);
  assert.equal(tiles.length, M.hasSauna ? 27 : 26);
  const { SUGGEST_KINDS } = await import('../js/services/places.js');
  for (const k of SUGGEST_KINDS) assert.ok(M.kindFace(k), k);
});

test('khu đổi tên: tên cũ và tên mới tìm ra cùng nơi, tin rao nhận cả hai; nhà ga và bãi đậu thuộc khu sân bay, bến phà thì không', async () => {
  const { ZONES } = await import('../js/data/khu-vuc.js'); const { PLACE_MARKS } = await import('../js/data/moc-macao.js');
  const all = M.allPlaces([]); const ids = (q) => new Set(M.findOnMap(all, { q }).map((p) => p.id));
  for (const [id, name, old] of [['ma-cac', 'Khu Tháp Macao', 'Tây Loan'], ['thanh-chau', 'Chinh Châu', 'Thanh Châu'], ['vong-ha', 'Khu Dốc Bạc Cai', 'Vọng Hạ'], ['ha-hoan', 'Suẩy Hàng Mẩy', 'Hạ Hoàn'], ['cotai', 'Khu Sòng Bài Mới', 'Lộ Đãng'], ['cuu-ao', 'Khu Nhà Tù', 'Cửu Áo'], ['san-bay', 'Khu Sân Bay Macao', 'Sân bay']]) {
    const z = ZONES.find((x) => x.id === id); assert.equal(z.vi, name);
    for (const p of all.filter((x) => M.zoneOf(x) === id && x.status !== 'dong')) for (const q of [name, old]) assert.ok(ids(q).has(p.id), `${q}: ${p.id}`);
    const mark = PLACE_MARKS.find(([, names]) => names.includes(name)); assert.ok(mark[1].includes(old), old);
  }
  assert.equal(M.zoneOf({ lat: 22.1578286, lng: 113.5746547 }), 'san-bay', 'nhà ga'); assert.equal(M.zoneOf({ lat: 22.15942, lng: 113.57466 }), 'san-bay', 'ga tàu điện sân bay');
  assert.equal(M.zoneOf({ lat: 22.156, lng: 113.584 }), 'san-bay', 'bãi đậu'); assert.equal(M.zoneOf({ lat: 22.1635598, lng: 113.5760238 }), 'bac-an', 'bến phà Taipa');
});

test('mỗi nghề vào đúng nút lọc trên bản đồ người Việt', () => {
  const chip = (storeType, muc) => M.inVietChip(M.fromStore(store({ isVerified: true, storeType })), muc);
  for (const [type, muc] of [['Nhà trọ', 'nha-tro'], ['May vá', 'sua-do'], ['Sửa chữa', 'sua-chua'], ['Làm đẹp', 'lam-dep'], ['Quán ăn', 'quan'], ['Cửa hàng tạp hóa', 'tap-hoa']]) assert.ok(chip(type, muc), `${type} → ${muc}`);
  assert.ok(!chip('May vá', 'nha-tro') && !chip('Nhà trọ', 'quan'));
  assert.equal(M.kindFace('nha-tro'), '🏠');
});

test('người làm tại nhà: chỉ đặt theo khu, không địa chỉ, không đúng nhà', () => {
  // Một dấu duy nhất (ô đã tích) quyết định cả bản đồ lẫn trang quán.
  assert.equal(M.fromStore(store({ isVerified: true, storeType: 'Dịch vụ tại nhà' })).isHome, false);
  for (const s of [store({ isVerified: true, areaOnly: true }), store({ isVerified: true, areaOnly: true, storeType: 'Dịch vụ tại nhà' })]) {
    const p = M.fromStore(s);
    assert.deepEqual([p.isHome, p.address, p.area], [true, '', 'taipa']);
    assert.ok(Math.abs(p.lat - 22.158) < 0.004 && Math.abs(p.lng - 113.557) < 0.004, `${p.lat},${p.lng}`);
  }
});

test('đang cho nổi thì đánh dấu; hết giờ thì thôi', () => {
  const until = (ms) => new Date(Date.now() + ms).toISOString();
  assert.equal(M.fromStore(store({ isVerified: true, boostUntil: until(3600000) })).boost, true);
  assert.equal(M.fromStore(store({ isVerified: true, boostUntil: '' })).boost, false);
});

test('mục Sauna: 13 nơi, đủ tên, trong Macao, ghi là chưa xác minh, không có giá, giờ hay số điện thoại', () => {
  const list = M.saunaPlaces();
  assert.equal(list.length, 13);
  assert.equal(new Set(list.map((p) => p.id)).size, 13);
  for (const p of list) {
    assert.match(p.id, /^sauna-[a-z0-9-]+$/);
    assert.deepEqual([p.source, p.kind, p.status, p.groups.join()], ['sauna', 'sauna', 'chua', 'sauna'], p.id);
    assert.ok(p.name && p.address && p.sign, p.id);
    assert.ok(p.lat > 22.105 && p.lat < 22.222 && p.lng > 113.525 && p.lng < 113.605 && p.near, p.id);
    assert.ok(!p.price && !p.hours && !p.openingHours && !p.photo && p.href === `#/ban-do/${p.id}`, p.id);
    assert.notEqual(M.kindIcon(p.kind), 'map-pin');
  }
  assert.ok(list.some((p) => p.sign.includes('巨亨桑拿')));
  assert.deepEqual(list.map((p) => p.name), ['Nhất Hầu', 'Hoàng Ca Căm Vẩu', 'Hoi Xuỳn Victoria Hotel', 'Sập Bạt Sauna', 'Rio', 'Inh Oáng Kịt Bẩn', 'Boss Sauna', 'Waldo', 'Cẩu Hầu', 'Chuyn Quầy', 'Xèng Bẩn', 'Màn Hầu', 'Quầy Hăng'], 'tên bà con quen gọi, đúng thứ tự chủ web đưa');
});
test('web chính và bản thử đều bật Sauna; mục 18+ không bật sẵn', async () => {
  const { hasFeature } = await import('../js/core/config.js');
  assert.deepEqual([hasFeature('sauna', 'live'), hasFeature('sauna', 'staging')], [true, true]);
  assert.ok(!M.DEFAULT_GROUPS.includes('sauna'), 'mục 18+ không bật sẵn');
});

test('nhóm Về đêm nằm trong bảng đủ loại: Sauna, Quán bar, Club; không còn nút Sauna ở hàng ngoài', () => {
  const [group, tiles] = M.KIND_GROUPS.at(-1);
  assert.equal(group, 'dem');
  assert.deepEqual(tiles.map(([id]) => id), M.hasSauna ? ['sauna', 'bar', 'club'] : ['bar', 'club']);
  assert.ok(!M.VIET_CHIPS.some(([id]) => id === 'sauna'));
  for (const [chip, kind] of [['bar', 'bar'], ['bar', 'lounge'], ['club', 'club']]) assert.ok(M.inVietChip({ kind, groups: ['giai-tri'] }, chip), `${kind} → ${chip}`);
});

test('có ảnh thì hiện, kể cả chưa xác minh; đã đóng thì không; không xóa dữ liệu', async () => {
  const { loadDirectory, directory, isShown, toMap } = await import('../js/services/noi.js');
  await loadDirectory();
  for (const status of ['ok', 'checked', 'owner', 'ref', 'chua', 'community']) assert.ok(isShown({ status, photo: 'a.webp' }), status);
  assert.ok(!isShown({ status: 'dong', photo: 'a.webp' }), 'nơi đã đóng');
  for (const status of ['ok', 'ref']) assert.ok(!isShown({ status, photo: null }), `không có ảnh: ${status}`);
  assert.ok(isShown({ status: 'checked', photo: null, isHome: true }) && !isShown({ status: 'community', photo: null, isHome: true }), 'làm tại nhà không đòi ảnh nhưng phải xác minh');
  assert.ok(isShown({ status: 'checked', photo: null, source: 'office' }), 'cơ quan, bệnh viện vẫn phải tìm được');
  assert.ok(directory().length > 600, 'dữ liệu vẫn còn nguyên');
  const shown = directory().map(toMap).filter(isShown);
  for (const id of ['galaxy-macau', 'wynn-macau']) assert.ok(shown.some((p) => p.id === id), id);
  assert.equal(shown.find((p) => p.id === 'wynn-macau').status, 'ref', 'vẫn ghi đúng là chưa xác minh');
});

test('mỗi ảnh gán cho nơi trong danh mục đều có tệp, tác giả và giấy phép', async () => {
  const { loadDirectory, directory } = await import('../js/services/noi.js');
  await loadDirectory();
  const { NOI_PHOTOS } = await import('../js/data/noi-photos.js');
  for (const id of Object.keys(NOI_PHOTOS)) {
    const p = directory().find((x) => x.id === id);
    assert.ok(p, `mã không có trong danh mục: ${id}`);
    assert.ok(p.photo?.by && p.photo.license && p.photo.page.startsWith('https://commons.wikimedia.org/'), id);
    for (const file of [p.photo.src, p.photo.small]) assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), file);
  }
});

test('dòng "hôm nay" của quán đi theo lên thẻ bản đồ', () => {
  assert.equal(M.fromStore(store({ isVerified: true, today: 'Nay có bún bò' })).today, 'Nay có bún bò');
  assert.equal(M.fromStore(store({ isVerified: true })).today, '');
});
