// Lịch ca và sổ công: tính tổng giờ của một tháng và lương tạm tính. Chỉ tính toán, không đọc ghi dữ liệu, không chứa chữ hiển thị.
// Không có số nào của luật ở đây: giờ một ca, lương và hệ số tăng ca đều do người dùng tự nhập theo hợp đồng của mình.
import { convertPay } from './pay.js';

export const SHIFTS = ['ngay', 'dem', 'nghi', 'gio']; // ca ngày, ca đêm, nghỉ, tự nhập giờ
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const hoursIn = (n, max = 24) => (Number.isFinite(n) && n > 0 ? Math.min(Math.round(n * 100) / 100, max) : 0);

/** Một ngày đã ghi: { k: loại ca, h: giờ thường, ot: giờ tăng ca }. Dữ liệu hỏng thì trả null. Ngày nghỉ không có giờ. */
export function cleanDay(v) {
  if (!v || !SHIFTS.includes(v.k)) return null;
  if (v.k === 'nghi') return { k: 'nghi', h: 0, ot: 0 };
  const [h, ot] = [v.h ?? 0, v.ot ?? 0].map(Number);
  if (![h, ot].every((n) => Number.isFinite(n) && n >= 0 && n <= 24)) return null;
  return { k: v.k, h: hoursIn(h), ot: hoursIn(ot) };
}
/** Sổ đọc từ máy: chỉ giữ ngày viết đúng dạng và ca hợp lệ. */
export function cleanBook(days) {
  const out = {};
  for (const [iso, v] of Object.entries(days && typeof days === 'object' ? days : {})) { const d = DAY.test(iso) ? cleanDay(v) : null; if (d) out[iso] = d; }
  return out;
}

/** Tổng của một tháng (ym: 'YYYY-MM'): số ngày làm, ngày nghỉ, ca ngày, ca đêm, giờ thường, giờ tăng ca. */
export function monthTotals(days, ym) {
  const sum = { worked: 0, off: 0, day: 0, night: 0, hours: 0, ot: 0 };
  for (const [iso, d] of Object.entries(days)) {
    if (!iso.startsWith(`${ym}-`)) continue;
    if (d.k === 'nghi') { sum.off += 1; continue; }
    sum.worked += 1;
    if (d.k === 'ngay') sum.day += 1;
    if (d.k === 'dem') sum.night += 1;
    sum.hours += d.h;
    sum.ot += d.ot;
  }
  sum.hours = Math.round(sum.hours * 100) / 100;
  sum.ot = Math.round(sum.ot * 100) / 100;
  return sum;
}

/** Lương tạm tính của tháng.
    per 'giờ': giờ thường × lương giờ. per 'tháng': lấy nguyên lương tháng; lương một giờ quy ra bằng phép chia đều của trang Tính lương (giờ mỗi ngày, ngày mỗi tuần).
    Tiền tăng ca = giờ tăng ca × lương một giờ × hệ số người dùng nhập. Có giờ tăng ca mà chưa nhập hệ số thì otPay là null và needsRate bật: không tự đoán hệ số.
    @returns {{ base: number, hourly: number, otPay: number|null, total: number, needsRate: boolean }|null} null khi chưa nhập lương. */
export function estimatePay({ per, rate, times, hours = 8, days = 6 }, totals) {
  if (!(rate > 0)) return null;
  const hourly = per === 'tháng' ? convertPay({ amount: rate, per: 'tháng', hours, days })['giờ'] : rate;
  const base = per === 'tháng' ? rate : totals.hours * rate;
  const needsRate = totals.ot > 0 && !(times > 0);
  const otPay = totals.ot > 0 ? (needsRate ? null : totals.ot * hourly * times) : 0;
  const round = (n) => Math.round(n * 10) / 10;
  return { base: round(base), hourly, otPay: otPay === null ? null : round(otPay), total: round(base + (otPay ?? 0)), needsRate };
}
