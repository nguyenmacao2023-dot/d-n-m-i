import { t, lang } from './i18n.js';
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
export const formatNumber = (n) => number.format(n);
// Giá trên tin và thẻ tỷ giá viết theo ngôn ngữ đang dùng: tiếng Việt và tiếng Indonesia 2.800, tiếng Trung và tiếng Anh 2,800. Các trang công cụ (tính lương, chia tiền, gửi tiền, lịch ca) cũng vậy, cả trong ô nhập (cờ local của core/amount.js).
// formatNumber (luôn 2,800) chỉ còn cho chỗ máy đọc và vài chỗ cũ ngoài khu Đời sống; chỗ mới dùng formatPrice.
export const NUMBER_LOCALE = { vi: 'vi-VN', id: 'id-ID' }[lang] ?? 'en-US';
const priced = new Intl.NumberFormat(NUMBER_LOCALE, { maximumFractionDigits: 2 });
export const formatPrice = (n) => priced.format(n);
const tenth = new Intl.NumberFormat(NUMBER_LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** Một số lẻ, viết theo ngôn ngữ đang dùng: 21,5 hay 21.5. */
export const formatTenth = (n) => tenth.format(n);
/** Khoảng cách: dưới 1 km làm tròn tới 10 m (ít nhất 10 m), từ 1 km viết một số lẻ. */
export const formatDistance = (m) => { const near = Math.max(10, Math.round(m / 10) * 10); return near < 1000 ? `${near} m` : `${formatTenth(m / 1000)} km`; };

export function timeAgo(iso, now = Date.now()) {
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (minutes < 1) return t('time.now');
  if (minutes < 60) return t('time.minutes', { n: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t('time.hours', { n: hours });
  const days = Math.round(hours / 24);
  if (days < 30) return t('time.days', { n: days });
  return formatDate(iso);
}

export const clockIn = (timeZone, date = new Date()) =>
  new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(date);

export const formatDate = (iso) =>
  new Intl.DateTimeFormat({ vi: 'vi-VN', 'zh-CN': 'zh-CN', en: 'en-GB', id: 'id-ID', tl: 'en-GB' }[lang], { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Macau' }).format(new Date(iso));

/** Ngày hôm nay ở Macao, dạng 2027-01-15. So sánh được như chữ. */
export const macaoToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Macau' });

export const formatDateTime = (time) =>
  `${clockIn('Asia/Macau', new Date(time))}, ${formatDate(time)}`;

// Bỏ dấu để tìm "pho" ra "Phở".
export const fold = (text) =>
  String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
/** Các từ cần tìm, đã bỏ dấu. Chỉ giữ chữ và số nên đưa thẳng vào bộ lọc được. */
export const wordsOf = (q) => fold(q).split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 8);

/** Số cho liên kết wa.me, luôn cần mã nước. Số di động Macao ghi 8 chữ số (6xxx xxxx) thì thêm 853; số khác không đoán. */
export const waNumber = (phone) => { const n = String(phone).replace(/\D/g, ''); return /^6\d{7}$/.test(n) ? `853${n}` : n; };
