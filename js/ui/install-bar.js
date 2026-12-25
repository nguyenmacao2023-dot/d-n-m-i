// Mời cài ứng dụng: dải mỏng ở đầu trang Chợ và bảng chỉ từng bước cho máy không tự hỏi được.
import { html, raw } from '../core/html.js';
import { t } from '../core/i18n.js';
import { icon } from './icons.js';
import { openSheet, closeSheet, toast } from './overlay.js';
import { initInstall, installState, install, installLater, markInstalled, canInviteInstall } from '../services/install.js';

/* Hai hình của iPhone, vẽ giống nút thật để người dùng nhìn là nhận ra. */
const key = (paths) => raw(`<svg class="ins-key" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`);
const SHARE = key('<path d="M12 15V3"/><path d="m8 7 4-4 4 4"/><path d="M7 11H5v10h14V11h-2"/>');
const ADD = key('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/>');
const MORE = key('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>');
const PICTURES = { ios: [SHARE, ADD, ''], android: [MORE, ADD, ''], inapp: [MORE, '', ''] };

export const installBar = () => canInviteInstall() && html`<aside class="ins-bar" data-install-bar aria-label="${t('install.bar')}"><img src="assets/brand/icon-192.png" alt="" width="40" height="40">
  <div><b>${t('install.bar')}</b><small>${t('install.barText')}</small></div>
  <button class="btn btn-primary" data-action="install">${t('install.go')}</button><button class="ins-x" data-action="install-later" aria-label="${t('install.hide')}">${icon('x')}</button></aside>`;

const dropBar = () => {
  const bar = document.querySelector('[data-install-bar]');
  if (!bar) return;
  const held = bar.contains(document.activeElement);
  bar.remove();
  if (held) document.getElementById('main').focus({ preventScroll: true });
};

function showSteps(kind) {
  const steps = [1, 2, 3].map((n) => html`<li><span>${t(`install.${kind}${n}`)}</span><small>${t(`install.${kind}${n}s`)}</small>${PICTURES[kind][n - 1]}</li>`);
  openSheet(t(`install.${kind}`), html`<p class="sheet-text">${t(`install.${kind}Text`)}</p>
    <button class="btn btn-primary btn-block" data-action="install" data-install-now hidden>${t('install.now')}</button>
    <ol class="ins-steps">${steps}</ol>
    ${kind === 'inapp' ? html`<button class="btn btn-quiet btn-block" data-action="copy" data-text="${location.href}">${icon('copy')}${t('share.copy')}</button>`
    : html`<button class="btn btn-quiet btn-block" data-action="install-done">${icon('check')}${t('install.already')}</button>`}`);
}

export const installActions = {
  /* Trình duyệt cho hỏi thì hỏi luôn, không thì chỉ cách làm bằng tay. */
  install: async () => {
    const answer = installState() === 'ready' ? await install() : null;
    if (answer !== null) { closeSheet(); dropBar(); if (answer) toast(t('install.done')); return; }
    const state = installState();
    if (state === 'manual') openSheet(t('install.title'), html`<p class="sheet-text">${t('install.other')}</p>`); else if (state !== 'done') showSteps(state);
  },
  'install-later': () => { installLater(); dropBar(); },
  'install-done': () => { markInstalled(); closeSheet(); dropBar(); toast(t('install.thanks')); },
};

export const startInstall = () => initInstall((state) => {
  if (state === 'done') { dropBar(); return; }
  document.querySelector('[data-install-now]')?.removeAttribute('hidden'); // đang đọc cách làm bằng tay thì máy cho cài thẳng
});
