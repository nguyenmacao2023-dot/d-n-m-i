import { t, lang, LANGS } from '../core/i18n.js';
import { themeSwitch, sizeSwitch } from '../ui/mode-switch.js';
import { civicPhoto } from '../data/civic-photos.js';
import { gem, ico3d, pageHead } from '../ui/sketch.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { shrinkImage } from '../ui/image.js';
import { formatDate, formatNumber, timeAgo } from '../core/format.js';
import { getUser, renewRecoveryCode, AuthRequiredError, isDeviceAccount } from '../services/session.js';
import { getPerson, getMyProfile, updateMyProfile, listFollowedPeople, listMyPosts, listMyReports } from '../services/social.js';
import { countIncomingRequests } from '../services/friends.js';
import { COVER_PRESETS, PROFILE_LANGS, isPresetCover, presetCoverValue } from '../core/ho-so.js';
import { REPORT_REASONS, LIMITS } from '../services/rules.js';
import { changePassword, isRecovering } from '../services/supabase.js';
import { passwordErrors } from '../services/rules.js';
import { countMessages } from '../services/chat.js';
import { pushState, canInvite, pushShowsText } from '../services/push.js';
import { callSetting } from '../services/calls.js';
import { installState } from '../services/install.js';
import { getMyRequest } from '../services/merchant.js';
import { listRequests } from '../services/admin.js';
import { countQuick } from '../services/quick.js';
import { AREAS, canTryDemo, ENVIRONMENT, isDemo, PRIVACY_URL, SUPABASE_URL, hasFeature } from '../core/config.js';
import { goBack, buildHash, pageNumber, refresh } from '../core/router.js';
import { toast } from '../ui/overlay.js';
import { openLogin, newPassword, passwordInput, showErrors, showRecoveryCode } from '../ui/auth.js';
import { postCard, followAuthor } from '../ui/social.js';
import { markNotificationsRead, getProfileStats, listMyListings, listFavorites, listFollowedStores, listNotifications, countUnread } from '../services/marketplace.js';
import { botAsks } from '../ui/post-types.js';
import { topBar, menuButton, guestState, emptyState, listingRow, storeRow, notice, avatar, face, ownerStatus, roleBadge, pushInvite, bellButton, chatButton } from '../ui/components.js';
import { noteBox } from '../ui/mine.js';

/* Nhóm lối tắt chính và các mục khác. Mục có dấu * thì khách chưa đăng nhập cũng dùng được. */
const FIRST = [['#/tai-khoan/bai-dang', 'm-list', 'me.posts', 'b'], ['#/tai-khoan/da-luu', 'm-heart', 'me.saved', 'r'], ['store', 'm-bag', 'store.mine', 'y'], ['#/tai-khoan/theo-doi', 'm-people', 'follow.following', 'g'], ['*lang', 'globe', 'settings.language', 'v'], ['*#/tai-khoan/cai-dat', 'settings', 'settings.title', 's'], ['*#/tai-khoan/tro-giup', 'm-chat', 'me.help', 'c']];
const REST = [['*#/tim-kiem-da-luu', 'bookmark', 'saved.title'], ['*#/da-xem', 'history', 'seen.title'], ['#/tai-khoan/tin-nhan', 'message-circle', 'account.messages'], ['#/thong-bao', 'bell', 'nav.notifications'], ['*#/moi-ban-be', 'user-plus', 'invite.title']];
const openTo = (list, user) => list.filter(([href]) => user || href[0] === '*').map(([href, ...x]) => [href.replace('*', ''), ...x]);

const firstMenu = (user, storeHref) => html`<h2 class="sub-title">${t('me.activity')}</h2><nav class="me-list" aria-label="${t('nav.account')}">${openTo(FIRST, user).map(([href, name, key, tone]) => (href === 'lang'
  ? html`<button type="button" data-action="lang">${gem(name, tone)}<span>${t(key)}</span><small>${LANGS.find((l) => l.id === lang).name}</small></button>`
  : html`<a href="${href === 'store' ? storeHref : href}">${gem(name, tone)}<span>${t(key)}</span></a>`))}</nav>`;
