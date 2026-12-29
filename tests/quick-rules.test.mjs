import test from 'node:test';
import assert from 'node:assert/strict';
import { guessQuick, guessTyped, readPriceFrom, duplicateWarnings } from '../js/services/quick-rules.js';

const CASES = [
  ['E còn 3 chân gà + 1bún đậu và mỳ cay alô e đi đơn liền ạ 66137807', 'am-thuc', 'ask'],
  ['Cho thuê phòng Taipa giá 2.500 mop, ở được 2 người', 'tim-tro', 'ready'],
  ['Em cần tìm phòng ở gần chợ đỏ, giá 1500 mop', 'tim-tro', 'ready'],
  ['Thanh lý nồi cơm còn mới $100 ở Taipa', 'thanh-ly', 'ready'],
  ['Combo Chan.el son, kem dưỡng, nước hoa, inbox ngay', 'thuoc-my-pham', 'ask'],
  ['Thẻ xanh của em sắp hết hạn, về quê quay lại nhập cảnh có làm khó không ạ?', '', 'not_listing'],
  ['Nhận đổi tiền VN tỷ giá tốt, inbox', 'gui-tien', 'reject'],
  ['Tuyển phụ bếp làm ca tối ở Cotai', 'viec-lam', 'ready'],
  ['', '', 'ask'],
  ['Cần một bạn nam biết tiếng đi theo xe giao rau 50mop/h làm 5 tiếng', 'viec-lam', 'ask'],
  ['Em còn 2 gà ủ muối tiêu. Shippp luôn', 'am-thuc', 'ask'],
  ['Mình muốn mua giường tầng 1m, ai có gọi em nhé', 'rao-vat', 'ask'],
  ['Em đã được lãnh lương tháng đầu tiên, chân thành cảm ơn các anh chị', '', 'not_listing'],
  ['Chị em ai biết tẩy cặn trên tường nhà tắm mách em với ạ', '', 'not_listing'],
  ['Ai bảo dùng Chan.el là phải tốn tiền triệu? Gom trọn combo 4 món: son 2 đầu, kem dưỡng, nước hoa. Chị em inbox ngay', 'thuoc-my-pham', 'ask'],
  ['Thẻ xanh của em hết hạn. Quay lại nhập cảnh người ta có làm khó hay là không cho mình nhập cảnh không ạ', '', 'not_listing'],
];
test('đoán danh mục và tình huống từ chữ trong bài', () => {
  for (const [body, category, verdict] of CASES) {
    const out = guessQuick(body);
    assert.deepEqual([out.values.category, out.verdict], [category, verdict], body);
  }
});
test('không chép số điện thoại vào tiêu đề, mô tả hay giá', () => {
  const { values } = guessQuick('Bán vali giá 200 mop, gọi 6613 7807 hoặc +853 66137807');
  assert.equal(values.price, '200');
  assert.doesNotMatch(values.title + values.description, /6613|7807/);
});
test('đọc giá theo cách người ta hay viết, không có giá thì để trống', () => {
  assert.deepEqual(readPriceFrom('giá 3k'), { price: '3000', currency: 'MOP' });
  assert.deepEqual(readPriceFrom('1,5 triệu vnd'), { price: '1500000', currency: 'VND' });
  assert.deepEqual(readPriceFrom('500 hkd'), { price: '500', currency: 'HKD' });
  assert.deepEqual(readPriceFrom('còn 3 suất, phòng 2 người'), { price: '', currency: 'MOP' });
});

test('giá ghi tắt kiểu Việt: 3k5, 3tr5, 1 triệu 200, 2 nghìn 5, rưỡi', () => {
  const read = (text) => { const { price, currency } = readPriceFrom(text); return `${price} ${currency}`; };
  for (const [text, want] of [
    ['giá 3k5', '3500 MOP'], ['giá 2k8 một tháng', '2800 MOP'], ['bàn học 3k5 mop', '3500 MOP'], ['giá 3k rưỡi', '3500 MOP'],
    ['giá 3tr5', '3500000 VND'], ['giá 3 triệu rưỡi', '3500000 VND'], ['giá 1 triệu 200', '1200000 VND'], ['1 triệu 200 vnd', '1200000 VND'],
    ['giá 1tr200/tháng', '1200000 VND'], ['giá 1 triệu 200 nghìn', '1200000 VND'], ['bán tủ 1 triệu 200', '1200000 VND'], ['cho thuê 3 triệu rưỡi', '3500000 VND'],
    ['giá 2 nghìn 5', '2500 MOP'], ['giá 5 triệu 1 tháng', '5000000 VND'], ['giá 3 triệu 2 phòng', '3000000 VND'], ['giá 2k 1 cái', '2000 MOP'],
    // Không chắc thì để trống, không đoán.
    ['giá 1 triệu 2 bao điện nước', ' MOP'], ['giá 1 triệu 50', ' MOP'], ['giá 2 rưỡi', ' MOP'], ['giá 3 trăm', ' MOP'], ['giá 500 nghìn', ' MOP'], ['bán tủ 2 triệu, giường 3 triệu', ' MOP'],
  ]) assert.equal(read(text), want, text);
});

