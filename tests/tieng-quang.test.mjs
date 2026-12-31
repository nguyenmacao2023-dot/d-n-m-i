// Tiếng Quảng mỗi ngày: câu chỉ lấy từ kho của trang Câu nói, thứ tự cố định dễ trước khó sau, chuỗi ngày theo giờ Macao, hết kho thì ôn lại.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const box = new Map();
globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: (k) => box.delete(k) };
const { PHRASES } = await import('../js/data/phrases.js');
const Q = await import('../js/core/tieng-quang.js');
const { ORDER, TOTAL, PER_DAY, cleanState, lessonPhrases, todayPhrases, quizOf, answer, streakNow, isDoneToday, isReview, summary, macaoDay } = Q;
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const han = (list) => list.map((p) => p[0]);
const fresh = () => cleanState(null);
/** Học trọn buổi của một ngày, trả lời đúng hết; sai: các câu trả lời sai một lần trước khi đúng. */
const study = (state, day, missed = []) => todayPhrases(state, day).reduce((s, p) => answer(missed.includes(p[0]) ? answer(s, p[0], false, day) : s, p[0], true, day), state);
const days = (from, n) => Array.from({ length: n }, (_, i) => new Date(Date.parse(from) + i * 86400000).toISOString().slice(0, 10));

test('kho: mọi câu là đúng dòng của js/data/phrases.js, không thêm không bớt, không viết chữ Hán nào mới', () => {
  const kho = PHRASES.flatMap((g) => g.list);
  assert.equal(TOTAL, kho.length);
  assert.equal(TOTAL, 91, 'Kho đổi số câu: sửa con số trong báo cáo và bài thử này');
  assert.deepEqual([...han(ORDER)].sort(), [...han(kho)].sort());
  assert.ok(ORDER.every((p) => kho.includes(p)), 'Phải dùng lại chính dòng của kho');
  for (const file of ['js/core/tieng-quang.js', 'js/pages/tieng-quang.js']) assert.doesNotMatch(read(file), /\p{Script=Han}/u, `${file} không được chứa chữ Hán`);
  for (const name of ['vi', 'zh-CN', 'en', 'id', 'tl']) {
    const text = read(`js/i18n/${name}.js`);
    const block = text.slice(text.indexOf("'tq.title'"), text.indexOf('export const terms'));
    assert.ok(block.split('\n').filter((l) => l.includes("'tq.")).length >= 20, name);
    // Chỉ xét các dòng tq.*: sau khối tq còn khối của trang khác (sổ lãnh sự có tên giấy tờ bằng chữ Hán).
    if (name !== 'zh-CN') assert.doesNotMatch(block.split('\n').filter((l) => l.includes("'tq.")).join('\n'), /\p{Script=Han}/u, `${name}: khối tq không được có chữ Hán`);
  }
});

test('thứ tự dễ trước khó sau: số âm tiết không giảm theo bậc, trong một bậc giữ thứ tự kho; ngày đầu là ba câu chào', () => {
  const syl = (p) => p[1].split(/[\s,]+/).filter(Boolean).length;
  const band = (p) => (syl(p) <= 2 ? 1 : syl(p) <= 4 ? 2 : syl(p) <= 6 ? 3 : 4);
  const kho = PHRASES.flatMap((g) => g.list);
  for (let i = 1; i < TOTAL; i += 1) {
    assert.ok(band(ORDER[i - 1]) <= band(ORDER[i]), `${ORDER[i][0]} đứng sai bậc`);
    if (band(ORDER[i - 1]) === band(ORDER[i])) assert.ok(kho.indexOf(ORDER[i - 1]) < kho.indexOf(ORDER[i]), `${ORDER[i][0]} đảo thứ tự kho`);
  }
  assert.deepEqual(han(lessonPhrases(0)), ['你好', '早晨', '唔該']);
  assert.deepEqual(han(lessonPhrases(1)), han(ORDER.slice(3, 6)));
  assert.ok(syl(ORDER.at(-1)) >= 7);
});

test('30 buổi đầu phủ 90 câu không lặp; buổi 31 có câu mới cuối cùng và hai câu ôn; từ buổi 32 là ôn lại', () => {
  const seen = new Set();
  for (let d = 0; d < 30; d += 1) { const l = lessonPhrases(d); assert.equal(l.length, PER_DAY); han(l).forEach((x) => { assert.ok(!seen.has(x), x); seen.add(x); }); assert.equal(isReview(d), false); }
  assert.equal(seen.size, 90);
  assert.deepEqual(han(lessonPhrases(30)), [ORDER[90][0], ORDER[0][0], ORDER[1][0]]);
  assert.equal(isReview(30), false);
  assert.equal(isReview(31), true);
  assert.deepEqual(han(lessonPhrases(31)), han(ORDER.slice(2, 5)), 'Vòng ôn đi tiếp, không lặp lại ba câu đầu');
  assert.deepEqual(han(lessonPhrases(32)), han(ORDER.slice(5, 8)));
  // Câu từng sai được ôn trước, theo thứ tự học; không lặp trong một buổi.
  const wrong = [ORDER[40][0], ORDER[7][0]];
  assert.deepEqual(han(lessonPhrases(31, wrong)), [ORDER[7][0], ORDER[40][0], ORDER[2][0]]);
  assert.deepEqual(han(lessonPhrases(30, [ORDER[90][0], ORDER[7][0]])), [ORDER[90][0], ORDER[7][0], ORDER[0][0]]);
  for (let d = 0; d < 400; d += 1) { const l = han(lessonPhrases(d, wrong)); assert.equal(new Set(l).size, PER_DAY, `buổi ${d}`); }
});

