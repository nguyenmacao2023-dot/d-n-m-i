// Macao của tôi: đếm ngày tới hạn giấy tờ và kỳ lương theo ngày ở Macao, gộp và xếp "Việc sắp tới", tổng giờ của tháng, và các trường hợp thiếu dữ liệu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanPayDay, nextPayday, paperTile, upcoming, workMonth, isNewHere } from '../js/core/macao-cua-toi.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const TODAY = '2026-12-30';
const paper = (kind, date, id = `${kind}-${date}`) => ({ id, kind, date, name: '' });
const HOLIDAYS = [{ id: 'new-year', date: '2027-01-01', name: 'Tết Dương lịch' }, { id: 'tet', date: '2027-02-06', name: 'Tết Nguyên đán' }, { id: 'tet', date: '2027-02-07', name: 'Tết Nguyên đán' }, { id: 'tet', date: '2027-02-08', name: 'Tết Nguyên đán' }, { id: 'thanh-minh', date: '2027-04-05', name: 'Thanh minh' }, { id: 'lao-dong', date: '2027-05-01', name: 'Quốc tế Lao động' }];

test('ngày lương: chỉ nhận số nguyên 1 đến 31', () => {
  for (const [v, want] of [['5', 5], [' 31 ', 31], [1, 1], ['05', 5], ['', null], ['0', null], ['32', null], ['-5', null], ['5.5', null], ['năm', null], [null, null], [undefined, null], ['1e1', null]]) assert.equal(cleanPayDay(v), want, JSON.stringify(v));
});

test('kỳ lương kế tiếp: hôm nay cũng tính; qua rồi thì sang tháng sau, qua cả năm; tháng thiếu ngày thì lấy ngày cuối tháng', () => {
  assert.equal(nextPayday('5', TODAY), '2027-01-05');
  assert.equal(nextPayday('30', TODAY), '2026-12-30', 'Đúng hôm nay: còn 0 ngày');
  assert.equal(nextPayday('31', TODAY), '2026-12-31');
  assert.equal(nextPayday('29', TODAY), '2027-01-29');
  assert.equal(nextPayday('31', '2027-02-01'), '2027-02-28');
  assert.equal(nextPayday('31', '2028-02-01'), '2028-02-29', 'Năm nhuận');
  assert.equal(nextPayday('30', '2027-02-28'), '2027-02-28', 'Ngày 28/02 là ngày cuối tháng nên cũng là kỳ lương');
  assert.equal(nextPayday('31', '2027-04-30'), '2027-04-30');
  assert.equal(nextPayday('31', '2027-05-01'), '2027-05-31');
  assert.equal(nextPayday('', TODAY), null);
  assert.equal(nextPayday('40', TODAY), null);
});

test('ô thẻ lao động, hợp đồng: lấy hạn gần nhất còn hiệu lực; hết cả thì báo quá hạn theo cái mới hết; chưa ghi thì null', () => {
  const papers = [paper('the-lao-dong', '2027-02-14'), paper('the-lao-dong', '2025-02-14'), paper('hop-dong-lam', '2027-07-30'), paper('ho-chieu', '2027-01-02')];
  assert.deepEqual(paperTile(papers, 'the-lao-dong', TODAY), { date: '2027-02-14', days: 46, isPast: false });
  assert.deepEqual(paperTile(papers, 'hop-dong-lam', TODAY), { date: '2027-07-30', days: 212, isPast: false });
  assert.equal(paperTile(papers, 'bang-lai', TODAY), null);
  assert.equal(paperTile([], 'the-lao-dong', TODAY), null);
  assert.deepEqual(paperTile([paper('the-lao-dong', TODAY)], 'the-lao-dong', TODAY), { date: TODAY, days: 0, isPast: false }, 'Hết hạn hôm nay chưa phải quá hạn');
  assert.deepEqual(paperTile([paper('the-lao-dong', '2026-12-20'), paper('the-lao-dong', '2026-11-01')], 'the-lao-dong', TODAY), { date: '2026-12-20', days: 10, isPast: true });
});

test('việc sắp tới: gộp giấy tờ, kỳ lương, ngày lễ; gần nhất lên trước; tối đa 5 mốc; lễ nhiều ngày chỉ tính một mốc, tối đa 2 ngày lễ', () => {
  const papers = [paper('the-lao-dong', '2027-01-15'), paper('hop-dong-nha', '2027-01-05'), paper('ho-chieu', '2029-06-01')];
  const list = upcoming({ papers, payday: '2027-01-05', holidays: HOLIDAYS }, TODAY);
  assert.deepEqual(list.map((e) => [e.type, e.date, e.days]), [['holiday', '2027-01-01', 2], ['paper', '2027-01-05', 6], ['pay', '2027-01-05', 6], ['paper', '2027-01-15', 16], ['holiday', '2027-02-06', 38]]);
  assert.equal(list[1].paper.kind, 'hop-dong-nha', 'Cùng ngày thì giấy tờ đứng trước kỳ lương');
  assert.equal(list[0].name, 'Tết Dương lịch');
  assert.ok(list.every((e) => e.isPast === false));
  assert.equal(upcoming({ papers, payday: '2027-01-05', holidays: HOLIDAYS }, TODAY, { limit: 3 }).length, 3);
  // Không có giấy tờ, không có ngày lương: chỉ còn 2 ngày lễ gần nhất, khác tên nhau.
  assert.deepEqual(upcoming({ holidays: HOLIDAYS }, TODAY).map((e) => e.date), ['2027-01-01', '2027-02-06']);
  // Ngày lễ đã qua hoặc xa hơn 120 ngày thì không lấy.
  assert.deepEqual(upcoming({ holidays: HOLIDAYS }, '2027-02-07').map((e) => e.date), ['2027-02-07', '2027-04-05'], 'Đang giữa kỳ nghỉ Tết thì hôm nay vẫn là ngày lễ');
  assert.deepEqual(upcoming({ holidays: [{ id: 'xa', date: '2027-06-01', name: 'Xa' }] }, TODAY), []);
  assert.deepEqual(upcoming({}, TODAY), []);
});

