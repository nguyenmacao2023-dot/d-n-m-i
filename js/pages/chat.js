// Hộp thư (#/tai-khoan/tin-nhan) và một cuộc trò chuyện (#/tro-chuyen/:id).
import { demoInbox, demoThread } from './chat-demo.js';
import { t } from '../core/i18n.js';
import { html, raw } from '../core/html.js';
import { isDemo, SUPPORT_ID, hasFeature } from '../core/config.js';
import { listFriends } from '../services/friends.js';
import { SUPPORT_ASKS } from './ho-tro.js';
import { clockIn, formatDate, timeAgo } from '../core/format.js';
import { icon } from '../ui/icons.js';
import { getUser, AuthRequiredError } from '../services/session.js';
import { openGate } from '../ui/auth.js';
import { toast } from '../ui/overlay.js';
import { topBar, guestState, emptyState, notFound, photo, avatar, pushInvite, bellButton, priceText } from '../ui/components.js';
import { pageHead } from '../ui/sketch.js';
import { photosOfPeople } from '../services/live/files.js';
import { canInvite } from '../services/push.js';
import { shrinkImage } from '../ui/image.js';
import { withoutPlace } from '../core/video.js';
import { messageBody, mountVoice, emojiPanel, checkVideo, record, pickPlace, clock, VIDEO_MB, VIDEO_SECONDS, VOICE_SECONDS } from '../ui/chat-tools.js';
import { canTranslate, translationSlot, translateButton, mountTranslate } from '../ui/translate.js';
import { fold } from '../core/format.js';
import { refresh, replaceRoute, buildHash } from '../core/router.js';
import { MESSAGE_LIMIT, PHOTO_LIMIT, FIRST_LIMIT, VIDEO_TYPES, holdFile, listConversations, getConversation, listMessages, markConversationRead, addToOutbox, dropFromOutbox, discardMessage, dropFile, deliver, stopDelivery, onDelivery, isSending, pendingOf } from '../services/chat.js';
import { onPing, isLive } from '../services/realtime.js';
import { callSetting } from '../services/calls.js';
import { getListing } from '../services/marketplace.js';
import { questionsFor } from '../data/ask.js';
import { findRef, plainRef, withRef } from '../services/links.js';
import { fillLinkCards } from '../ui/link-card.js';
import { openLinkPicker, attachedChip } from '../ui/link-picker.js';

