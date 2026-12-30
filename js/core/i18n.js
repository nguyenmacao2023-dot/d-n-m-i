// Ngôn ngữ giao diện. Mọi chữ do ứng dụng kiểm soát nằm trong js/i18n/*.js và được gọi bằng khóa: t('nav.home').
// Nội dung người dùng nhập (bài viết, tên hàng, tên người, tên cửa hàng) không bao giờ đi qua đây.
import { readStore, writeStore } from './storage.js';
import vi, { terms as viTerms } from '../i18n/vi.js';

export const LANGS = [{ id: 'vi', name: 'Tiếng Việt', short: 'VI' }, { id: 'zh-CN', name: '简体中文', short: '中文' }, { id: 'en', name: 'English', short: 'EN' }, { id: 'tl', name: 'Filipino', short: 'FIL' }, { id: 'id', name: 'Bahasa Indonesia', short: 'ID' }];
/** Mã vùng cho Intl (ngày, thứ, tên tháng). */
export const LOCALES = { vi: 'vi-VN', 'zh-CN': 'zh-CN', en: 'en-GB', tl: 'fil-PH', id: 'id-ID' };
const DATA_LANGS = ['vi', 'zh-CN', 'en'];
const saved = readStore('lang', 'vi');
export let lang = 'vi';
/** Dữ liệu soạn sẵn (luật, địa điểm, cơ quan, xe buýt) chỉ có ba thứ tiếng: giao diện tiếng Filipino, Indonesia thì đọc bản tiếng Anh. */
export let dataLang = 'vi';
let dict = vi;
let words = viTerms;

/** js/boot.js gọi một lần trước khi nạp ứng dụng. Chỉ tải ngôn ngữ đang chọn; tải lỗi thì chạy bằng tiếng Việt. */
export async function loadLanguage() {
  if (saved !== 'vi' && LANGS.some((l) => l.id === saved)) {
    try {
      ({ default: dict, terms: words } = await import(`../i18n/${saved}.js`));
      lang = saved;
      dataLang = DATA_LANGS.includes(saved) ? saved : 'en';
    } catch (error) { console.warn('Không tải được bản dịch', error); }
  }
  document.documentElement.lang = lang;
}

/** {ten} thay bằng tham số; {n:comment|comments} chọn số ít hoặc số nhiều theo n. Thiếu bản dịch thì dùng tiếng Việt. */
export function t(key, params = {}) {
  const text = dict[key] ?? vi[key];
  if (text === undefined) { console.error(`Thiếu bản dịch: ${key}`); return ''; }
  return text.replace(/\{(\w+)(?::([^|}]*)\|([^}]*))?\}/g, (_, name, one, many) => (one === undefined ? params[name] ?? '' : Number(params[name]) === 1 ? one : many));
}

/** Giá trị do ứng dụng định nghĩa và được lưu bằng tiếng Việt (danh mục, lựa chọn, đơn vị). Không có trong từ điển thì giữ nguyên. */
export const term = (value) => (Object.hasOwn(words, value ?? '') ? words[value] : value);

// Tải lại trang để mọi phần đổi cùng lúc, không còn sót chữ của ngôn ngữ cũ.
export function setLang(id) {
  if (!LANGS.some((l) => l.id === id) || (id === lang && id === saved)) return;
  if (!writeStore('lang', id)) throw new Error(t('error.storage'));
  location.reload();
}
