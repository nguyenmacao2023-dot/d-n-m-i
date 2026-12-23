// Hộp thư (#/tai-khoan/tin-nhan) và một cuộc trò chuyện (#/tro-chuyen/:id).
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isDemo } from '../core/config.js';
import { clockIn, formatDate, timeAgo } from '../core/format.js';
import { icon } from '../ui/icons.js';
import { getUser, AuthRequiredError } from '../services/session.js';
import { openGate } from '../ui/auth.js';
import { toast } from '../ui/overlay.js';
import { topBar, guestState, emptyState, notFound, photo, avatar, chatPhoto, pushInvite } from '../ui/components.js';
import { canInvite } from '../services/push.js';
import { shrinkImage } from '../ui/image.js';
import { MESSAGE_LIMIT, PHOTO_LIMIT, listConversations, getConversation, listMessages, sendMessage, markConversationRead, readOutbox, addToOutbox, dropFromOutbox, discardMessage } from '../services/chat.js';
import { onPing, isLive } from '../services/realtime.js';

const noDemo = () => emptyState({ iconName: 'message-circle', title: t('chat.noDemo'), text: t('chat.noDemoText'), action: html`<button class="btn btn-primary" data-action="exit-demo">${t('demo.exit')}</button>` });

export async function inboxPage() {
  const title = t('account.messages');
  const page = (content, mount) => ({ title, nav: 'messages', body: html`${topBar({ title, back: '#/tai-khoan' })}${content}`, mount });
  if (isDemo) return page(noDemo());
  if (!getUser()) return page(guestState(t('messages.guest')));
  const [items, invite] = await Promise.all([listConversations(), canInvite()]);
  return page(html`<h2 class="sr-only">${t('chat.conversation')}</h2>${pushInvite(invite)}<div data-inbox>${inboxList(items)}</div>`, (root) => {
    const el = root.querySelector('[data-inbox]');
    let ticks = 0;
    const stop = () => { offPing(); clearInterval(timer); };
    const pull = () => { if (!el.isConnected) { stop(); return; } listConversations().then((items) => { el.innerHTML = String(inboxList(items)); }).catch(() => {}); }; // mất mạng thì giữ danh sách đang có
    const offPing = onPing(pull);
    const timer = setInterval(() => { ticks += 1; if (document.visibilityState === 'visible' && (!isLive() || ticks % 6 === 0)) pull(); }, 10000);
  });
}
const inboxList = (items) => html`${items.length ? html`<div class="row-list">${items.map((c) => html`<article class="store-row chat-row ${c.unread ? 'is-unread' : ''}">${avatar(c.otherName, '', c.otherAvatar)}
      <div class="store-row-body"><h3><a class="stretched" href="#/tro-chuyen/${c.id}">${c.otherName}</a><time>${timeAgo(c.lastAt)}</time></h3>
        ${c.title && html`<p class="chat-about">${c.title}</p>`}<p class="chat-last"><span>${c.lastMine && `${t('chat.you')}: `}${c.lastBody || t('chat.photo')}</span>${c.unread > 0 && html`<b class="badge" aria-label="${t('chat.unreadN', { n: c.unread })}">${c.unread}</b>`}</p></div></article>`)}</div>`
    : emptyState({ iconName: 'message-circle', title: t('chat.none'), text: t('chat.noneText'), action: html`<a class="btn btn-primary" href="#/kham-pha?tab=mua-ban">${t('account.exploreListings')}</a>` })}`;

const dayOf = (iso) => formatDate(iso);
const productCard = (c) => {
  const inside = html`${photo(c.image, '')}<span><b>${c.title}</b><small>${t(c.listingId ? 'chat.viewListing' : 'chat.listingGone')}</small></span>`;
  return c.listingId ? html`<a class="chat-product" href="#/tin/${c.listingId}">${inside}${icon('chevron-right')}</a>` : html`<div class="chat-product">${inside}</div>`;
};
const content = (m) => html`${typeof m.photo === 'string' && chatPhoto(m.photo)}${m.body && html`<p>${m.body}</p>`}`;
function bubbles(rows, waiting) {
  let day = '';
  const lastMine = rows.filter((m) => m.isMine).pop();
  return html`${rows.map((m) => {
    const isNewDay = dayOf(m.createdAt) !== day;
    day = dayOf(m.createdAt);
    return html`${isNewDay && html`<li class="chat-day">${day}</li>`}<li class="bubble ${m.isMine ? 'is-mine' : ''}" data-message="${m.id}">${content(m)}
      <small>${clockIn('Asia/Macau', new Date(m.createdAt))}${m === lastMine && !waiting.length && ` · ${t(m.isRead ? 'chat.seen' : 'chat.sent')}`}</small>
      ${!m.isMine && html`<button class="bubble-more" data-action="message-menu" data-id="${m.id}" data-text="${m.body}" aria-label="${t('chat.messageMenu')}">${icon('ellipsis')}</button>`}</li>`;
  })}${waiting.map((m) => html`<li class="bubble is-mine is-waiting ${m.error ? 'is-failed' : ''}">${content(m)}
      ${m.error ? html`<small role="alert">${icon('circle-alert')}${m.error}</small><span class="bubble-fix"><button class="text-btn" data-retry="${m.clientId}">${t('chat.retry')}</button><button class="text-btn" data-forget="${m.clientId}">${t('chat.discard')}</button></span>` : html`<small>${t('chat.sending')}</small>`}</li>`)}`;
}