const restMenu = (user, counts = {}, extra = '') => html`<h2 class="sub-title">${t('me.appGroup')}</h2><nav class="menu-list card" aria-label="${t('me.more')}">${extra}${openTo(REST, user).map(([href, i, key]) => html`<a href="${href}">${icon(i)}<span>${t(key)}</span>${counts[href] > 0 && html`<b class="badge">${counts[href]}</b>`}${icon('chevron-right')}</a>`)}</nav>`;

/** Lối vào "Macao của tôi": hạn thẻ, kỳ lương, giờ làm, mục tiêu đã ghi trên máy. Khách chưa đăng nhập cũng dùng được. */
const mineCard = () => hasFeature('macaoCuaToi') && html`<a class="me-mine" href="#/macao-cua-toi">${gem('m-user', 'g')}<span><b>${t('mm.title')}</b><small>${t('mm.line')}</small></span>${icon('chevron-right')}</a>`;

export async function profilePage() {
  const user = getUser();
  const page = (body) => ({ title: t('nav.account'), nav: 'profile', body: html`<div class="me">${pageHead(t('nav.me'), html`${chatButton()}${bellButton()}`)}${body}</div>` });
  if (!user) return page(html`<section class="card me-guest">${guestState(t('account.guest'))}</section>${mineCard()}${firstMenu(null)}${restMenu(null)}`);
  const [stats, unread, posts, me, people, chats, friendReqs, request, waiting] = await Promise.all([getProfileStats(), countUnread(), listMyPosts(), getPerson(user.id), listFollowedPeople(), countMessages(),
    hasFeature('banBe') ? countIncomingRequests().catch(() => 0) : 0,
    // Hai mục phụ: hỏng thì chỉ thiếu dòng trạng thái, trang vẫn mở.
    !isDemo && user.role === 'user' ? getMyRequest().catch(() => null) : null, !isDemo && user.role === 'admin' ? Promise.all([listRequests().then((x) => x.length, () => 0), countQuick()]).then(([a, b]) => a + b) : 0]);
  const canSell = isDemo || ['merchant', 'admin'].includes(me?.role);
  const metaLine = [user.username && !isDeviceAccount() && t('account.username', { name: user.username }), user.createdAt && t('account.joined', { date: formatDate(user.createdAt) })].filter(Boolean).join(' · ');
  const hello = html`<section class="profile-head is-framed"><img class="profile-bg" src="assets/brand/macao-hero-line.svg" alt="" decoding="async">${isDemo ? html`<span class="avatar" aria-hidden="true">${face(user.displayName, null)}</span>` : html`<a class="avatar" href="#/tai-khoan/ho-so" aria-label="${t('avatar.edit')}"><span aria-hidden="true">${face(user.displayName, user.avatar)}</span></a>`}
        <div><h2>${user.displayName}</h2>${!['merchant', 'admin'].includes(me?.role) ? html`<b class="me-member">${t('me.member')}</b>` : roleBadge(me?.role ?? 'user')}${metaLine && html`<small>${metaLine}</small>`}</div></section>`;
  const roleHub = html`<div class="cvm-role-hub">
    ${me?.role === 'admin' && html`<section class="cvm-role-card is-admin"><div class="cvm-role-head"><span>${icon('shield-check')}</span><div><b>${t('me.adminHub')}</b><small>${t('me.adminHubDesc')}</small></div>${waiting > 0 && html`<b class="badge">${waiting}</b>`}</div>
      <div class="cvm-role-links"><a class="btn btn-primary" href="#/quan-tri">${t('admin.title')}</a><a class="btn" href="#/van-phong">${t('office.open')}</a></div></section>`}
    ${canSell && html`<section class="cvm-role-card"><div class="cvm-role-head">${ico3d('merchant-3d')}<div><b>${t('me.shopHub')}</b><small>${t('me.shopHubDesc')}</small></div></div>
      <div class="cvm-role-links"><a class="btn btn-primary" href="#/tai-khoan/cua-hang">${t('store.mine')}</a>${hasFeature('baoCaoQuan') && html`<a class="btn" href="#/quan-cua-toi/tuan">${t('bq.link')}</a>`}<a class="btn" href="#/dang-tin">${t('nav.post')}</a></div></section>`}
  </div>`;
  const more = html`<a href="#/nguoi-dung/${user.id}">${icon(me?.isPublic ? 'globe' : 'lock')}<span>${t('account.viewPublic')}</span>${icon('chevron-right')}</a>
    ${hasFeature('banBe') && html`<a href="#/ban-be">${icon('users')}<span>${t('friends.title')}</span>${friendReqs > 0 && html`<b class="badge">${friendReqs}</b>`}${icon('chevron-right')}</a>`}
    ${me?.role === 'admin' && html`<a href="#/quan-tri">${icon('shield-check')}<span>${t('admin.title')}</span>${waiting > 0 && html`<b class="badge">${waiting}</b>`}${icon('chevron-right')}</a>`}
    ${canSell ? '' : html`<a href="#/xin-lam-thuong-gia">${icon('store')}<span>${t('merchant.title')}</span>${['pending', 'rejected'].includes(request?.status) && html`<b class="switch-state">${t(`merchant.is.${request.status}`)}</b>`}${icon('chevron-right')}</a>`}`;
  return page(html`${hello}
      <dl class="stats card">${[[t('account.statPosts'), stats.listings + posts.length, '#/tai-khoan/bai-dang'], [t('account.statLikes'), stats.likes + posts.reduce((n, p) => n + p.likeCount, 0)], [t('follow.following'), stats.following + people.length, '#/tai-khoan/theo-doi'], [t('follow.followers'), stats.followers]]
    .map(([label, n, href]) => html`<div><dt>${label}</dt><dd>${href ? html`<a href="${href}">${formatNumber(n)}</a>` : formatNumber(n)}</dd></div>`)}</dl>
      ${roleHub}
      ${mineCard()}
      ${isDeviceAccount() && html`<p class="notice">${icon('info')}<span>${t('fast.account')} <a class="text-link" href="#/tai-khoan/ho-so">${t('profile.edit')}</a></span></p>`}
      ${user.username && !user.hasRecovery && !isDeviceAccount() && html`<p class="notice">${icon('key-round')}<span>${t('recovery.missing')} <a href="#/ma-khoi-phuc">${t('recovery.make')}</a></span></p>`}
      ${firstMenu(user, canSell ? '#/tai-khoan/cua-hang' : '#/xin-lam-thuong-gia')}
      ${restMenu(user, { '#/thong-bao': unread, '#/tai-khoan/tin-nhan': chats }, more)}
      ${user.isDemo && notice(t('account.demo'))}
      <button class="btn btn-quiet btn-block" data-action="logout">${icon('log-out')}${t('account.logout')}</button>`);
}