/* Hai ngăn: trò chuyện, và yêu cầu của người chưa được chấp nhận (?muc=yeu-cau). */
export async function inboxPage(params, query = {}) {
  const title = t('account.messages');
  const showRequests = query.muc === 'yeu-cau';
  const friendsBtn = hasFeature('banBe') && !showRequests && html`<a class="icon-btn" href="#/ban-be" aria-label="${t('friends.title')}">${icon('users')}</a>`;
  const page = (content, mount) => ({ title: showRequests ? t('chat.requests') : title, nav: null, body: html`<div class="inbox">${topBar({ title: showRequests ? t('chat.requests') : title, back: showRequests ? '#/tai-khoan/tin-nhan' : '#/', actions: !showRequests ? html`${friendsBtn}${bellButton()}` : '' })}${content}</div>`, mount });
  if (isDemo) return page(demoInbox());
  if (!getUser()) return page(guestState(t('messages.guest')));
  let [items, invite, myFriends] = await Promise.all([listConversations(), canInvite(), hasFeature('banBe') && !showRequests ? listFriends().catch(() => ({ friends: [], incoming: [] })) : { friends: [], incoming: [] }]);
  const view = (q = '') => {
    const asks = items.filter((c) => c.state === 'request');
    const talks = items.filter((c) => c.state !== 'request');
    const words = fold(q.trim());
    const shown = words ? talks.filter((c) => fold(`${c.otherName} ${c.title} ${c.lastBody}`).includes(words)) : talks;
    const talkSlices = talks.slice(0, 5);
    const talkIds = new Set(talks.map((c) => c.otherId));
    const extraFriends = (myFriends?.friends ?? []).filter((f) => !talkIds.has(f.id)).slice(0, Math.max(0, 5 - talkSlices.length));
    const hasRings = !showRequests && (talkSlices.length > 0 || extraFriends.length > 0);
    return { asks: !showRequests && (asks.length > 0 || talks.length > 0) && html`<a class="tl-row inbox-asks" href="#/tai-khoan/tin-nhan?muc=yeu-cau">${icon('m-people')}<span>${t('chat.requests')}</span>${asks.length > 0 && html`<b aria-label="${t('chat.requestsN', { n: asks.length })}">${asks.length}</b>`}${icon('chevron-right')}</a>`,
      rings: hasRings && html`<nav class="rings" aria-label="${t('chat.quick')}">${talkSlices.map((c) => html`<a href="#/tro-chuyen/${c.id}"><span class="ring">${avatar(c.otherName, '', c.otherAvatar)}</span><b>${c.otherName}</b></a>`)}${extraFriends.map((f) => html`<button type="button" data-action="chat" data-user="${f.id}"><span class="ring">${avatar(f.displayName, '', f.avatar)}</span><b>${f.displayName}</b></button>`)}</nav>`,
      list: showRequests ? requestList(asks) : words && !shown.length ? html`<p class="muted chat-none">${t('chat.noMatch', { q: q.trim() })}</p>` : inboxList(shown), canSearch: !showRequests && talks.length > 0 };
  };
  const first = view();
  return page(html`<h2 class="sr-only">${t(showRequests ? 'chat.requests' : 'chat.conversation')}</h2><div data-rings>${first.rings}</div>
    ${first.canSearch && html`<label class="inbox-find">${icon('m-search')}<input type="search" data-find placeholder="${t('chat.find')}" aria-label="${t('chat.find')}" autocomplete="off"></label>`}<div data-asks-row>${first.asks}</div>${pushInvite(invite)}<div data-inbox>${first.list}</div>`, (root) => {
    const el = root.querySelector('[data-inbox]');
    const find = root.querySelector('[data-find]');
    let ticks = 0;
    let asked = 0; // câu trả lời cũ về muộn không được đè lên câu mới
    const paint = () => { const v = view(find?.value); const put = (box, content) => { if (box && box.innerHTML !== String(content || '')) box.innerHTML = String(content || ''); }; put(root.querySelector('[data-asks-row]'), v.asks); put(root.querySelector('[data-rings]'), v.rings); el.innerHTML = String(v.list); };
    find?.addEventListener('input', paint);
    if (find) paint(); // quay lại hộp thư: ô tìm đã trống thì danh sách cũng phải đủ
    const stop = () => { offPing(); clearInterval(timer); };
    const pull = () => { if (!el.isConnected) { stop(); return; } asked += 1; const mine = asked; listConversations().then((next) => { if (!el.isConnected || mine !== asked) return; items = next; paint(); }).catch(() => {}); }; // mất mạng thì giữ danh sách đang có
    const offPing = onPing(pull);
    const timer = setInterval(() => { ticks += 1; if (document.visibilityState === 'visible' && (!isLive() || ticks % 6 === 0)) pull(); }, 10000);
  });
}
const isMissed = (c) => c.lastKind === 'call' && !c.lastMine && c.lastSeconds === 0;
const lastText = (c) => plainRef(c.lastBody, `📎 ${t('attach.preview')}`) || (isMissed(c) ? t('call.missed') : `${t({ video: 'chat.sentVideo', voice: 'chat.sentVoice', place: 'chat.sentPlace', call: 'call.voice' }[c.lastKind] ?? 'chat.photo')}${c.lastSeconds > 0 ? ` · ${clock(c.lastSeconds)}` : ''}`);
const inboxList = (items) => html`${items.length ? html`<div class="chat-rows">${items.map((c) => html`<article class="chat-row ${c.unread ? 'is-unread' : ''}">${avatar(c.otherName, '', c.otherAvatar)}
      <div><h3><a class="stretched" href="#/tro-chuyen/${c.id}">${c.otherName}</a><time>${timeAgo(c.lastAt)}</time></h3>
        <p class="chat-last ${isMissed(c) ? 'is-missed' : ''}">${c.lastMine && `${t('chat.you')}: `}${lastText(c)}</p>${c.title && html`<p class="chat-about">${c.title}</p>`}${c.state === 'waiting' && html`<p class="chat-wait">${icon('clock')}${t('chat.waiting')}</p>`}</div>${c.unread > 0 && html`<b class="badge" aria-label="${t('chat.unreadN', { n: c.unread })}">${c.unread}</b>`}</article>`)}</div>`
    : emptyState({ iconName: 'message-circle', title: t('chat.none'), text: t('chat.noneText'), action: html`<a class="btn btn-primary" href="#/kham-pha?tab=mua-ban">${t('account.exploreListings')}</a>` })}`;
const answerButtons = (c) => html`<button class="btn btn-small btn-primary" data-action="chat-accept" data-id="${c.id}">${t('chat.accept')}</button><button class="btn btn-small btn-quiet" data-action="chat-decline" data-id="${c.id}">${t('chat.decline')}</button><button class="btn btn-small btn-quiet is-danger" data-action="ask-block" data-id="${c.otherId}" data-name="${c.otherName}">${t('chat.blockShort')}</button>`;
const requestList = (items) => (items.length ? html`<p class="muted small chat-req-note">${t('chat.requestsNote')}</p><div class="chat-rows">${items.map((c) => html`<article class="chat-row chat-req">${avatar(c.otherName, '', c.otherAvatar)}
      <div><h3><a href="#/tro-chuyen/${c.id}">${c.otherName}</a><time>${timeAgo(c.lastAt)}</time></h3>${c.title && html`<p class="chat-about">${c.title}</p>`}<p class="chat-ask">${lastText(c)}</p>
        <div class="btn-row">${answerButtons(c)}</div></div></article>`)}</div>` : emptyState({ iconName: 'message-circle', title: t('chat.noRequests'), text: t('chat.noRequestsText') }));

