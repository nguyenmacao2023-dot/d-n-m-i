// Trợ lý "Sen": hình nhỏ nằm ở góc màn hình, bấm vào là hỏi được ngay tại trang đang xem. Hướng dẫn soạn sẵn, đọc thành tiếng được; bật tính năng sen thì trò chuyện được.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { openSheet } from './overlay.js';
import { stopSpeaking } from './speak.js';

// Hình vẽ riêng: bông sen có khuôn mặt.
const FACE = html`<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><circle cx="32" cy="32" r="32" fill="#e0f4ea"/><path d="M32 6c8 8 9 17 0 25-9-8-8-17 0-25Z" fill="#f28aa8"/><path d="M10 18c12 0 19 6 19 17-12 1-19-6-19-17ZM54 18c-12 0-19 6-19 17 12 1 19-6 19-17Z" fill="#f6a9bf"/><circle cx="32" cy="40" r="18" fill="#ffd66b"/><circle cx="25.5" cy="37" r="2.6" fill="#13233a"/><circle cx="38.5" cy="37" r="2.6" fill="#13233a"/><path d="M24 45q8 8 16 0" fill="none" stroke="#13233a" stroke-width="2.6" stroke-linecap="round"/></svg>`;

let last = ''; // việc vừa xem: bấm đi trang khác rồi mở lại vẫn thấy các bước
async function ask() {
  const [{ topicList, mountGuide }, { chatOn, chatBox, mountChat }] = await Promise.all([import('../pages/guide.js'), import('./sen-chat.js')]);
  const chat = chatOn();
  const el = openSheet(t('buddy.title'), html`<div class="buddy-hello">${FACE}<p>${t(chat ? 'sen.hello' : 'buddy.hello')}</p></div>${chatBox()}${topicList(last, !chat)}<a class="btn btn-quiet btn-block guide-more" href="#/tai-khoan/tro-giup">${t('guide.more')}</a>`, 'is-buddy');
  el.querySelectorAll('[data-topic]').forEach((d) => d.addEventListener('toggle', () => { if (d.open) last = d.dataset.topic; }));
  mountGuide(el);
  mountChat(el);
}

export function initBuddy() {
  document.body.insertAdjacentHTML('beforeend', String(html`<button type="button" class="buddy" aria-label="${t('buddy.title')}">${FACE}<span>${t('buddy.name')}</span></button>`));
  document.querySelector('.buddy').addEventListener('click', () => ask().catch(console.error));
  document.getElementById('sheet').addEventListener('close', stopSpeaking);
  window.addEventListener('hashchange', stopSpeaking);
}
