import test from 'node:test';
import assert from 'node:assert/strict';
import { guessQuick, readPriceFrom, duplicateWarnings } from '../js/services/quick-rules.js';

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