const dayOf = (iso) => formatDate(iso);
const GAP = 3600000;
const productCard = (c) => {
  const inside = html`${photo(c.image, '')}<span><b>${c.title}</b><small data-price>${!c.listingId && t('chat.listingGone')}</small></span>`;
  return c.listingId ? html`<a class="chat-product" href="#/tin/${c.listingId}">${inside}<i>${t('chat.viewShort')}${icon('chevron-right')}</i></a>` : html`<div class="chat-product">${inside}</div>`;
};
/** Mỗi dòng là [khóa, html]; khóa để giữ nguyên phần tử cũ khi có tin mới, video và tin thoại đang phát không bị ngắt. */
function bubbles(rows, waiting) {
  let day = '';
  let before = 0;
  const lastMine = rows.filter((m) => m.isMine).pop();
  const lines = [];
  for (const m of rows) {
    const at = Date.parse(m.createdAt);
    const time = clockIn('Asia/Macau', new Date(m.createdAt));
    // Mốc giờ chỉ hiện khi sang ngày mới hoặc nghỉ hơn một giờ; giờ của từng tin hiện khi chạm vào tin.
    if (dayOf(m.createdAt) !== day) { day = dayOf(m.createdAt); lines.push([`day-${day}`, html`<li class="chat-day">${day} · ${time}</li>`]); } else if (at - before > GAP) lines.push([`at-${m.id}`, html`<li class="chat-day">${time}</li>`]);
    before = at;
    const state = m === lastMine && !waiting.length && t(m.isRead ? 'chat.seen' : 'chat.sent');
    const said = { ...m, body: findRef(m.body)?.rest ?? m.body }; // dịch phần chữ, không dịch link
    lines.push([m.id, html`<li class="bubble ${m.isMine ? 'is-mine' : ''}" data-message="${m.id}">${messageBody(m)}${translationSlot(said)}
      <div class="bubble-foot">${state && html`<small>${state}</small>`}<small class="bubble-time">${time}</small>${translateButton(said)}</div>
      ${!m.isMine && html`<button class="bubble-more" data-action="message-menu" data-id="${m.id}" data-text="${m.body}" aria-label="${t('chat.messageMenu')}">${icon('ellipsis')}</button>`}</li>`]);
  }
  for (const m of waiting) {
    lines.push([m.clientId, html`<li class="bubble is-mine is-waiting ${m.error ? 'is-failed' : ''}">${messageBody(m)}
      ${m.error ? html`<small role="alert">${icon('circle-alert')}${m.error}</small><span class="bubble-fix"><button class="text-btn" data-retry="${m.clientId}">${t('chat.retry')}</button><button class="text-btn" data-forget="${m.clientId}">${t('chat.discard')}</button></span>`
        : html`<small><span data-progress="${m.clientId}">${t('chat.sending')}</span></small>${(m.photo || m.media) && html`<span class="bubble-fix"><button class="text-btn" data-stop="${m.clientId}">${t('chat.stop')}</button></span>`}`}</li>`]);
  }
  return lines;
}

let kept = null; // mục đang chờ gửi kèm: { key: mã cuộc trò chuyện, url, title }

/* Phần dưới khung chat đổi theo trạng thái giữa hai người. */
const mode = (c) => (c.isBlocked ? 'blocked' : ['request', 'declined', 'closed'].includes(c.state) ? c.state : c.left === 0 ? 'locked' : c.state === 'open' ? 'open' : 'first');
// Nhắn cho hỗ trợ thì không phải chờ chấp nhận (bot_ho_tro_mo_dau.sql): thay lời báo giới hạn bằng lời dặn an toàn.
const firstNote = (c) => (c.otherId === SUPPORT_ID ? t('support.safe') : c.left === FIRST_LIMIT ? t('chat.firstNote', { n: FIRST_LIMIT }) : t('chat.firstLeft', { n: FIRST_LIMIT - c.left, max: FIRST_LIMIT }));
const tool = (name, label, attrs = '') => html`<button type="button" class="chat-tool" ${raw(attrs)} aria-label="${label}" title="${label}">${icon(name)}</button>`;
const fileTool = (name, label, attrs) => html`<label class="chat-tool" title="${label}">${icon(name)}<input type="file" ${raw(attrs)} aria-label="${label}"></label>`;
const composer = (c) => html`<form data-chat-form>
  ${mode(c) === 'first' && html`<p class="chat-first" data-first role="status">${firstNote(c)}</p>`}
  <div class="chat-asks" data-asks role="group" aria-label="${t('ask.title')}" hidden></div><div class="chat-picked" data-picked></div><div class="attach-chip" data-attached hidden></div><div class="chat-rec" data-rec hidden></div>
  <div class="chat-write" data-write>${mode(c) === 'open' ? html`${tool('m-plus', t('chat.more'), 'data-more aria-expanded="false"')}${fileTool('m-cam', t('chat.addPhoto'), 'data-photos accept="image/jpeg,image/png,image/webp" multiple')}` : html`${tool('m-grid', t('attach.add'), 'data-attach')}${tool('smile', t('chat.emoji'), 'data-emoji-toggle aria-expanded="false"')}`}
    <textarea name="body" rows="1" maxlength="${MESSAGE_LIMIT}" placeholder="${t('chat.placeholder')}" aria-label="${t('chat.placeholder')}"></textarea>${mode(c) === 'open' && c.isFull && tool('m-mic', t('chat.addVoice'), 'data-mic')}<button class="send" aria-label="${t('chat.send')}">${icon('m-send')}</button></div>
  ${mode(c) === 'open' && html`<div class="chat-tools" role="group" aria-label="${t('chat.tools')}" data-tools hidden>${tool('smile', t('chat.emoji'), 'data-emoji-toggle aria-expanded="false"')}${tool('m-grid', t('attach.add'), 'data-attach')}${matchMedia('(pointer: coarse)').matches && fileTool('camera', t('chat.takePhoto'), 'data-photos accept="image/*" capture="environment"')}
    ${c.isFull && html`${fileTool('video', t('chat.addVideo', { mb: VIDEO_MB, s: VIDEO_SECONDS }), `data-video accept="${VIDEO_TYPES.join()}"`)}${tool('map-pin', t('chat.sendPlace'), 'data-pick-place')}`}</div>`}
  <div class="emoji-panel" data-emoji-panel hidden></div></form>`;
