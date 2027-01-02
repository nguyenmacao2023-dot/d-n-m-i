// Mọi nút dùng chung khai báo data-action="..." và được xử lý tại đây.
import { setThemeChoice } from '../core/theme.js';
import { setTextSize } from '../core/text-size.js';
import { t, lang, LANGS, setLang, AUTO, langChoice, deviceLang, deviceTag } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { openSheet, closeSheet, toast } from './overlay.js';
import { buildHash, goBack, refresh, navigate, parseHash, replaceRoute } from '../core/router.js';
import { AREAS, areaName, isDemo, hasShops, hasFeature } from '../core/config.js';
import { getUser } from '../services/session.js';
import { timeAgo } from '../core/format.js';
import { clearDrafts, clearDraft, readDraft } from '../core/draft.js';
import { toggleSearch, isSaved, savedSearches, clearSeen, noteOf, writeNote, NOTE_LENGTH, MAX_NOTES, MAX_SEARCHES } from '../core/mine.js';
import { toldSearches, setTold } from '../services/searches.js';
import { saveSearchButton, noteInner } from './mine.js';
import { openLogin, openGate, quickLogin } from './auth.js';
import { startConversation, startDirectConversation, respondRequest, clearOutbox, readReportedChat } from '../services/chat.js';
import { setCallSetting } from '../services/calls.js';
import { pushState, neverAsked, enablePush, disablePush, testPush, pushShowsText, setPushShowsText, closePush, inviteLater, canInvite } from '../services/push.js';
import { reviewReport, hideContent, setRole, reviewRequest, setStoreVerified, dismissVisit } from '../services/admin.js';
import { viewPhoto } from './viewer.js';
import { installActions } from './install-bar.js';
import { withdrawRequest } from '../services/merchant.js';
import { askVisit, cancelVisit, boostStore, unboostStore, logHit } from '../services/shops.js';
import { availabilityOf, isFree } from '../data/categories.js';
import { clearStore, readStore, writeStore } from '../core/storage.js';
import { signInDemo, signOut, requireUser, AuthRequiredError, isDeviceAccount, hasDeviceAccount } from '../services/session.js';
import { deletePost, deleteComment, toggleLike, toggleFollowUser, setBlocked, setProfilePublic, reportContent, getPerson, getPost } from '../services/social.js';
import { REPORT_REASONS, LIMITS, hasListingText } from '../services/rules.js';
import { toggleFavorite, dropFavorites, toggleFollow, getStore, getListing, setListingStatus, renewListing, setListingAvailable, deleteListing, deleteStore, markNotificationsRead } from '../services/marketplace.js';

/** Địa chỉ để gửi cho người khác. Trên Vercel, các trang dưới đây có địa chỉ riêng kèm tên và ảnh (api/page.mjs); nơi khác, hoặc trang khác, dùng địa chỉ có dấu #.
    Danh mục và công cụ đang lọc hoặc đang điền số thì phần sau dấu ? là thứ người gửi muốn cho xem, nên giữ nguyên địa chỉ có dấu #. */
export function shareUrl(hash, { origin, hostname, pathname } = location) {
  const page = /\.vercel\.app$/.test(hostname) && (/^#(\/(?:tin|cua-hang|bai|dia-diem|co-quan|su-kien)\/[a-z0-9-]+)(?:\?|$)/i.exec(hash) ?? /^#(\/(?:danh-muc|phap-luat)\/[a-z0-9-]+)$/i.exec(hash) ?? /^#(\/(?:phap-luat|co-quan|dia-diem|su-kien|cua-hang|ban-do|xe-buyt|ty-gia|tinh-luong|chia-tien|giay-to|so-gui-tien|cau-noi|lich|thoi-tiet))$/i.exec(hash));
  return page ? origin + page[1] : `${origin}${pathname}${hash}`;
}

export const getArea = () => { const a = readStore('area', ''); return AREAS.some((x) => x.id === a) ? a : ''; };

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast(t('action.copied'));
  } catch {
    toast(t('action.copyFailed', { text }), 'error');
  }
}

