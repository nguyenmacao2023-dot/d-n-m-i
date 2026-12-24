// Kiểm thử Bản đồ người Việt. Chạy: node --test tests/ban-do.test.mjs   (không gọi mạng)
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

test('mọi loại cửa hàng đều vào một nhóm lọc có thật', () => {
  for (const map of ['viet', 'macao']) {
    const kinds = M.KINDS[map].map(([id]) => id);
    for (const p of M.allPlaces(STORE_TYPES.map((storeType) => store({ storeType, isVerified: true })), [], map)) assert.ok(kinds.includes(p.kind), `${map} ${p.kind}`);
  }
  assert.equal(M.fromStore(store({ storeType: 'Cửa hàng tạp hóa' })).kind, 'cua-hang', 'tạp hóa không tự thành chợ Việt');
});
test('nhãn trạng thái không gộp chung và không tự cấp', () => {
  assert.equal(M.fromStore(store()).status, 'listed');
  assert.equal(M.fromStore(store({ isVerified: true })).status, 'owner');
  assert.ok(M.usefulOffices().every((p) => p.status === 'checked'));
  assert.ok(DEMO_PLACES.every((p) => !('status' in p) && !('isVerified' in p)));
});
test('người dùng thật không thấy địa điểm mẫu', () => {
  assert.equal(M.showDemo, false); // không có location: giống tên miền Production, không khớp localhost hay bản Preview
  assert.deepEqual(M.demoPlaces(), []);
  assert.ok(!M.allPlaces([store()]).some((p) => p.status === 'demo'));
});
test('địa điểm mẫu: ghi rõ là mẫu, trong Macao, không có số điện thoại hay đánh giá', () => {
  for (const p of DEMO_PLACES) {
    assert.match(p.name, /mẫu/); assert.match(p.id, /^mau-/);
    assert.ok(p.lat > 22.105 && p.lat < 22.222 && p.lng > 113.525 && p.lng < 113.605, p.id);
    assert.ok(!('phone' in p) && !('rating' in p) && !('contacts' in p));
  }
  assert.equal(new Set(DEMO_PLACES.map((p) => p.id)).size, DEMO_PLACES.length);
});
test('cửa hàng ẩn hoặc chưa xác minh không lên bản đồ nào; liên hệ không bị kéo theo; tọa độ thiếu hoặc ngoài Macao thì không có ghim', () => {
  const on = (more, map) => M.allPlaces([store({ storeType: 'Nhà hàng Việt Nam', isVerified: true, ...more })], [], map).some((p) => p.id === 's1');
  for (const map of ['viet', 'macao']) {
    assert.ok(on({}, map));
    for (const bad of [{ isHidden: true }, { isVerified: false }, { storeType: 'Dịch vụ tại nhà' }]) assert.ok(!on(bad, map), `${map} ${JSON.stringify(bad)}`);
  }
  assert.doesNotMatch(JSON.stringify(M.fromStore(store())), /85312345678/);
  for (const bad of [{ latitude: null, longitude: null }, { latitude: 10.77, longitude: 106.7 }, { latitude: 'x', longitude: 1 }]) assert.equal(M.fromStore(store(bad)).lat, null);
});
test('tìm không dấu theo tên, loại, địa chỉ; kết hợp với bộ lọc', () => {
  const all = [store(), store({ id: 's2', name: 'Tiệm tóc Lan', storeType: 'Làm đẹp', area: 'peninsula', address: 'Areia Preta' })].map(M.fromStore);
  const ids = (o) => M.findOnMap(all, o).map((p) => p.id);
  assert.deepEqual(ids({ q: 'pho ha noi' }), ['s1']);
  assert.deepEqual(ids({ q: 'dich vu' }), ['s2']);
  assert.deepEqual(ids({ q: 'areia' }), ['s2']);
  assert.deepEqual(ids({ q: 'areia', loai: 'quan-an' }), []);
  assert.deepEqual(ids({ khu: 'peninsula' }), ['s2']);
  assert.deepEqual(ids({ khu: 'taipa', loai: 'dich-vu' }), []);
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
test('ba ngôn ngữ đủ chữ; banner nằm giữa banner chào mừng và tỷ giá', async () => {
  const [vi, zh, en] = await Promise.all(['vi', 'zh-CN', 'en'].map((l) => import(`../js/i18n/${l}.js`).then((m) => m.default)));
  const keys = Object.keys(vi).filter((k) => /^(vm|mm|room)\./.test(k) || /^(fav|person|push)\./.test(k));
  assert.ok(keys.length > 50);
  for (const k of keys) assert.ok(zh[k] && en[k], k);
  for (const [, k] of read('js/pages/vn-map.js').matchAll(/\bt\('([\w.-]+)'/g)) assert.ok(vi[k], k);
  assert.match(read('js/pages/home.js'), /\$\{banners\(\)\}\s*\$\{mapPromo\(\)\}\s*\$\{ratesCard\(\)\}/);
});

test('nơi cộng đồng đề xuất: nhãn riêng, không bao giờ thành "Chủ đã xác minh"', () => {
  const row = { id: '1', name: 'Quán A', kind: 'quan-an', about: '', area: 'taipa', address: 'Rua 1', latitude: 22.15, longitude: 113.55, checked_at: null, is_verified: true, status: 'owner' };
  assert.equal(M.fromPlace(row).status, 'community');
  assert.equal(M.fromPlace({ ...row, checked_at: '2026-12-24T00:00:00Z' }).status, 'checked');
  assert.ok(M.allPlaces([], [row]).some((p) => p.id === '1'));
});
test('hai bản đồ cùng nguồn, khác điều kiện', () => {
  const place = (more) => ({ id: 'p1', name: 'Chợ A', kind: 'cho-viet', about: '', area: 'taipa', address: 'Rua 1', latitude: 22.15, longitude: 113.55, checked_at: null, ...more });
  const ids = (map, stores, places) => M.allPlaces(stores, places, map).map((p) => p.id);
  const eatery = store({ isVerified: true });
  assert.ok(ids('macao', [eatery], []).includes('s1'));
  assert.ok(!ids('viet', [eatery], []).includes('s1'), 'chưa rõ phục vụ cộng đồng Việt thì không tự suy đoán');
  assert.deepEqual(M.pendingShops([eatery, store({ id: 's2' }), store({ id: 's3', isVerified: true, storeType: 'Nhà hàng Việt Nam' })]).map((s) => s.id), ['s1']);
  assert.ok(ids('viet', [], [place()]).includes('p1') && !ids('macao', [], [place()]).includes('p1'), 'chưa kiểm tra thông tin thì chưa lên Bản đồ Macao');
  assert.ok(ids('macao', [], [place({ checked_at: '2026-12-24T00:00:00Z' })]).includes('p1'));
  // 11 cơ quan có ở cả hai bản đồ, cùng mã và cùng trang chi tiết, không phải bản sao.
  const [viet, macao] = ['viet', 'macao'].map((map) => new Map(M.allPlaces([], [], map).map((p) => [p.id, p])));
  assert.equal(M.usefulOffices().length, 11);
  for (const { id, href, lat } of M.usefulOffices()) { assert.equal(viet.get(id).href, href); assert.equal(macao.get(id).href, href); assert.equal(macao.get(id).lat, lat); }
  assert.ok(macao.size > 100 && macao.size === M.allPlaces([], [], 'macao').length, 'không có mã nào hiện hai lần');
  assert.ok([...macao.values()].every((p) => p.lat !== null && M.KINDS.macao.some(([k]) => k === p.kind)));
});
test('cùng tên và sát nhau thì chỉ hiện cửa hàng của chủ', () => {
  const s = store({ isVerified: true, storeType: 'Nhà hàng Việt Nam' });
  const p = (id, latitude) => ({ id, name: 'pho ha noi', kind: 'quan-an', about: '', area: 'taipa', address: 'x', latitude, longitude: 113.5571, checked_at: '2026-12-24' });
  const got = M.allPlaces([s], [p('sat', 22.1536), p('xa', 22.16)]).map((x) => x.id);
  assert.ok(got.includes('s1') && !got.includes('sat') && got.includes('xa'));
});
test('tin đăng không có đường nào vào bản đồ', () => {
  assert.doesNotMatch(['js/pages/vn-map.js', 'js/services/vn-map.js'].map(read).join(''), /searchListings|getListing|category_data/);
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
});
test('đề xuất: kiểm tra từng ô, không nhận nhà trọ hay nơi ngoài Macao', async () => {
  globalThis.window ??= { addEventListener() {} };
  const { validatePlace, SUGGEST_KINDS } = await import('../js/services/places.js');
  const good = { name: 'Quán A', kind: 'quan-an', area: 'taipa', address: 'Rua do Cunha 1', at: { lat: 22.15, lng: 113.55 } };
  assert.deepEqual(validatePlace(good), {});
  assert.deepEqual(Object.keys(validatePlace({})), ['name', 'kind', 'area', 'address', 'pin']);
  assert.ok(validatePlace({ ...good, kind: 'nha-tro' }).kind && !SUGGEST_KINDS.includes('nha-tro'));
  assert.ok(validatePlace({ ...good, at: { lat: 21.03, lng: 105.85 } }).pin);
});