const bar = (c) => ({
  blocked: () => html`<div class="chat-blocked"><span>${t('chat.youBlocked', { name: c.otherName })}</span><button class="btn btn-small btn-quiet" data-action="unblock" data-id="${c.otherId}">${t('chat.unblock')}</button></div>`,
  request: () => html`<div class="chat-answer"><p>${t('chat.requestAsk', { name: c.otherName })}</p><div class="btn-row">${answerButtons(c)}</div><button class="text-btn" data-action="report" data-type="conversation" data-id="${c.id}">${icon('flag')}${t('chat.report')}</button></div>`,
  declined: () => html`<div class="chat-blocked"><span>${t('chat.youDeclined', { name: c.otherName })}</span><button class="btn btn-small btn-primary" data-action="chat-accept" data-id="${c.id}">${t('chat.accept')}</button></div>`,
  closed: () => html`<p class="chat-shut" role="status">${t('chat.error.blocked')}</p>`,
  locked: () => html`<p class="chat-shut" role="status">${icon('clock')}<span>${t('chat.firstDone', { n: FIRST_LIMIT, name: c.otherName })}</span></p>`,
}[mode(c)]?.() ?? composer(c));

export async function threadPage({ id }, { soan = '' } = {}) {
  const page = (title, content) => ({ title, nav: null, body: html`${topBar({ title, back: '#/tai-khoan/tin-nhan' })}${content}` });
  if (isDemo) return demoThread(id);
  if (!getUser()) return page(t('account.messages'), guestState(t('messages.guest')));
  const [c, setting, first] = await Promise.all([getConversation(id), callSetting(), listMessages(id).catch((error) => { if (error.code === '22P02' || error.code === '22007') return { items: [] }; throw error; })]);
  if (!c) return page(t('account.messages'), notFound(t('chat.notFound'), t('chat.notFoundText')));
  const photoOf = await photosOfPeople([c.otherId]).catch(() => () => null);
  const menu = html`${setting !== null && html`<button class="icon-btn call-btn" data-action="call" data-id="${c.id}" aria-label="${t('call.start', { name: c.otherName })}" title="${t('call.title')}" ${mode(c) !== 'open' && raw('hidden')}>${icon('m-phone')}</button>`}<button class="icon-btn" data-action="chat-menu" data-id="${c.id}" data-other="${c.otherId}" data-name="${c.otherName}" data-blocked="${c.isBlocked ? '1' : ''}" aria-label="${t('menu.options')}">${icon('ellipsis')}</button>`;
  const head = html`<header class="chat-head"><button class="chat-back" data-action="back" data-fallback="#/tai-khoan/tin-nhan" aria-label="${t('action.back')}">${icon('m-back')}</button>
    <a class="chat-who" href="#/nguoi-dung/${c.otherId}">${avatar(c.otherName, '', photoOf(c.otherId))}<span><h1>${c.otherName}</h1><small>${t('chat.profile')}</small></span></a>${menu}</header>`;
  return { title: c.otherName, nav: 'messages', atEnd: true, body: html`<div class="thread">${head}${c.title && productCard(c)}
    <button class="btn btn-small btn-quiet chat-older" data-older hidden>${t('chat.older')}</button>
    <div role="log" aria-label="${t('account.messages')}"><ul class="chat-list" data-chat></ul></div>
    <div class="comment-bar" data-bar>${bar(c)}</div></div>`,
  mount: (root) => mountThread(root, c, first, soan.trim().slice(0, MESSAGE_LIMIT)) };
}