// Chưa ghim tọa độ thì tìm theo địa chỉ; thêm "Macau" để Google không tìm nhầm sang nước khác.
export function directionsUrl(store) {
  const query = store.hasMap ? `${store.latitude},${store.longitude}` : /maca[uo]|澳[門门]/i.test(store.address) ? store.address : `${store.address}, Macau`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function openLocation(store) {
  const { latitude: lat, longitude: lng } = store;
  const d = 0.004;
  const embed = store.hasMap && `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d},${lat - d},${lng + d},${lat + d}&layer=mapnik&marker=${lat},${lng}`;
  const sheet = openSheet(t('store.location'), html`
    ${embed ? html`<iframe class="map" src="${embed}" title="${t('store.mapOf', { name: store.name })}" loading="lazy" referrerpolicy="no-referrer"></iframe>`
      : html`<p class="notice">${icon('info')}<span>${t('store.noPin')}</span></p>`}
    <p class="sheet-text"><b>${store.name}</b><br>${store.address}</p>
    <div class="btn-row"><button class="btn btn-quiet" data-action="copy" data-text="${store.address}">${icon('copy')}${t('action.copy')}</button>
    <a class="btn btn-primary" href="${directionsUrl(store)}" target="_blank" rel="noopener noreferrer">${icon('navigation')}${t('contact.directions')}</a></div>`);
  if (hasShops) sheet.querySelector('a.btn-primary').addEventListener('click', () => logHit(store.id, 'direction'));
}

/* Theo dõi mà không bật thông báo thì khó biết quán có gì mới. Đã bấm "Để sau" thì nghỉ một tháng. */
async function invitePush(name) {
  if (!await canInvite()) return false;
  const install = await pushState() === 'install'; // iPhone: phải thêm vào Màn hình chính trước
  openSheet(t('shop.push.title', { name }), html`<div data-follow-push><p class="sheet-text">${t(install ? 'push.install' : 'push.inviteText')}</p>
    ${install && html`<ol class="steps-list"><li>${t('push.install1')}</li><li>${t('push.install2')}</li><li>${t('push.install3')}</li></ol>`}
    <div class="btn-row"><button class="btn btn-quiet" data-action="follow-push-later">${t('gate.later')}</button>${!install && html`<button class="btn btn-primary" data-action="follow-push">${icon('bell')}${t('shop.push.on')}</button>`}</div></div>`);
  return true;
}

/* Bật chuông của một tìm kiếm. Hỏi quyền thông báo trước mọi việc khác, vì Safari chỉ cho hỏi trong lúc bấm. */
async function tellOn(id) {
  const asked = neverAsked() ? enablePush().then(() => true, () => false) : null;
  const { searchRule } = await import('../pages/browse.js');
  await setTold(id, true, await searchRule(id));
  if (!isSaved(id)) toggleSearch(id); // tắt chuông rồi vẫn còn trong danh sách đã lưu
  closeSheet();
  const push = await asked || await pushState() === 'on';
  toast(t(push ? 'saved.tellOn' : 'saved.tellOnApp'));
  refresh();
}

const paintLikes = (id, n) => document.querySelectorAll(`[data-likes="${CSS.escape(id)}"]`).forEach((s) => { s.textContent = n ? t('post.likes', { n }) : ''; });

// Trong dòng tin chỉ đổi nút tại chỗ: tải lại sẽ xếp hạng lại và làm bài viết nhảy vị trí.
function afterFollow(action, id, isFollowed) {
  closeSheet();
  if (!document.querySelector('#main .feed')) { refresh(); return; }
  document.querySelectorAll(`[data-action="${action}"][data-id="${CSS.escape(id)}"]`).forEach((b) => {
    b.setAttribute('aria-pressed', String(isFollowed));
    b.textContent = isFollowed ? t('follow.following') : t('follow.follow');
  });
}

async function openPostMenu({ id, mine, type, listing, hidden }) {
  const author = type === 'listing' ? (await getPost(id))?.author : null;
  const row = (attrs, i, label) => html`<button ${attrs}>${icon(i)}<span>${label}</span></button>`;
  const path = type === 'listing' ? `#/tin/${listing}` : `#/bai/${id}`;
  openSheet(t('menu.options'), html`<div class="menu-list">
    ${mine === 'true' && type === 'community' && html`${!hidden && html`<a href="#/bai/${id}/sua">${icon('pencil')}<span>${t('post.edit')}</span></a>`}
      ${row(html`data-action="ask-delete-post" data-id="${id}"`, 'trash-2', t('post.delete'))}`}
    ${mine === 'true' && type === 'listing' && html`${row(html`data-action="manage-listing" data-id="${listing}"`, 'settings', t('listing.manage'))}`}
    ${author?.canFollow && !author.isMe && row(html`data-action="${author.kind === 'store' ? 'follow' : 'follow-user'}" data-id="${author.id}"`, author.isFollowed ? 'check' : 'user-plus', t(author.isFollowed ? 'follow.unfollowName' : 'follow.followName', { name: author.name }))}
    ${row(html`data-action="copy" data-text="${shareUrl(path)}"`, 'copy', t('action.copyLink'))}
    ${mine !== 'true' && row(html`data-action="report" data-type="${type === 'listing' ? 'listing' : 'post'}" data-id="${type === 'listing' ? listing : id}"`, 'flag', type === 'listing' ? t('report.listing') : t('report.post'))}</div>`);
}

async function openManage(id) {
  const l = await getListing(id);
  if (!l) throw new Error(t('error.notFound'));
  const labels = availabilityOf(l);
  const status = (to, i, label) => html`<button data-action="set-status" data-id="${id}" data-to="${to}">${icon(i)}<span>${label}</span></button>`;
  openSheet(t('listing.manage'), html`<p class="sheet-text"><b>${l.title}</b></p><div class="menu-list">
    <a href="#/tin/${id}/sua">${icon('pencil')}<span>${t('listing.edit')}</span></a>
    ${l.status === 'published' && !l.isHidden && html`<button data-action="advert" data-id="${id}">${icon('megaphone')}<span>${t('ad.copy')}</span></button><a href="#/to-roi/tin/${id}">${icon('qr-code')}<span>${t('flyer.title')}</span></a>`}
    <button data-action="copy-listing" data-id="${id}">${icon('copy')}<span>${t('copyAd.menu')}</span></button>
    ${l.status === 'published' && labels && html`<button data-action="set-available" data-id="${id}" data-to="${l.available ? '' : '1'}">${icon('tag')}<span>${t('listing.markAs', { status: labels[l.available ? 1 : 0] })}</span></button>`}
    ${l.status === 'published' ? html`${status('sold', 'check', t(isFree(l) ? 'free.markGiven' : 'listing.markSold'))}${status('paused', 'lock', t('listing.hide'))}` : l.status !== 'archived' && !l.isHidden && status('published', 'refresh-cw', t('listing.republish'))}
    ${!l.isHidden && (l.status === 'archived' || (l.status === 'published' && l.expiresAt)) && html`<button data-action="renew" data-id="${id}">${icon('refresh-cw')}<span>${t(l.status === 'archived' ? 'listing.republish' : 'listing.renewLong')}</span></button>`}
    <button data-action="ask-delete" data-id="${id}" data-title="${l.title}">${icon('trash-2')}<span>${t('listing.deleteYes')}</span></button></div>`);
}

// Bản xem thử không gửi thông báo, nên không hứa.
const nowFollowing = (name) => `${t('follow.nowFollowing', { name })}${isDemo ? '' : `. ${t('follow.willNotify')}`}`;

function openReport({ type, id }, typed = {}) {
  requireUser();
  const el = openSheet(t('report.title'), html`<form class="form" novalidate><fieldset class="radios" aria-describedby="err-reason"><legend>${t('report.question')}</legend>
      ${Object.entries(REPORT_REASONS).map(([k, label]) => html`<label><input type="radio" name="reason" value="${k}" ${k === typed.reason ? 'checked' : ''}><span>${label}</span></label>`)}</fieldset><em class="error" id="err-reason" role="alert"></em>
    <label class="field"><span>${t('report.details')}</span><textarea name="details" rows="3" maxlength="${LIMITS.report}">${typed.details}</textarea><em class="error" role="alert"></em></label>
    <p class="notice">${icon('info')}<span>${t(isDemo ? 'report.noteDemo' : type === 'conversation' ? 'chat.reportNote' : type === 'message' ? 'chat.reportMessageNote' : 'report.note')}</span></p>
    <button class="btn btn-primary btn-block">${t(isDemo ? 'report.save' : 'report.send')}</button></form>`);
  const [noReason, failed] = el.querySelectorAll('.error');
  el.querySelector('form').addEventListener('change', () => { noReason.textContent = ''; });
  el.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = e.target.querySelector('.btn-primary');
    if (button.disabled) return;
    const { reason, details } = Object.fromEntries(new FormData(e.target));
    failed.textContent = '';
    // Tự báo bằng chữ của ứng dụng: lời nhắc có sẵn của trình duyệt viết theo tiếng của máy, không theo tiếng đang chọn.
    if (!reason) { noReason.textContent = t('error.chooseReason'); e.target.querySelector('[name=reason]').focus(); return; }
    button.disabled = true;
    try {
      await reportContent({ targetType: type, targetId: id, reason, details });
      closeSheet();
      toast(t(isDemo ? 'report.savedDemo' : 'report.saved'));
    } catch (error) {
      // Phiên hết hạn giữa chừng thì bảng này đã bị đóng: mời đăng nhập, xong mở lại đúng báo cáo đang viết.
      if (error instanceof AuthRequiredError) openGate(t('login.social'), () => openReport({ type, id }, { reason, details }));
      else if (!e.target.isConnected) toast(error.message, 'error');
      else { failed.textContent = error.message; button.disabled = false; }
    }
  });
}

