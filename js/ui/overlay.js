import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';

const sheet = () => document.getElementById('sheet');
let timer;

export function toast(message, kind = 'ok') {
  const el = document.getElementById('toast');
  el.replaceChildren();
  el.insertAdjacentHTML('beforeend', String(html`${icon(kind === 'error' ? 'circle-alert' : 'check')}<span>${message}</span>`));
  el.dataset.kind = kind;
  el.classList.add('show');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove('show'), 3200);
}

// Dùng <dialog> nên trình duyệt tự giữ tiêu điểm, đóng bằng Esc và chặn nền.
export function openSheet(title, body) {
  const el = sheet();
  el.innerHTML = String(html`<div class="sheet-inner">
    <div class="sheet-head"><h2 id="sheetTitle">${title}</h2><button class="icon-btn" data-action="close-sheet" aria-label="${t('action.close')}">${icon('x')}</button></div>
    ${body}</div>`);
  if (!el.open) el.showModal();
  return el;
}
export const closeSheet = () => { if (sheet().open) sheet().close(); };

export function initOverlay() {
  sheet().addEventListener('click', (e) => { if (e.target === sheet()) closeSheet(); });
  sheet().addEventListener('close', () => { sheet().innerHTML = ''; });
}
