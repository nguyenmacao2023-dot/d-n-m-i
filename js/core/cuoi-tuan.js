// "Chủ nhật này làm gì" (#/cuoi-tuan): luật chọn ngày nghỉ, chọn và xếp gợi ý. Chỉ tính toán: không đọc ghi, không gọi mạng, không chứa chữ hiển thị, không AI.
// Mọi gợi ý đều lấy từ dữ liệu web đã có (sự kiện của api/events, js/data/places.js); tệp này không tự thêm nơi, giá hay giờ nào.
import { addDays } from './event-time.js';

const ISO = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const WINDOW = 7; // hôm nay và 6 ngày sau: trang Sự kiện gọi đó là "tuần này", dự báo thời tiết cũng chỉ tới chừng đó
export const DEFAULT_CHOICE = { weekday: 0, date: null }; // mặc định Chủ nhật
/** Thứ của một ngày: 0 Chủ nhật … 6 thứ Bảy. Đọc theo UTC vì chuỗi ngày không có giờ. */
export const weekdayOf = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay();

/** Lựa chọn đọc từ máy: { weekday: thứ nghỉ hằng tuần, date: một ngày nghỉ cụ thể lấy từ Lịch ca hoặc null }. Dữ liệu hỏng thì về mặc định. */
export function cleanChoice(v) {
  const weekday = Number.isInteger(v?.weekday) && v.weekday >= 0 && v.weekday <= 6 ? v.weekday : DEFAULT_CHOICE.weekday;
  return { weekday, date: typeof v?.date === 'string' && ISO.test(v.date) ? v.date : null };
}
/** Ngày nghỉ sắp tới. Ngày cụ thể còn nằm trong 7 ngày tới thì dùng; đã qua (hoặc quá xa) thì quay về thứ nghỉ hằng tuần, tính cả hôm nay. */
export function restDay(choice, today) {
  const { weekday, date } = cleanChoice(choice);
  if (date && date >= today && date <= addDays(today, WINDOW - 1)) return date;
  return addDays(today, (weekday - weekdayOf(today) + 7) % 7);
}
/** Ngày nghỉ gần nhất ghi trong Lịch ca (days: { 'YYYY-MM-DD': { k: 'nghi' } }), trong 7 ngày tới; không có thì null. */
export function shiftDayOff(days, today) {
  const last = addDays(today, WINDOW - 1);
  return Object.keys(days && typeof days === 'object' ? days : {}).filter((iso) => ISO.test(iso) && iso >= today && iso <= last && days[iso]?.k === 'nghi').sort()[0] ?? null;
}

/* ---- Sự kiện ---- */
const LONG = 14; // hoạt động kéo dài hơn chừng này ngày (triển lãm, trang trí mùa lễ) thì đứng sau việc chỉ có mấy ngày
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const rangeOn = (e, from, to) => e.ranges?.find(([a, b]) => a <= to && b >= from) ?? null;
/**
 * Sự kiện trong 7 ngày tới, chia hai phần: onDay diễn ra đúng ngày nghỉ, others diễn ra ngày khác trong tuần (kèm date: ngày đầu tiên còn xem được).
 * Bỏ: sự kiện nguồn báo hủy, hoãn; sự kiện chưa xác nhận lịch; hoạt động "quanh năm" không có ngày.
 * Xếp đúng ngày nghỉ: việc ngắn ngày trước, rồi miễn phí trước, rồi cái sắp hết trước. Xếp ngày khác: theo ngày, miễn phí trước.
 */
export function pickEvents(items, { day, today }) {
  const last = addDays(today, WINDOW - 1);
  const live = (items ?? []).filter((e) => !['cancelled', 'postponed'].includes(e.changed) && !e.unsure && !e.always && rangeOn(e, today, last));
  const isLong = (e, r) => daysBetween(r[0], r[1]) > LONG;
  const onDay = live.filter((e) => rangeOn(e, day, day)).map((e) => ({ e, r: rangeOn(e, day, day) }))
    .sort((a, b) => isLong(a.e, a.r) - isLong(b.e, b.r) || Boolean(b.e.free) - Boolean(a.e.free) || a.r[1].localeCompare(b.r[1]) || a.r[0].localeCompare(b.r[0]) || a.e.key.localeCompare(b.e.key)).map((x) => x.e);
  const others = live.filter((e) => !onDay.includes(e)).map((e) => { const r = rangeOn(e, today, last); return { event: e, date: r[0] < today ? today : r[0] }; })
    .sort((a, b) => a.date.localeCompare(b.date) || Boolean(b.event.free) - Boolean(a.event.free) || a.event.key.localeCompare(b.event.key));
  return { onDay, others };
}