// Đơn có thể vừa bị rút hoặc do người khác xử lý: báo rồi vẽ lại danh sách.
async function decide(id, approve, reply) {
  let gone = false;
  try { await reviewRequest(id, approve, reply); } catch (error) { if (error.code !== 'P0002') throw error; gone = true; }
  closeSheet();
  toast(t(gone ? 'admin.requestGone' : approve ? 'admin.approved' : 'admin.rejected'));
  refresh();
}

/** Rời tài khoản trên máy này: tắt chia sẻ vị trí và thông báo đẩy khi phiên còn dùng được, rồi mới đăng xuất. */
async function leave() {
  if (readStore('near-live', null)) await import('../services/near-live.js').then((m) => m.endLive()).catch((error) => console.warn(error));
  clearSeen(); clearDrafts(); clearOutbox();
  await Promise.all([disablePush(), closePush()]);
  await signOut();
  clearDrafts(); clearOutbox();
}

/** Tên thứ tiếng máy đang để, viết bằng ngôn ngữ giao diện ("Tiếng Indonesia"). Bỏ phần vùng (vi-VN thành "Tiếng Việt"), trừ tiếng Trung vì phồn thể, giản thể khác nhau. Máy không cho biết thì ghi mã. */
function deviceName() {
  const tag = /^zh/i.test(deviceTag) ? deviceTag : deviceTag.split(/[-_]/)[0];
  try { return new Intl.DisplayNames([lang], { type: 'language' }).of(tag) ?? deviceTag; } catch { return deviceTag || '?'; }
}
const handlers = {
  back: (el) => goBack(el.dataset.fallback),
  retry: () => refresh(),
  'close-sheet': closeSheet,
  menu: () => openSheet(t('menu.title'), html`<nav class="menu-list">${[
    ['#/danh-muc', 'layout-grid', t('all.title')], ['#/kham-pha?tab=mua-ban', 'tag', t('menu.allListings')], ['#/tai-khoan/tin-nhan', 'message-circle', t('account.messages')], ['#/tai-khoan/da-luu', 'heart', t('account.favorites')], ['#/tai-khoan/theo-doi', 'store', t('menu.followedStores')],
    ['#/tai-khoan/cai-dat', 'settings', t('settings.title')], ['#/tai-khoan/tro-giup', 'circle-help', t('account.help')], ['#/gioi-thieu', 'info', t('menu.about')],
  ].map(([href, i, label]) => html`<a href="${href}">${icon(i)}<span>${label}</span>${icon('chevron-right')}</a>`)}<button data-action="area">${icon('map-pin')}<span>${t('field.area')}</span><b class="switch-state">${getArea() ? areaName(getArea()) : t('area.all')}</b>${icon('chevron-right')}</button>
    <button data-action="lang">${icon('languages')}<span>${t('settings.language')}</span><b class="switch-state">${LANGS.find((l) => l.id === lang).name}</b>${icon('chevron-right')}</button></nav>`),
  area: () => openSheet(t('area.choose'), html`<div class="option-list">${[{ id: '', name: t('area.all') }, ...AREAS].map((a) => html`
    <button data-action="set-area" data-id="${a.id}" aria-pressed="${String(a.id === getArea())}">${icon('map-pin')}<span>${a.name}</span>${a.id === getArea() && icon('check')}</button>`)}</div>`),
  // Mục đầu là "Theo ngôn ngữ của máy": chọn thì bỏ lựa chọn tay. Dấu tích chỉ nằm ở một mục: mục Theo máy, hoặc thứ tiếng đã tự chọn.
  lang: () => openSheet(t('lang.choose'), html`<div class="option-list">
    <button data-action="set-lang" data-id="${AUTO}" aria-pressed="${String(langChoice === AUTO)}">${icon('smartphone')}<span>${t('lang.auto')}<small>${t('lang.autoNow', { device: deviceName(), name: LANGS.find((l) => l.id === deviceLang).name })}</small></span>${langChoice === AUTO && icon('check')}</button>
    ${LANGS.map((l) => html`
    <button data-action="set-lang" data-id="${l.id}" lang="${l.id}" aria-pressed="${String(l.id === langChoice)}"><b class="lang-code">${l.short}</b><span>${l.name}</span>${l.id === langChoice && icon('check')}</button>`)}</div>
    <p class="muted small">${t('lang.note')}</p>`),
  theme: async (el) => { setThemeChoice(el.dataset.id); await refresh(); },
  textSize: async (el) => { setTextSize(el.dataset.id); await refresh(); },
  'set-lang': (el) => { setLang(el.dataset.id); closeSheet(); },
  'set-area': (el) => {
    writeStore('area', el.dataset.id);
    closeSheet();
    const { path, query } = parseHash();
    if (query.khu && /^\/(kham-pha$|danh-muc\/)/.test(path)) replaceRoute(buildHash(path, { ...query, khu: '', page: '' })); // mở từ bản đồ: khu vực trên địa chỉ thắng khu vực vừa chọn
    refresh();
  },
  login: (el) => openLogin(undefined, null, { mode: el.dataset.start }),
  gate: (el) => openGate(el.dataset.text),
  'quick-login': (el) => quickLogin(el),
  chat: async (el) => {
    if (isDemo) { openSheet(t('chat.noDemo'), html`<p class="sheet-text">${t('chat.noDemoText')}</p><button class="btn btn-primary btn-block" data-action="exit-demo">${t('demo.exit')}</button>`); return; }
    const from = location.hash;
    const id = await (el.dataset.user ? startDirectConversation(el.dataset.user) : startConversation(el.dataset.listing));
    if (location.hash !== from) return; // đã sang trang khác trong lúc chờ: không kéo người dùng về
    navigate(buildHash(`/tro-chuyen/${id}`, { soan: el.dataset.text })); // câu soạn sẵn chỉ nằm trong ô nhập, người dùng tự gửi
  },
  call: async (el) => { const { placeCall } = await import('./call.js'); placeCall(el.dataset.id); },
  calls: async (el) => { const on = el.getAttribute('aria-checked') !== 'true'; await setCallSetting(on); toast(t(on ? 'call.turnedOn' : 'call.turnedOff')); refresh(); },
  'chat-accept': async (el) => { const from = location.hash; await respondRequest(el.dataset.id, true); toast(t('chat.accepted')); if (location.hash !== from) return; if (from.startsWith('#/tro-chuyen/')) refresh(); else navigate(`#/tro-chuyen/${el.dataset.id}`); },
  'chat-decline': async (el) => { await respondRequest(el.dataset.id, false); toast(t('chat.declined')); refresh(); },
  'chat-menu': ({ dataset: d }) => openSheet(d.name, html`<div class="menu-list"><a href="#/nguoi-dung/${d.other}">${icon('user')}<span>${t('chat.viewProfile')}</span></a>
    ${!d.empty && html`<button data-action="report" data-type="conversation" data-id="${d.id}">${icon('flag')}<span>${t('chat.report')}</span></button>`}
    ${d.blocked ? html`<button data-action="unblock" data-id="${d.other}">${icon('check')}<span>${t('chat.unblock')}</span></button>` : html`<button data-action="ask-block" data-id="${d.other}" data-name="${d.name}">${icon('lock')}<span>${t('chat.block')}</span></button>`}</div>`),
  'message-menu': ({ dataset: d }) => openSheet(t('chat.message'), html`<div class="menu-list">${d.text && html`<button data-action="copy" data-text="${d.text}">${icon('copy')}<span>${t('action.copy')}</span></button>`}<button data-action="report" data-type="message" data-id="${d.id}">${icon('flag')}<span>${t('chat.reportMessage')}</span></button></div>`),
  'ask-block': ({ dataset: d }) => openSheet(t('chat.blockQ', { name: d.name }), html`<p class="sheet-text">${t('chat.blockText')}</p><div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">${t('action.keep')}</button><button class="btn btn-danger" data-action="block" data-id="${d.id}">${t('chat.block')}</button></div>`),
  block: async (el) => { await setBlocked(el.dataset.id, true); closeSheet(); toast(t('chat.blocked')); refresh(); },
  unblock: async (el) => { await setBlocked(el.dataset.id, false); closeSheet(); toast(t('chat.unblocked')); refresh(); },
  'admin-chat': async (el) => {
    const [items, { messageBody, mountVoice }] = await Promise.all([readReportedChat(el.dataset.id), import('./chat-tools.js')]);
    items.forEach((m) => { m.extra = messageBody({ ...m, body: '' }); });
    const sheet = openSheet(t('admin.chatTitle'), html`<p class="notice">${icon('info')}<span>${t(el.dataset.type === 'message' ? 'admin.messageNote' : 'admin.chatNote')}</span></p><div class="admin-chat">${items.map((m) => html`<div><p><b>${m.name}</b> <small>${timeAgo(m.createdAt)}</small>${m.body && html`<br>${m.body}`}</p>${m.extra}</div>`)}</div>`);
    const stopVoice = mountVoice(sheet.querySelector('.admin-chat'));
    sheet.addEventListener('close', stopVoice, { once: true });
  },
  'view-photo': (el) => { if (!viewPhoto(el)) toast(t('chat.photoFail'), 'error'); },
  'login-demo': async () => { await signInDemo(); closeSheet(); toast(t('login.done')); refresh(); },
  'enter-demo': () => { writeStore('demo', true); location.hash = '#/'; location.reload(); },
  'exit-demo': () => { writeStore('demo', false); location.hash = '#/'; location.reload(); },
  /* Xóa nháp và tin chưa gửi trước: đăng xuất có thể chờ mạng lâu, đóng tab lúc đó thì chúng không được ở lại máy. */
  logout: async () => { const device = isDeviceAccount(); await leave(); toast(t(device ? 'fast.out' : 'login.out')); navigate('#/tai-khoan'); refresh(); },
  favorite: async (el) => {
    const l = await toggleFavorite(el.dataset.id, el.dataset.on);
    if (!l) { toast(t('fav.removed')); refresh(); return; } // tin vừa bán hoặc bị ẩn
    const label = t(l.isFavorited ? 'fav.remove' : 'fav.add', { name: l.title });
    document.querySelectorAll(`[data-action="favorite"][data-id="${CSS.escape(l.id)}"]`).forEach((b) => {
      b.setAttribute('aria-pressed', String(l.isFavorited));
      b.setAttribute('aria-label', b.querySelector('[data-count]') ? `${label}, ${l.favoriteCount}` : label);
      const count = b.querySelector('[data-count]');
      if (count) count.textContent = l.favoriteCount;
    });
    paintLikes(l.id, l.favoriteCount);
    toast(l.isFavorited ? t('fav.added') : t('fav.removed'));
  },
  'drop-favorites': async (el) => { await dropFavorites(el.dataset.ids.split(',')); toast(t('fav.dropped')); await refresh(); },
  follow: async (el) => {
    const s = await toggleFollow(el.dataset.id, el.dataset.on);
    if (!s) { toast(t('error.notFound'), 'error'); refresh(); return; }
    afterFollow('follow', s.id, s.isFollowed);
    if (hasShops && s.isFollowed && await invitePush(s.name)) return; // bảng mời đã nói "bạn vừa theo dõi", không bật thêm thông báo nổi đè lên
    toast(s.isFollowed ? nowFollowing(s.name) : t('follow.unfollowed', { name: s.name }));
  },
  'follow-user': async (el) => {
    const p = await toggleFollowUser(el.dataset.id, el.dataset.on);
    if (!p) { toast(t('error.notFound'), 'error'); refresh(); return; }
    toast(p.isFollowed ? nowFollowing(p.displayName) : t('follow.unfollowed', { name: p.displayName }));
    afterFollow('follow-user', p.id, p.isFollowed);
  },
  like: async (el) => {
    const p = await toggleLike(el.dataset.id, el.dataset.on);
    document.querySelectorAll(`[data-action="like"][data-id="${CSS.escape(p.id)}"]`).forEach((b) => {
      b.setAttribute('aria-pressed', String(p.isLiked));
      b.querySelector('[data-count]').textContent = p.likeCount || '';
    });
    paintLikes(p.id, p.likeCount);
  },
  'post-menu': (el) => openPostMenu(el.dataset),
  'ask-delete-post': (el) => openSheet(t('post.deleteQ'), html`<p class="sheet-text">${t('post.deleteText')}</p>
    <div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">${t('action.keep')}</button><button class="btn btn-danger" data-action="delete-post" data-id="${el.dataset.id}">${t('post.deleteYes')}</button></div>`),
  'delete-post': async (el) => { await deletePost(el.dataset.id); closeSheet(); toast(t('post.deleted')); if (location.hash.startsWith('#/bai/')) goBack('#/kham-pha'); else refresh(); },
  'ask-delete-comment': (el) => openSheet(t('comment.deleteQ'), html`<p class="sheet-text">${t('comment.deleteText')}</p>
    <div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">${t('action.keep')}</button><button class="btn btn-danger" data-action="delete-comment" data-id="${el.dataset.id}">${t('comment.deleteYes')}</button></div>`),
  'delete-comment': async (el) => { await deleteComment(el.dataset.id); closeSheet(); toast(t('comment.deleted')); refresh(); },
  report: (el) => openReport(el.dataset),
  privacy: async () => { const me = requireUser(); const p = await getPerson(me.id); await setProfilePublic(!p.isPublic); toast(p.isPublic ? t('profile.madePrivate') : t('profile.madePublic')); refresh(); },
  copy: (el) => copy(el.dataset.text),
  push: async () => {
    const state = neverAsked() ? 'off' : await pushState();
    if (state === 'on') { await disablePush(); toast(t('push.disabled')); } else if (state === 'off') { await enablePush(); toast(t('push.enabled')); } else {
      openSheet(t('push.title'), html`<p class="sheet-text">${t({ install: 'push.install', blocked: 'push.blockedHelp' }[state] ?? 'push.none')}</p>${state === 'install' && html`<ol class="steps-list"><li>${t('push.install1')}</li><li>${t('push.install2')}</li><li>${t('push.install3')}</li></ol>`}`);
      return;
    }
    refresh();
  },
  'follow-push': async () => { const done = enablePush(); closeSheet(); await done; toast(t('push.enabled')); },
  'follow-push-later': () => { inviteLater(); closeSheet(); },
  'push-later': (el) => { inviteLater(); el.closest('.push-invite').remove(); },
  'push-text': async () => { const on = !await pushShowsText(); await setPushShowsText(on); toast(t(on ? 'push.textOn' : 'push.textOff')); await refresh(); },
  'push-test': async () => { const sent = await testPush(); toast(t(sent ? 'push.testSent' : 'push.failed'), sent ? 'ok' : 'error'); },
  location: async (el) => { const s = await getStore(el.dataset.id); if (s) openLocation(s); },
  share: async (el) => {
    const path = el.dataset.path ?? location.hash;
    const url = shareUrl(path);
    const canSendFriend = hasFeature('banBe') && getUser() && path && path !== '#/' && !/^#\/(ket-ban|moi-ban-be)/.test(path);
    if (canSendFriend) {
      openSheet(t('action.share'), html`<p class="share-url">${url}</p><nav class="menu-list card" aria-label="${t('action.share')}">
        <button data-action="send-friend" data-url="${url}" data-title="${document.title}">${icon('users')}<span>${t('friends.sendHere')}</span></button>
        ${navigator.share && html`<button data-action="share-native" data-url="${url}">${icon('share-2')}<span>${t('friends.shareOther')}</span></button>`}
        <button data-action="copy" data-text="${url}">${icon('copy')}<span>${t('share.copy')}</span></button>
        <a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener noreferrer">${icon('facebook')}<span>${t('share.facebook')}</span>${icon('external-link')}</a></nav>
        <p class="muted small">${t('share.zalo')}</p>`);
      return;
    }
    if (navigator.share) { try { await navigator.share({ title: document.title, url }); return; } catch (error) { if (error.name === 'AbortError') return; } } // người dùng đóng bảng chia sẻ; lỗi khác thì dùng hộp bên dưới
    openSheet(t('action.share'), html`<p class="share-url">${url}</p><nav class="menu-list card" aria-label="${t('action.share')}">
      <button data-action="copy" data-text="${url}">${icon('copy')}<span>${t('share.copy')}</span></button>
      <a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener noreferrer">${icon('facebook')}<span>${t('share.facebook')}</span>${icon('external-link')}</a></nav>
      <p class="muted small">${t('share.zalo')}</p>`);
  },
  'share-native': async (el) => {
    closeSheet();
    try { await navigator.share({ title: document.title, url: el.dataset.url }); } catch (error) { if (error.name !== 'AbortError') toast(t('error.generic'), 'error'); }
  },
  'send-friend': async (el) => {
    const { openSendToFriend } = await import('./gui-ban.js');
    openSendToFriend({ url: el.dataset.url ?? '', title: el.dataset.title ?? '', text: el.dataset.text ?? '' });
  },
  'call-user': async (el) => {
    requireUser();
    const cid = await startDirectConversation(el.dataset.user);
    const { placeCall } = await import('./call.js');
    placeCall(cid);
  },
  'friend-send': async (el) => {
    requireUser();
    const { id, name = '', code = '' } = el.dataset;
    const { sendFriendRequest } = await import('../services/friends.js');
    const sheet = openSheet(t('friends.addTitle', { name }), html`<form class="form" data-friend-form>
      <label class="field"><span>${t('friends.noteLabel')}</span><textarea name="note" rows="2" maxlength="${LIMITS.friendNote}" placeholder="${t('friends.notePh')}"></textarea></label>
      <em class="error" role="alert"></em>
      <button type="submit" class="btn btn-primary btn-block">${icon('user-plus')}${t('friends.sendBtn')}</button></form>`);
    sheet.querySelector('[data-friend-form]').addEventListener('submit', async (e) => {
      e.preventDefault();
      const b = e.target.querySelector('button');
      if (b.disabled) return;
      b.disabled = true;
      try {
        const note = new FormData(e.target).get('note') ?? '';
        const res = await sendFriendRequest(id, { note: String(note), code });
        closeSheet();
        toast(t(res === 'accepted' ? 'friends.nowFriends' : 'friends.sentToast', { name }));
        refresh();
      } catch (error) {
        e.target.querySelector('.error').textContent = error.message;
        b.disabled = false;
      }
    });
  },
  'friend-accept': async (el) => {
    requireUser();
    const { respondFriendRequest } = await import('../services/friends.js');
    await respondFriendRequest(el.dataset.id, true);
    closeSheet();
    toast(t('friends.nowFriends', { name: el.dataset.name ?? '' }));
    refresh();
  },
  'friend-decline': async (el) => {
    requireUser();
    const { respondFriendRequest } = await import('../services/friends.js');
    await respondFriendRequest(el.dataset.id, false);
    closeSheet();
    toast(t('friends.declinedToast'));
    refresh();
  },
  'friend-cancel': async (el) => {
    requireUser();
    const { cancelFriendRequest } = await import('../services/friends.js');
    await cancelFriendRequest(el.dataset.id);
    closeSheet();
    toast(t('friends.canceledToast'));
    refresh();
  },
  'friend-menu': (el) => {
    const { id, name = '' } = el.dataset;
    openSheet(name || t('friends.title'), html`<div class="menu-list">
      <button data-action="chat" data-user="${id}">${icon('message-circle')}<span>${t('chat.person')}</span></button>
      <a href="#/nguoi-dung/${id}">${icon('user')}<span>${t('friends.viewProfile')}</span></a>
      <button data-action="ask-unfriend" data-id="${id}" data-name="${name}">${icon('user-x')}<span>${t('friends.remove')}</span></button>
      ${!isDemo && html`<button data-action="ask-block" data-id="${id}" data-name="${name}">${icon('flag')}<span>${t('chat.block')}</span></button>`}
    </div>`);
  },
  'ask-unfriend': (el) => openSheet(t('friends.removeQ', { name: el.dataset.name ?? '' }), html`<p class="sheet-text">${t('friends.removeText')}</p>
    <div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">${t('action.keep')}</button><button class="btn btn-danger" data-action="friend-remove" data-id="${el.dataset.id}">${t('friends.remove')}</button></div>`),
  'friend-remove': async (el) => {
    requireUser();
    const { removeFriend } = await import('../services/friends.js');
    await removeFriend(el.dataset.id);
    closeSheet();
    toast(t('friends.removedToast'));
    refresh();
  },
  'friend-code-rotate': (el) => openSheet(t('friends.rotateQ'), html`<p class="sheet-text">${t('friends.rotateText')}</p>
    <div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">${t('action.keep')}</button><button class="btn btn-primary" data-action="friend-code-rotate-now">${t('friends.rotateCode')}</button></div>`),
  'friend-code-rotate-now': async () => {
    requireUser();
    const { getMyFriendCode } = await import('../services/friends.js');
    await getMyFriendCode({ rotate: true });
    closeSheet();
    toast(t('friends.rotatedToast'));
    refresh();
  },
  /* Bài soạn sẵn để dán vào nhóm Facebook, Zalo. */
  advert: async (el) => { const l = await getListing(el.dataset.id); if (!l) throw new Error(t('error.notFound')); const { openAdvert } = await import('./advert.js'); openAdvert(l, shareUrl(`#/tin/${l.id}`)); },
  ...installActions,
  'manage-listing': (el) => openManage(el.dataset.id),
  /* Đăng tin mới giống tin cũ. Đang có nháp khác thì hỏi trước, vì mỗi người chỉ có một nháp. */
  'copy-listing': ({ dataset: d }) => {
    const draft = readDraft('listing', requireUser().id);
    if (!hasListingText(draft)) { closeSheet(); navigate(`#/dang-tin?tu=${d.id}`); return; }
    openSheet(t('copyAd.draftQ'), html`<p class="sheet-text">${t('copyAd.draftText', { title: draft.title || t('copyAd.untitled') })}</p>
      <div class="btn-row"><a class="btn btn-quiet" href="#/dang-tin" data-action="close-sheet">${t('copyAd.openDraft')}</a><button class="btn btn-primary" data-action="copy-listing-now" data-id="${d.id}">${t('copyAd.drop')}</button></div>`);
  },
  'copy-listing-now': (el) => { clearDraft('listing'); closeSheet(); navigate(`#/dang-tin?tu=${el.dataset.id}`); },
  /* Tìm kiếm đã lưu và tin vừa xem (core/mine.js) */
  'save-search': async (el) => {
    const { id } = el.dataset;
    const told = isSaved(id) && await toldSearches();
    if (told && told.has(id)) await setTold(id, false); // bỏ lưu là thôi reo; chưa tắt được ở máy chủ thì chưa bỏ
    const result = toggleSearch(id);
    if (result === 'full' || result === 'failed') { toast(t(`saved.${result}`, { n: MAX_SEARCHES }), 'error'); return; }
    const next = document.createElement('template');
    next.innerHTML = String(saveSearchButton(id));
    const button = next.content.firstElementChild;
    el.replaceWith(button);
    button.focus({ preventScroll: true });
    toast(t(result === 'saved' ? 'saved.done' : 'saved.removed'));
    if (result === 'saved' && await toldSearches() && button.isConnected) {
      openSheet(t('saved.tellQ'), html`<p class="sheet-text">${t('saved.tellText')}</p>
        <div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">${t('gate.later')}</button><button class="btn btn-primary" data-action="tell-search" data-id="${id}" data-to="on">${icon('bell')}${t('saved.tellYes')}</button></div>`);
    }
  },
  'drop-search': async (el) => { const { id } = el.dataset; if ((await toldSearches())?.has(id)) await setTold(id, false); toggleSearch(id); toast(t('saved.removed')); refresh(); },
  /* Chuông của một tìm kiếm. Lần đầu bật mà máy này chưa hỏi quyền thông báo thì hỏi ngay lúc bấm, vì Safari chỉ cho hỏi trong lúc bấm. */
  'tell-search': async (el) => {
    if (el.dataset.to === 'on') { await tellOn(el.dataset.id); return; }
    await setTold(el.dataset.id, false);
    closeSheet();
    toast(t('saved.tellOff'));
    refresh();
  },
  /* Chưa có tin nào: lưu tìm kiếm và bật chuông trong một lần bấm. Khách thì được mời đăng nhập rồi làm tiếp. */
  watch: async ({ dataset: { id } }) => {
    requireUser();
    if (!isSaved(id) && savedSearches().length >= MAX_SEARCHES) throw new Error(t('saved.full', { n: MAX_SEARCHES }));
    await tellOn(id);
  },
  note: (el) => {
    const { id } = el.dataset;
    openSheet(t('note.title'), html`<form class="form" data-note-form><label class="field"><span>${t('note.label')}</span><textarea name="text" rows="4" maxlength="${NOTE_LENGTH}">${noteOf(id)}</textarea><small>${t('note.hint', { n: MAX_NOTES })}</small></label>
      <button class="btn btn-primary btn-block">${t('action.save')}</button></form>`).querySelector('[data-note-form]').addEventListener('submit', (e) => {
      e.preventDefault();
      const text = new FormData(e.target).get('text').trim();
      const had = noteOf(id);
      if (!writeNote(id, text)) { toast(t('saved.failed')); return; } // giữ khung mở để không mất chữ
      closeSheet();
      document.querySelectorAll('[data-note]').forEach((box) => { if (box.dataset.note === id) box.innerHTML = String(noteInner(id)); });
      if (text || had) toast(t(text ? 'note.saved' : 'note.removed'));
    });
  },
  'clear-seen': () => { clearSeen(); toast(t('seen.cleared')); refresh(); },
  renew: async (el) => { await renewListing(el.dataset.id); closeSheet(); toast(t('listing.renewed')); refresh(); },
  'set-status': async (el) => { await setListingStatus(el.dataset.id, el.dataset.to); closeSheet(); toast(t(`listing.now.${el.dataset.to}`)); refresh(); },
  'set-available': async (el) => { await setListingAvailable(el.dataset.id, Boolean(el.dataset.to)); closeSheet(); toast(t('listing.nowSaved')); refresh(); },
  'ask-delete': (el) => openSheet(t('listing.deleteQ'), html`<p class="sheet-text">${t(isDemo ? 'listing.deleteTextDemo' : 'listing.deleteText', { title: el.dataset.title })}</p>
    <div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">${t('action.keep')}</button><button class="btn btn-danger" data-action="delete-listing" data-id="${el.dataset.id}">${t('listing.deleteYes')}</button></div>`),
  'delete-listing': async (el) => { await deleteListing(el.dataset.id); closeSheet(); toast(t('listing.deleted')); if (location.hash.startsWith('#/tin/')) goBack('#/tai-khoan/bai-dang'); else refresh(); },
  'read-all': async () => { await markNotificationsRead(); refresh(); },
  'admin-review': async (el) => { await reviewReport(el.dataset.id, el.dataset.to); toast(t('admin.saved')); refresh(); },
  'ask-hide-place': (el) => openSheet(t('sug.hideQ'), html`<p class="sheet-text">${t('sug.hideText', { name: el.dataset.name })}</p>
    <div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">${t('action.keep')}</button><button class="btn btn-danger" data-action="admin-hide" data-type="place" data-id="${el.dataset.id}" data-to="1">${t('sug.hide')}</button></div>`),
  'admin-hide': async (el) => { await hideContent(el.dataset.type, el.dataset.id, Boolean(el.dataset.to)); closeSheet(); toast(t(el.dataset.to ? 'admin.nowHidden' : 'admin.nowShown')); refresh(); },
  'ask-visit': async (el) => { el.disabled = true; try { await askVisit(el.dataset.id); refresh(); } catch (error) { el.disabled = false; throw error; } },
  'dismiss-visit': async (el) => {
    try { await dismissVisit(el.dataset.id); } catch (error) { throw error.code === 'PGRST202' ? new Error(t('admin.visitDropMissing')) : error; } // database chưa chạy tệp SQL có hàm này
    toast(t('admin.visitDropped'));
    refresh();
  },
  'cancel-visit': async (el) => { el.disabled = true; try { await cancelVisit(el.dataset.id); refresh(); } catch (error) { el.disabled = false; throw error; } },
  boost: async (el) => { el.disabled = true; try { await boostStore(el.dataset.id); toast(t('shop.boost.done')); refresh(); } catch (error) { el.disabled = false; throw error; } },
  unboost: async (el) => { el.disabled = true; try { await unboostStore(el.dataset.id); toast(t('shop.boost.offDone')); refresh(); } catch (error) { el.disabled = false; throw error; } },
  'ask-verify': (el) => openSheet(t(el.dataset.to ? 'admin.verifyQ' : 'admin.unverifyQ'), html`<p class="sheet-text">${t(el.dataset.to ? 'admin.verifyText' : 'admin.unverifyText', { name: el.dataset.name })}</p>
    <div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">${t(el.dataset.to ? 'gate.later' : 'action.keep')}</button><button class="btn ${el.dataset.to ? 'btn-primary' : 'btn-danger'}" data-action="verify" data-id="${el.dataset.id}" data-to="${el.dataset.to}">${t(el.dataset.to ? 'admin.verify' : 'admin.unverify')}</button></div>`),
  verify: async (el) => { await setStoreVerified(el.dataset.id, Boolean(el.dataset.to)); closeSheet(); toast(t(el.dataset.to ? 'admin.nowVerified' : 'admin.nowUnverified')); refresh(); },
  'ask-drop-avatar': (el) => openSheet(t('admin.dropAvatarQ'), html`<p class="sheet-text">${t('admin.dropAvatarText', { name: el.dataset.name })}</p>
    <div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">${t('action.keep')}</button><button class="btn btn-danger" data-action="drop-avatar" data-id="${el.dataset.id}">${t('avatar.clear')}</button></div>`),
  'drop-avatar': async (el) => { await hideContent('avatar', el.dataset.id, true); closeSheet(); toast(t('admin.avatarDropped')); refresh(); },
  'ask-delete-store': (el) => openSheet(t('store.deleteQ'), html`<p class="sheet-text">${t('store.deleteText', { name: el.dataset.name })}</p>
    <div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">${t('action.keep')}</button><button class="btn btn-danger" data-action="delete-store" data-id="${el.dataset.id}">${t('store.delete')}</button></div>`),
  'delete-store': async (el) => { await deleteStore(el.dataset.id); closeSheet(); toast(t('store.deleted')); navigate('#/tai-khoan/cua-hang'); },
  'admin-role': (el) => openSheet(t('admin.roleOf', { name: el.dataset.name }), html`<div class="option-list">${['user', 'merchant', 'admin'].map((role) => html`<button data-action="${role === 'admin' ? 'admin-ask' : 'admin-set'}" data-id="${el.dataset.id}" data-name="${el.dataset.name}" data-role="${role}" aria-pressed="${String(role === el.dataset.role)}" ${role === el.dataset.role ? html`disabled` : ''}>${icon({ user: 'user', merchant: 'store', admin: 'shield-check' }[role])}<span>${t(`role.${role}`)}<small>${t(`role.${role}Can`)}</small></span>${role === el.dataset.role && icon('check')}</button>`)}</div>`),
  'admin-ask': (el) => openSheet(t('admin.askAdmin'), html`<p class="sheet-text">${t('admin.askAdminText', { name: el.dataset.name })}</p>
    <div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">${t('action.keep')}</button><button class="btn btn-danger" data-action="admin-set" data-id="${el.dataset.id}" data-role="admin">${t('admin.askAdminYes')}</button></div>`),
  'admin-set': async (el) => { await setRole(el.dataset.id, el.dataset.role); closeSheet(); toast(t('admin.saved')); refresh(); },
  'request-approve': async (el) => { await decide(el.dataset.id, true); },
  'request-reject': (el) => {
    openSheet(t('admin.rejectOf', { name: el.dataset.name }), html`<form class="form" data-reject><label class="field"><span>${t('admin.reason')}</span><textarea name="reply" rows="3" maxlength="${LIMITS.reply}"></textarea><small>${t('admin.reasonHint')}</small></label>
      <em class="error" role="alert"></em><button class="btn btn-danger btn-block">${t('admin.reject')}</button></form>`).querySelector('[data-reject]').addEventListener('submit', async (e) => {
      e.preventDefault();
      const button = e.target.querySelector('.btn');
      if (button.disabled) return;
      button.disabled = true;
      try { await decide(el.dataset.id, false, new FormData(e.target).get('reply').trim()); } catch (error) { e.target.querySelector('.error').textContent = error.message; button.disabled = false; }
    });
  },
  'ask-withdraw': () => openSheet(t('merchant.withdrawQ'), html`<p class="sheet-text">${t('merchant.withdrawText')}</p>
    <div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">${t('action.keep')}</button><button class="btn btn-danger" data-action="withdraw">${t('merchant.withdraw')}</button></div>`),
  withdraw: async () => { const done = await withdrawRequest(); closeSheet(); toast(t(done ? 'merchant.withdrawn' : 'merchant.changed')); refresh(); },
  'ask-reset': () => openSheet(t('settings.resetQ'), html`<p class="sheet-text">${t(isDemo ? 'settings.resetTextDemo' : 'settings.resetText')}</p>
    ${!isDemo && hasDeviceAccount() && html`<p class="notice notice-warn">${icon('circle-alert')}<span>${t('fast.resetWarn')}</span></p>`}
    <div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">${t('action.keep')}</button><button class="btn btn-danger" data-action="reset">${t('settings.resetYes')}</button></div>`),
  // "Bạn sẽ đăng xuất": đăng xuất thật trước khi xóa, nếu không thì "Đi theo mình" vẫn để hình trên bản đồ mà máy không còn đường tắt.
  reset: async () => { await leave(); clearStore(); location.hash = '#/'; location.reload(); },
};

// Nút đang gửi. Không dùng disabled: trình duyệt bỏ tiêu điểm khỏi nút bị tắt, người dùng bàn phím phải đi lại từ đầu trang.
const busy = new WeakSet();
export function initActions() {
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled || busy.has(el) || !handlers[el.dataset.action]) return;
    e.preventDefault();
    busy.add(el); // chặn bấm hai lần khi đang gửi
    el.setAttribute('aria-busy', 'true');
    try {
      await handlers[el.dataset.action](el);
    } catch (error) {
      // Đăng nhập xong thì làm tiếp đúng việc vừa bấm. on: đặt hẳn "đã thích / đã theo dõi" thay vì đảo trạng thái.
      if (error instanceof AuthRequiredError) openGate(t(el.dataset.action === 'watch' ? 'seek.gate' : el.dataset.action !== 'chat' ? 'login.social' : el.dataset.user ? 'chat.gatePerson' : 'chat.gate'), async () => {
        try { await handlers[el.dataset.action]({ dataset: { ...el.dataset, on: true } }); } catch (again) { toast(again.message, 'error'); }
      });
      else toast(error.message || t('error.generic'), 'error');
    } finally {
      busy.delete(el);
      el.removeAttribute('aria-busy');
    }
  });
}
