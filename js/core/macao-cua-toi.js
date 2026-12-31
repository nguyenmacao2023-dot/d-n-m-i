// Macao của tôi (#/macao-cua-toi): gom những gì người dùng ĐÃ ghi trên máy (hạn giấy tờ, lịch ca, ngày lương, mục tiêu) thành một màn hình.
// Chỉ tính toán: không đọc ghi dữ liệu, không chứa chữ hiển thị. Mọi ngày là ngày ở Macao dạng 2027-01-15.
import { daysLeft } from './papers.js';
import { monthTotals, estimatePay } from './ca.js';

/** Ngày nhận lương hằng tháng người dùng gõ ở trang Lịch ca: số nguyên 1 đến 31, còn lại là chưa đặt (null). */
export function cleanPayDay(v) {
  const text = String(v ?? '').trim();
  const n = Number(text);
  return /^\d{1,2}$/.test(text) && n >= 1 && n <= 31 ? n : null;
}
const two = (n) => String(n).padStart(2, '0');
const monthLength = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
/** Kỳ lương kế tiếp, tính cả hôm nay. Tháng không có ngày đó (31 trong tháng 2) thì lấy ngày cuối tháng. Chưa đặt ngày lương thì null. */
export function nextPayday(payDay, today) {
  const day = cleanPayDay(payDay);
  if (!day) return null;
  let [y, m] = today.split('-').map(Number);
  const dateIn = () => `${y}-${two(m)}-${two(Math.min(day, monthLength(y, m)))}`;
  if (dateIn() < today) { m += 1; if (m > 12) { m = 1; y += 1; } }
  return dateIn();
}

/** Ô số của một loại giấy tờ: hạn gần nhất còn hiệu lực; không còn cái nào thì lấy cái vừa hết hạn gần đây nhất (isPast). Chưa ghi loại đó thì null. */
export function paperTile(papers, kind, today) {
  const mine = papers.filter((p) => p.kind === kind).sort((a, b) => (a.date < b.date ? -1 : 1));
  const p = mine.find((x) => x.date >= today) ?? mine.at(-1);
  if (!p) return null;
  const days = daysLeft(p.date, today);
  return { date: p.date, days: Math.abs(days), isPast: days < 0 };
}

const ORDER = { paper: 0, pay: 1, holiday: 2 };
/** "Việc sắp tới": gộp hạn giấy tờ, kỳ lương và ngày nghỉ lễ, gần nhất lên trước, tối đa `limit` mốc.
    Giấy tờ đã quá hạn vẫn đứng đầu (isPast) vì đó là việc phải lo ngay. Ngày lễ chỉ lấy `maxHolidays` ngày gần nhất trong `horizon` ngày tới, lễ kéo nhiều ngày thì tính một mốc.
    papers: [{ id, kind, date, name }]. payday: ngày kỳ lương kế tiếp hoặc null. holidays: [{ id, date, name }] đã xếp theo ngày.
    @returns {{ type: 'paper'|'pay'|'holiday', date: string, days: number, isPast?: boolean, paper?: object, name?: string }[]} */
export function upcoming({ papers = [], payday = null, holidays = [] }, today, { limit = 5, maxHolidays = 2, horizon = 120 } = {}) {
  const list = papers.map((p) => ({ type: 'paper', date: p.date, paper: p }));
  if (payday) list.push({ type: 'pay', date: payday });
  const seen = new Set();
  for (const h of holidays) {
    if (h.date < today || daysLeft(h.date, today) > horizon || seen.has(h.id)) continue;
    if (seen.size >= maxHolidays) break;
    seen.add(h.id);
    list.push({ type: 'holiday', date: h.date, name: h.name });
  }
  return list.map((x) => { const n = daysLeft(x.date, today); return { ...x, days: Math.abs(n), isPast: n < 0 }; })
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : ORDER[a.type] - ORDER[b.type]))
    .slice(0, limit);
}

/** "Tháng này" từ Lịch ca: tổng giờ, giờ tăng ca và lương tạm tính (null khi chưa nhập lương). hasDays: tháng này đã ghi ít nhất một ngày.
    pay: { per, rate, times, hours, days } là các số đã đọc từ ô lương của trang Lịch ca. */
export function workMonth(days, pay, ym) {
  const totals = monthTotals(days, ym);
  return { hours: totals.hours, ot: totals.ot, worked: totals.worked, hasDays: totals.worked + totals.off > 0, pay: estimatePay(pay, totals) };
}

/** Người hoàn toàn mới: chưa ghi giấy tờ, ca làm, ngày lương hay mục tiêu nào. */
export const isNewHere = ({ papers = [], days = {}, payDay = null, goal = null }) => !papers.length && !Object.keys(days).length && !cleanPayDay(payDay) && !goal;