function mountThread(root, start, first, draft) {
  let c = start;
  const list = root.querySelector('[data-chat]');
  const older = root.querySelector('[data-older]');
  const barBox = root.querySelector('[data-bar]');
  let form = null;
  let asks = []; // câu hỏi soạn sẵn, chỉ khi người mua chưa nhắn gì về tin này
  const menu = root.querySelector('[data-action=chat-menu]');
  let rows = first.items;
  let waiting = pendingOf(c.id);
  const failed = new Map(waiting.filter((m) => !isSending(m.clientId)).map((m) => [m.clientId, m.refused ?? t('chat.notSent')])); // tin còn kẹt từ lần trước
  let latest = new Set(first.items.map((m) => m.id)); // những tin có trong lần tải gần nhất từ máy chủ
  older.hidden = !first.hasMore;

  const toEnd = () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
  const nearEnd = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 160;
  const translate = mountTranslate(list, { textOf: (id) => { const body = rows.find((m) => m.id === id)?.body ?? ''; return findRef(body)?.rest ?? body; }, around: (change) => { const stick = nearEnd(); change(); if (stick) toEnd(); } });
  let drawn = new Map(); // khóa -> { code, el }
  function paint(stick = nearEnd()) {
    menu.dataset.empty = rows.some((m) => !m.isMine) ? '' : '1'; // có tin của người kia rồi mới báo cáo được
    const lines = rows.length || waiting.length ? bubbles(rows, waiting.map((m) => ({ ...m, error: failed.get(m.clientId) }))) : [['hint', html`<li class="chat-hint">${t(c.title ? 'chat.hello' : 'chat.helloPerson')}<br><small>${t('chat.safety')}</small></li>`]];
    // Chỉ thay những dòng đã đổi: giữ chữ đang bôi đen, video và tin thoại đang phát.
    const next = lines.map(([key, line]) => { const code = String(line); const old = drawn.get(key); if (old?.code === code) return [key, old]; const box = document.createElement('template'); box.innerHTML = code; const el = box.content.firstElementChild; translate.fill(el); return [key, { code, el }]; });
    drawn = new Map(next);
    let at = list.firstElementChild;
    for (const [, { el }] of next) { if (el === at) at = at.nextElementSibling; else list.insertBefore(el, at); }
    while (at) { const gone = at; at = at.nextElementSibling; gone.remove(); }
    drawAsks();
    if (stick) toEnd();
    fillLinkCards(list, () => { if (stick) toEnd(); });
  }
  function drawAsks() {
    const box = form?.querySelector('[data-asks]');
    if (!box) return;
    const show = asks.length > 0 && !rows.some((m) => m.isMine) && !waiting.length;
    if (show && !box.firstChild) box.innerHTML = String(html`${asks.map((key) => html`<button type="button" class="chip" data-ask>${t(key)}</button>`)}`);
    box.hidden = !show;
  }
  function merge(items) {
    const known = new Map([...rows, ...items].map((m) => [m.id, m]));
    rows = [...known.values()].sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id < b.id ? -1 : 1));
    const arrived = new Set(items.filter((m) => m.isMine).map((m) => m.clientId)); // máy chủ đã có dù lần gửi trước báo lỗi
    if (waiting.some((m) => arrived.has(m.clientId))) { waiting = waiting.filter((m) => !arrived.has(m.clientId)); dropFromOutbox(c.id, [...arrived]); }
  }
  const seen = () => { if (document.visibilityState === 'visible' && !['request', 'declined'].includes(c.state) && rows.some((m) => !m.isMine && !m.isRead)) { rows = rows.map((m) => (m.isMine ? m : { ...m, isRead: true })); markConversationRead(c.id).catch(() => {}); } };

  // Tải lại phần mới nhất. Gọi dồn dập thì gộp thành một lần chạy tiếp theo.
  let loading = null;
  let queued = false;
  function pull() {
    if (loading) { queued = true; return; }
    if (c.state !== 'open') sync();
    loading = listMessages(c.id).then(({ items, hasMore }) => {
      if (!list.isConnected) return;
      // Lỡ nhiều hơn một trang: bỏ phần cũ để không hụt đoạn giữa. Tin vừa gửi từ máy này không tính là đã nối liền.
      if (hasMore && rows.length && !items.some((m) => latest.has(m.id))) { rows = rows.filter((m) => m.createdAt >= items[0].createdAt); older.hidden = false; }
      latest = new Set(items.map((m) => m.id));
      merge(items);
      paint();
      seen();
    }).catch(() => {}).finally(() => { loading = null; if (queued) { queued = false; pull(); } });
  }

  /** Hỏi lại trạng thái giữa hai người: đã được chấp nhận, hoặc không gửi được nữa. */
  function sync() {
    getConversation(c.id).then((next) => {
      if (!list.isConnected) return;
      if (!next) { refresh(); return; } // người kia đã xóa tài khoản
      const before = c;
      c = next;
      if (mode(before) !== mode(c) || before.left !== c.left) drawBar();
      if (before.state !== c.state) seen();
    }).catch(() => {});
  }

  // Việc gửi do services/chat.js làm; trang này chỉ hiện tiến độ và kết quả.
  const offDelivery = onDelivery(({ id, clientId, progress, saved, error, isGone }) => {
    if (id !== c.id || !list.isConnected) return;
    if (progress !== undefined) { const el = list.querySelector(`[data-progress="${clientId}"]`); if (el) el.textContent = t('chat.uploading', { n: Math.round(progress * 100) }); return; }
    failed.delete(clientId);
    if (saved) {
      merge([saved]);
      waiting = waiting.filter((m) => m.clientId !== clientId);
      // Đếm theo số tin của mình đang thấy, không trừ dồn: mạng chậm thì sync() có thể đã trừ tin này trước khi lệnh gửi trả lời.
      if (c.left !== null) { c = { ...c, state: 'waiting', left: Math.min(c.left, Math.max(0, FIRST_LIMIT - rows.filter((m) => m.isMine).length)) }; drawBar(); }
    } else if (error?.code === 'cancelled') { waiting = waiting.filter((m) => m.clientId !== clientId); toast(t('chat.cancelled')); } else if (error) {
      failed.set(clientId, error.code === 'network' ? t('chat.notSent') : error.message);
      if (['CB001', 'CB003', 'CB004'].includes(error.code)) sync();
      if (error instanceof AuthRequiredError) openGate(t('chat.gate'));
    } else if (isGone) waiting = waiting.filter((m) => m.clientId !== clientId);
    paint();
  });
  function drop(id) { discardMessage(c.id, waiting.find((m) => m.clientId === id)); waiting = waiting.filter((m) => m.clientId !== id); }

  list.addEventListener('click', (e) => {
    if (!e.target.closest('button, a, video')) e.target.closest('.bubble')?.classList.toggle('is-open'); // chạm vào tin: hiện giờ gửi
    const again = e.target.closest('[data-retry]')?.dataset.retry;
    const forget = e.target.closest('[data-forget]')?.dataset.forget;
    const halt = e.target.closest('[data-stop]')?.dataset.stop;
    if (halt) stopDelivery(halt);
    if (again) deliver(c.id, waiting.find((m) => m.clientId === again));
    if (forget) drop(forget);
    if (again || forget || halt) paint();
  });
  older.addEventListener('click', async () => {
    older.disabled = true;
    try {
      const { items, hasMore } = await listMessages(c.id, rows[0].createdAt);
      const before = document.documentElement.scrollHeight;
      merge(items);
      older.hidden = !hasMore;
      paint(false);
      window.scrollBy({ top: document.documentElement.scrollHeight - before, behavior: 'instant' });
    } catch (error) { toast(error.message, 'error'); }
    older.disabled = false;
  });

  /* Ô nhập và các công cụ. Vẽ lại khi trạng thái đổi; đang gõ dở thì giữ chữ và tiêu điểm. */
  let recorder = null;
  const endRecording = () => { recorder?.cancel(); recorder = null; };
  const queue = (items) => {
    waiting = [...waiting, ...items];
    items.forEach((m) => addToOutbox(c.id, m.media ? { ...m, media: { ...m.media, url: undefined } } : m));
    items.forEach((m) => deliver(c.id, m));
    paint(true);
  };
  function drawBar() {
    const note = barBox.querySelector('[data-first]');
    if (mode(c) === 'first' && note) { note.textContent = firstNote(c); return; }
    const text = form?.elements.body.value ?? '';
    const typing = form && document.activeElement === form.elements.body;
    endRecording();
    barBox.innerHTML = String(bar(c));
    const phone = root.querySelector('[data-action=call]');
    if (phone) phone.hidden = mode(c) !== 'open';
    mountForm();
    if (form && text) { form.elements.body.value = text; form.elements.body.dispatchEvent(new Event('input')); }
    if (form && typing) form.elements.body.focus();
  }
  function mountForm() {
    form = barBox.querySelector('[data-chat-form]');
    if (!form) return;
    const el = (name) => form.querySelector(`[data-${name}]`);
    const input = form.elements.body;
    const grow = () => { const stick = nearEnd(); input.style.height = 'auto'; input.style.height = `${Math.min(input.scrollHeight + 2, 130)}px`; if (stick) toEnd(); };
    input.addEventListener('input', grow);
    input.addEventListener('focus', () => { showEmoji(false); setTimeout(() => { if (list.isConnected) toEnd(); }, 300); }); // chờ bàn phím mở xong
    const send = form.querySelector('.send');
    const chip = el('attached');
    // Mục đã chọn để gắn; khung viết vẽ lại thì vẫn còn.
    const paintAttach = () => { const stick = nearEnd(); chip.hidden = kept?.key !== c.id; chip.innerHTML = String(attachedChip(chip.hidden ? null : kept)); if (stick) toEnd(); };
    paintAttach();
    chip.addEventListener('click', (e) => { if (e.target.closest('[data-attach-remove]')) { kept = null; paintAttach(); } });
    el('attach')?.addEventListener('click', () => openLinkPicker({ onPick: (found) => { kept = { key: c.id, ...found }; if (form.isConnected) paintAttach(); } }));
    const strip = el('picked');
    let picked = []; // { photo } hoặc { clientId, media }
    const drawPicked = () => {
      const stick = nearEnd();
      strip.innerHTML = String(html`${picked.map((p, i) => html`<div>${p.photo ? html`<img src="${p.photo}" alt="${t('post.photoN', { n: i + 1 })}">` : html`<video src="${p.media.url}#t=0.1" muted playsinline preload="metadata" aria-label="${t('chat.video')}"></video><span class="media-time">${clock(p.media.seconds)}</span>`}<button type="button" class="icon-btn" data-remove="${i}" aria-label="${t('post.removePhoto', { n: i + 1 })}">${icon('x')}</button></div>`)}`);
      if (stick) toEnd();
    };
    strip.addEventListener('click', (e) => { const b = e.target.closest('[data-remove]'); if (b) { const [gone] = picked.splice(Number(b.dataset.remove), 1); if (gone?.media) dropFile(gone.clientId); drawPicked(); } });
    const add = async (files, read) => {
      send.disabled = true;
      for (const file of files) {
        if (picked.length >= PHOTO_LIMIT) { toast(t('chat.maxPhotos', { n: PHOTO_LIMIT }), 'error'); break; }
        try { picked.push(await read(file)); } catch (error) { toast(`${file.name}: ${error.message}`, 'error'); }
      }
      send.disabled = false;
      drawPicked();
    };
    const holdMedia = (kind, blob, seconds) => { const clientId = crypto.randomUUID(); return { clientId, media: { kind, seconds, type: blob.type, url: holdFile(clientId, blob) } }; };
    form.querySelectorAll('[data-photos]').forEach((x) => x.addEventListener('change', () => { const files = [...x.files]; x.value = ''; add(files, async (file) => ({ photo: await shrinkImage(file, 1280) })); }));
    el('video')?.addEventListener('change', (e) => { const files = [...e.target.files]; e.target.value = ''; add(files, async (file) => { const seconds = await checkVideo(file); return holdMedia('video', await withoutPlace(file), seconds); }); });

    /* Emoji */
    const panel = el('emoji-panel');
    const showEmoji = (on) => { if (panel.hidden === !on) return; if (on && !panel.firstChild) panel.innerHTML = String(emojiPanel()); panel.hidden = !on; el('emoji-toggle').setAttribute('aria-expanded', String(on)); };
    el('more')?.addEventListener('click', () => { const on = el('tools').hidden; const stick = nearEnd(); el('tools').hidden = !on; el('more').setAttribute('aria-expanded', String(on)); if (!on) showEmoji(false); if (stick) toEnd(); });
    el('emoji-toggle').addEventListener('click', () => { const on = panel.hidden; if (on) input.blur(); showEmoji(on); });
    panel.addEventListener('click', (e) => {
      const emoji = e.target.closest('[data-emoji]')?.dataset.emoji;
      if (!emoji || input.value.length + emoji.length > MESSAGE_LIMIT) return;
      input.setRangeText(emoji, input.selectionStart, input.selectionEnd, 'end');
      grow();
    });

    /* Tin thoại: bấm micro để ghi, dừng để nghe lại rồi mới gửi, hủy thì không giữ lại gì. */
    const box = el('rec');
    const showRec = (content) => { box.hidden = !content; el('write').hidden = Boolean(content); if (content) { el('tools').hidden = true; el('more')?.setAttribute('aria-expanded', 'false'); } box.innerHTML = content ? String(content) : ''; };
    let voice = null;
    el('mic')?.addEventListener('click', async (e) => {
      const button = e.currentTarget;
      button.disabled = true;
      showEmoji(false);
      const mine = form; // trong lúc hỏi quyền, phần dưới có thể vẽ lại hoặc mất hẳn (bị chặn)
      try {
        const next = await record({
          onTick: (s) => { const time = box.querySelector('time'); if (time) time.textContent = clock(s); },
          onDone: ({ blob, seconds }) => {
            recorder = null;
            if (!list.isConnected) return;
            if (!blob.size) { showRec(null); toast(t('chat.micFailed'), 'error'); return; }
            voice = holdMedia('voice', blob, seconds);
            showRec(html`<button type="button" class="chat-tool" data-rec-cancel aria-label="${t('chat.recCancel')}">${icon('trash-2')}</button>${messageBody({ media: voice.media })}<button type="button" class="send" data-rec-send aria-label="${t('chat.send')}">${icon('m-send')}</button>`);
          },
        });
        if (!list.isConnected || !mine.isConnected) { next.cancel(); return; } // đã rời trang, hoặc ô ghi âm không còn, trong lúc hỏi quyền
        recorder = next;
        showRec(html`<button type="button" class="chat-tool" data-rec-cancel aria-label="${t('chat.recCancel')}">${icon('trash-2')}</button><span class="rec-live"><i></i><span role="status">${t('chat.recording')}</span><time>0:00</time><small>/ ${clock(VOICE_SECONDS)}</small></span><button type="button" class="send is-stop" data-rec-stop aria-label="${t('chat.recStop')}">${icon('square')}</button>`);
      } catch (error) { toast(error.message, 'error'); } finally { button.disabled = false; }
    });
    box.addEventListener('click', (e) => {
      if (e.target.closest('[data-rec-stop]')) recorder?.stop();
      if (e.target.closest('[data-rec-cancel]')) { endRecording(); if (voice) dropFile(voice.clientId); voice = null; showRec(null); }
      if (e.target.closest('[data-rec-send]') && voice) { const m = { ...voice, body: '' }; voice = null; showRec(null); queue([m]); }
    });

    el('pick-place')?.addEventListener('click', () => { showEmoji(false); pickPlace((place) => queue([{ clientId: crypto.randomUUID(), body: '', place }])); });

    // Câu soạn sẵn nối thêm vào ô nhập, để hỏi mấy điều trong một tin; người dùng tự bấm gửi.
    el('asks').addEventListener('click', (e) => {
      const text = e.target.closest('[data-ask]')?.textContent;
      if (!text || input.value.includes(text)) return;
      const next = `${input.value.trimEnd()}${input.value.trim() ? ' ' : ''}${text}`;
      if (next.length > MESSAGE_LIMIT) return;
      input.value = next;
      grow();
    });
    drawAsks();
    send.addEventListener('pointerdown', (e) => e.preventDefault()); // giữ bàn phím mở sau khi gửi
    // Máy tính: Enter để gửi. Đang gõ dấu tiếng Việt hoặc pinyin thì Enter chỉ chốt chữ.
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); form.requestSubmit(); } });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const body = withRef(input.value, kept?.key === c.id ? kept.url : '');
      if (send.disabled || (!body && !picked.length)) return;
      if (body.length > MESSAGE_LIMIT) { toast(t('attach.tooLong'), 'error'); return; }
      if (c.left !== null && waiting.length >= c.left) { toast(t(waiting.some((m) => failed.has(m.clientId)) ? 'chat.error.unsent' : 'chat.error.wait'), 'error'); return; } // tin trước còn đang gửi hoặc gửi hỏng, không xếp quá số tin mở đầu
      // Mỗi ảnh hoặc video là một tin; chữ đi cùng tệp cuối để hộp thư hiện đúng chữ đó.
      const items = picked.length ? picked.map((p, i) => ({ clientId: crypto.randomUUID(), ...p, body: i === picked.length - 1 ? body : '' })) : [{ clientId: crypto.randomUUID(), body }];
      input.value = '';
      picked = [];
      kept = null;
      paintAttach();
      drawPicked();
      showEmoji(false);
      grow();
      queue(items);
    });
  }
  // Chừa chỗ cho phần dưới, cao thấp tùy lúc. Rời trang thì phần tử mất, chiều cao về 0 và biến được gỡ.
  new ResizeObserver(([entry], self) => {
    if (!barBox.isConnected) { self.disconnect(); document.body.style.removeProperty('--bar'); return; }
    const stick = nearEnd();
    document.body.style.setProperty('--bar', `${Math.round(entry.borderBoxSize[0].blockSize)}px`);
    if (stick) toEnd();
  }).observe(barBox, { box: 'border-box' });
  const stopVoice = mountVoice(root.querySelector('[data-chat]').parentElement);
  const stopPreview = mountVoice(barBox);
  mountForm();

  const offPing = onPing(({ event, conversationId }) => { if (!list.isConnected) { stop(); return; } if (event === 'sync' || conversationId === c.id) pull(); });
  // Dự phòng khi kênh tức thì không nối được: tự hỏi lại mỗi 5 giây; đã nối thì chỉ kiểm lại mỗi phút.
  let ticks = 0;
  const timer = setInterval(() => { if (!list.isConnected) { stop(); return; } ticks += 1; if (document.visibilityState === 'visible' && (!isLive() || ticks % 12 === 0)) pull(); else if (document.visibilityState === 'visible' && ticks % 2 === 0 && ['locked', 'closed'].includes(mode(c))) sync(); }, 5000); // bỏ chặn thì không có tín hiệu báo tới, nên phải hỏi lại
  const onResize = () => { if (list.isConnected && document.activeElement === form?.elements.body) toEnd(); };
  window.visualViewport?.addEventListener('resize', onResize);
  function stop() { translate.stop(); endRecording(); stopVoice(); stopPreview(); offPing(); offDelivery(); clearInterval(timer); window.visualViewport?.removeEventListener('resize', onResize); }

  // Rời trang thì dừng ghi âm và dừng phát ngay, không đợi nhịp kiểm tra sau.
  window.addEventListener('hashchange', () => setTimeout(() => { if (!list.isConnected) stop(); }, 1500), { once: true });
  // Câu soạn sẵn (nút "Mình muốn nhận"): chỉ điền vào ô còn trống, người dùng tự bấm gửi. Bỏ khỏi địa chỉ để quay lại thì không điền lần nữa.
  if (draft) {
    replaceRoute(buildHash(`/tro-chuyen/${c.id}`));
    const input = form?.elements.body;
    if (input && !input.value) { input.value = draft; input.dispatchEvent(new Event('input')); }
  }
  // Đọc tin đăng để hiện giá ở dải trên cùng, và câu hỏi soạn sẵn khi người mua chưa nhắn gì.
  if (c.listingId) getListing(c.listingId).then((l) => {
    if (!l || !list.isConnected) return;
    const price = root.querySelector('.chat-product [data-price]');
    if (price) price.innerHTML = String(priceText(l));
    if (!c.isSeller && !rows.some((m) => m.isMine) && ['first', 'open'].includes(mode(c))) { asks = questionsFor(l); drawAsks(); }
  }).catch(() => {});
  if (c.otherId === SUPPORT_ID && !draft) asks = SUPPORT_ASKS;
  paint(true);
  seen();
  if (navigator.onLine) waiting.filter((m) => !m.refused).forEach((m) => deliver(c.id, m));
}
