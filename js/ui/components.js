import { t, term } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { formatDate, formatNumber, timeAgo } from '../core/format.js';
import { areaName, isDemo } from '../core/config.js';
import { getCategory } from '../data/categories.js';
import { buildHash } from '../core/router.js';

// Ảnh lỗi hoặc thiếu: khung placeholder nằm sẵn phía sau, ảnh hỏng được gỡ đi (xem main.js).
export function photo(src, alt, { emoji = '', eager = false } = {}) {
  return html`<span class="photo">
    <span class="photo-empty" aria-hidden="true">${emoji || icon('image-off')}</span>
    ${src && html`<img src="${src}" alt="${alt}" loading="${eager ? 'eager' : 'lazy'}" decoding="async">`}
  </span>`;
}

export const logo = () => html`<svg class="logo" viewBox="0 0 48 48" aria-hidden="true">
  <path class="logo-handle" d="M16 18v-4a8 8 0 0 1 16 0v4"/>
  <path class="logo-bag" d="M9.5 16h29l2.3 22.2A4.3 4.3 0 0 1 36.5 43h-25a4.3 4.3 0 0 1-4.3-4.8z"/>
  <path class="logo-star" d="m24 21.5 2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8z"/></svg>`;

export const wordmark = () => html`Chợ Tốt <em>Macao</em>`;

export function topBar({ title, back = '#/', actions = '', closeIcon = false }) {
  return html`<header class="topbar">
    <button class="icon-btn" data-action="back" data-fallback="${back}" aria-label="${closeIcon ? t('action.close') : t('action.back')}">${icon(closeIcon ? 'x' : 'chevron-left')}</button>
    <h1 class="topbar-title">${title}</h1>
    <div class="topbar-actions">${actions}</div>
  </header>`;
}
export const menuButton = () => html`<button class="icon-btn" data-action="menu" aria-label="${t('menu.open')}">${icon('menu')}</button>`;

export const searchBar = ({ value = '', placeholder = t('search.placeholder'), autofocus = false } = {}) => html`
  <form class="searchbar" role="search" data-search>
    ${icon('search')}
    <input type="search" name="q" value="${value}" placeholder="${placeholder}" aria-label="${t('search.label')}" autocomplete="off" maxlength="80" ${autofocus ? 'autofocus' : ''}>
    <button type="submit" aria-label="${t('search.label')}">${icon('search')}</button>
  </form>`;

export function priceText(l) {
  if (!getCategory(l.category)?.hasPrice) return '';
  if (l.price === null) return html`<span class="price">${t('listing.askPrice')}</span>`;
  return html`<span class="price">${formatNumber(l.price)} <small>${l.currency}${l.priceUnit && ` / ${term(l.priceUnit)}`}</small></span>`;
}

export function availabilityTag(l) {
  const labels = getCategory(l.category)?.availability;
  return labels && html`<span class="tag ${l.available ? 'tag-ok' : 'tag-off'}">${labels[l.available ? 0 : 1]}</span>`;
}

// Nhãn trên ảnh chỉ báo điều người xem cần biết trước khi bấm: tin không còn nhận.
const soldOutTag = (l) => !l.available && availabilityTag(l);

// Tình trạng tin và giờ mở cửa là hai dữ liệu độc lập, luôn ghi rõ cái nào của tin, cái nào của cửa hàng.
// Phần nào không có dữ liệu thì bỏ qua, không suy đoán.
export function statusLine(l) {
  const labels = getCategory(l.category)?.availability;
  const parts = [];
  if (labels) parts.push(html`<span class="${l.available ? 'is-open' : 'is-closed'}">${labels[l.available ? 0 : 1]}</span>`);
  if (l.store && l.store.isOpen !== null) parts.push(html`<span class="${l.store.isOpen ? 'is-open' : 'is-closed'}">${t(l.store.isOpen ? 'store.isOpen' : 'store.isClosed')}</span>`);
  return parts.length > 0 && html`<p class="status-line">${parts}</p>`;
}

export function openState(store) {
  if (!store || store.isOpen === null) return '';
  return html`<span class="open-state ${store.isOpen ? 'is-open' : 'is-closed'}">${store.isOpen ? t('filter.open') : t('store.closed')}</span>`;
}

