// Bạn bè (#/ban-be) và quét/mở mã QR kết bạn (#/ket-ban/:code).
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { areaName, isDemo, hasFeature } from '../core/config.js';
import { formatNumber } from '../core/format.js';
import { icon } from '../ui/icons.js';
import { getUser } from '../services/session.js';
import { listFriends, lookupFriendCode } from '../services/friends.js';
import { listFollowedPeople } from '../services/social.js';
import { FRIEND_TAGS, MAX_FRIEND_MEMO, readFriendMeta, setFriendMemo, filterFriends } from '../core/nhom-ban.js';
import { openGate } from '../ui/auth.js';
import { openSheet, closeSheet, toast } from '../ui/overlay.js';
import { refresh } from '../core/router.js';
import { topBar, avatar, guestState, emptyState, notFound, notice } from '../ui/components.js';

const subOf = (p) => [p.homeArea && areaName(p.homeArea), p.hometown].filter(Boolean).join(' · ');
const tagLabel = (k) => t(`friends.tag.${k}`);

const friendRow = (p, meta = {}) => {
  const memo = meta[p.id] ?? { tags: [], note: '' };
  return html`<article class="store-row friend-row">${avatar(p.displayName, '', p.avatar)}
  <div class="store-row-body"><h3><a class="stretched" href="#/nguoi-dung/${p.id}">${p.displayName}</a></h3>
    ${subOf(p) && html`<p>${subOf(p)}</p>`}
    ${memo.tags.length > 0 && html`<p class="friend-tags-line">${memo.tags.map((k) => html`<span class="friend-tag-pill">${tagLabel(k)}</span>`)}</p>`}
    ${memo.note && html`<p class="friend-memo">${memo.note}</p>`}</div>
  <div class="friend-row-acts"><button type="button" class="icon-btn" data-memo-edit="${p.id}" data-memo-name="${p.displayName}" aria-label="${t('friends.memoBtn', { name: p.displayName })}">${icon('tag')}</button>
    <button type="button" class="icon-btn" data-action="chat" data-user="${p.id}" aria-label="${t('friends.chatWith', { name: p.displayName })}">${icon('message-circle')}</button>
    <button type="button" class="icon-btn" data-action="friend-menu" data-id="${p.id}" data-name="${p.displayName}" aria-label="${t('menu.options')}">${icon('ellipsis')}</button></div></article>`;
};

const followSuggestRow = (p) => html`<article class="store-row friend-row">${avatar(p.displayName, '', p.avatar)}
  <div class="store-row-body"><h3><a class="stretched" href="#/nguoi-dung/${p.id}">${p.displayName}</a></h3>
    <p>${t(`role.${p.role ?? 'user'}`)}</p></div>
  <button type="button" class="btn btn-small btn-primary" data-action="friend-send" data-id="${p.id}" data-name="${p.displayName}">${icon('user-plus')}${t('friends.add')}</button></article>`;

const incomingRow = (p) => html`<article class="card friend-req-card"><div class="friend-req-head">${avatar(p.displayName, '', p.avatar)}
  <div><h3><a href="#/nguoi-dung/${p.id}">${p.displayName}</a></h3>${subOf(p) && html`<p class="muted">${subOf(p)}</p>`}</div></div>
  ${p.note && html`<p class="friend-note">“${p.note}”</p>`}
  <div class="btn-row">
    <button type="button" class="btn btn-small btn-primary" data-action="friend-accept" data-id="${p.id}" data-name="${p.displayName}">${t('friends.accept')}</button>
    <button type="button" class="btn btn-small btn-quiet" data-action="friend-decline" data-id="${p.id}" data-name="${p.displayName}">${t('friends.decline')}</button>
    ${!isDemo && html`<button type="button" class="btn btn-small btn-quiet is-danger" data-action="ask-block" data-id="${p.id}" data-name="${p.displayName}">${t('chat.blockShort')}</button>`}
  </div></article>`;

const outgoingRow = (p) => html`<article class="store-row friend-row">${avatar(p.displayName, '', p.avatar)}
  <div class="store-row-body"><h3><a class="stretched" href="#/nguoi-dung/${p.id}">${p.displayName}</a></h3>
    <p>${subOf(p) || t('friends.sentPending')}</p></div>
  <button type="button" class="btn btn-small btn-quiet" data-action="friend-cancel" data-id="${p.id}" data-name="${p.displayName}">${t('friends.cancel')}</button></article>`;

