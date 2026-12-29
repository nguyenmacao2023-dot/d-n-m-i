// Một tuyến xe buýt có chạy vào ngày này, giờ này không, và mấy phút một chuyến: đọc đúng dòng của ngày thường, thứ Bảy, Chủ nhật hay ngày lễ.
// Đây là giờ THEO LỊCH, không phải vị trí xe thật.
import { MACAO } from '../data/holidays.js';
import { todayInMacao, fromDay, isoOf } from '../core/lunar.js';
import { clockIn } from '../core/format.js';

const minutes = (clock) => { const [h, m] = clock.split(':').map(Number); return h * 60 + m; };
/** Bây giờ ở Macao: { day, clock }. */
export const macaoNow = () => ({ day: todayInMacao(), clock: clockIn('Asia/Macau', new Date()) });

/* 7 là Chủ nhật; ngày lễ công cộng và ngày nghỉ bắt buộc theo lịch chính phủ. */
function kindOf(day) {
  const { y, weekday } = fromDay(day);
  const rest = MACAO[y]?.days.find(([iso]) => iso === isoOf(day));
  return { weekday: weekday || 7, holiday: Boolean(rest), mandatory: Boolean(rest?.[2]) };
}
/** Ngày gần nhất tính từ hôm nay: 'mai', 'mot', thứ mấy ('1' là thứ hai, '7' hay 'cn' là Chủ nhật), hay ngày lễ công cộng ('le'). */
export function nextDayOff(kind) {
  const today = todayInMacao();
  if (kind === 'mai' || kind === 'mot') return today + (kind === 'mai' ? 1 : 2);
  const found = Array.from({ length: 366 }, (_, i) => today + i).find((day) => { const x = kindOf(day); return kind === 'le' ? x.holiday : x.weekday === Number(kind === 'cn' ? 7 : kind); });
  return found ?? today;
}
/* Kỳ ghi bằng chữ Hán trong nguồn ("星期一至六（公眾假期除外）") có gồm ngày này không. */
function covers(period, { weekday, holiday, mandatory }) {
  if (period === '每日') return true;
  const out = /（.*除外）/.exec(period)?.[0] ?? '';
  if ((/公眾假期/.test(out) && holiday) || (/強制性假日/.test(out) && mandatory)) return false;
  const main = period.replace(/（.*）/, '');
  if ((/公眾假期/.test(main) && holiday) || (/強制性假日/.test(main) && mandatory)) return true;
  if (/星期一至六/.test(main)) return weekday <= 6;
  if (/星期一至五/.test(main)) return weekday <= 5;
  if (/星期六、日/.test(main)) return weekday >= 6;
  return (/星期六/.test(main) && weekday === 6) || (/星期日/.test(main) && weekday === 7);
}
/* Các dòng giờ của một ngày, tính bằng phút; chuyến qua nửa đêm có giờ cuối lớn hơn 24 giờ. Ngày lễ trùng ngày thường ("星期一至五" không trừ lễ) thì theo dòng ngày lễ. */
function rowsOn(route, day) {
  const kind = kindOf(day);
  const own = route.times.filter(([period]) => covers(period, kind));
  const special = own.filter(([period]) => /假/.test(period.replace(/（.*）/, '')));
  return (kind.holiday && special.length ? special : own).filter(([, start, end]) => start && end).map(([, start, end, min, max]) => { const a = minutes(start); const b = minutes(end); return { a, b: b <= a ? b + 1440 : b, start, end, min, max }; });
}
/**
 * { on: { min, max } | null, first, last, rest }: đang chạy thì `on` là số phút một chuyến; first, last là chuyến đầu, chuyến cuối ở bến hôm đó; rest: hôm đó nghỉ cả ngày.
 * Nguồn không ghi giờ thì null.
 */
export function runsWhen(route, { day, clock } = macaoNow()) {
  if (!route.times.some(([, start]) => start)) return null;
  const now = minutes(clock);
  const today = rowsOn(route, day);
  const on = today.find((r) => now >= r.a && now <= r.b) ?? rowsOn(route, day - 1).find((r) => now + 1440 >= r.a && now + 1440 <= r.b);
  const first = today.reduce((x, r) => (!x || r.a < x.a ? r : x), null);
  const last = today.reduce((x, r) => (!x || r.b > x.b ? r : x), null);
  return { on: on ? { min: on.min, max: on.max } : null, first: first?.start ?? null, last: last?.end ?? null, rest: !today.length };
}