export const favoriteButton = (l, { count = false } = {}) => html`
  <button class="fav ${count ? 'fav-count' : ''}" data-action="favorite" data-id="${l.id}" aria-pressed="${String(l.isFavorited)}" aria-label="${t(l.isFavorited ? 'fav.remove' : 'fav.add', { name: l.title })}${count && `, ${l.favoriteCount}`}">
    ${icon('heart')}${count && html`<span data-count>${l.favoriteCount}</span>`}
  </button>`;

export const followButton = (s) => html`
  <button class="btn btn-small ${s.isFollowed ? 'btn-quiet' : 'btn-outline'}" data-action="follow" data-id="${s.id}" aria-pressed="${String(s.isFollowed)}">${s.isFollowed ? t('follow.following') : t('follow.follow')}</button>`;

export function listingRow(l) {
  const c = getCategory(l.category);
  return html`<article class="row-card">
    <div class="row-photo">${photo(l.images[0], '', { emoji: c.icon })}${soldOutTag(l)}</div>
    <div class="row-body">
      <h3><a class="stretched" href="#/tin/${l.id}">${l.title}</a></h3>
      <p class="row-desc">${l.description}</p>
      ${priceText(l)}
      <p class="row-meta"><span class="ellipsis">${icon(l.store ? 'store' : 'user')}${l.sellerName}</span>${!l.store && html`<span>${areaName(l.area)}</span>`}</p>
      ${statusLine(l)}
    </div>
    ${favoriteButton(l)}
  </article>`;
}

export function featuredCard(l) {
  const c = getCategory(l.category);
  return html`<article class="feature-card">
    <div class="feature-photo">${photo(l.images[0], '', { emoji: c.icon })}${soldOutTag(l)}</div>
    <div class="feature-body">
      <h3><a class="stretched" href="#/tin/${l.id}">${l.title}</a></h3>
      <p>${c.name}</p>
      ${statusLine(l)}
      <div class="feature-foot"><span>${icon('clock')}${timeAgo(l.publishedAt)}</span>${favoriteButton(l, { count: true })}</div>
    </div>
  </article>`;
}

export const storeAvatar = (s) => html`<span class="store-avatar">${s.logo ? photo(s.logo, '') : html`<span aria-hidden="true">${s.name.slice(0, 1)}</span>`}</span>`;
export const storeName = (s) => html`<span class="store-name">${s.name}${s.isVerified && html`<span class="verified" title="${t('store.verified')}">${icon('badge-check')}<span class="sr-only">${t('store.verifiedShort')}</span></span>`}</span>`;

export function storeRow(s) {
  return html`<article class="store-row">${storeAvatar(s)}
    <div class="store-row-body"><h3><a class="stretched" href="#/cua-hang/${s.id}">${storeName(s)}</a></h3><p>${term(s.storeType)} · ${openState(s)}</p></div>
    ${followButton(s)}</article>`;
}

// Tên riêng của người Việt đứng cuối, nên "Thu Lan" lấy chữ L. Màu cố định theo tên để dễ nhận ra người quen.
export const initialOf = (name) => name.trim().split(/\s+/).at(-1).slice(0, 1).toUpperCase();
const hueOf = (name) => [...name].reduce((n, ch) => n + ch.codePointAt(0), 0) % 6;
// Vai trò lấy từ database. Đây không phải dấu xác minh, nên không dùng biểu tượng khiên hay dấu tích cho thành viên.
export const roleBadge = (role) => html`<span class="member-badge role-${role}">${icon({ merchant: 'store', admin: 'shield-check' }[role] ?? 'user')}${t(`role.${role}`)}</span>`;
// Ảnh nằm đè lên chữ cái đầu; ảnh hỏng bị gỡ khỏi trang (main.js) thì chữ hiện lại.
export const face = (name, src) => html`${initialOf(name)}${src && html`<img src="${src}" alt="" loading="lazy" decoding="async">`}`;
export const avatar = (name, cls = '', src = null) => html`<span class="person-avatar tone-${hueOf(name)} ${cls}" aria-hidden="true">${cls.includes('is-store') ? html`${name.slice(0, 1)}${src && html`<img src="${src}" alt="" loading="lazy" decoding="async">`}` : face(name, src)}</span>`;

