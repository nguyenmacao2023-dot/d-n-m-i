import test from 'node:test';
import assert from 'node:assert/strict';
import { guessQuick, readPriceFrom } from '../js/services/quick-rules.js';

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
