// Đồ miễn phí, Việc làm, Tìm trọ: trường mới, tin cũ, bộ lọc. Không gọi mạng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateListing, listingFields, cleanAttributes } from '../js/services/rules.js';
import { CATEGORIES, FREE_CATEGORIES, isFree, availabilityOf, matchOptions } from '../js/data/categories.js';
import { fold } from '../js/core/format.js';
import zh, { terms as zhTerms } from '../js/i18n/zh-CN.js';
import en, { terms as enTerms } from '../js/i18n/en.js';

globalThis.window ??= { addEventListener() {}, location: { hash: '', hostname: '' } };
globalThis.document ??= { addEventListener() {}, visibilityState: 'visible' };
const { searchListings } = await import('../js/services/demo/marketplace.js');

const BASE = { title: 'Giường tầng dưới gần chợ', description: 'Phòng sạch, bốn người', price: '1300', currency: 'MOP', phone: '66123456' };
const ROOM = { ...BASE, category: 'tim-tro', attributes: { roomType: 'Giường tầng dưới', deposit: '1 tháng', utilities: 'Chia đều mỗi người', moveIn: '2027-01-15', amenities: ['Wifi', 'Bếp'] } };
const isNew = { isNew: true };

test('tin trọ mới phải ghi loại chỗ ở, tiền cọc, điện nước và ngày vào ở; sửa tin cũ thì chỉ cần loại chỗ ở', () => {
  assert.deepEqual(validateListing(ROOM, isNew), {});
  assert.deepEqual(Object.keys(validateListing({ ...ROOM, attributes: {} }, isNew)).sort(), ['deposit', 'moveIn', 'roomType', 'utilities']);
  for (const roomType of ['Phòng riêng', 'Ở ghép', 'Căn hộ']) assert.deepEqual(validateListing({ ...ROOM, attributes: { roomType } }), {}, roomType);
  assert.ok(validateListing({ ...ROOM, attributes: { ...ROOM.attributes, roomType: 'Giường tầng' } }, isNew).roomType, 'giường tầng không ghi tầng');
  assert.ok(validateListing({ ...ROOM, attributes: { ...ROOM.attributes, moveIn: '15/01/2027' } }, isNew).moveIn);
  assert.ok(validateListing({ ...ROOM, attributes: { ...ROOM.attributes, amenities: ['Hồ bơi'] } }, isNew).amenities);
  assert.deepEqual(listingFields(ROOM).attributes, ROOM.attributes);
});
test('trường mới bị ghi hỏng qua API không lọt vào trang', () => {
  assert.deepEqual(cleanAttributes('tim-tro', { roomType: 'Ở ghép', moveIn: '<b>', amenities: 'Wifi', people: '4', utilities: 5 }), { roomType: 'Ở ghép' });
});
test('việc làm: tin tìm việc không giữ giấy phép và hạn nộp, có nhãn tình trạng riêng', () => {
  const attributes = { jobKind: 'Tìm việc', jobType: 'Thời vụ', permit: 'Có hỗ trợ', deadline: '2027-01-01' };
  const job = { ...BASE, category: 'viec-lam', attributes };
  assert.deepEqual(validateListing(job, isNew), {});
  assert.deepEqual(listingFields(job).attributes, { jobKind: 'Tìm việc', jobType: 'Thời vụ' });
  assert.deepEqual(listingFields({ ...job, attributes: { ...attributes, jobKind: 'Tuyển người' } }).attributes.permit, 'Có hỗ trợ');
  assert.ok(validateListing({ ...job, attributes: { jobType: 'Thời vụ' } }, isNew).jobKind);
  assert.deepEqual(validateListing({ ...job, attributes: { jobType: 'Thời vụ' } }), {}, 'sửa tin cũ');
  assert.equal(availabilityOf({ category: 'viec-lam', attributes })[0], 'Đang tìm việc');
  assert.equal(availabilityOf({ category: 'viec-lam', attributes: {} })[0], 'Đang tuyển');
});
test('ngày không có thật bị từ chối; gõ "bàn" không ra mọi việc Bán thời gian', () => {
  assert.ok(validateListing({ ...ROOM, attributes: { ...ROOM.attributes, moveIn: '2027-02-30' } }, isNew).moveIn);
  assert.deepEqual(matchOptions((x) => fold(x).includes('ban')), []);
});
test('thẻ chia sẻ dùng đúng danh sách mục được cho miễn phí', async () => {
  const { readFileSync } = await import('node:fs');
  const code = readFileSync(new URL('../api/page.mjs', import.meta.url), 'utf8');
  const listed = JSON.parse(code.match(/const FREE = (\[[^\]]*\])/)[1].replaceAll("'", '"'));
  assert.deepEqual(listed.sort(), [...FREE_CATEGORIES].sort());
});
test('miễn phí: giá 0 ở đồ dùng, "Cho tặng" không ghi giá; giá 0 ở việc làm và phòng trọ thì không', () => {
  const l = (category, price, attributes = {}) => isFree({ category, price, attributes });
  assert.ok(l('thanh-ly', 0) && l('rao-vat', null, { adType: 'Cho tặng' }));
  assert.ok(!l('thanh-ly', null) && !l('thanh-ly', 5) && !l('viec-lam', 0) && !l('tim-tro', 0) && !l('gui-tien', 0) && !l('rao-vat', 20, { adType: 'Cho tặng' }));
});
test('lọc và tìm ở dữ liệu mẫu', async () => {
  const ids = async (o) => (await searchListings(o)).items.map((l) => l.id);
  const rooms = (attributes) => ids({ category: 'tim-tro', attributes });
  assert.deepEqual(await rooms({ roomType: 'Giường tầng dưới' }), ['giuong-duoi-pen']);
  assert.deepEqual(await rooms({ roomType: 'Giường tầng trên' }), ['giuong-tren-taipa']);
  assert.deepEqual(await rooms({ amenities: 'Bếp' }), ['giuong-tren-taipa']);
  assert.deepEqual(await rooms({ moveIn: new Date().toISOString().slice(0, 10) }), ['giuong-duoi-pen'], 'tin không ghi ngày thì không hiện');
  assert.equal((await rooms({})).length, 3);
  assert.deepEqual(await ids({ q: 'giuong tang duoi' }), ['giuong-duoi-pen']);
  assert.deepEqual(await ids({ category: 'viec-lam', attributes: { jobKind: 'Tuyển người' } }), ['phuc-vu-nha-hang'], 'tin cũ không ghi loại là tin tuyển người');
  assert.deepEqual(await ids({ free: '1' }), ['cho-noi-com']);
});
test('gõ tên lựa chọn khớp đúng giá trị lưu', () => {
  assert.deepEqual(matchOptions((x) => fold(x).includes('duoi')), [['roomType', ['Giường tầng dưới']]]);
});
test('mọi nhãn, lựa chọn, gợi ý của danh mục đều có tiếng Trung và tiếng Anh', () => {
  const words = CATEGORIES.flatMap((c) => [c.nameVi, ...(c.availability ?? []), ...(c.variant?.availability ?? []), c.priceLabel, ...c.fields.flatMap((f) => [f.label, f.placeholder, f.hint, f.filterLabel, ...(f.options ?? [])])]).filter(Boolean);
  for (const [name, terms] of [['zh-CN', zhTerms], ['en', enTerms]]) assert.deepEqual([...new Set(words)].filter((w) => !(w in terms)), [], name);
  for (const k of ['free.label', 'room.now', 'caution.tim-tro']) assert.ok(zh[k] && en[k], k);
});