export function emptyState({ iconName = 'package-search', title, text, action = '' }) {
  return html`<div class="state">${icon(iconName)}<h2>${title}</h2><p>${text}</p>${action}</div>`;
}
export const guestState = (text) => emptyState({ iconName: 'log-in', title: t('login.needed'), text,
  action: html`<div class="btn-row"><button class="btn btn-primary" data-action="login">${t('login.title')}</button>${!isDemo && html`<button class="btn btn-quiet" data-action="login" data-start="up">${t('gate.signUp')}</button>`}</div>` });
export const errorState = () => emptyState({ iconName: 'wifi-off', title: t('error.load'), text: t('error.loadText'),
  action: html`<button class="btn btn-primary" data-action="retry">${icon('refresh-cw')}${t('action.retry')}</button>` });
export const notFound = (title = t('error.notFound'), text = t('error.notFoundText')) =>
  emptyState({ iconName: 'circle-alert', title, text, action: html`<a class="btn btn-primary" href="#/kham-pha?tab=mua-ban">${t('listing.others')}</a>` });

// Chợ chưa có tin nào: mời đăng tin đầu tiên, hoặc xem thử giao diện bằng dữ liệu mẫu.
export const firstListing = () => emptyState({ iconName: 'tag', title: t('home.first'), text: t('category.emptyText'),
  action: html`<div class="btn-row"><a class="btn btn-primary" href="#/dang-tin">${t('nav.post')}</a>${!isDemo && html`<button class="btn btn-quiet" data-action="enter-demo">${t('demo.enter')}</button>`}</div>` });

/** Ảnh trong chat, bấm để xem lớn. src rỗng: có ảnh nhưng chưa lấy được. */
export const chatPhoto = (src) => html`<button type="button" class="bubble-photo" data-action="open-photo" aria-label="${t('chat.openPhoto')}">${photo(src, '')}</button>`;

/** Mời bật thông báo đẩy. show: kết quả của canInvite(). */
export const pushInvite = (show) => show && html`<aside class="push-invite card">${icon('bell')}<div><b>${t('push.inviteTitle')}</b><p>${t('push.inviteText')}</p><div class="btn-row"><button class="btn btn-small btn-quiet" data-action="push-later">${t('gate.later')}</button><button class="btn btn-small btn-primary" data-action="push">${t('push.enable')}</button></div></div></aside>`;

export const skeleton = () => html`<div class="skeleton" aria-busy="true" aria-label="${t('state.loading')}">${[1, 2, 3, 4].map(() => html`<div></div>`)}</div>`;

export const notice = (text) => html`<p class="notice">${icon('info')}<span>${text}</span></p>`;
export const sampleNotice = () => isDemo && notice(t('home.sample'));
// Chỉ chủ tin thấy: tin đang không hiện với người khác và vì sao, hoặc còn hiện tới ngày nào.
const EXPIRING = 5 * 864e5; // cùng mốc với lời nhắc trong database
const renewButton = (l, label) => html`<button class="btn btn-small btn-primary" data-action="renew" data-id="${l.id}">${icon('refresh-cw')}${label}</button>`;
export function ownerStatus(l) {
  if (l.isHidden) return notice(t('listing.state.hidden'));
  if (l.status === 'archived') return html`<div class="renew">${notice(t('listing.state.archived'))}${renewButton(l, t('listing.republish'))}</div>`;
  if (l.status !== 'published') return notice(t(`listing.state.${l.status}`));
  if (!l.expiresAt) return false;
  const until = t('listing.until', { date: formatDate(l.expiresAt) });
  return Date.parse(l.expiresAt) - Date.now() > EXPIRING ? html`<p class="muted small renew-date">${until}</p>` : html`<div class="renew">${notice(`${until} ${t('listing.renewHint')}`)}${renewButton(l, t('listing.renew'))}</div>`;
}

export const chipLink = (label, active, path, query) => html`<a class="chip" href="${buildHash(path, query)}" data-replace ${active ? html`aria-current="true"` : ''}>${label}</a>`;
