// Đồ miễn phí, Việc làm, Tìm trọ: trường mới, tin cũ, bộ lọc. Không gọi mạng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateListing, listingFields, cleanAttributes } from '../js/services/rules.js';
import { CATEGORIES, FREE_CATEGORIES, isFree, availabilityOf, matchOptions, unitOf } from '../js/data/categories.js';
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
  const attributes = { jobKind: 'Tìm việc', jobType: 'Thời vụ', payPer: 'tháng', permit: 'Có hỗ trợ', deadline: '2027-01-01' };
  const job = { ...BASE, category: 'viec-lam', attributes };
  assert.deepEqual(validateListing(job, isNew), {});
  assert.deepEqual(listingFields(job).attributes, { jobKind: 'Tìm việc', payPer: 'tháng', jobType: 'Thời vụ' });
  assert.deepEqual(listingFields({ ...job, attributes: { ...attributes, jobKind: 'Tuyển người' } }).attributes.permit, 'Có hỗ trợ');
  assert.ok(validateListing({ ...job, attributes: { jobType: 'Thời vụ' } }, isNew).jobKind);
  assert.deepEqual(validateListing({ ...job, attributes: { jobType: 'Thời vụ' } }), {}, 'sửa tin cũ');
  assert.equal(availabilityOf({ category: 'viec-lam', attributes })[0], 'Đang tìm việc');
  assert.equal(availabilityOf({ category: 'viec-lam', attributes: {} })[0], 'Đang tuyển');
});
test('lương phải ghi tính theo gì khi đăng mới; không ghi lương hoặc sửa tin cũ thì không đòi (6-4)', () => {
  const job = (price, payPer) => ({ ...BASE, price, category: 'viec-lam', attributes: { jobKind: 'Tuyển người', jobType: 'Thời vụ', payPer } });
  assert.deepEqual(Object.keys(validateListing(job('45'), isNew)), ['payPer']);
  assert.deepEqual(validateListing(job('45', 'giờ'), isNew), {});
  assert.deepEqual(validateListing(job(''), isNew), {});
  assert.deepEqual(validateListing(job('45')), {}, 'sửa tin cũ');
  assert.ok(validateListing(job('45', 'năm'), isNew).payPer);
  assert.deepEqual(listingFields(job('0', 'giờ')).attributes, { jobKind: 'Tuyển người', jobType: 'Thời vụ' }, 'không có lương thì không lưu đơn vị');
  assert.deepEqual(validateListing(ROOM, isNew), {}, 'tin trọ không bắt buộc');
  assert.equal(unitOf({ category: 'viec-lam', attributes: { payPer: 'giờ' } }), 'giờ');
  assert.equal(unitOf({ category: 'viec-lam', attributes: { payPer: 'x'.repeat(5000) }, priceUnit: '' }), '');
  assert.equal(unitOf({ category: 'am-thuc', attributes: { payPer: 'giờ' }, priceUnit: 'tô' }), 'tô');
});
test('ngày không có thật bị từ chối; gõ "bàn" không ra mọi việc Bán thời gian', () => {
  assert.ok(validateListing({ ...ROOM, attributes: { ...ROOM.attributes, moveIn: '2027-02-30' } }, isNew).moveIn);
  assert.deepEqual(matchOptions('ban'), []);
  assert.deepEqual(matchOptions('ban', ['ban', 'an']), []);
  assert.deepEqual(matchOptions('ban', ['viec', 'ban', 'thoi', 'gian']), [['jobType', ['Bán thời gian']]]);
  assert.deepEqual(matchOptions('nail'), [['beautyType', ['Nail']]]);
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
  assert.deepEqual(matchOptions('duoi'), [['roomType', ['Giường tầng dưới']]]);
});
test('mọi nhãn, lựa chọn, gợi ý của danh mục đều có tiếng Trung và tiếng Anh', () => {
  const words = CATEGORIES.flatMap((c) => [c.nameVi, ...(c.availability ?? []), ...(c.variant?.availability ?? []), c.priceLabel, c.variant?.priceLabel, ...c.fields.flatMap((f) => [f.label, f.placeholder, f.hint, f.filterLabel, ...(f.options ?? [])])]).filter(Boolean);
  for (const [name, terms] of [['zh-CN', zhTerms], ['en', enTerms]]) assert.deepEqual([...new Set(words)].filter((w) => !(w in terms)), [], name);
  for (const k of ['free.label', 'room.now', 'caution.tim-tro']) assert.ok(zh[k] && en[k], k);
});

test('giá 0: phòng trọ và việc làm lưu là chưa ghi giá, đồ thanh lý vẫn là cho không (6-6, 4-9)', async () => {
  const { listingFields } = await import('../js/services/rules.js');
  const price = (category, value) => listingFields({ category, title: 'x', description: 'x', phone: '1', currency: 'MOP', price: value, attributes: {} }).price;
  assert.deepEqual(['tim-tro', 'viec-lam', 'thanh-ly'].map((c) => price(c, '0')), [null, null, 0]);
  assert.equal(price('tim-tro', '1.500'), 1500);
});

test('hạn nộp: hôm qua bị từ chối, hôm nay được; tin cũ đã quá hạn vẫn sửa được phần khác (6-3)', async () => {
  const { validateListing } = await import('../js/services/rules.js');
  const { isOverdue, fits, getCategory } = await import('../js/data/categories.js');
  const { macaoToday } = await import('../js/core/format.js');
  const yesterday = new Date(Date.parse(`${macaoToday()}T00:00:00Z`) - 864e5).toISOString().slice(0, 10);
  const check = (deadline, options) => validateListing({ category: 'viec-lam', title: 'Tuyển phục vụ', currency: 'MOP', attributes: { jobKind: 'Tuyển người', deadline } }, options).deadline;
  assert.ok(check(yesterday, { isNew: true }));
  assert.equal(check(macaoToday(), { isNew: true }), undefined);
  assert.equal(check(yesterday, { old: { deadline: yesterday } }), undefined);
  assert.ok(check(yesterday, { old: { deadline: macaoToday() } }));
  const job = (attributes) => isOverdue({ category: 'viec-lam', attributes });
  assert.deepEqual([job({ jobKind: 'Tuyển người', deadline: yesterday }), job({ jobKind: 'Tuyển người', deadline: macaoToday() }), job({ jobKind: 'Tuyển người' }), job({ jobKind: 'Tìm việc', deadline: yesterday })], [true, false, false, false]);
  const board = getCategory('viec-lam').fields.find((f) => f.key === 'board');
  assert.deepEqual([fits(board, 'Bao ở'), fits(board, 'Bao ăn ở')], [['Bao ở', 'Bao ăn ở'], ['Bao ăn ở']]);
});
