// Ai rao, rao cho ai: bot không được viết người tuyển thành người đi tìm việc, hay ngược lại.
import test from 'node:test';
import assert from 'node:assert/strict';
import { direction, flipped } from '../js/services/chieu.js';
import { wrongSide, markSide } from '../supabase/functions/viet-tin/soat.js';
import { guessQuick } from '../js/services/quick-rules.js';

const REAL = 'Anh chị nào  có cmt macao có nhu cầu tìm việc alo em ạ\n\nLương 13000 có thể hơn';
const CASES = [
  [REAL, 'viec-lam', 'co'], ['Bạn nào muốn đi làm phụ bếp ib mình', 'viec-lam', 'co'], ['Ai cần việc làm liên hệ em', 'viec-lam', 'co'],
  ['Em cần tìm việc phụ bếp, ai có việc alo em', 'viec-lam', 'can'], ['Anh chị nào cần người làm alo em với ạ', 'viec-lam', 'can'], ['Có ai tuyển phục vụ không ạ', 'viec-lam', 'can'],
  ['Em cần tìm việc', 'viec-lam', ''], ['Tuyển phụ bếp ở Cotai', 'viec-lam', ''],
  ['Ai cần thuê phòng ib mình', 'tim-tro', 'co'], ['Bạn nào đang tìm phòng ở chợ Đỏ alo em', 'tim-tro', 'co'], ['Ai có phòng cho em thuê với', 'tim-tro', 'can'], ['Anh chị nào dư giường nhắn em', 'tim-tro', 'can'],
  ['Bạn nào muốn mua tủ lạnh alo', 'thanh-ly', 'co'], ['Ai có tủ lạnh cũ cần bán alo em', 'thanh-ly', 'can'], ['Bán tủ lạnh cũ', 'thanh-ly', ''],
  ['Em tìm trọ. Email em ở dưới, cần thuê gấp', 'tim-tro', ''],
];
test('nghe ra người đăng đang có hay đang cần, không chắc thì để trống', () => { for (const [said, cat, want] of CASES) assert.equal(direction(said, cat), want, said); });

const bad = { category: 'viec-lam', title: 'Tìm việc tại Macao, có CMT Macao', attributes: [{ key: 'jobKind', value: 'Tìm việc' }], warnings: [] };
const good = { ...bad, title: 'Tuyển người có căn cước Macao', attributes: [{ key: 'jobKind', value: 'Tuyển người' }] };
test('bài viết ngược chiều bị bắt, bài đúng thì qua', () => {
  assert.equal(flipped(bad, REAL), 'co');
  assert.equal(flipped({ ...good, title: bad.title }, REAL), 'co');
  assert.equal(flipped(good, REAL), '');
  assert.equal(flipped(good, 'Em cần tìm việc phụ bếp, ai có việc alo em'), 'can');
});
test('bài chỉ có ảnh: xét theo phần bot chép ra, rồi theo lời bot tự khai', () => {
  assert.equal(wrongSide(bad, JSON.stringify({ facts: REAL.split('\n') }), ''), 'co');
  assert.equal(wrongSide(bad, JSON.stringify({ facts: ['Lương 13000'], nguoi_dang: 'co' }), ''), 'co');
  assert.equal(wrongSide(good, JSON.stringify({ facts: REAL.split('\n'), nguoi_dang: 'co' }), ''), '');
  assert.equal(wrongSide(bad, 'hỏng', ''), '');
});
test('vẫn không chắc thì hỏi người gửi, không cho đăng ngay', () => { const out = markSide({ ...bad, verdict: 'ready' }); assert.equal(out.verdict, 'ask'); assert.match(out.ask_message, /tuyển người hay đang tìm việc/); });
test('bot dự phòng cũng hiểu đúng chiều', () => {
  const hire = guessQuick(REAL);
  assert.deepEqual([hire.values.category, hire.values.attributes.jobKind], ['viec-lam', 'Tuyển người']);
  assert.ok(!hire.warnings.some((w) => /đang TÌM/.test(w)));
  assert.ok(!guessQuick('Ai cần mua iphone cũ giá 900 mop alo em').warnings.some((w) => /muốn MUA/.test(w)));
});
