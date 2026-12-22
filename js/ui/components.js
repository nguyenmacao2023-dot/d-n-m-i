import { html } from '../core/html.js';
import { icon } from './icons.js';
import { formatNumber, timeAgo } from '../core/format.js';
import { areaName, CONFIG } from '../core/config.js';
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
    <button class="icon-btn" data-action="back" data-fallback="${back}" aria-label="${closeIcon ? 'Đóng' : 'Quay lại'}">${icon(closeIcon ? 'x' : 'chevron-left')}</button>
    <h1 class="topbar-title">${title}</h1>
    <div class="topbar-actions">${actions}</div>
  </header>`;
}
export const menuButton = () => html`<button class="icon-btn" data-action="menu" aria-label="Mở menu">${icon('menu')}</button>`;

export const searchBar = ({ value = '', placeholder = 'Tìm món ăn, việc làm, nhà ở...', autofocus = false } = {}) => html`
  <form class="searchbar" role="search" data-search>
    ${icon('search')}
    <input type="search" name="q" value="${value}" placeholder="${placeholder}" aria-label="Tìm kiếm" autocomplete="off" maxlength="80" ${autofocus ? 'autofocus' : ''}>
    <button type="submit" aria-label="Tìm kiếm">${icon('search')}</button>
  </form>`;

export function priceText(l) {
  if (!getCategory(l.category)?.hasPrice) return '';
  if (l.price === null) return html`<span class="price">Liên hệ để hỏi giá</span>`;
  return html`<span class="price">${formatNumber(l.price)} <small>${l.currency}${l.priceUnit && ` / ${l.priceUnit}`}</small></span>`;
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
  if (l.store && l.store.isOpen !== null) parts.push(html`<span class="${l.store.isOpen ? 'is-open' : 'is-closed'}">Cửa hàng ${l.store.isOpen ? 'đang mở cửa' : 'đã đóng cửa'}</span>`);
  return parts.length > 0 && html`<p class="status-line">${parts}</p>`;
}

export function openState(store) {
  if (!store || store.isOpen === null) return '';
  return html`<span class="open-state ${store.isOpen ? 'is-open' : 'is-closed'}">${store.isOpen ? 'Đang mở cửa' : 'Đã đóng cửa'}</span>`;
}

export const favoriteButton = (l, { count = false } = {}) => html`
  <button class="fav ${count ? 'fav-count' : ''}" data-action="favorite" data-id="${l.id}" aria-pressed="${String(l.isFavorited)}" aria-label="${l.isFavorited ? 'Bỏ yêu thích' : 'Yêu thích'} ${l.title}">
    ${icon('heart')}${count && html`<span data-count>${l.favoriteCount}</span>`}
  </button>`;

export const followButton = (s) => html`
  <button class="btn btn-small ${s.isFollowed ? 'btn-quiet' : 'btn-outline'}" data-action="follow" data-id="${s.id}" aria-pressed="${String(s.isFollowed)}">${s.isFollowed ? 'Đang theo dõi' : 'Theo dõi'}</button>`;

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
export const storeName = (s) => html`<span class="store-name">${s.name}${s.isVerified && html`<span class="verified" title="Cửa hàng đã xác minh">${icon('badge-check')}<span class="sr-only">Đã xác minh</span></span>`}</span>`;

export function storeRow(s) {
  return html`<article class="store-row">${storeAvatar(s)}
    <div class="store-row-body"><h3><a class="stretched" href="#/cua-hang/${s.id}">${storeName(s)}</a></h3><p>${s.storeType} · ${openState(s)}</p></div>
    ${followButton(s)}</article>`;
}

// Tên riêng của người Việt đứng cuối, nên "Thu Lan" lấy chữ L. Màu cố định theo tên để dễ nhận ra người quen.
export const initialOf = (name) => name.trim().split(/\s+/).at(-1).slice(0, 1).toUpperCase();
const hueOf = (name) => [...name].reduce((n, ch) => n + ch.codePointAt(0), 0) % 6;
export const avatar = (name, cls = '') => html`<span class="person-avatar tone-${hueOf(name)} ${cls}" aria-hidden="true">${cls.includes('is-store') ? name.slice(0, 1) : initialOf(name)}</span>`;

export function emptyState({ iconName = 'package-search', title, text, action = '' }) {
  return html`<div class="state">${icon(iconName)}<h2>${title}</h2><p>${text}</p>${action}</div>`;
}
export const guestState = (text) => emptyState({ iconName: 'log-in', title: 'Bạn chưa đăng nhập', text,
  action: html`<button class="btn btn-primary" data-action="login">Đăng nhập</button>` });
export const errorState = () => emptyState({ iconName: 'wifi-off', title: 'Không tải được nội dung', text: 'Kiểm tra kết nối mạng rồi thử lại.',
  action: html`<button class="btn btn-primary" data-action="retry">${icon('refresh-cw')}Thử lại</button>` });
export const notFound = (title = 'Không tìm thấy nội dung', text = 'Tin có thể đã hết hạn, bị ẩn hoặc đường dẫn không đúng.') =>
  emptyState({ iconName: 'circle-alert', title, text, action: html`<a class="btn btn-primary" href="#/kham-pha?tab=mua-ban">Xem tin khác</a>` });

export const skeleton = () => html`<div class="skeleton" aria-busy="true" aria-label="Đang tải">${[1, 2, 3, 4].map(() => html`<div></div>`)}</div>`;

export const notice = (text) => html`<p class="notice">${icon('info')}<span>${text}</span></p>`;
export const sampleNotice = () => CONFIG.dataSource === 'sample' && notice('Bản xem trước: cửa hàng, giá và số điện thoại đều là dữ liệu mẫu.');

export const chipLink = (label, active, path, query) => html`<a class="chip" href="${buildHash(path, query)}" data-replace ${active ? html`aria-current="true"` : ''}>${label}</a>`;
