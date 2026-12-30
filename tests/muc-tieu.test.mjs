// Mục tiêu của tôi: tiến độ, trung bình tháng, ước lượng số tháng còn lại, lời gợi ý gửi thêm, và các số nhập hỏng (âm, quá lớn, ngày tương lai).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GOAL_CURRENCIES, MAX_GOAL, MAX_SENDS, cleanGoal, goalError, saveGoal, sendError, addSend, dropSend, goalStats, fasterHint, isRealDay } from '../js/core/muc-tieu.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const TODAY = '2026-12-30';
const goalOf = (sends, more = {}) => cleanGoal({ name: 'Xây nhà cho bố mẹ', target: 400000000, currency: 'VND', sends: sends.map(([date, amount], i) => ({ id: `s${i}`, date, amount })), ...more });
/** Mỗi tháng một lần, từ tháng 2 tới tháng 12 năm 2026: 11 tháng. */
const eleven = () => Array.from({ length: 11 }, (_, i) => [`2026-${String(i + 2).padStart(2, '0')}-05`, i === 10 ? 17000000 : 16900000]);

test('năm loại tiền đúng như đề: VND, PHP, IDR, CNY, MOP', () => {
  assert.deepEqual(GOAL_CURRENCIES, ['VND', 'PHP', 'IDR', 'CNY', 'MOP']);
});

test('mục tiêu đọc từ máy: thiếu tên, đích âm hay bằng 0, đích quá lớn, loại tiền lạ đều coi như chưa đặt', () => {
  assert.equal(cleanGoal(null), null);
  assert.equal(cleanGoal('hỏng'), null);
  assert.equal(cleanGoal({ name: '  ', target: 5, currency: 'VND' }), null);
  for (const target of [0, -5, NaN, Infinity, '400', MAX_GOAL + 1, null]) assert.equal(cleanGoal({ name: 'Để dành', target, currency: 'VND' }), null, String(target));
  assert.equal(cleanGoal({ name: 'Để dành', target: 5, currency: 'USD' }), null);
  assert.deepEqual(cleanGoal({ name: '  Để   dành ', target: MAX_GOAL, currency: 'MOP' }), { name: 'Để dành', target: MAX_GOAL, currency: 'MOP', sends: [] });
  assert.equal(cleanGoal({ name: 'x'.repeat(90), target: 1, currency: 'PHP' }).name.length, 40);
});

test('lần gửi hỏng bị bỏ riêng lần đó, phần còn lại xếp cũ trước mới sau; trùng mã chỉ giữ một', () => {
  const g = cleanGoal({ name: 'Trả nợ', target: 1000, currency: 'CNY', sends: [
    { id: 'c', date: '2026-03-01', amount: 30 }, { id: 'a', date: '2026-01-15', amount: 10.555 }, { id: 'b', date: '2026-02-30', amount: 20 }, { id: 'd', date: '2026-04-01', amount: -5 },
    { id: 'e', date: '2026-04-02', amount: MAX_GOAL + 1 }, { id: 'a', date: '2026-05-01', amount: 99 }, { date: '2026-05-02', amount: 9 }, null, { id: 'f', date: '1999-12-31', amount: 9 }, { id: 'g', date: '2026-05-03', amount: '9' }] });
  assert.deepEqual(g.sends, [{ id: 'a', date: '2026-01-15', amount: 10.56 }, { id: 'c', date: '2026-03-01', amount: 30 }]);
  assert.equal(isRealDay('2028-02-29'), true);
  assert.equal(isRealDay('2027-02-29'), false);
});

test('biểu mẫu mục tiêu: báo đúng ô sai; sửa mục tiêu giữ các lần đã ghi và không đổi loại tiền khi đã có lần gửi', () => {
  assert.equal(goalError({ name: '', target: 100 }), 'name');
  assert.equal(goalError({ name: 'Để dành', target: null }), 'target');
  assert.equal(goalError({ name: 'Để dành', target: -1 }), 'target');
  assert.equal(goalError({ name: 'Để dành', target: MAX_GOAL * 10 }), 'target');
  assert.equal(goalError({ name: 'Để dành', target: 0.5 }), '');
  const made = saveGoal(null, { name: 'Nuôi con học', target: 50000, currency: 'PHP' });
  assert.deepEqual(made, { name: 'Nuôi con học', target: 50000, currency: 'PHP', sends: [] });
  assert.equal(saveGoal(made, { name: 'Nuôi con học', target: 60000, currency: 'IDR' }).currency, 'IDR', 'Chưa ghi lần nào thì đổi loại tiền được');
  const withOne = addSend(made, { id: 'x', date: '2026-12-01', amount: 5000 });
  const edited = saveGoal(withOne, { name: 'Học phí của con', target: 80000, currency: 'IDR' });
  assert.deepEqual(edited, { name: 'Học phí của con', target: 80000, currency: 'PHP', sends: [{ id: 'x', date: '2026-12-01', amount: 5000 }] });
  assert.equal(saveGoal(withOne, { name: '', target: 1, currency: 'PHP' }), null);
});