// Khung chung cho các trang con cần đăng nhập.
const guarded = (title, guestText, render, nav = 'profile') => async (_, query = {}) => ({
  title, nav, body: html`${topBar({ title, back: '#/tai-khoan' })}${getUser() ? await render(query) : guestState(guestText)}`,
});

export const myListingsPage = guarded(t('account.myPosts'), t('account.myPostsGuest'), async () => {
  const [items, posts, asks] = await Promise.all([listMyListings(), listMyPosts(), botAsks()]);
  if (!items.length && !posts.length) return html`${asks}${emptyState({ iconName: 'file-text', title: t('account.noPosts'), text: t('account.noPostsText'), action: html`<a class="btn btn-primary" href="#/viet-bai">${t('post.write')}</a>` })}`;
  return html`${asks}${items.length > 0 && html`<h2 class="sub-title">${t('account.listingsCount', { n: items.length })}</h2>`}<div class="row-list">${items.map((l) => html`<div class="managed">${listingRow(l)}${ownerStatus(l)}<button class="btn btn-small btn-quiet" data-action="manage-listing" data-id="${l.id}">${icon('settings')}${t('listing.manage')}</button></div>`)}</div>
    ${posts.length > 0 && html`<h2 class="sub-title">${t('account.postsCount', { n: posts.length })}</h2><div class="person-posts">${posts.map((p) => postCard(p))}</div>`}`;
});

