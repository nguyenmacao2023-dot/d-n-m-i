// Ngôn ngữ giao diện. Mọi chữ do ứng dụng kiểm soát nằm trong js/i18n/*.js và được gọi bằng khóa: t('nav.home').
// Nội dung người dùng nhập (bài viết, tên hàng, tên người, tên cửa hàng) không bao giờ đi qua đây.
import { readStore, writeStore } from './storage.js';
import vi, { terms as viTerms } from '../i18n/vi.js';

export const LANGS = [{ id: 'vi', name: 'Tiếng Việt', short: 'VI' }, { id: 'zh-CN', name: '简体中文', short: '中文' }, { id: 'en', name: 'English', short: 'EN' }, { id: 'id', name: 'Bahasa Indonesia', short: 'ID' }, { id: 'tl', name: 'Filipino', short: 'FIL' }];
/** Lựa chọn "Theo ngôn ngữ của máy". */
export const AUTO = 'auto';
const known = (id) => LANGS.some((l) => l.id === id);

/** Ngôn ngữ giao diện ứng với danh sách ngôn ngữ của máy (navigator.languages): lấy thứ tiếng đầu tiên app có. Mọi dạng chữ Hán đều về giản thể; tiếng Mã Lai đọc được tiếng Indonesia; fil, tl ra tiếng Filipino; các tiếng khác dùng tiếng Anh. js/som.js có bản rút gọn của hàm này, tests/ngon-ngu-may.test.mjs so hai bên. */
export function fromDevice(tags = []) {
  for (const tag of tags) {
    const code = String(tag).toLowerCase().split(/[-_]/)[0];
    if (code === 'vi') return 'vi';
    if (code === 'zh') return 'zh-CN';
    if (['id', 'in', 'ms'].includes(code)) return 'id';
    if (['fil', 'tl'].includes(code)) return 'tl';
    if (code === 'en') return 'en';
  }
  return 'en';
}

/**
 * Lựa chọn đang lưu: mã một ngôn ngữ (người dùng tự chọn) hoặc AUTO.
 * Chưa lưu gì: máy mới tinh thì theo ngôn ngữ của máy; máy đã dùng app từ trước (còn dữ liệu khác của app) thì giữ tiếng Việt,
 * vì trước đây tiếng Việt là mặc định và không được ghi lại thành lựa chọn. Kết quả được ghi lại ngay để lần sau không phải đoán nữa.
 */
function readChoice() {
  const saved = readStore('lang', null);
  if (saved === AUTO || known(saved)) return saved;
  let isOld = false;
  try { isOld = Object.keys(localStorage).some((k) => k.startsWith('ctm17:')); } catch { /* máy chặn kho lưu: coi như máy mới */ }
  const choice = isOld ? 'vi' : AUTO;
  writeStore('lang', choice);
  return choice;
}
export const langChoice = readChoice();
/** Thẻ ngôn ngữ đầu tiên của máy, để nói cho người dùng biết máy đang để tiếng gì. Ngoài trình duyệt (bài thử, công cụ dựng trang) thì không có. */
export const deviceTag = globalThis.window ? (globalThis.navigator?.languages?.[0] ?? globalThis.navigator?.language ?? '') : '';
/** Ngôn ngữ mà lựa chọn "Theo máy" đưa tới. Ngoài trình duyệt luôn là tiếng Việt. */
export const deviceLang = globalThis.window ? fromDevice(globalThis.navigator?.languages?.length ? globalThis.navigator.languages : [globalThis.navigator?.language]) : 'vi';
const wanted = langChoice === AUTO ? deviceLang : langChoice;
export let lang = 'vi';
/** Ngôn ngữ của dữ liệu dài (địa điểm, pháp luật, xe buýt, sự kiện…): chưa có bản tiếng Indonesia nên người đọc tiếng Indonesia xem bản tiếng Anh. */
export let dataLang = 'vi';
let dict = vi;
let words = viTerms;

/** js/boot.js gọi một lần trước khi nạp ứng dụng. Chỉ tải ngôn ngữ đang chọn; tải lỗi thì chạy bằng tiếng Việt. */
export async function loadLanguage() {
  if (wanted !== 'vi') {
    try {
      ({ default: dict, terms: words } = await import(`../i18n/${wanted}.js`));
      lang = wanted;
      dataLang = ['id', 'tl'].includes(lang) ? 'en' : lang; // chưa có bản tiếng Indonesia, Filipino: xem bản tiếng Anh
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

// Tải lại trang để mọi phần đổi cùng lúc, không còn sót chữ của ngôn ngữ cũ. id là mã ngôn ngữ, hoặc AUTO để bỏ lựa chọn tay và theo máy.
export function setLang(id) {
  if ((id !== AUTO && !known(id)) || id === langChoice) return;
  if (!writeStore('lang', id)) throw new Error(t('error.storage'));
  location.reload();
}
