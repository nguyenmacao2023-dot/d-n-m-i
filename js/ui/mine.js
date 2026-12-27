// Nút lưu tìm kiếm và hai khối "của tôi" trên trang chủ. Dữ liệu ở core/mine.js, chỉ nằm trên máy này.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isSaved, noteOf } from '../core/mine.js';
import { wantedOf } from '../data/categories.js';
import { icon } from './icons.js';

/** Ghi chú riêng của một tin. Lưu xong thì mọi chỗ có data-note của tin đó được vẽ lại (actions.js). empty: chưa có ghi chú thì vẫn hiện nút để viết. */
export const noteInner = (id) => (noteOf(id) ? html`<button class="note-text" data-action="note" data-id="${id}">${icon('lock')}<span>${noteOf(id)}</span><i>${t('note.edit')}</i></button>` : html`<button class="text-btn" data-action="note" data-id="${id}">${icon('pencil')}${t('note.add')}</button>`);
export const noteBox = (id, { empty = true } = {}) => (empty || noteOf(id)) && html`<div class="my-note" data-note="${id}">${noteInner(id)}</div>`;

/** wide: nút lớn kèm lời giải thích, dùng khi chưa có tin nào phù hợp. */
export function saveSearchButton(hash, wide = false) {
  if (!hash) return '';
  const on = isSaved(hash);
  const button = html`<button class="btn btn-small btn-quiet save-search" data-action="save-search" data-id="${hash}" aria-pressed="${String(on)}">${icon('bookmark')}${t(on ? 'saved.on' : 'saved.save')}</button>`;
  return wide ? html`<div class="save-wide">${button}<small>${t('saved.whenEmpty')}</small></div>` : button;
}
/** Đi tìm mà chưa có tin: để ứng dụng báo khi có, hoặc đăng tin cần tìm cho người có thấy.
    Vẫn có nút chỉ lưu, vì khách không muốn đăng nhập cũng lưu được trên máy.
    told: kết quả của toldSearches(). isGuest: chưa đăng nhập, bấm chuông thì được mời đăng nhập rồi bật luôn. */
export function seekBox(hash, category, { told, isGuest }) {
  const wanted = category && wantedOf(category.slug);
  const on = told?.has(hash);
  const bell = on ? html`<a class="btn btn-quiet" href="#/tim-kiem-da-luu">${icon('bell')}${t('seek.on')}</a>`
    : told || isGuest ? html`<button class="btn btn-quiet" data-action="watch" data-id="${hash}">${icon('bell')}${t('seek.tell')}</button>` : '';
  if (!bell && !wanted) return saveSearchButton(hash, true);
  return html`<section class="seek"><h3>${t('seek.title')}</h3><p>${t(on ? 'seek.onText' : bell ? 'seek.text' : 'seek.textPost')}</p>
    <div class="btn-row">${bell}${wanted && html`<a class="btn btn-quiet" href="#/dang-tin?category=${category.slug}&can=1">${icon('pencil')}${t(category.need ? `seek.want.${category.need}` : `seek.want.${category.slug}`)}</a>`}</div>${bell ? !on && html`<div class="save-wide">${saveSearchButton(hash)}</div>` : saveSearchButton(hash, true)}</section>`;
}
/** Dòng chữ của một tìm kiếm: tên chính đậm, các điều kiện sau dấu chấm. */
export const searchText = ([first, ...rest]) => html`<b>${first}</b>${rest.length > 0 && html`<small>${rest.join(' · ')}</small>`}`;
/** Số tin mới điền sau khi trang hiện: hỏng thì để trống, không báo lỗi giữa trang. */
export function fillNew(root, searches, count) {
  searches.forEach(async (s, i) => {
    const el = root.querySelectorAll('[data-new]')[i];
    const n = await count(s).catch(() => 0);
    if (!n || !el?.isConnected) return;
    el.textContent = t('saved.new', { n: n > 99 ? '99+' : n });
    el.hidden = false;
  });
}
