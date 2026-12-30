// Báo tin mới theo tìm kiếm đã lưu, ghi chú riêng, so sánh tin. Không gọi mạng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ruleOf } from '../js/services/search-rule.js';
import { best } from '../js/services/ranking.js';
import vi from '../js/i18n/vi.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const sql = read('supabase/proposals/saved_searches.sql');
const sqlTest = read('supabase/proposals/saved_searches_test.sql');

test('điều kiện báo tin: đúng thứ mà bài thử SQL đem ra so với tin thật', () => {
  // [tham số của searchListings, điều kiện phải có trong saved_searches_test.sql]
  const cases = [
    [{ category: 'tim-tro', area: 'taipa', max: '3000' }, '{"cats":["tim-tro"],"area":"taipa","currency":"MOP","max":3000}'],
    [{ category: 'tim-tro', area: 'taipa', max: '3000', attributes: { roomKind: 'Cho thuê', moveIn: '2027-01-10', amenities: 'Wifi,Bếp' } }, '{"cats":["tim-tro"],"area":"taipa","currency":"MOP","max":3000,"fields":[{"k":"roomKind","in":["Cho thuê"],"orNone":true},{"k":"moveIn","until":"2027-01-10"},{"k":"amenities","has":["Wifi","Bếp"]}]}'],
    [{ category: 'viec-lam', attributes: { board: 'Bao ăn' } }, '{"cats":["viec-lam"],"fields":[{"k":"board","in":["Bao ăn","Bao ăn ở"]}]}'],
    [{ q: 'phở' }, '{"words":[{"w":"pho"}]}'],
    [{ q: 'phở Taipa' }, '{"words":[{"w":"pho"},{"w":"taipa","areas":["taipa"]}]}'],
    [{ category: 'thanh-ly', free: '1' }, '{"cats":["thanh-ly"],"free":true}'],
  ];
  for (const [o, rule] of cases) {
    assert.equal(JSON.stringify(ruleOf(o)), rule);
    assert.ok(sqlTest.includes(rule), `bài thử SQL chưa có ${rule}`);
  }
});
test('điều kiện báo tin: chỉ dùng khóa mà database hiểu, và không vượt cỡ bảng cho phép', () => {
  const all = ruleOf({ category: 'tim-tro', q: 'phòng riêng gần trường đại học Macao ở Taipa', area: 'taipa', min: '1000', max: '5000', currency: 'HKD', open: '1', map: '1', available: '1', attributes: { roomKind: 'Cho thuê', roomType: 'Phòng riêng', utilities: 'Đã gồm trong giá', moveIn: '2027-01-10', amenities: 'Điều hòa,Wifi,Máy giặt,Bếp,Phòng tắm riêng,Thang máy' } });
  for (const key of Object.keys(all)) assert.ok(sql.includes(`r ? '${key}'`) || sql.includes(`r -> '${key}'`), `database không đọc ${key}`);
  for (const key of new Set(all.fields.flatMap(Object.keys))) assert.ok(new RegExp(`x (\\?|->|->>) '${key}'`).test(sql), `database không đọc fields.${key}`);
  for (const key of new Set(all.words.flatMap(Object.keys))) assert.ok(new RegExp(`x (\\?|->|->>) '${key}'`).test(sql), `database không đọc words.${key}`);
  assert.ok(Buffer.byteLength(JSON.stringify(all)) < 3000);
  assert.deepEqual([all.currency, all.min, all.max, all.store, all.map, all.available], ['HKD', 1000, 5000, true, true, true]);
});
test('điều kiện báo tin: tìm kiếm không bao giờ ra tin thì không gửi', () => {
  assert.equal(ruleOf({ q: '???' }), null);
  assert.equal(ruleOf({ category: 'tin-tuc-luat', available: '1' }), null, 'tin tức không có khái niệm còn hay hết');
  assert.equal(ruleOf({ category: 'tim-tro', free: '1' }), null, 'phòng trọ không có đồ miễn phí');
  assert.deepEqual(ruleOf({}), {});
});
test('điều kiện báo tin: "phở" không kéo theo lựa chọn "Phòng riêng"; tên lựa chọn và danh mục vẫn trúng khi gõ trọn từ', () => {
  assert.deepEqual(ruleOf({ q: 'phở' }).words, [{ w: 'pho' }]);
  const [w] = ruleOf({ q: 'riêng' }).words;
  assert.deepEqual(w.data.roomType, ['Phòng riêng']);
  assert.ok(ruleOf({ q: 'trọ' }).words[0].cats.includes('tim-tro'));
  assert.deepEqual(ruleOf({ q: '租房' }).words[0].w, '租房', 'chữ Hán giữ nguyên');
});
test('loại thông báo mới có chữ ở ứng dụng và ở hàm push, cùng một câu', () => {
  const push = read('supabase/functions/push/index.ts');
  const text = vi['notif.listing_match'];
  assert.ok(text && push.includes(`listing_match: "${text}"`));
  assert.equal(push.match(/listing_match: "/g).length, 5, 'đủ năm ngôn ngữ');
  assert.match(push, /listing_match: \(j\) => `#\/tin\/\$\{j\.listing\}`/);
  assert.match(read('js/services/live/marketplace.js'), /LISTING_NOTICES = \[[^\]]*'listing_match'/);
});
test('so sánh giá: chỉ chỉ ra tin rẻ nhất khi thật sự so được', () => {
  const p = (price, more = {}) => ({ price, currency: 'MOP', unit: 'tháng', ...more });
  assert.equal(best([p(3000), p(2500), p(4000)]), 1);
  assert.equal(best([p(9000), p(12000)], true), 1, 'lương thì tìm cao nhất');
  for (const [why, items] of Object.entries({ 'hòa': [p(3000), p(3000)], 'khác tiền': [p(3000), p(2500, { currency: 'HKD' })], 'khác cách tính': [p(3000), p(100, { unit: 'ngày' })], 'không ghi giá': [p(3000), p(null)], 'cho tặng': [p(3000), p(0)], 'chỉ còn một tin': [p(3000), p(2000, { skip: true })] })) assert.equal(best(items), -1, why);
  assert.equal(best([p(1000, { skip: true }), p(3000), p(2500)]), 2, 'tin đã hết không được chọn, vị trí vẫn đúng');
});
test('ghi chú riêng: mới sửa đứng đầu, chữ trống là xóa, cắt ở 500 chữ, giữ 200 cái', async () => {
  const box = new Map();
  globalThis.window = { addEventListener() {} };
  globalThis.location = { hostname: 'localhost', hash: '', search: '' };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: (k) => box.delete(k) } });
  const { noteOf, writeNote } = await import('../js/core/mine.js');
  assert.equal(noteOf('a'), '');
  writeNote('a', '  hẹn 6 giờ  ');
  assert.equal(noteOf('a'), 'hẹn 6 giờ');
  writeNote('a', '   ');
  assert.equal(noteOf('a'), '');
  writeNote('a', 'x'.repeat(900));
  assert.equal(noteOf('a').length, 500);
  for (let i = 0; i < 200; i += 1) writeNote(`tin-${i}`, 'y');
  assert.equal(noteOf('a'), '', 'cái cũ nhất nhường chỗ');
  assert.equal(noteOf('tin-0'), 'y');
});