/* ---- Nơi đi chơi ---- */
/** Chữ "miễn phí" đúng như js/data/places.js ghi ở ba ngôn ngữ của dữ liệu (hằng FREE trong tệp đó). Chỉ nơi có đúng chữ này mới được gắn nhãn miễn phí. */
export const FREE_WORDS = ['Miễn phí', '免费', 'Free'];
/** 'free': dữ liệu ghi miễn phí · 'priced': dữ liệu có ghi giá (hiện nguyên văn) · 'open': khu ngoài trời, dữ liệu không ghi giá. null: không gợi ý (đang đóng, hoặc chưa có thông tin giá). */
export function placeKind(p) {
  if (p.closed) return null;
  if (p.price) return FREE_WORDS.includes(p.price) ? 'free' : 'priced';
  return p.open ? 'open' : null;
}
/** Dữ liệu chỉ phân biệt được hai đầu: bảo tàng là trong nhà, nơi đánh dấu `open` là ngoài trời. Nơi khác thì không biết, không đoán. */
export const isIndoor = (p) => !p.open && (p.types ?? []).includes('museum');
export const isOutdoor = (p) => Boolean(p.open);
/** Hình dự báo của services/weather.js: 'rain' và 'storm' là có mưa. */
export const isRainy = (art) => art === 'rain' || art === 'storm';
/* Số cố định theo chữ, để mỗi ngày nghỉ ra một thứ tự khác mà cùng một ngày thì ai xem cũng như nhau. Ngày phải đứng TRƯỚC mã nơi: đứng sau thì mọi số chỉ lệch đi cùng một khoảng, thứ tự gần như không đổi. */
const mix = (text) => [...text].reduce((n, c) => (n * 33 + c.charCodeAt(0)) % 100003, 5381);
/**
 * Nơi miễn phí hoặc có ghi giá, xếp cho một ngày nghỉ. Trời mưa: nơi trong nhà lên trước, nơi ngoài trời xuống cuối; không mưa hoặc chưa có dự báo: không ưu tiên.
 * Trong mỗi nhóm thời tiết, lần lượt lấy một nơi miễn phí, một khu ngoài trời, một nơi có ghi giá, để danh sách không chỉ toàn một kiểu; thứ tự trong từng kiểu đổi theo ngày.
 * @returns {{ place: object, kind: 'free'|'open'|'priced', indoor: boolean }[]}
 */
export function rankPlaces(places, { day, rain = false } = {}) {
  const all = (places ?? []).map((p) => ({ place: p, kind: placeKind(p), indoor: isIndoor(p) })).filter((x) => x.kind);
  const tierOf = (x) => (!rain ? 0 : x.indoor ? 0 : isOutdoor(x.place) ? 2 : 1);
  const out = [];
  for (const tier of [0, 1, 2]) {
    const lines = ['free', 'open', 'priced'].map((kind) => all.filter((x) => x.kind === kind && tierOf(x) === tier).sort((a, b) => mix(day + a.place.id) - mix(day + b.place.id) || a.place.id.localeCompare(b.place.id)));
    while (lines.some((l) => l.length)) for (const l of lines) if (l.length) out.push(l.shift());
  }
  return out;
}

/** Bài cộng đồng có gắn link tới một sự kiện đang gợi ý: { [key sự kiện]: bài[] }. refOf: hàm đọc link trong bài (services/links.js). */
export function postsByEvent(posts, keys, refOf) {
  const out = {};
  for (const p of posts ?? []) {
    const ref = refOf(p.content);
    if (ref?.kind === 'su-kien' && keys.includes(ref.id)) (out[ref.id] ??= []).push(p);
  }
  return out;
}