export async function friendsPage(_, query = {}) {
  const title = t('friends.title');
  const qrBtn = html`<a class="icon-btn" href="#/moi-ban-be" aria-label="${t('friends.myQr')}">${icon('qr-code')}</a>`;
  const frame = (body, mount) => ({ title, nav: 'profile', body: html`${topBar({ title, back: '#/tai-khoan', actions: qrBtn })}<div class="friends-page">${body}</div>`, mount });
  const me = getUser();
  if (!hasFeature('banBe')) return frame(notFound(title, t('friends.error.off')));
  if (!me) return frame(guestState(t('friends.guest')));

  const [{ friends, incoming, outgoing }, followed] = await Promise.all([
    listFriends({ fresh: true }),
    listFollowedPeople().catch(() => []),
  ]);
  const taken = new Set([me.id, ...friends.map((x) => x.id), ...incoming.map((x) => x.id), ...outgoing.map((x) => x.id)]);
  const fromFollow = (followed ?? []).filter((p) => p?.id && !taken.has(p.id));
  const tab = ['loi-moi', 'da-gui'].includes(query.muc) ? query.muc : 'ban-be';
  const tabs = [
    ['ban-be', t('friends.tab.all', { n: formatNumber(friends.length) }), 0],
    ['loi-moi', t('friends.tab.in', { n: formatNumber(incoming.length) }), incoming.length],
    ['da-gui', t('friends.tab.out', { n: formatNumber(outgoing.length) }), 0],
  ];

  let meta = readFriendMeta(me.id);
  let activeTag = '';

  const listHtml = (q = '') => {
    if (tab === 'loi-moi') {
      return incoming.length
        ? html`<div class="friend-req-list">${incoming.map(incomingRow)}</div>`
        : emptyState({ iconName: 'user-plus', title: t('friends.noIncoming'), text: t('friends.noIncomingText') });
    }
    if (tab === 'da-gui') {
      return outgoing.length
        ? html`<div class="row-list">${outgoing.map(outgoingRow)}</div>`
        : emptyState({ iconName: 'send', title: t('friends.noOutgoing'), text: t('friends.noOutgoingText') });
    }
    if (!friends.length) {
      return emptyState({
        iconName: 'users',
        title: t('friends.empty'),
        text: t('friends.emptyText'),
        action: html`<a class="btn btn-primary" href="#/moi-ban-be">${icon('qr-code')}${t('friends.myQr')}</a>`,
      });
    }
    const shown = filterFriends(friends, { query: q, tag: activeTag, meta, tagLabel, subOf });
    if (!shown.length) return html`<p class="muted friend-none">${t('friends.noMatch', { q: q.trim() || tagLabel(activeTag) })}</p>`;
    return html`<div class="row-list">${shown.map((f) => friendRow(f, meta))}</div>`;
  };

  return frame(html`
    <a class="card friend-qr-bar" href="#/moi-ban-be">${icon('qr-code')}<span><b>${t('friends.myQr')}</b><small>${t('friends.myQrHint')}</small></span>${icon('chevron-right')}</a>
    <nav class="feed-tabs friend-tabs" aria-label="${title}">${tabs.map(([key, label, dot]) => html`<a data-replace href="#/ban-be?muc=${key}" ${key === tab ? html`aria-current="true"` : ''}><span>${label}${dot > 0 && html` <b class="badge">${dot}</b>`}</span></a>`)}</nav>
    ${tab === 'ban-be' && friends.length > 0 && html`
      <div class="chips friend-tag-bar" role="group" aria-label="${t('friends.memoTags')}">
        <button type="button" class="chip" data-friend-tag="" aria-pressed="true">${t('friends.tag.all')}</button>
        ${FRIEND_TAGS.map((code) => html`<button type="button" class="chip" data-friend-tag="${code}" aria-pressed="false">${tagLabel(code)}</button>`)}
      </div>
      <label class="inbox-find friend-find">${icon('m-search')}<input type="search" data-friend-find placeholder="${t('friends.find')}" aria-label="${t('friends.find')}" autocomplete="off"></label>`}
    <div data-friend-list>${listHtml()}</div>
    ${tab === 'ban-be' && fromFollow.length > 0 && html`
      <section class="friend-follow-box" data-follow-suggest aria-label="${t('friends.fromFollow')}">
        <h2>${t('friends.fromFollow')}</h2>
        <p class="muted">${t('friends.fromFollowHint')}</p>
        <div class="row-list">${fromFollow.slice(0, 20).map(followSuggestRow)}</div>
      </section>`}
    ${isDemo && notice(t('friends.demoNote'))}
  `, (root, signal) => {
    const find = root.querySelector('[data-friend-find]');
    const box = root.querySelector('[data-friend-list]');
    const tagBtns = [...root.querySelectorAll('[data-friend-tag]')];
    const repaint = () => { box.innerHTML = String(listHtml(find?.value ?? '')); };

    find?.addEventListener('input', repaint, { signal });
    for (const btn of tagBtns) {
      btn.addEventListener('click', () => {
        activeTag = btn.dataset.friendTag ?? '';
        for (const other of tagBtns) other.setAttribute('aria-pressed', String(other === btn));
        repaint();
      }, { signal });
    }
    box?.addEventListener('click', (e) => {
      const edit = e.target.closest('[data-memo-edit]');
      if (!edit) return;
      const friendId = edit.dataset.memoEdit;
      const friendName = edit.dataset.memoName ?? '';
      const cur = meta[friendId] ?? { tags: [], note: '' };
      const sheet = openSheet(t('friends.memoTitle', { name: friendName }), html`<form class="form" data-memo-form>
        <fieldset class="group"><legend>${t('friends.memoTags')}</legend>
          <div class="chips chips-wrap friend-memo-tags">${FRIEND_TAGS.map((code) => html`<label class="check"><input type="checkbox" name="tags" value="${code}" ${cur.tags.includes(code) ? html`checked` : ''}><span>${tagLabel(code)}</span></label>`)}</div>
        </fieldset>
        <label class="field"><span>${t('friends.memoLabel')}</span><input type="text" name="note" maxlength="${MAX_FRIEND_MEMO}" autocomplete="off" placeholder="${t('friends.memoPh')}" value="${cur.note}"></label>
        <p class="muted small">${icon('lock')} ${t('friends.memoOnlyHere')}</p>
        <div class="btn-row">
          ${(cur.tags.length > 0 || cur.note) && html`<button type="button" class="btn btn-quiet" data-memo-clear>${t('friends.memoClear')}</button>`}
          <button type="submit" class="btn btn-primary">${t('action.save')}</button>
        </div>
      </form>`);
      const form = sheet.querySelector('[data-memo-form]');
      form?.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const fd = new FormData(form);
        const next = { tags: fd.getAll('tags').map(String), note: String(fd.get('note') ?? '') };
        meta = setFriendMemo(me.id, friendId, next);
        const saved = Boolean(meta[friendId]);
        closeSheet();
        toast(t(saved ? 'friends.memoSaved' : 'friends.memoCleared'));
        repaint();
      });
      sheet.querySelector('[data-memo-clear]')?.addEventListener('click', () => {
        meta = setFriendMemo(me.id, friendId, { tags: [], note: '' });
        closeSheet();
        toast(t('friends.memoCleared'));
        repaint();
      });
    }, { signal });
  });
}

