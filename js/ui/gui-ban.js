// Bảng "Gửi cho bạn trên Chợ": chọn một người bạn để gửi link nội bộ (linkCard), đoạn chữ hoặc ảnh (thiệp).
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isDemo, hasFeature } from '../core/config.js';
import { fold } from '../core/format.js';
import { icon } from './icons.js';
import { avatar } from './components.js';
import { openSheet, closeSheet, toast } from './overlay.js';
import { openGate } from './auth.js';
import { getUser } from '../services/session.js';
import { listFriends } from '../services/friends.js';
import { withRef } from '../services/links.js';

/** Mở bảng chọn bạn để gửi mục/lời nhắn/ảnh vào trò chuyện trong app. */
export async function openSendToFriend({ url = '', title = '', text = '', photoDataUrl = null } = {}) {
  if (!hasFeature('banBe')) return;
  if (!getUser()) {
    openGate(t('friends.sendGuest'), () => openSendToFriend({ url, title, text, photoDataUrl }));
    return;
  }
  const { friends } = await listFriends({ fresh: true }).catch(() => ({ friends: [] }));
  if (!friends.length) {
    openSheet(t('friends.sendTitle'), html`<p class="sheet-text">${t('friends.emptyText')}</p>
      <div class="btn-row"><a class="btn btn-quiet" href="#/ban-be" data-action="close-sheet">${t('friends.title')}</a><a class="btn btn-primary" href="#/moi-ban-be" data-action="close-sheet">${icon('qr-code')}${t('friends.myQr')}</a></div>`);
    return;
  }
  const summary = title || (text ? text.split('\n')[0].slice(0, 80) : url);
  const sheet = openSheet(t('friends.sendTitle'), html`<div class="send-friend" data-send-friend>
    ${summary && html`<p class="send-friend-preview">${photoDataUrl ? '🖼️ ' : '📎 '}${summary}</p>`}
    <label class="field"><span class="sr-only">${t('friends.sendNote')}</span><input type="text" maxlength="200" data-sf-note placeholder="${t('friends.sendNote')}" value="${url ? '' : ''}"></label>
    ${friends.length > 4 && html`<label class="inbox-find">${icon('m-search')}<input type="search" data-sf-find placeholder="${t('friends.find')}" aria-label="${t('friends.find')}" autocomplete="off"></label>`}
    <div class="send-friend-list" data-sf-list></div>
  </div>`);

  const listEl = sheet.querySelector('[data-sf-list]');
  const findEl = sheet.querySelector('[data-sf-find]');
  const noteEl = sheet.querySelector('[data-sf-note]');

  const paint = (q = '') => {
    const words = fold(q.trim());
    const shown = words ? friends.filter((f) => fold(f.displayName).includes(words)) : friends;
    listEl.innerHTML = String(shown.length
      ? html`${shown.map((f) => html`<div class="send-friend-row">${avatar(f.displayName, '', f.avatar)}<span><b>${f.displayName}</b></span><button type="button" class="btn btn-small btn-primary" data-sf-go="${f.id}" data-sf-name="${f.displayName}">${t('chat.send')}</button></div>`)}`
      : html`<p class="muted">${t('friends.noMatch', { q: q.trim() })}</p>`);
  };
  paint();

  findEl?.addEventListener('input', () => paint(findEl.value));
  listEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-sf-go]');
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    const friendId = btn.dataset.sfGo;
    const friendName = btn.dataset.sfName;
    try {
      if (isDemo) {
        closeSheet();
        toast(t('friends.sentDemo', { name: friendName }));
        return;
      }
      const { startDirectConversation, sendMessage } = await import('../services/chat.js');
      const cid = await startDirectConversation(friendId);
      const typed = noteEl.value.trim();
      const baseText = [typed, text].filter(Boolean).join('\n');
      const body = url ? withRef(baseText, url) : baseText;
      await sendMessage(cid, { clientId: crypto.randomUUID(), body: body || (photoDataUrl ? '' : url), photo: photoDataUrl || null });
      closeSheet();
      toast(t('friends.sentOk', { name: friendName }));
    } catch (error) {
      btn.disabled = false;
      toast(error.message || t('error.generic'), 'error');
    }
  });
}