test('việc sắp tới: giấy tờ đã quá hạn đứng đầu và được đánh dấu; mốc đúng hôm nay còn 0 ngày', () => {
  const list = upcoming({ papers: [paper('the-lao-dong', '2026-12-20'), paper('luu-tru', TODAY)], payday: TODAY, holidays: [] }, TODAY);
  assert.deepEqual(list.map((e) => [e.type, e.date, e.days, e.isPast]), [['paper', '2026-12-20', 10, true], ['paper', TODAY, 0, false], ['pay', TODAY, 0, false]]);
});

test('ngày tính theo lịch Macao: 23:30 ở Macao vẫn là hôm nay, 00:10 đã là hôm sau, dù giờ quốc tế còn là hôm trước', () => {
  const macaoDay = (iso) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Macau' }); // cùng cách với macaoToday() trong js/core/format.js
  assert.match(read('js/core/format.js'), /macaoToday = \(\) => new Date\(\)\.toLocaleDateString\('en-CA', \{ timeZone: 'Asia\/Macau' \}\)/);
  const late = macaoDay('2026-12-30T15:30:00Z');  // 23:30 ngày 30 ở Macao
  const early = macaoDay('2026-12-30T16:10:00Z'); // 00:10 ngày 31 ở Macao
  assert.deepEqual([late, early], ['2026-12-30', '2026-12-31']);
  const papers = [paper('the-lao-dong', '2026-12-31')];
  assert.deepEqual([paperTile(papers, 'the-lao-dong', late).days, paperTile(papers, 'the-lao-dong', early).days], [1, 0]);
  assert.deepEqual([nextPayday('30', late), nextPayday('30', early)], ['2026-12-30', '2027-01-30']);
  // Trang đọc ngày bằng macaoToday(), không dùng giờ của máy.
  const page = read('js/pages/macao-cua-toi.js');
  assert.match(page, /const today = macaoToday\(\);/);
  assert.doesNotMatch(page, /new Date\(|Date\.now\(/);
});

test('tháng này từ Lịch ca: tổng giờ, giờ tăng ca, lương tạm tính; chưa nhập lương thì không có số lương; tháng trống thì báo chưa ghi', () => {
  const days = { '2026-12-01': { k: 'ngay', h: 8, ot: 0 }, '2026-12-02': { k: 'dem', h: 8, ot: 2 }, '2026-12-03': { k: 'nghi', h: 0, ot: 0 }, '2026-12-04': { k: 'gio', h: 6.5, ot: 1.5 }, '2026-11-30': { k: 'ngay', h: 8, ot: 4 } };
  const m = workMonth(days, { per: 'giờ', rate: 50, times: 1.2, hours: 8, days: 6 }, '2026-12');
  assert.deepEqual([m.hours, m.ot, m.worked, m.hasDays], [22.5, 3.5, 3, true]);
  assert.equal(m.pay.total, 22.5 * 50 + 3.5 * 50 * 1.2);
  assert.equal(workMonth(days, { per: 'giờ', rate: null, times: null, hours: 8, days: 6 }, '2026-12').pay, null);
  const noTimes = workMonth(days, { per: 'giờ', rate: 50, times: null, hours: 8, days: 6 }, '2026-12').pay;
  assert.deepEqual([noTimes.total, noTimes.needsRate], [1125, true], 'Chưa nhập hệ số thì không tự đoán tiền tăng ca');
  const empty = workMonth(days, { per: 'giờ', rate: 50, times: 1.2, hours: 8, days: 6 }, '2027-01');
  assert.deepEqual([empty.hours, empty.ot, empty.hasDays], [0, 0, false]);
  assert.equal(workMonth({ '2026-12-03': { k: 'nghi', h: 0, ot: 0 } }, { per: 'giờ', rate: null }, '2026-12').hasDays, true, 'Chỉ ghi ngày nghỉ cũng là đã ghi');
});

test('người hoàn toàn mới: chưa có giấy tờ, ca làm, ngày lương, mục tiêu; có một thứ là không còn mới', () => {
  assert.equal(isNewHere({}), true);
  assert.equal(isNewHere({ papers: [], days: {}, payDay: '', goal: null }), true);
  assert.equal(isNewHere({ payDay: '99' }), true, 'Ngày lương gõ hỏng coi như chưa đặt');
  assert.equal(isNewHere({ papers: [paper('ho-chieu', '2030-01-01')] }), false);
  assert.equal(isNewHere({ days: { '2026-12-01': { k: 'nghi', h: 0, ot: 0 } } }), false);
  assert.equal(isNewHere({ payDay: '5' }), false);
  assert.equal(isNewHere({ goal: { name: 'Để dành', target: 1, currency: 'MOP', sends: [] } }), false);
});

test('trang Macao của tôi không có ô nhập nào và không ghi gì xuống máy; cờ và đường dẫn đúng như đề', () => {
  const page = read('js/pages/macao-cua-toi.js').replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(page, /<input|<select|<textarea|<form|writeStore|writePapers|writeGoal|saveBook/);
  const config = read('js/core/config.js');
  assert.match(config, /mucTieu: true, macaoCuaToi: true[ ,]/);
  const main = read('js/main.js');
  assert.match(main, /if \(hasFeature\('mucTieu'\)\) route\('\/muc-tieu'/);
  assert.match(main, /if \(hasFeature\('macaoCuaToi'\)\) route\('\/macao-cua-toi'/);
});