export async function threadPage({ id }) {
  const page = (title, content, mount, extra = '') => ({ title, nav: 'messages', atEnd: Boolean(mount), body: html`${topBar({ title, back: '#/tai-khoan/tin-nhan', actions: extra })}${content}`, mount });
  if (isDemo) return page(t('account.messages'), noDemo());
  if (!getUser()) return page(t('account.messages'), guestState(t('messages.guest')));
  const [c, first] = await Promise.all([getConversation(id), listMessages(id).catch((error) => { if (error.code === '22P02' || error.code === '22007') return { items: [] }; throw error; })]);
  if (!c) return page(t('account.messages'), notFound(t('chat.notFound'), t('chat.notFoundText')));
  const menu = html`<button class="icon-btn" data-action="chat-menu" data-id="${c.id}" data-other="${c.otherId}" data-name="${c.otherName}" data-blocked="${c.isBlocked ? '1' : ''}" aria-label="${t('menu.options')}">${icon('ellipsis')}</button>`;
  return page(c.otherName, html`${c.title && productCard(c)}
    <button class="btn btn-small btn-quiet chat-older" data-older hidden>${t('chat.older')}</button>
    <div role="log" aria-label="${t('account.messages')}"><ul class="chat-list" data-chat></ul></div>
    <div class="comment-bar">${c.isBlocked ? html`<div class="chat-blocked"><span>${t('chat.youBlocked', { name: c.otherName })}</span><button class="btn btn-small btn-quiet" data-action="unblock" data-id="${c.otherId}">${t('chat.unblock')}</button></div>`
      : html`<form data-chat-form><div class="chat-picked" data-picked></div><div><label class="pick chat-pick">${icon('image-plus')}<input type="file" accept="image/jpeg,image/png,image/webp" multiple aria-label="${t('chat.addPhoto')}"></label><textarea name="body" rows="1" maxlength="${MESSAGE_LIMIT}" placeholder="${t('chat.placeholder')}" aria-label="${t('chat.placeholder')}"></textarea><button class="send" aria-label="${t('comment.send')}">${icon('send')}</button></div></form>`}</div>`,
  (root) => mountThread(root, c, first), menu);
}

