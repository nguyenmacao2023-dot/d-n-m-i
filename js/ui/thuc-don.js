// Thực đơn nhiều thứ tiếng: tấm thẻ thực đơn cho khách xem (trang #/cua-hang/:id/thuc-don và phần xem trước trên trang cửa hàng).
// Tên món, bản dịch đều là chữ do AI hoặc chủ quán viết: chỉ đi qua html`` (tự mã hóa), không bao giờ dùng raw().
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { MENU_LANGS, MENU_LANG_NAMES, nameIn, isTranslated, priceLabel, dishCount } from '../core/thuc-don.js';

/** Hàm dịch chữ giao diện sang một thứ tiếng khác với giao diện đang chọn (khách bấm nút đổi tiếng trên thực đơn). Tải lỗi thì dùng tiếng giao diện. */
export async function wordsIn(code) {
  if (code === lang || !MENU_LANGS.includes(code)) return t;
  try {
    const dict = (await import(`../i18n/${code}.js`)).default;
    return (key, params = {}) => (typeof dict[key] === 'string' ? dict[key].replace(/\{(\w+)\}/g, (_, name) => params[name] ?? '') : t(key, params));
  } catch (error) { console.warn('Không tải được bản dịch', error.name); return t; }
}

/** Thứ tiếng mở đầu: theo giao diện của người xem (giao diện đã tự theo tiếng của máy). */
export const startLang = () => (MENU_LANGS.includes(lang) ? lang : 'en');

const mark = (on, code) => (on ? html`lang="${code}"` : '');
function row(r, code, original, tt) {
  const translated = isTranslated(r, code);
  // Có tên gốc: tên gốc in đậm, bản dịch ở dưới (như ảnh mẫu). Tắt tên gốc: chỉ còn bản dịch.
  const title = original || !translated ? r.n : nameIn(r, code);
  const sub = original && translated ? nameIn(r, code) : '';
  if (r.k === 'g') return html`<li class="td-group"><h3 ${mark(!original && translated, code)}>${title}</h3>${sub && html`<small lang="${code}">${sub}</small>`}</li>`;
  return html`<li class="td-item"><div class="td-name"><b ${mark(!original && translated, code)}>${title}</b>
    ${(sub || r.heo) && html`<span>${sub && html`<span lang="${code}">${sub}</span>`}${sub && r.heo && ' · '}${r.heo && html`<em class="td-warn">${tt('tdon.pork')}</em>`}</span>`}</div>
    ${r.p !== null && html`<b class="td-price">${priceLabel(r.p)}</b>`}</li>`;
}

/**
 * Tấm thẻ thực đơn. code: thứ tiếng đang xem; original: có hiện tên gốc không; tt: hàm dịch chữ giao diện sang thứ tiếng đó; limit: chỉ hiện mấy dòng đầu (xem trước).
 */
export function menuCard(menu, { code, original = true, tt = t, limit = 0 } = {}) {
  const items = limit ? menu.items.slice(0, limit) : menu.items;
  const shown = items.filter((r, i) => r.k !== 'g' || items[i + 1]?.k === 'm'); // cắt ngang thì không để tên nhóm đứng trơ ở cuối
  return html`<section class="card td-card" data-menu="${code}"><h2>${tt('tdon.cardTitle')}</h2>
    <ul class="td-list">${shown.map((r) => row(r, code, original, tt))}</ul>
    ${!limit && html`<p class="td-foot">${tt('tdon.priceIn', { currency: menu.currency })}</p>`}
    <p class="td-foot">${tt('tdon.machine')}</p></section>`;
}

/** Hàng nút chọn tiếng và nút bật tắt tên gốc. */
export const menuLangs = (code, original, tt = t) => html`<div class="chips chips-wrap td-langs" role="group" aria-label="${t('tdon.langPick')}">${MENU_LANGS.map((c) => html`<button type="button" class="chip" data-menu-lang="${c}" lang="${c}" aria-pressed="${c === code ? 'true' : 'false'}">${MENU_LANG_NAMES[c]}</button>`)}
  <button type="button" class="chip td-orig" data-menu-original aria-pressed="${original ? 'true' : 'false'}">${tt('tdon.original')}</button></div>`;

export { dishCount };