export const favoritesPage = guarded(t('account.favorites'), t('account.favoritesGuest'), async ({ page }) => {
  const { items, gone, hasMore } = await listFavorites(page);
  return items.length || gone.length || hasMore ? html`${gone.length > 0 && html`<div class="notice fav-gone">${icon('info')}<div><b>${t('fav.gone', { n: gone.length })}</b><p>${t('fav.goneText')}</p><button class="btn btn-small btn-quiet" data-action="drop-favorites" data-ids="${gone.join(',')}">${t('fav.dropGone')}</button></div></div>`}
    ${items.length > 1 && html`<a class="text-btn to-compare" href="#/so-sanh">${icon('arrow-left-right')}${t('compare.open')}</a>`}<div class="row-list">${items.map((l) => html`<div class="noted">${listingRow(l)}${noteBox(l.id, { empty: false })}</div>`)}</div>
    ${hasMore && html`<a class="btn btn-quiet btn-block" data-replace href="${buildHash('/tai-khoan/da-luu', { page: pageNumber(page) + 1 })}">${t('list.more')}</a>`}`
    : emptyState({ iconName: 'heart', title: t('account.noFavorites'), text: t('account.noFavoritesText'), action: html`<a class="btn btn-primary" href="#/kham-pha?tab=mua-ban">${t('account.exploreListings')}</a>` });
});

export const followingPage = guarded(t('follow.following'), t('account.followingGuest'), async () => {
  const [stores, people] = await Promise.all([listFollowedStores(), listFollowedPeople()]);
  return stores.length || people.length ? html`<div class="row-list">${people.map((p) => html`<article class="store-row">${avatar(p.displayName, '', p.avatar)}<div class="store-row-body"><h3><a class="stretched" href="#/nguoi-dung/${p.id}">${p.displayName}</a></h3><p>${t(`role.${p.role ?? 'user'}`)}</p></div>${followAuthor({ kind: 'user', id: p.id, isFollowed: true, canFollow: true })}</article>`)}${stores.map(storeRow)}</div>`
    : emptyState({ iconName: 'store', title: t('account.noFollowing'), text: t('account.noFollowingText'), action: html`<a class="btn btn-primary" href="#/kham-pha">${t('account.openExplore')}</a>` });
});

export const reportsPage = guarded(t('report.sent'), t('report.guest'), async () => {
  const items = await listMyReports();
  const types = { post: t('post.title'), comment: t('comment.label'), profile: t('profile.title'), listing: t('listing.kind'), store: t('store.label'), place: t('report.place'), conversation: t('chat.conversation'), message: t('chat.message') };
  const states = { open: t('report.open'), reviewing: t('report.reviewing'), resolved: t('report.resolved'), dismissed: t('report.dismissed') };
  if (!items.length) return emptyState({ iconName: 'flag', title: t('report.none'), text: t('report.noneText') });
  return html`<dl class="facts card reports">${items.map((r) => html`<div><dt>${types[r.targetType] ?? r.targetType}: ${REPORT_REASONS[r.reason]}<br><small>${timeAgo(r.createdAt)}</small></dt><dd>${states[r.status]}</dd></div>`)}</dl>${isDemo && notice(t('report.demoNote'))}`;
});

