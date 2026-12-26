// Câu nào Sen đáp ngay trên máy, câu nào phải để AI.
import test from 'node:test';
import assert from 'node:assert/strict';
import { quickTopic } from '../js/core/sen-nhanh.js';

test('câu quen khớp đúng việc, có dấu hay không dấu', () => {
  for (const [q, id] of [['xem xe buyt o dau', 'bus'], ['Xem bản đồ thế nào?', 'map'], ['tìm phòng trọ', 'rent'], ['muốn xin việc', 'job'], ['cho thuê phòng thì làm sao', 'post'], ['tôi muốn bán cái tủ lạnh', 'post'], ['quên mật khẩu rồi', 'pass'], ['đổi ngôn ngữ', 'lang']]) assert.equal(quickTopic(q), id, q);
});
test('câu trục trặc, câu lạ, câu dài: để AI trả lời', () => {
  for (const q of ['tin cho thuê của tôi biến mất', 'xóa tin cho thuê', 'xe buýt không hiện', 'bán đồ', 'đổi tiền', 'app có gửi tiền được không', 'hôm nay ai trúng số', 'tìm phòng trọ gần trạm xe buýt', 'tôi muốn hỏi là nếu mà tôi đi xe buýt thì phải xem ở chỗ nào trong app này vậy']) assert.equal(quickTopic(q), null, q);
});
