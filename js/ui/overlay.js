import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';

const sheet = () => document.getElementById('sheet');
let timer;
// <dialog> nằm ở lớp trên cùng và che mọi thứ khác, nên thông báo cũng phải được đưa lên lớp đó, sau bảng trượt.
function raiseToast(el) {
  if (!el.showPopover) return; // trình duyệt cũ: hiện như trước
  el.popover = 'manual';
  if (el.matches(':popover-open')) el.hidePopover();
  el.showPopover();
}

export function toast(message, kind = 'ok') {
  const el = document.getElementById('toast');
  el.replaceChildren();
  el.insertAdjacentHTML('beforeend', String(html`${icon(kind === 'error' ? 'circle-alert' : 'check')}<span>${message}</span>`));
  el.dataset.kind = kind;
  raiseToast(el);
  el.classList.add('show');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove('show'), 3200);
}

// Dùng <dialog> nên trình duyệt tự giữ tiêu điểm, đóng bằng Esc và chặn nền.
/** kind: lớp css riêng của bảng này, ví dụ 'is-viewer'. */
export function openSheet(title, body, kind = '') {
  const el = sheet();
  el.className = `sheet ${kind}`.trim();
  el.innerHTML = String(html`<div class="sheet-inner">
    <div class="sheet-head"><h2 id="sheetTitle">${title}</h2><button class="icon-btn" data-action="close-sheet" aria-label="${t('action.close')}">${icon('x')}</button></div>
    ${body}</div>`);
  if (!el.open) {
    el.showModal();
    const note = document.getElementById('toast');
    if (note.classList.contains('show')) raiseToast(note);
  }
  return el;
}
let closed = { at: 0, x: -99, y: -99 };
let lastTap = { x: -99, y: -99 };
export const closeSheet = () => { if (sheet().open) { sheet().close(); closed = { at: Date.now(), ...lastTap }; } };
/** Bấm đúp nút ở đáy bảng: lần đầu đã đóng bảng, lần hai rơi trúng thanh dưới (hay nút nằm sau) và đưa người ta sang trang khác. Bỏ lần hai nếu nó tới ngay và đúng chỗ cũ. */
function swallowSecondTap() {
  document.addEventListener('click', (e) => {
    // Cú thừa của bấm đúp là cú ngay kế tiếp và trùng cả hai chỗ: chỗ đã đóng bảng, chỗ vừa bấm. Có bấm nơi khác xen giữa, hay bấm nhanh một nút khác, là chủ ý. Chỉ bỏ một cú.
    const near = (p) => Math.hypot(e.clientX - p.x, e.clientY - p.y) < 24;
    const again = Date.now() - closed.at < 450 && e.clientX + e.clientY > 0 && near(closed) && near(lastTap);
    lastTap = { x: e.clientX, y: e.clientY };
    if (again) closed.at = 0;
    if (again) { e.preventDefault(); e.stopPropagation(); }
  }, true);
}

export function initOverlay() {
  swallowSecondTap();
  sheet().addEventListener('click', (e) => { if (e.target === sheet()) closeSheet(); });
  sheet().addEventListener('close', () => { if (!sheet().open) sheet().innerHTML = ''; }); // sự kiện này tới muộn: bảng khác có thể đã mở ngay sau đó
}