export const notificationsPage = async () => {
  const user = getUser();
  const [items, invite] = await Promise.all([user ? listNotifications() : [], canInvite()]);
  const unread = items.some((n) => !n.isRead);
  return {
    title: t('nav.notifications'), nav: null,
    body: html`${topBar({ title: t('nav.notifications'), actions: menuButton() })}
      ${pushInvite(invite)}${unread && html`<button class="text-btn read-all" data-action="read-all">${icon('check')}${t('notif.markRead')}</button>`}${user && !items.length ? emptyState({ iconName: 'bell', title: t('notif.none'), text: t('notif.noneText') }) : user ? html`<div class="notif-list card">${items.map((n) => html`<a href="${n.link}" data-notif="${n.id}" class="${n.isRead ? '' : 'unread'}"><span class="notif-icon">${icon({ follow: 'user-plus', friend_request: 'user-plus', friend_accepted: 'users', listing: 'utensils', like: 'heart', comment: 'message-circle', merchant_request: 'store', merchant_approved: 'store', listing_expiring: 'clock', listing_expired: 'clock', listing_new: 'tag', listing_match: 'bookmark', store_verified: 'badge-check' }[n.type] ?? 'info')}</span><span><b>${n.title}${!n.isRead && html`<span class="sr-only"> ${t('notif.unread')}</span>`}</b><span>${n.body}</span><time>${timeAgo(n.createdAt)}</time></span></a>`)}</div>${isDemo && notice(t('notif.sample'))}`
        : guestState(t('notif.guest'))}`,
    mount: (root) => root.querySelectorAll('[data-notif]').forEach((a) => a.addEventListener('click', () => markNotificationsRead([a.dataset.notif]).catch(() => {}))),
  };
};

export async function settingsPage() {
  const user = getUser();
  const [me, push, calls, showText] = await Promise.all([user && getPerson(user.id), pushState(), callSetting(), pushShowsText()]);
  return { title: t('settings.title'), nav: 'profile', body: html`${topBar({ title: t('settings.title'), back: '#/tai-khoan' })}
    <div class="card mode-row"><b>${t('theme.label')}</b><p class="muted">${t('theme.hint')}</p>${themeSwitch()}</div>
    <div class="card mode-row"><b>${t('size.label')}</b><p class="muted">${t('size.hint')}</p>${sizeSwitch()}</div>
    <div class="menu-list card"><button data-action="lang">${icon('languages')}<span>${t('settings.language')}</span><b class="switch-state">${LANGS.find((l) => l.id === lang).name}</b>${icon('chevron-right')}</button>
      <button data-action="area">${icon('map-pin')}<span>${t('settings.area')}</span>${icon('chevron-right')}</button>
      ${me && !isDemo && html`<a href="#/tai-khoan/ho-so">${icon('pencil')}<span>${t('profile.edit')}</span>${icon('chevron-right')}</a>
      ${user.hasPassword && !isDeviceAccount() && html`<a href="#/mat-khau-moi">${icon('lock')}<span>${t('auth.changePassword')}</span>${icon('chevron-right')}</a>`}
      ${user.username && !isDeviceAccount() && html`<a href="#/ma-khoi-phuc">${icon('key-round')}<span>${t('recovery.title')}</span>${icon('chevron-right')}</a>`}`}
      ${push && html`<button data-action="push" role="switch" aria-checked="${String(push === 'on')}">${icon('bell')}<span>${t('push.title')}</span><b class="switch-state">${t(push === 'on' ? 'settings.on' : push === 'blocked' ? 'push.blocked' : 'settings.off')}</b>${icon('chevron-right')}</button>
      ${push === 'on' && html`<button data-action="push-text" role="switch" aria-checked="${String(showText)}">${icon('message-circle')}<span>${t('push.text')}</span><b class="switch-state">${t(showText ? 'settings.on' : 'settings.off')}</b>${icon('chevron-right')}</button>
      <button data-action="push-test">${icon('send')}<span>${t('push.test')}</span>${icon('chevron-right')}</button>`}`}
      ${calls !== null && html`<button data-action="calls" role="switch" aria-checked="${String(calls)}">${icon('phone')}<span>${t('call.setting')}</span><b class="switch-state">${t(calls ? 'settings.on' : 'settings.off')}</b>${icon('chevron-right')}</button>`}
      ${me && html`<button data-action="privacy" role="switch" aria-checked="${String(me.isPublic)}">${icon(me.isPublic ? 'globe' : 'lock')}<span>${t('settings.publicProfile')}</span><b class="switch-state">${me.isPublic ? t('settings.on') : t('settings.off')}</b>${icon('chevron-right')}</button>
      <a href="#/tai-khoan/bao-cao">${icon('flag')}<span>${t('report.sent')}</span>${icon('chevron-right')}</a>`}
      ${installState() !== 'done' && html`<button data-action="install">${icon('smartphone')}<span>${t('install.title')}</span>${icon('chevron-right')}</button>`}
      <a href="#/gioi-thieu">${icon('info')}<span>${t('settings.intro')}</span>${icon('chevron-right')}</a>
      <a href="${PRIVACY_URL}">${icon('shield-check')}<span>${t('privacy.title')}</span>${icon('chevron-right')}</a>
      ${(isDemo || canTryDemo) && html`<button data-action="${isDemo ? 'exit-demo' : 'enter-demo'}">${icon('store')}<span>${t(isDemo ? 'demo.exit' : 'demo.enter')}</span>${icon('chevron-right')}</button>`}
      <button data-action="ask-reset">${icon('trash-2')}<span>${t('settings.reset')}</span>${icon('chevron-right')}</button>
      ${me && !isDemo && html`<a href="#/xoa-tai-khoan">${icon('user-x')}<span>${t('delete.title')}</span>${icon('chevron-right')}</a>`}</div>
    ${isDemo && html`<p class="muted small">${t('settings.later')}</p>`}
    ${!isDemo && ENVIRONMENT === 'staging' && html`<p class="muted small">${t('env.staging', { host: new URL(SUPABASE_URL).hostname })}</p>`}` };
}