export async function friendCodePage({ code }) {
  const title = t('friends.qrTitle');
  const frame = (body, mount) => ({ title, nav: 'profile', body: html`${topBar({ title, back: '#/ban-be' })}<div class="friends-page">${body}</div>`, mount });
  if (!hasFeature('banBe')) return frame(notFound(title, t('friends.error.off')));
  if (!getUser()) {
    return frame(html`${emptyState({
      iconName: 'qr-code',
      title: t('friends.qrGuestTitle'),
      text: t('friends.qrGuestText'),
      action: html`<button type="button" class="btn btn-primary" data-qr-login>${t('login.title')}</button>`,
    })}`, (root, signal) => {
      root.querySelector('[data-qr-login]')?.addEventListener('click', () => openGate(t('friends.qrGuestText'), () => refresh()), { signal });
    });
  }
  const clean = String(code ?? '').trim().toUpperCase();
  const p = await lookupFriendCode(clean).catch(() => null);
  if (!p) return frame(notFound(t('friends.qrNotFound'), t('friends.qrNotFoundText')));

  const action = p.isMe
    ? html`<p class="muted">${t('friends.qrSelf')}</p><a class="btn btn-quiet btn-block" href="#/moi-ban-be">${t('friends.myQr')}</a>`
    : p.state === 'friends'
      ? html`<p class="pill friend-pill">${icon('check')} ${t('friends.already')}</p><div class="btn-row"><button type="button" class="btn btn-primary" data-action="chat" data-user="${p.id}">${icon('message-circle')}${t('chat.person')}</button><a class="btn btn-quiet" href="#/nguoi-dung/${p.id}">${t('friends.viewProfile')}</a></div>`
      : p.state === 'incoming'
        ? html`<div class="btn-row"><button type="button" class="btn btn-primary" data-action="friend-accept" data-id="${p.id}" data-name="${p.displayName}">${t('friends.accept')}</button><button type="button" class="btn btn-quiet" data-action="friend-decline" data-id="${p.id}" data-name="${p.displayName}">${t('friends.decline')}</button></div>`
        : p.state === 'outgoing'
          ? html`<p class="muted">${t('friends.sentPending')}</p><button type="button" class="btn btn-quiet btn-block" data-action="friend-cancel" data-id="${p.id}" data-name="${p.displayName}">${t('friends.cancel')}</button>`
          : html`<button type="button" class="btn btn-primary btn-block" data-action="friend-send" data-id="${p.id}" data-name="${p.displayName}" data-code="${clean}">${icon('user-plus')}${t('friends.addName', { name: p.displayName })}</button>`;

  return frame(html`<section class="card friend-qr-hit">
    ${avatar(p.displayName, 'is-large', p.avatar)}
    <h2>${p.displayName}</h2>
    ${subOf(p) && html`<p class="muted">${subOf(p)}</p>`}
    ${!p.isMe && p.mutualCount > 0 && html`<p class="friend-mutual">${icon('users')} ${t('friends.mutual', { n: formatNumber(p.mutualCount) })}</p>`}
    <div class="friend-qr-acts">${action}</div>
  </section>`);
}
