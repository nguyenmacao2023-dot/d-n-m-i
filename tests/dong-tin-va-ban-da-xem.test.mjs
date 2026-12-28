// Dòng tin Cộng đồng trộn bài mèo, và bản tin người đăng đã xem trước khi gửi.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document ??= { documentElement: {} };
const { mixCats } = await import('../js/core/bao-meo.js');
const { approvedBody, approvedText } = await import('../js/services/quick-rules.js');

const list = (prefix, n) => Array.from({ length: n }, (_, i) => `${prefix}${i}`);

test('không có bài mèo thì dòng tin giữ nguyên', () => {
  assert.deepEqual(mixCats(list('n', 4), []), list('n', 4));
});
test('mèo đăng 22 bài, bà con 1 bài: chỉ chen ba bài mèo, bài người không bị chìm', () => {
  assert.deepEqual(mixCats(list('n', 1), list('m', 22)), ['m0', 'n0', 'm1', 'm2']);
});
test('một bài mèo ở đầu, sau đó cứ ba bài người mới thêm một', () => {
  assert.deepEqual(mixCats(list('n', 8), list('m', 22)), ['m0', 'n0', 'n1', 'n2', 'm1', 'n3', 'n4', 'n5', 'm2', 'n6', 'n7']);
});
test('nhiều bài người tới đâu cũng không quá năm bài mèo', () => {
  assert.equal(mixCats(list('n', 30), list('m', 22)).filter((x) => x.startsWith('m')).length, 5);
});
test('chưa ai đăng thì vẫn có vài bài mèo để đọc', () => {
  assert.deepEqual(mixCats([], list('m', 2)), ['m0', 'm1']);
});

const seen = { category: 'tim-tro', title: 'Cho thuê phòng ở Iao Hon', price: '2800', currency: 'MOP', area: 'peninsula', description: 'Phòng có máy lạnh.\n\nƯu tiên bạn nữ.' };

test('bản đã xem đi qua hàng chờ rồi đọc lại đúng từng chữ', () => {
  assert.deepEqual(approvedText(approvedBody(seen)), seen);
});
test('ô để trống thì không ghi đè lên phần Sen đoán', () => {
  assert.deepEqual(approvedText(approvedBody({ title: 'Bán nồi cơm', description: 'Còn mới.', price: '', area: '', category: '' })), { title: 'Bán nồi cơm', description: 'Còn mới.' });
});
test('tin gửi thẳng, không qua bước xem trước, thì không có gì để ghi đè', () => {
  assert.equal(approvedText('Thanh lý nồi cơm còn mới\nTiêu đề: gì đó'), null);
  assert.equal(approvedText(undefined), null);
});
test('người gửi đã trả lời thêm thì theo bản Sen viết lại, không giữ bản cũ', () => {
  assert.equal(approvedText(`${approvedBody(seen)}\n\nNgười gửi trả lời: phòng tầng 3`), null);
});
test('chi tiết theo loại tin được ghi ra cho Sen đọc, không lẫn vào nội dung', () => {
  const body = approvedBody(seen, [['Cần thuê hay cho thuê', 'Cho thuê']]);
  assert.match(body, /Cần thuê hay cho thuê: Cho thuê/);
  assert.equal(approvedText(body).description, seen.description);
});
test('mô tả dài thì cắt cho vừa giới hạn 3000 chữ của hàng chờ', () => {
  const body = approvedBody({ ...seen, description: 'a'.repeat(3000) });
  assert.ok(body.length <= 3000, `${body.length}`);
});
test('tiêu đề xuống dòng được gộp thành một dòng', () => {
  assert.equal(approvedText(approvedBody({ ...seen, title: 'Cho thuê\nphòng' })).title, 'Cho thuê phòng');
});