test('câu hỏi nhanh: hai lựa chọn khác nhau, đúng một cái đúng, cái sai là nghĩa của một câu khác trong kho; không đổi khi hỏi lại', () => {
  let left = 0;
  for (const m of [2, 3, 4]) {
    for (let d = 0; d < 40; d += 1) {
      for (const p of lessonPhrases(d)) {
        const q = quizOf(p, d, m);
        assert.equal(q.length, 2);
        assert.equal(q.filter((o) => o.right).length, 1);
        assert.equal(q.find((o) => o.right).text, p[m]);
        const other = q.find((o) => !o.right).text;
        assert.notEqual(other, p[m]);
        assert.ok(ORDER.some((x) => x !== p && x[m] === other), `"${other}" không phải nghĩa trong kho`);
        assert.deepEqual(quizOf(p, d, m), q);
        if (q[0].right) left += 1;
      }
    }
  }
  assert.ok(left > 100 && left < 260, `Đáp án đúng phải nằm cả hai bên: ${left}/360 bên trái`);
});

test('ngày tính theo giờ Macao: 15:59 UTC còn là hôm nay, 16:00 UTC đã sang ngày mới', () => {
  assert.equal(macaoDay(Date.parse('2026-12-30T15:59:59Z')), '2026-12-30');
  assert.equal(macaoDay(Date.parse('2026-12-30T16:00:00Z')), '2026-12-31');
  assert.equal(macaoDay(Date.parse('2026-12-31T16:00:00Z')), '2027-01-01');
});

test('một buổi: sai thì được thử lại, không phạt; đúng đủ ba câu mới tính xong ngày', () => {
  const day = '2026-12-30';
  let s = fresh();
  assert.deepEqual(summary(s, day), { streak: 0, known: 0, done: 0, total: 91 });
  s = answer(s, '你好', false, day);
  assert.deepEqual([s.known.length, s.wrong, s.lessons, isDoneToday(s, day)], [0, ['你好'], 0, false]);
  s = answer(s, '你好', true, day);
  assert.deepEqual([s.known, s.wrong, summary(s, day).done], [['你好'], ['你好'], 1], 'Sai rồi mới đúng: tính là đã thuộc, nhưng còn nằm trong danh sách ôn');
  assert.deepEqual(han(todayPhrases(s, day)), ['你好', '早晨', '唔該'], 'Sai giữa buổi không làm đổi ba câu của buổi');
  assert.equal(answer(s, '多謝', true, day), s, 'Câu không thuộc buổi hôm nay thì bỏ qua');
  s = answer(s, '早晨', true, day);
  assert.equal(isDoneToday(s, day), false);
  s = answer(s, '唔該', true, day);
  assert.deepEqual([s.lessons, s.last, s.streak, s.known.length, isDoneToday(s, day)], [1, day, 1, 3, true]);
  assert.deepEqual(summary(s, day), { streak: 1, known: 3, done: 3, total: 91 });
  // Xong rồi thì trong ngày không học thêm buổi nữa, mở lại vẫn thấy ba câu vừa học.
  assert.equal(answer(s, '多謝', true, day), s);
  assert.deepEqual(han(todayPhrases(s, day)), ['你好', '早晨', '唔該']);
  assert.deepEqual(han(todayPhrases(s, '2026-12-31')), han(ORDER.slice(3, 6)), 'Hôm sau là ba câu kế');
});

test('chuỗi ngày: học liền thì tăng; bỏ một ngày thì về 0 nhưng câu đã thuộc còn nguyên và học tiếp câu kế', () => {
  let s = fresh();
  for (const day of days('2026-12-28', 4)) s = study(s, day);
  assert.deepEqual([s.streak, s.lessons, s.known.length, streakNow(s, '2026-12-31')], [4, 4, 12, 4]);
  assert.equal(streakNow(s, '2027-01-01'), 4, 'Hôm sau chưa học: chuỗi còn, vì ngày chưa hết');
  assert.equal(streakNow(s, '2027-01-02'), 0, 'Bỏ trọn một ngày: chuỗi về 0');
  assert.deepEqual(summary(s, '2027-01-02'), { streak: 0, known: 12, done: 0, total: 91 });
  assert.deepEqual(han(todayPhrases(s, '2027-01-05')), han(ORDER.slice(12, 15)), 'Nghỉ mấy hôm vẫn học tiếp câu kế, không nhảy câu');
  s = study(s, '2027-01-05');
  assert.deepEqual([s.streak, s.lessons, s.known.length], [1, 5, 15]);
  s = study(s, '2027-01-06');
  assert.equal(s.streak, 2);
  // Học dở hôm trước rồi bỏ: buổi dở không tính, câu đã đúng vẫn thuộc, hôm sau học lại cả buổi đó.
  let half = answer(fresh(), '你好', true, '2026-12-30');
  assert.deepEqual([summary(half, '2026-12-31').done, half.known, han(todayPhrases(half, '2026-12-31'))], [0, ['你好'], ['你好', '早晨', '唔該']]);
  half = study(half, '2026-12-31');
  assert.deepEqual([half.lessons, half.streak, half.known.length], [1, 1, 3]);
});