function mountThread(root, c, first) {
  const list = root.querySelector('[data-chat]');
  const older = root.querySelector('[data-older]');
  const form = root.querySelector('[data-chat-form]');
  const menu = root.querySelector('[data-action=chat-menu]');
  let rows = first.items;
  const failed = new Map(readOutbox(c.id).map((m) => [m.clientId, t('chat.notSent')])); // tin còn kẹt từ lần trước
  let waiting = readOutbox(c.id);
  older.hidden = !first.hasMore;

  const toEnd = () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
  const nearEnd = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 160;
  let shown = '';
  function paint(stick = nearEnd()) {
    menu.dataset.empty = rows.some((m) => !m.isMine) ? '' : '1'; // có tin của người kia rồi mới báo cáo được
    const next = String(rows.length || waiting.length ? bubbles(rows, waiting.map((m) => ({ ...m, error: failed.get(m.clientId) }))) : html`<li class="chat-hint">${t(c.title ? 'chat.hello' : 'chat.helloPerson')}<br><small>${t('chat.safety')}</small></li>`);
    if (next !== shown) { shown = next; list.innerHTML = next; } // giữ nguyên chữ đang bôi đen khi không có gì mới
    if (stick) toEnd();
  }
  function merge(items) {
    const known = new Map([...rows, ...items].map((m) => [m.id, m]));
    rows = [...known.values()].sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id < b.id ? -1 : 1));
    const arrived = new Set(items.filter((m) => m.isMine).map((m) => m.clientId)); // máy chủ đã có dù lần gửi trước báo lỗi
    if (waiting.some((m) => arrived.has(m.clientId))) { waiting = waiting.filter((m) => !arrived.has(m.clientId)); dropFromOutbox(c.id, [...arrived]); }
  }
  const seen = () => { if (document.visibilityState === 'visible' && rows.some((m) => !m.isMine && !m.isRead)) { rows = rows.map((m) => (m.isMine ? m : { ...m, isRead: true })); markConversationRead(c.id).catch(() => {}); } };

  // Tải lại phần mới nhất. Gọi dồn dập thì gộp thành một lần chạy tiếp theo.
  let loading = null;
  let queued = false;
  function pull() {
    if (loading) { queued = true; return; }
    loading = listMessages(c.id).then(({ items, hasMore }) => {
      if (!list.isConnected) return;
      const known = new Set(rows.map((m) => m.id));
      if (hasMore && rows.length && !items.some((m) => known.has(m.id))) { rows = []; older.hidden = false; } // lỡ nhiều hơn một trang: bỏ phần cũ để không hụt đoạn giữa
      merge(items);
      paint();
      seen();
    }).catch(() => {}).finally(() => { loading = null; if (queued) { queued = false; pull(); } });
  }

  // Gửi lần lượt để giữ đúng thứ tự.
  let line = Promise.resolve();
  function deliver(m) {
    failed.delete(m.clientId);
    line = line.then(async () => {
      if (!waiting.some((x) => x.clientId === m.clientId)) return;
      try {
        const saved = await sendMessage(c.id, m);
        merge([saved]);
      } catch (error) {
        failed.set(m.clientId, error.code === 'network' ? t('chat.notSent') : error.message);
        if (error instanceof AuthRequiredError && list.isConnected) openGate(t('chat.gate'));
      }
      if (list.isConnected) paint();
    });
  }
  const retryAll = () => { waiting.filter((m) => failed.has(m.clientId)).forEach(deliver); paint(); };

  list.addEventListener('click', (e) => {
    const again = e.target.closest('[data-retry]')?.dataset.retry;
    const forget = e.target.closest('[data-forget]')?.dataset.forget;
    if (again) deliver(waiting.find((m) => m.clientId === again));
    if (forget) { discardMessage(c.id, waiting.find((m) => m.clientId === forget)); waiting = waiting.filter((m) => m.clientId !== forget); }
    if (again || forget) paint();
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

  if (form) {
    const input = form.elements.body;
    const grow = () => { const stick = nearEnd(); input.style.height = 'auto'; input.style.height = `${Math.min(input.scrollHeight + 2, 130)}px`; if (stick) toEnd(); };
    input.addEventListener('input', grow);
    input.addEventListener('focus', () => setTimeout(() => { if (list.isConnected) toEnd(); }, 300)); // chờ bàn phím mở xong
    const send = form.querySelector('.send');
    const strip = form.querySelector('[data-picked]');
    const picker = form.querySelector('.pick input');
    let picked = [];
    const drawPicked = () => {
      const stick = nearEnd();
      strip.innerHTML = String(html`${picked.map((src, i) => html`<div><img src="${src}" alt="${t('post.photoN', { n: i + 1 })}"><button type="button" class="icon-btn" data-remove="${i}" aria-label="${t('post.removePhoto', { n: i + 1 })}">${icon('x')}</button></div>`)}`);
      document.body.classList.toggle('has-picked', picked.length > 0);
      if (stick) toEnd();
    };
    drawPicked();
    strip.addEventListener('click', (e) => { const b = e.target.closest('[data-remove]'); if (b) { picked.splice(Number(b.dataset.remove), 1); drawPicked(); } });
    picker.addEventListener('change', async () => {
      const files = [...picker.files];
      picker.value = '';
      send.disabled = true;
      for (const file of files) {
        if (picked.length >= PHOTO_LIMIT) { toast(t('chat.maxPhotos', { n: PHOTO_LIMIT }), 'error'); break; }
        try { picked.push(await shrinkImage(file, 1280)); } catch (error) { toast(`${file.name}: ${error.message}`, 'error'); }
      }
      send.disabled = false;
      drawPicked();
    });
    send.addEventListener('pointerdown', (e) => e.preventDefault()); // giữ bàn phím mở sau khi gửi
    // Máy tính: Enter để gửi. Đang gõ dấu tiếng Việt hoặc pinyin thì Enter chỉ chốt chữ.
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); form.requestSubmit(); } });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const body = input.value.trim();
      if (send.disabled || (!body && !picked.length)) return;
      // Mỗi ảnh là một tin; chữ đi cùng ảnh cuối để hộp thư hiện đúng chữ đó.
      const items = picked.length ? picked.map((photo, i) => ({ clientId: crypto.randomUUID(), body: i === picked.length - 1 ? body : '', photo })) : [{ clientId: crypto.randomUUID(), body }];
      waiting = [...waiting, ...items];
      items.forEach((m) => addToOutbox(c.id, m));
      input.value = '';
      picked = [];
      drawPicked();
      grow();
      items.forEach(deliver);
      paint(true);
    });
  }

  const offPing = onPing(({ event, conversationId }) => { if (!list.isConnected) { stop(); return; } if (event === 'sync' || conversationId === c.id) pull(); });
  // Dự phòng khi kênh tức thì không nối được: tự hỏi lại mỗi 5 giây; đã nối thì chỉ kiểm lại mỗi phút.
  let ticks = 0;
  const timer = setInterval(() => { if (!list.isConnected) { stop(); return; } ticks += 1; if (document.visibilityState === 'visible' && (!isLive() || ticks % 12 === 0)) pull(); }, 5000);
  const onResize = () => { if (list.isConnected && document.activeElement === form?.elements.body) toEnd(); };
  window.addEventListener('online', retryAll);
  window.visualViewport?.addEventListener('resize', onResize);
  function stop() { offPing(); clearInterval(timer); window.removeEventListener('online', retryAll); window.visualViewport?.removeEventListener('resize', onResize); }

  paint(true);
  seen();
}
