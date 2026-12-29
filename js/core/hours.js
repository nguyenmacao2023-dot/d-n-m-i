import { t } from './i18n.js';
import { CONFIG } from './config.js';

// Lịch mở cửa: mảng 7 phần tử, chỉ số 0 = Chủ nhật; mỗi ngày là danh sách [mở, đóng].
export const DAY_NAMES = [t('day.0'), t('day.1'), t('day.2'), t('day.3'), t('day.4'), t('day.5'), t('day.6')];
const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const toMinutes = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

// Chủ cửa hàng có thể ghi giờ thẳng qua API. Sai dạng thì coi như chưa khai báo, để một cửa hàng không làm hỏng danh sách của mọi người.
const isTime = (x) => /^([01]\d|2[0-4]):[0-5]\d$/.test(x);
export const cleanSchedule = (days) => (Array.isArray(days) && days.length === 7 && days.every((d) => Array.isArray(d) && d.every((r) => Array.isArray(r) && r.length === 2 && r.every(isTime))) ? days : null);

export function macauNow(date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: CONFIG.timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date).map((p) => [p.type, p.value]));
  return { day: DAY_KEYS.indexOf(parts.weekday), minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

/* Các ca đang mở lúc này, kể cả ca của hôm trước kéo qua nửa đêm: [giờ đóng như đã ghi, phút đóng tính từ 0 giờ hôm nay]. */
function openShifts(schedule, date) {
  const { day, minutes } = macauNow(date);
  const of = (ranges, offset) => ranges.flatMap(([open, close]) => {
    const start = toMinutes(open) + offset;
    let end = toMinutes(close) + offset;
    if (end <= start) end += 1440; // qua nửa đêm
    return minutes >= start && minutes < end ? [[close, end]] : [];
  });
  return [...of(schedule[day], 0), ...of(schedule[(day + 6) % 7], -1440)];
}

// Trả về null khi cửa hàng chưa khai báo giờ, để giao diện không đoán.
export const isOpen = (schedule, date = new Date()) => (schedule ? openShifts(schedule, date).length > 0 : null);

/** Giờ đóng của đúng ca đang mở ('15:00' khi còn ca tối sau giờ nghỉ trưa); '' khi đang đóng hoặc chưa có lịch. */
export const closingAt = (schedule, date = new Date()) => (schedule ? openShifts(schedule, date).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '' : '');

// Lần mở cửa kế tiếp trong 7 ngày tới: { inDays, time } hoặc null khi chưa có lịch.
export function nextOpening(schedule, date = new Date()) {
  if (!schedule) return null;
  const { day, minutes } = macauNow(date);
  for (let inDays = 0; inDays < 8; inDays++) {
    const times = schedule[(day + inDays) % 7].map((r) => r[0]).filter((t) => inDays > 0 || toMinutes(t) > minutes).sort();
    if (times.length) return { inDays, time: times[0] };
  }
  return null;
}

export const formatRanges = (ranges) => (ranges.length ? ranges.map((r) => r.join(' – ')).join(', ') : t('hours.closed'));

export function todayHours(schedule, date = new Date()) {
  return schedule ? formatRanges(schedule[macauNow(date).day]) : t('hours.unknownToday');
}

export function closedDays(schedule) {
  if (!schedule) return t('hours.unknown');
  const days = DAY_NAMES.filter((_, i) => !schedule[i].length);
  return days.length ? days.join(', ') : t('hours.noDayOff');
}

// Gộp các ngày liền nhau có cùng giờ, bắt đầu từ thứ Hai.
export function groupedHours(schedule) {
  const groups = [];
  for (const day of [1, 2, 3, 4, 5, 6, 0]) {
    const text = formatRanges(schedule[day]);
    const last = groups.at(-1);
    if (last?.text === text) last.to = day;
    else groups.push({ from: day, to: day, text });
  }
  return groups.map((g) => ({
    label: g.from === g.to ? DAY_NAMES[g.from] : `${DAY_NAMES[g.from]} – ${DAY_NAMES[g.to]}`,
    hours: g.text,
  }));
}
