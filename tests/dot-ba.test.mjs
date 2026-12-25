// Báo tin mới theo tìm kiếm đã lưu, ghi chú riêng, so sánh tin. Không gọi mạng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ruleOf } from '../js/services/search-rule.js';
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
  assert.equal(push.match(/listing_match: "/g).length, 3, 'đủ ba ngôn ngữ');
  assert.match(push, /listing_match: \(j\) => `#\/tin\/\$\{j\.listing\}`/);
  assert.match(read('js/services/live/marketplace.js'), /LISTING_NOTICES = \[[^\]]*'listing_match'/);
});
