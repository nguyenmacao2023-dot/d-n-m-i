// Danh mục địa điểm: mã không trùng, tọa độ nằm trong Macao, trạng thái đúng quy tắc, không có trường nào bị bịa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const [N, M, G, { inMacao }, { ROWS }, { PLACES }, { NIGHT }] = await Promise.all(['services/noi', 'services/vn-map', 'services/night', 'services/bus', 'data/dia-diem', 'data/places', 'data/night-places'].map((f) => import(`../js/${f}.js`)));
const all = await N.loadDirectory();

test('mỗi nơi một mã, không trùng với điểm tham quan và nơi về đêm', () => {
  const ids = [...all, ...PLACES, ...NIGHT].map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(all.length, ROWS.length);
  assert.ok(all.length > 600);
});
test('tọa độ trong Macao; không có nhiều nơi khác tòa nhà dồn vào một điểm', () => {
  const at = new Map();
  for (const p of all) {
    if (p.lat === null) continue;
    assert.ok(inMacao(p), p.id);
    if (!p.near) at.set(`${p.lat},${p.lng}`, [...at.get(`${p.lat},${p.lng}`) ?? [], p.id]);
  }
  for (const [spot, ids] of at) assert.ok(ids.length < 5, `${spot}: ${ids}`);
});
test('đã xác minh thì phải có vị trí, hai bản ghi dữ liệu mở và một trang nguồn; nơi nào cũng có nguồn', () => {
  for (const p of all) {
    if (p.status === 'ok') assert.ok(p.lat !== null && p.urls.length && p.refs.length >= 2, p.id);
    assert.ok(['ok', 'ref', 'chua', 'dong'].includes(p.status), p.id);
    assert.ok(N.sourcesOf(p).length, `${p.id} không có nguồn`);
    for (const s of N.sourcesOf(p)) assert.match(s.url, /^https?:\/\//);
  }
});
test('ghim nói rõ chính xác tới đâu: đúng nơi, tòa nhà hay chỉ con phố; mã nguồn nào cũng dẫn đúng trang', () => {
  for (const r of ROWS) { assert.ok([0, 1, 2].includes(r[9]), r[0]); if (!r[7]) assert.equal(r[9], 0, r[0]); }
  const row = (n) => N.inDirectory(ROWS.find((r) => r[9] === n && r[7])[0]);
  assert.equal(N.pinNote(row(0)), '');
  assert.notEqual(N.pinNote(row(1)), N.pinNote(row(2)));
  for (const n of [1, 2]) assert.ok(N.toMap(row(n)).near && N.toMap(row(n)).street === (n === 2));
  for (const p of all) for (const ref of p.refs) assert.match(ref, /^([nwr]\d+|[0-9a-f]{24}|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$/, p.id);
  const fsq = all.find((p) => p.refs.some((r) => /^[0-9a-f]{24}$/.test(r)));
  assert.ok(N.sourcesOf(fsq).some((s) => s.label === 'Foursquare OS Places' && s.url.startsWith('https://foursquare.com/')));
});
test('không ghi giờ mở, giá, đánh giá khi chưa có nguồn; ảnh chỉ có khi ghi rõ tác giả và giấy phép', async () => {
  const { NOI_PHOTOS } = await import('../js/data/noi-photos.js');
  for (const p of all) for (const x of [N.toMap(p), N.toNight(p)].filter(Boolean)) {
    assert.ok(!x.openingHours && !x.hours && !x.price && !x.phone && !x.isOpen, p.id);
    assert.equal(Boolean(x.photo), Boolean(NOI_PHOTOS[p.id]), p.id);
  }
});
test('nơi đã đóng không hiện trên bản đồ, chỉ ra khi tìm; không có trong Macao về đêm', () => {
  const map = M.allPlaces([], []);
  const closed = all.filter((p) => p.status === 'dong');
  assert.ok(closed.length > 0);
  const shown = new Set(M.findOnMap(map, {}).map((p) => p.id));
  const night = new Set(G.allNight().map((v) => v.id));
  for (const p of closed) { assert.ok(!shown.has(p.id) && !night.has(p.id), p.id); assert.ok(M.findOnMap(map, { q: p.name }).some((x) => x.id === p.id), `${p.id} tìm không ra`); }
});
test('bản đồ chung và Macao về đêm dùng chung bản ghi, không lặp', () => {
  for (const list of [M.allPlaces([], []), G.allNight()]) assert.equal(new Set(list.map((p) => p.id)).size, list.length);
});
test('quán khách tự đăng trùng tên và gần chỗ thì bản ghi trong danh mục nhường', () => {
  const p = all.find((x) => x.cats[0] === 'vietnamese' && x.lat !== null);
  const own = { id: 's1', name: p.name, storeType: 'Nhà hàng Việt Nam', description: '', isVerified: true, area: p.area, contacts: { address: 'x' }, openingHours: null, isOpen: null, pin: null, latitude: p.lat, longitude: p.lng, lat: p.lat, lng: p.lng };
  assert.equal(M.fromStore(own).lat, p.lat, 'cửa hàng mẫu phải có ghim');
  const ids = M.allPlaces([own], []).map((x) => x.id);
  assert.ok(ids.includes('s1') && !ids.includes(p.id));
});
test('mọi nhãn loại, món, giải thưởng có đủ ba thứ tiếng; CSV khớp số dòng', async () => {
  const langs = await Promise.all(['vi', 'zh-CN', 'en'].map((l) => import(`../js/i18n/${l}.js`).then((m) => m.default)));
  const keys = new Set(all.flatMap((p) => [...p.cats.map((c) => `noi.cat.${c}`), p.dish && `noi.dish.${p.dish}`, p.award && `noi.award.${p.award}`]).filter(Boolean));
  for (const k of keys) for (const l of langs) assert.ok(l[k], k);
  assert.equal(readFileSync(new URL('../docs/dia-diem.csv', import.meta.url), 'utf8').trim().split(/\r?\n/).length, all.length + 1);
});
