// Trạng thái của sự kiện, luôn tính theo giờ Macao (UTC+8, không đổi giờ mùa hè). Không dùng giờ của máy người xem.
const HOUR = 3600000;
const DAY = 24 * HOUR;
export const macaoDay = (now = Date.now()) => new Date(now + 8 * HOUR).toISOString().slice(0, 10);
export const addDays = (iso, n) => new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10);
const minuteOf = (now) => Math.floor(((now + 8 * HOUR) % DAY) / 60000);

/** Khung giờ đơn giản "上午10時至晚上7時" → {from, to} tính bằng phút; giờ đóng sau nửa đêm thì to > 1440. Chỉ có giờ bắt đầu thì to = null. Ghi nhiều khung hay theo thứ thì trả null, không đoán. */
export function span(time) {
  const text = (time ?? '').replace(/（[^）]*(?:入場|售票|休館|休息|照常開放|每場|分鐘)[^）]*）/g, '').trim();
  const one = /^(上午|早上|中午|下午|晚上|凌晨)(\d{1,2}|零)時(?:(\d{1,2})分)?(?:至(翌日|次日)?(上午|早上|中午|下午|晚上|凌晨)?(\d{1,2}|零)時(?:(\d{1,2})分)?)?$/;
  const m = text.match(one);
  const at = (part, h, min) => { let n = h === '零' ? 0 : Number(h); if (/下午|晚上/.test(part) && n < 12) n += 12; if (/凌晨|晚上/.test(part) && n === 12) n = 0; return n * 60 + Number(min ?? 0); };
  if (m) {
    const from = at(m[1], m[2], m[3]);
    if (!m[6]) return { from, to: null };
    const to = at(m[5] ?? m[1], m[6], m[7]);
    return { from, to: to <= from ? to + 1440 : to };
  }
  const clock = text.match(/^(\d{1,2}):(\d{2})$/); // gov.mo ghi sẵn "19:45"
  return clock ? { from: Number(clock[1]) * 60 + Number(clock[2]), to: null } : null;
}

/** Ngày gần nhất còn liên quan: khoảng đang diễn ra hoặc khoảng sắp tới; null nếu đã qua hết. */
export const current = (e, today = macaoDay()) => e.ranges?.find(([, to]) => to >= today) ?? null;
const hoursOf = (e, day) => span(e.days ? (e.days.filter(([d]) => d === day).length === 1 ? e.days.find(([d]) => d === day)[1] : null) : e.time?.zh);

/**
 * always: mở quanh năm · unsure: chưa xác nhận lịch · cancelled, postponed: nguồn báo hủy, hoãn
 * now: đang diễn ra · today: hôm nay (chưa tới giờ hoặc không rõ giờ) · tomorrow · soon · past
 */
export function statusOf(e, now = Date.now()) {
  if (e.changed === 'cancelled' || e.changed === 'postponed') return e.changed;
  if (e.always) return 'always';
  const today = macaoDay(now);
  if (e.unsure || !e.ranges?.length) return e.ranges?.length && e.ranges.at(-1)[1] < today ? 'past' : 'unsure';
  const minute = minuteOf(now);
  // Đêm qua chưa tan: ví dụ đếm ngược 22:00–00:10 thì 00:05 ngày hôm sau vẫn là đang diễn ra.
  const yesterday = addDays(today, -1);
  const late = hoursOf(e, yesterday);
  if (late?.to > 1440 && minute < late.to - 1440 && e.ranges.some(([a, b]) => a <= yesterday && b >= yesterday)) return 'now';
  const range = current(e, today);
  if (!range) return 'past';
  if (range[0] <= today) {
    const hours = hoursOf(e, today);
    if (hours?.to && minute >= hours.to) { if (range[1] > today) return range[0] === range[1] ? 'today' : 'now'; return current(e, addDays(today, 1)) ? 'soon' : 'past'; } // hết giờ hôm nay
    // Ngày mở màn: chỉ nói đang diễn ra khi biết chắc đã tới giờ.
    if (range[0] < today) return 'now';
    return hours?.to && minute >= hours.from ? 'now' : 'today';
  }
  return range[0] === addDays(today, 1) ? 'tomorrow' : 'soon';
}

/** Các mốc xem lịch → [từ ngày, đến ngày]. */
export function windowOf(id, now = Date.now()) {
  const today = macaoDay(now);
  const month = (n) => { const d = new Date(`${today.slice(0, 7)}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
  return { today: [today, today], week: [today, addDays(today, 6)], month: [today, addDays(month(1), -1)], next: [month(1), addDays(month(2), -1)] }[id] ?? null;
}
export const within = (e, [from, to]) => Boolean(e.ranges?.some(([a, b]) => a <= to && b >= from));

/** Nhóm trong danh sách: 0 việc sắp tới, 1 hoạt động kéo dài đã mở, 2 chưa xác nhận lịch, 3 quanh năm, 4 đã qua. */
export function groupOf(e, now = Date.now()) {
  const s = statusOf(e, now);
  if (s === 'past') return 4;
  if (s === 'always') return 3;
  const r = current(e, macaoDay(now)) ?? e.ranges?.at(-1);
  if (!r) return 2;
  return r[0] < macaoDay(now) && Date.parse(r[1]) - Date.parse(r[0]) > 14 * DAY ? 1 : 0;
}
/** Việc ngắn ngày xếp theo ngày tới, hoạt động kéo dài xếp theo ngày sắp hết, việc đã qua xếp mới nhất trước. */
export function byTime(now = Date.now()) {
  const today = macaoDay(now);
  const keyOf = (e) => {
    const g = groupOf(e, now);
    const r = current(e, today) ?? e.ranges?.at(-1);
    const when = g === 0 ? `${r[0] < today ? today : r[0]} ${r[1]}` : g === 1 ? r[1] : g === 2 ? e.month ?? '9999' : g === 3 ? e.name.zh : String(99999999 - Number(r[1].replaceAll('-', '')));
    return `${g} ${when}`;
  };
  const cache = new Map();
  const of = (e) => { if (!cache.has(e)) cache.set(e, keyOf(e)); return cache.get(e); };
  return (a, b) => (of(a) < of(b) ? -1 : of(a) > of(b) ? 1 : 0);
}
