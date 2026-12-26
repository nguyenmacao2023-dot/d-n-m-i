// Câu nào Sen đáp ngay trên máy, câu nào phải để AI.
import test from 'node:test';
import assert from 'node:assert/strict';
import { quickTopic, dataKind, parseMoney, filtersOf, pageToOpen, pickNumber } from '../js/core/sen-nhanh.js';


test('câu quen khớp đúng việc, có dấu hay không dấu', () => {
  for (const [q, id] of [['xem xe buyt o dau', 'bus'], ['Xem bản đồ thế nào?', 'map'], ['tìm phòng trọ', 'rent'], ['muốn xin việc', 'job'], ['cho thuê phòng thì làm sao', 'post'], ['tôi muốn bán cái tủ lạnh', 'post'], ['quên mật khẩu rồi', 'pass'], ['đổi ngôn ngữ', 'lang']]) assert.equal(quickTopic(q), id, q);
});
test('câu trục trặc, câu lạ, câu dài: để AI trả lời', () => {
  for (const q of ['tin cho thuê của tôi biến mất', 'xóa tin cho thuê', 'xe buýt không hiện', 'bán đồ', 'đổi tiền', 'app có gửi tiền được không', 'hôm nay ai trúng số', 'tìm phòng trọ gần trạm xe buýt', 'tôi muốn hỏi là nếu mà tôi đi xe buýt thì phải xem ở chỗ nào trong app này vậy']) assert.equal(quickTopic(q), null, q);
});

test('câu hỏi về dữ liệu của ứng dụng: đúng loại; hỏi cách làm thì không tính', () => {
  for (const [q, kind] of [['thời tiết thế nào', 'weather'], ['hôm nay có mưa không', 'weather'], ['nay có lễ tết gì không', 'holiday'], ['ở gần đây có quan ăn nào không', 'food'], ['có trọ gì không', 'room'], ['bạn ơi có việc làm không', 'job'],
    ['có mua được không', null], ['làm sao đăng tin cho thuê phòng', null], ['xem xe buyt o dau', null]]) assert.equal(dataKind(q), kind, q);
});

test('đổi tiền, lọc phòng, mở trang, chọn số, chào hỏi', () => {
  assert.deepEqual(parseMoney('500 pataca bằng bao nhiêu tiền việt'), { amount: 500, from: 'MOP', to: 'VND' });
  assert.deepEqual(parseMoney('2 triệu bằng bao nhiêu mop'), { amount: 2000000, from: 'VND', to: 'MOP' });
  assert.deepEqual(parseMoney('1.000 tệ đổi ra bao nhiêu'), { amount: 1000, from: 'CNY', to: 'VND' });
  assert.equal(parseMoney('tôi có 100 usd'), null);
  assert.deepEqual(parseMoney('100 usd đổi ra bao nhiêu hkd'), { amount: 100, from: 'USD', to: 'HKD' });
  for (const q of ['phòng 3000 mop', 'tỷ giá bao nhiêu', 'bán 2 cái tủ bao nhiêu']) assert.equal(parseMoney(q), null, q);
  assert.deepEqual(filtersOf('có phòng trọ ở Taipa dưới 3.000 không'), { area: 'taipa', max: 3000 });
  assert.deepEqual(filtersOf('có trọ gì không'), {});
  assert.equal(pageToOpen('mở bản đồ giúp mình'), '#/ban-do');
  assert.equal(pageToOpen('đưa mình tới xe buýt'), '#/xe-buyt');
  for (const q of ['mở cửa hàng', 'làm sao mở bản đồ', 'mở quán phở']) assert.equal(pageToOpen(q), null, q);
  assert.equal(pickNumber('cái thứ hai'), 2);
  assert.equal(pickNumber('mở cái số 3'), 3);
  assert.equal(pickNumber('tôi có hai cái tủ'), null);
  for (const [q, kind] of [['chào sen', 'hello'], ['cảm ơn nha', 'thanks'], ['sen làm được gì', 'who'], ['hôm nay thứ mấy', 'date'], ['còn nữa không', 'more']]) assert.equal(dataKind(q), kind, q);
});