test('giá ghi tắt không để lọt số lẻ thành giá khi điền form', () => {
  const filled = (text) => { const v = guessTyped(text); return `${v.price} ${v.currency}`; };
  assert.equal(filled('Bán tủ lạnh cũ 1 triệu 200'), '1200000 VND');
  assert.equal(filled('Phòng cho thuê 3k5 một tháng'), '3500 MOP');
  assert.equal(filled('Cho thuê phòng 3 triệu rưỡi'), '3500000 VND');
  assert.equal(filled('Cho thuê phòng 3tr500 một tháng'), '3500000 VND');
  assert.equal(filled('Thanh lý tủ lạnh 1 triệu 20 bao ship'), ' MOP');
  assert.equal(filled('Thanh lý tủ lạnh 200 nghìn'), ' MOP');
  // Mô tả giữ nguyên chữ người đăng gõ.
  assert.match(guessQuick('Bán tủ 1 triệu 200').values.description, /1 triệu 200/);
});

test('lừa việc làm bị chặn, link lạ bị cảnh báo, link Facebook thì không', () => {
  for (const body of ['Tuyển phục vụ, đóng phí hồ sơ 500 mop', 'Việc nhẹ sang Campuchia lương 2000 usd', 'Tuyển tạp vụ, công ty giữ hộ chiếu']) assert.equal(guessQuick(body).verdict, 'reject', body);
  assert.match(guessQuick('Bán vali giá 200 mop https://bit.ly/abc').warnings.join(), /link lạ/);
  assert.doesNotMatch(guessQuick('Bán vali giá 200 mop https://www.facebook.com/groups/1/posts/2').warnings.join(), /link lạ/);
});
test('nhận ra tin đăng lại dù đổi giá, không báo nhầm hai món khác nhau', () => {
  const post = { id: '1', phone: '66000001', body: 'Thanh lý nồi cơm điện còn mới, lấy tại Taipa giá 100 mop' };
  const again = { id: '2', phone: '66000001', body: 'Thanh lý nồi cơm điện còn mới, lấy tại Taipa giá 80 mop!!' };
  assert.match(duplicateWarnings(post, [post, again]).join(), /cùng số/);
  assert.match(duplicateWarnings(post, [{ ...again, phone: '66000002' }]).join(), /số điện thoại khác/);
  assert.deepEqual(duplicateWarnings(post, [post, { id: '3', phone: '66000001', body: 'Cho thuê giường tầng ở khu chợ đỏ, ưu tiên nữ' }]), []);
});

test('bài nhiều món nhiều giá: không tự chọn một giá, không báo thiếu giá', () => {
  const out = guessQuick('Mai có bánh chưng :30 móp 1 cái, bánh giò :100 móp 1 chục');
  assert.equal(out.values.price, '');
  assert.match(out.warnings.join(), /nhiều giá/);
  assert.doesNotMatch(out.askMessage, /giá/);
  assert.equal(readPriceFrom('30 móp 1 cái').price, '30');
});

test('cảnh báo theo ngày giờ: tin theo ngày, tin để lâu, ngày đã qua', () => {
  const sentAt = '2026-12-25T11:00:00Z';
  const at = (days) => Date.parse(sentAt) + days * 86400000;
  const warn = (body, days = 0) => guessQuick(body, { sentAt, now: at(days) }).warnings.join(' ');
  assert.match(warn('Sáng mai có bánh chưng nóng'), /nên đăng ngay/);
  assert.match(warn('Sáng mai có bánh chưng nóng', 2), /hết hạn/);
  assert.match(warn('Tuyển người làm ngày 09 tháng 12'), /đã qua/);
  assert.doesNotMatch(warn('Thẻ xanh hết hạn ngày 15 tháng 1'), /đã qua/);
  assert.doesNotMatch(warn('Thanh lý vali giá 200 mop', 5), /ngày/);
});

test('cảnh báo ngày đã qua còn đúng khi sang năm mới', () => {
  const warn = (body, sentAt) => guessQuick(body, { sentAt, now: Date.parse(sentAt) }).warnings.join(' ');
  assert.match(warn('Tuyển người làm ngày 28/12', '2027-01-05T11:00:00Z'), /28\/12 đã qua/);
  assert.doesNotMatch(warn('Tuyển người làm ngày 5/1', '2026-12-29T11:00:00Z'), /đã qua/);
  assert.doesNotMatch(warn('Thẻ xanh hết hạn ngày 15 tháng 1', '2027-01-05T11:00:00Z'), /đã qua/);
});