test('một lần gửi: ngày không có thật, ngày tương lai (theo ngày ở Macao), số âm, số 0, số quá lớn, sổ đầy', () => {
  const g = goalOf([]);
  assert.equal(sendError(g, { date: '2026-12-30', amount: 100 }, TODAY), '', 'Hôm nay thì được');
  assert.equal(sendError(g, { date: '2026-12-31', amount: 100 }, TODAY), 'future');
  assert.equal(sendError(g, { date: '2026-02-30', amount: 100 }, TODAY), 'date');
  assert.equal(sendError(g, { date: '', amount: 100 }, TODAY), 'date');
  assert.equal(sendError(g, { date: '1999-05-05', amount: 100 }, TODAY), 'date');
  for (const amount of [0, -1, null, NaN, '100']) assert.equal(sendError(g, { date: TODAY, amount }, TODAY), 'amount', String(amount));
  assert.equal(sendError(g, { date: TODAY, amount: MAX_GOAL + 1 }, TODAY), 'tooLarge');
  const full = goalOf(Array.from({ length: MAX_SENDS }, () => ['2026-01-01', 1]));
  assert.equal(full.sends.length, MAX_SENDS);
  assert.equal(sendError(full, { date: TODAY, amount: 1 }, TODAY), 'full');
});

test('chưa ghi lần nào: 0%, không trung bình, không đoán, không gợi ý', () => {
  const s = goalStats(goalOf([]), TODAY);
  assert.deepEqual(s, { sent: 0, left: 400000000, percent: 0, isDone: false, months: 0, average: 0, monthsLeft: null, hint: null, thisMonth: { total: 0, count: 0, last: null } });
});

test('mới có một tháng dữ liệu (dù gửi nhiều lần): có tiến độ và trung bình nhưng KHÔNG đoán số tháng còn lại', () => {
  const s = goalStats(goalOf([['2026-12-05', 17000000], ['2026-12-20', 3000000]]), TODAY);
  assert.equal(s.sent, 20000000);
  assert.equal(s.percent, 5);
  assert.equal(s.months, 1);
  assert.equal(s.average, 20000000);
  assert.equal(s.monthsLeft, null);
  assert.equal(s.hint, null);
  assert.deepEqual(s.thisMonth, { total: 20000000, count: 2, last: '2026-12-20' });
});

test('như ảnh mẫu: 11 tháng, 186 triệu trên 400 triệu, 46%, trung bình 16,9 triệu, còn khoảng 13 tháng, gợi ý gửi thêm tính thật', () => {
  const g = goalOf(eleven());
  const s = goalStats(g, TODAY);
  assert.equal(s.sent, 186000000);
  assert.equal(s.left, 214000000);
  assert.equal(s.percent, 46);
  assert.equal(s.months, 11);
  assert.ok(Math.abs(s.average - 186000000 / 11) < 1e-6);
  assert.equal(s.monthsLeft, Math.ceil(214000000 / (186000000 / 11)));
  assert.equal(s.monthsLeft, 13);
  assert.deepEqual(s.thisMonth, { total: 17000000, count: 1, last: '2026-12-05' });
  // Lời gợi ý phải đúng với chính phép tính: gửi thêm X thì số tháng còn lại giảm đúng N.
  assert.ok(s.hint && s.hint.extra > 0 && s.hint.sooner >= 1);
  assert.equal(Math.ceil(s.left / (s.average + s.hint.extra)), s.monthsLeft - s.hint.sooner);
  assert.deepEqual(s.hint, { extra: 1000000, sooner: 1 });
  // Số gợi ý là số tròn và là số tròn nhỏ nhất có tác dụng: số tròn liền trước không bớt được tháng nào.
  assert.equal(Math.ceil(s.left / (s.average + 500000)), s.monthsLeft);
});

test('tháng đã qua mà không gửi vẫn tính vào trung bình; tháng này chưa hết thì chưa tính là tháng trống', () => {
  // Gửi tháng 1 và tháng 3, rồi thôi. Hôm nay là 30/12: các tháng 4 tới 11 trống đều tính, tháng 12 chưa hết nên chưa tính.
  const stale = goalStats(goalOf([['2026-01-10', 10000000], ['2026-03-10', 12000000]]), TODAY);
  assert.equal(stale.months, 2);
  assert.equal(stale.average, 22000000 / 11);
  assert.equal(stale.monthsLeft, Math.ceil(378000000 / 2000000));
  // Gửi tháng 11 và tháng 12: hai tháng, trung bình chia cho 2.
  const fresh = goalStats(goalOf([['2026-11-10', 10000000], ['2026-12-10', 12000000]]), TODAY);
  assert.equal(fresh.average, 11000000);
  // Sang ngày 01/01, chưa gửi gì trong tháng 1: tháng 1 chưa tính, kết quả không đổi.
  assert.equal(goalStats(goalOf([['2026-11-10', 10000000], ['2026-12-10', 12000000]]), '2027-01-01').average, 11000000);
  assert.deepEqual(goalStats(goalOf([['2026-11-10', 10000000], ['2026-12-10', 12000000]]), '2027-01-01').thisMonth, { total: 0, count: 0, last: null });
});