test('hết kho: 31 ngày học hết 91 câu, sau đó ôn lại; câu từng sai lên trước và ra khỏi danh sách khi trả lời đúng ngay', () => {
  const all = days('2027-01-01', 34);
  let s = fresh();
  const missed = [ORDER[50][0], ORDER[20][0]];
  for (const day of all.slice(0, 31)) s = study(s, day, missed);
  assert.deepEqual([s.lessons, s.known.length, s.streak, s.wrong], [31, 91, 31, [ORDER[20][0], ORDER[50][0]]]);
  assert.equal(isReview(s.lessons), true);
  assert.deepEqual(han(todayPhrases(s, all[31])), [ORDER[20][0], ORDER[50][0], ORDER[2][0]], 'Buổi ôn đầu: hai câu từng sai, rồi tới vòng ôn');
  s = answer(s, ORDER[20][0], true, all[31]);
  assert.deepEqual(s.wrong, [ORDER[50][0]], 'Đúng ngay lần đầu thì khỏi ôn nữa');
  s = answer(answer(s, ORDER[50][0], false, all[31]), ORDER[50][0], true, all[31]);
  assert.deepEqual(s.wrong, [ORDER[50][0]], 'Lại sai thì còn phải ôn');
  s = answer(s, ORDER[2][0], true, all[31]);
  assert.deepEqual([s.lessons, s.known.length, s.streak], [32, 91, 32], 'Ôn lại không làm tăng số câu đã thuộc quá số câu của kho');
  assert.deepEqual(han(todayPhrases(s, all[32])), [ORDER[50][0], ORDER[5][0], ORDER[6][0]]);
});

test('dữ liệu hỏng trên máy thì coi như mới bắt đầu, không làm trang hỏng', () => {
  for (const bad of [null, 5, 'x', [], { lessons: -3, known: 'a', wrong: [1, null, '你好', 'không có'], last: 'hôm qua', streak: 2.5, today: { day: '2026-12-30', lesson: 'x', list: ['你好'], done: ['早晨', 'lạ'] } }]) {
    const s = cleanState(bad);
    assert.ok(s.lessons >= 0 && Number.isInteger(s.streak) && Array.isArray(s.known) && s.last === '');
    assert.equal(todayPhrases(s, '2026-12-30').length, PER_DAY);
  }
  assert.deepEqual(cleanState({ wrong: [1, null, '你好', 'không có'] }).wrong, ['你好']);
  // Ghi xuống máy rồi đọc lại.
  box.clear();
  const day = macaoDay();
  for (const x of ['你好', '早晨', '唔該']) assert.ok(Q.saveAnswer(x, true, day));
  assert.deepEqual([Q.readQuang().lessons, Q.readQuang().last, JSON.parse(box.get('ctm17:tieng-quang')).known.length], [1, day, 3]);
});

test('lối vào và công tắc: route, cờ, ô ở Đời sống và Tất cả chức năng, dòng ở trang Câu nói; không có phần nhận giọng nói', () => {
  assert.match(read('js/core/config.js'), /const LIVE_READY = \{[^}]*quangMoiNgay: true[ ,]/);
  assert.match(read('js/main.js'), /if \(hasFeature\('quangMoiNgay'\)\) route\('\/tieng-quang-moi-ngay'/);
  const fn = read('js/pages/functions.js');
  assert.ok(fn.includes("['#/tieng-quang-moi-ngay', 'm-star', 'tq.short', 'y', 'quangMoiNgay']") && fn.includes("hasFeature('quangMoiNgay') && tile({ href: '#/tieng-quang-moi-ngay' }"));
  assert.match(read('js/pages/phrases.js'), /hasFeature\('quangMoiNgay'\) && html`<a class="tq-line" href="#\/tieng-quang-moi-ngay">/);
  assert.doesNotMatch(read('js/pages/tieng-quang.js'), /SpeechRecognition|getUserMedia|raw\(/);
  // Nghĩa trên thẻ câu chỉ được vẽ khi đã trả lời đúng; trước đó là dòng giữ chỗ.
  assert.match(read('js/pages/tieng-quang.js'), /\$\{solved \? html`<p class="nh-mean" data-mean>\$\{p\[MEANING\]\}<\/p>` : html`<p class="nh-mean tq-hidden" data-mean-hidden>\$\{t\('tq\.hidden'\)\}<\/p>`\}/);
});
