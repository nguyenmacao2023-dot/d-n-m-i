// Nút lưu tìm kiếm và hai khối "của tôi" trên trang chủ. Dữ liệu ở core/mine.js, chỉ nằm trên máy này.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isSaved, noteOf } from '../core/mine.js';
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