// Form ngắn có một nút lưu: khóa nút khi gửi, lỗi hiện ngay dưới các ô.
const mountForm = (save) => (root) => root.querySelector('form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const button = e.target.querySelector('.btn-primary');
  if (button.disabled) return;
  button.disabled = true;
  const box = e.target.querySelector('.error[role=alert]');
  box.textContent = '';
  try { if (await save(Object.fromEntries(new FormData(e.target)), e.target) === false) button.disabled = false; } catch (error) { box.textContent = error.message; button.disabled = false; if (error instanceof AuthRequiredError && e.target.isConnected) openLogin(); }
});
export const editProfilePage = async () => ({
  ...await guarded(t('profile.edit'), t('account.guest'), async () => {
    const me = await getMyProfile();
    const extraOn = hasFeature('banBe');
    const selectedLangs = new Set(me.languages ?? []);
    const activePreset = isPresetCover(me.coverRaw) ? me.coverRaw.slice(7) : '';
    return html`<form class="form card"><div class="avatar-field" role="group" aria-label="${t('avatar.label')}"><span class="avatar" aria-hidden="true" data-face>${face(me.displayName, me.avatar)}</span>
        <div><div class="btn-row"><label class="btn btn-small btn-quiet pick">${icon('image-plus')}<span data-pick>${t(me.avatar ? 'avatar.change' : 'store.pickPhoto')}</span><input type="file" accept="image/jpeg,image/png,image/webp"></label>
          <button type="button" class="btn btn-small btn-quiet" data-clear ${me.avatar ? '' : html`hidden`}>${t('avatar.clear')}</button></div><small>${t('avatar.hint')}</small></div></div>
      ${extraOn && html`<fieldset class="group cover-field"><legend>${t('profile.cover')}</legend>
        <div class="cover-preview"><img data-cover-img src="${me.cover || civicPhoto('dd-studio-city').src}" alt="" decoding="async"></div>
        <div class="btn-row"><label class="btn btn-small btn-quiet pick-cover">${icon('image-plus')}<span>${t('profile.coverPick')}</span><input type="file" accept="image/jpeg,image/png,image/webp"></label>
          <button type="button" class="btn btn-small btn-quiet" data-cover-reset>${t('profile.coverReset')}</button></div>
        <div class="cover-presets" role="group" aria-label="${t('profile.coverPreset')}">${COVER_PRESETS.map((id) => html`<button type="button" class="cover-preset ${activePreset === id ? 'is-on' : ''}" data-cover-preset="${id}" aria-label="${t('profile.coverPresetN', { n: COVER_PRESETS.indexOf(id) + 1 })}" aria-pressed="${String(activePreset === id)}"><img src="${civicPhoto(id).small}" alt="" loading="lazy" decoding="async"></button>`)}</div>
      </fieldset>`}
      <label class="field"><span>${t('auth.name')}</span><input name="displayName" maxlength="${LIMITS.name}" autocomplete="name" value="${me.displayName}"><small>${t('auth.nameHint')}</small></label>
      <label class="field"><span>${t('profile.bio')}</span><textarea name="bio" rows="4" maxlength="${LIMITS.bio}">${me.bio}</textarea></label>
      ${extraOn && html`<label class="field"><span>${t('profile.homeArea')}</span><select name="homeArea"><option value="">${t('profile.homeAreaNone')}</option>${AREAS.map((a) => html`<option value="${a.id}" ${me.homeArea === a.id ? html`selected` : ''}>${a.name}</option>`)}</select></label>
        <label class="field"><span>${t('profile.hometown')}</span><input name="hometown" maxlength="${LIMITS.hometown}" autocomplete="off" placeholder="${t('profile.hometownPh')}" value="${me.hometown ?? ''}"></label>
        <label class="field"><span>${t('profile.jobField')}</span><input name="jobField" maxlength="${LIMITS.jobField}" autocomplete="off" placeholder="${t('profile.jobFieldPh')}" value="${me.jobField ?? ''}"></label>
        <fieldset class="group"><legend>${t('profile.languages')}</legend><div class="chips chips-wrap profile-langs">${PROFILE_LANGS.map((code) => html`<label class="check"><input type="checkbox" name="languages" value="${code}" ${selectedLangs.has(code) ? html`checked` : ''}><span>${t(`profile.lang.${code}`)}</span></label>`)}</div></fieldset>`}
      <em class="error" role="alert"></em>
      <button class="btn btn-primary btn-block">${t('post.saveChanges')}</button></form>`;
  })(),
  mount(root) {
    const form = root.querySelector('form');
    if (!form) return;
    const avatarNow = mountAvatar(form);
    const coverNow = hasFeature('banBe') ? mountCover(form) : () => undefined;
    const button = form.querySelector('.btn-primary');
    const owner = getUser().id;
    mountForm(async (input, f) => {
      // Tab khác đã đổi người mà biểu mẫu còn chữ của người trước: không chép sang hồ sơ người mới.
      if (getUser() && getUser().id !== owner) { form.remove(); toast(t('account.switched'), 'error'); refresh(); return true; }
      const picked = avatarNow();
      const cover = coverNow();
      const extra = hasFeature('banBe') ? { cover, homeArea: input.homeArea ?? '', hometown: input.hometown ?? '', jobField: input.jobField ?? '', languages: new FormData(f).getAll('languages') } : {};
      button.textContent = t(picked || (typeof cover === 'string' && cover.startsWith('data:')) ? 'form.uploading' : 'form.saving');
      try { await updateMyProfile({ ...input, avatar: picked, ...extra }); } finally { button.textContent = t('post.saveChanges'); }
      toast(t('post.changesSaved'));
      if (form.isConnected) goBack('#/tai-khoan');
    })(root);
  },
});
function mountCover(form) {
  const img = form.querySelector('[data-cover-img]');
  const picker = form.querySelector('.pick-cover input');
  const save = form.querySelector('.btn-primary');
  const presets = [...form.querySelectorAll('[data-cover-preset]')];
  let picked;
  const markPreset = (id) => presets.forEach((b) => { const on = b.dataset.coverPreset === id; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
  presets.forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.coverPreset;
    picked = presetCoverValue(id);
    if (img) img.src = civicPhoto(id).src;
    markPreset(id);
  }));
  form.querySelector('[data-cover-reset]')?.addEventListener('click', () => {
    picked = null;
    if (img) img.src = civicPhoto('dd-studio-city').src;
    markPreset('');
  });
  picker?.addEventListener('change', async () => {
    const [file] = picker.files;
    picker.value = '';
    if (!file) return;
    save.disabled = true;
    try {
      const dataUrl = await shrinkImage(file, 1200);
      picked = dataUrl;
      if (img) img.src = dataUrl;
      markPreset('');
    } catch (error) { toast(error.message, 'error'); }
    save.disabled = false;
  });
  return () => picked;
}
// Trả về hàm đọc lựa chọn hiện tại: ảnh mới, null khi gỡ, undefined khi không đổi.
function mountAvatar(form) {
  const shown = form.querySelector('[data-face]');
  const clear = form.querySelector('[data-clear]');
  const picker = form.querySelector('.pick input');
  const save = form.querySelector('.btn-primary');
  let picked;
  const set = (src) => {
    picked = src;
    shown.innerHTML = String(face(form.elements.displayName.value.trim() || getUser()?.displayName || '?', src));
    clear.hidden = !src;
    form.querySelector('[data-pick]').textContent = t(src ? 'avatar.change' : 'store.pickPhoto');
  };
  clear.addEventListener('click', () => { set(null); picker.focus(); });
  picker.addEventListener('change', async () => {
    const [file] = picker.files;
    picker.value = '';
    if (!file) return;
    save.disabled = true;
    try { set(await shrinkImage(file, 320, { square: true })); } catch (error) { toast(error.message, 'error'); }
    save.disabled = false;
  });
  return () => picked;
}
export const passwordPage = async () => ({
  ...await guarded(t('auth.changePassword'), t('account.guest'), async () => (getUser().hasPassword || isRecovering() ? html`<form class="form card" novalidate>
    <input autocomplete="username" value="${getUser().username ?? getUser().email}" hidden>${!isRecovering() && passwordInput('current', t('auth.currentPassword'), 'current-password')}${newPassword(t('auth.newPassword'))}<em class="error" role="alert"></em>
    <button class="btn btn-primary btn-block">${t('auth.savePassword')}</button></form>` : emptyState({ iconName: 'key-round', title: t('auth.noPassword'), text: t('auth.noPasswordText') })))(),
  mount: mountForm(async (input, form) => { if (!showErrors(form, { ...(input.current === '' && { current: t('auth.error.passwordEmpty') }), ...passwordErrors({ ...input, username: getUser().username ?? '' }) })) return false; await changePassword(input); toast(t('auth.passwordSaved')); if (form.isConnected) goBack('#/tai-khoan'); return true; }),
});
export const recoveryPage = async () => ({
  ...await guarded(t('recovery.title'), t('account.guest'), async () => (getUser().username ? html`<form class="form card" novalidate>
    <p class="sheet-text">${t('recovery.about')}</p><input autocomplete="username" value="${getUser().username}" hidden>${passwordInput('password', t('auth.currentPassword'), 'current-password')}<em class="error" role="alert"></em>
    <button class="btn btn-primary btn-block">${t('recovery.make')}</button></form>` : emptyState({ iconName: 'key-round', title: t('recovery.notNeeded'), text: t('recovery.notNeededText') })))(),
  mount: mountForm(async ({ password }) => { showRecoveryCode(await renewRecoveryCode(password), () => { if (location.hash === '#/ma-khoi-phuc') goBack('#/tai-khoan'); }); return true; }),
});

const FAQ = [
  [t('faq.q1'), t('faq.a1')],
  [t('faq.q2'), t('faq.a2')],
  [t('faq.q3'), t('faq.a3')],
  [t('faq.q4'), t('faq.a4')],
  [t(isDemo ? 'faq.q5Demo' : 'faq.q5'), t(isDemo ? 'faq.a5Demo' : 'faq.a5')],
];
export async function helpPage() {
  return { title: t('account.help'), nav: 'profile', body: html`${topBar({ title: t('account.help'), back: '#/tai-khoan' })}<a class="btn btn-primary btn-block guide-open" href="#/tro-ly">${icon('circle-help')}${t('guide.ask')}</a><a class="btn btn-quiet btn-block" href="#/ho-tro">${icon('message-circle')}${t('support.write')}</a><div class="faq card">${FAQ.map(([q, a]) => html`<details><summary>${q}${icon('chevron-right')}</summary><p>${a}</p></details>`)}</div>` };
}