test('tiến độ: chưa đủ thì không bao giờ ghi 100%; đủ hoặc vượt thì 100%, tới đích, không còn đoán hay gợi ý', () => {
  const near = goalStats(goalOf([['2026-10-01', 200000000], ['2026-11-01', 199999999]]), TODAY);
  assert.deepEqual([near.percent, near.isDone, near.left, near.monthsLeft], [99, false, 1, 1]);
  assert.equal(near.hint, null, 'Còn một tháng thì không còn gì để rút ngắn');
  const exact = goalStats(goalOf([['2026-10-01', 200000000], ['2026-11-01', 200000000]]), TODAY);
  assert.deepEqual([exact.percent, exact.isDone, exact.left, exact.monthsLeft, exact.hint], [100, true, 0, null, null]);
  const over = goalStats(goalOf([['2026-10-01', 300000000], ['2026-11-01', 200000000]]), TODAY);
  assert.deepEqual([over.sent, over.percent, over.isDone, over.left], [500000000, 100, true, 0]);
  const tiny = goalStats(goalOf([['2026-10-01', 1], ['2026-11-01', 1]]), TODAY);
  assert.equal(tiny.percent, 0);
  assert.equal(tiny.monthsLeft, 399999998, 'Số tháng rất lớn vẫn là số thật, không lỗi');
});

test('ghi thêm một lần thì tiến độ đổi; xóa lần đó thì về như cũ; số lẻ không bị cộng lệch', () => {
  const g = goalOf([['2026-11-05', 0.1], ['2026-12-05', 0.2]], { target: 1, currency: 'MOP' });
  assert.equal(goalStats(g, TODAY).sent, 0.3);
  const more = addSend(g, { id: 'new', date: '2026-12-29', amount: 0.7 });
  assert.deepEqual([goalStats(more, TODAY).sent, goalStats(more, TODAY).isDone], [1, true]);
  assert.deepEqual(dropSend(more, 'new'), g);
  assert.equal(addSend(g, { id: 'old', date: '2026-01-01', amount: 5 }).sends[0].id, 'old', 'Lần ghi bù cho ngày cũ được xếp về đúng chỗ');
});

test('gợi ý gửi thêm: không có khi thiếu số liệu; số gợi ý không bao giờ lớn hơn mức đang gửi', () => {
  assert.equal(fasterHint(0, 100, 5), null);
  assert.equal(fasterHint(100, 0, 5), null);
  assert.equal(fasterHint(100, 100, 1), null);
  for (const [left, average] of [[214000000, 16909090.9], [5000, 700], [90000, 1234.5], [3, 1.5], [1e11, 2.5e6], [250, 100]]) {
    const months = Math.max(1, Math.ceil(left / average));
    const hint = fasterHint(left, average, months);
    if (!hint) { // không có gợi ý nghĩa là không số tròn nào tới mức đang gửi bớt được một tháng
      const nice = [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7].flatMap((e) => [1, 2, 5].map((k) => k * 10 ** e)).filter((x) => x >= average * 0.03 && x <= average);
      assert.ok(nice.every((x) => Math.max(1, Math.ceil(left / (average + x))) >= months), `${left}/${average}`);
      continue;
    }
    assert.ok(hint.extra <= average, `${left}/${average}: gợi ý ${hint.extra}`);
    assert.equal(Math.max(1, Math.ceil(left / (average + hint.extra))), months - hint.sooner);
    assert.match(String(hint.extra / 10 ** Math.floor(Math.log10(hint.extra))).slice(0, 4), /^(1|2|5|10)(\.0*)?$/, `Số gợi ý phải tròn: ${hint.extra}`);
  }
});

test('trang Mục tiêu không so phí, không tỷ giá, không dẫn tới nơi chuyển tiền; có lời nói rõ ở cả năm ngôn ngữ', () => {
  for (const file of ['js/pages/muc-tieu.js', 'js/core/muc-tieu.js', 'js/ui/muc-tieu.js']) {
    const code = read(file).replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(code, /so-gui-tien|ty-gia|services\/rates|compareRemit|https?:\/\/|fetch\(/, `${file} không được dẫn tới so phí, tỷ giá hay gọi mạng`);
  }
  for (const name of ['vi', 'zh-CN', 'en', 'id', 'tl']) {
    const text = read(`js/i18n/${name}.js`);
    assert.ok(text.includes("'mt.about'") && text.includes("'mt.onlyHere'") && text.includes("'mm.onlyHere'"), name);
  }
  const vi = read('js/i18n/vi.js');
  assert.match(vi, /'mt\.about': '.*sổ ghi của riêng bạn.*không giữ tiền, không chuyển tiền và không khuyên đầu tư/);
  assert.match(vi, /'mt\.onlyHere': '.*trên máy này.*Đổi máy hoặc xóa lịch sử duyệt web là mất/);
});
