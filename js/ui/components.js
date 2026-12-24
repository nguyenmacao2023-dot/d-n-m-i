import { t, term } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { formatDate, formatNumber, timeAgo } from '../core/format.js';
import { shortAreaName, canTryDemo, isDemo } from '../core/config.js';
import { getCategory, availabilityOf, isFree } from '../data/categories.js';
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
  <path class="logo-face" d="M12 20h24l1.6 17.5a2.5 2.5 0 0 1-2.5 2.7H12.9a2.5 2.5 0 0 1-2.5-2.7z"/>
  <path class="logo-petal" d="M24 22c-4 4.5-4 10 0 14.5 4-4.5 4-10 0-14.500z"/>
  <path class="logo-petal is-mid" d="M17 25.500c-1.5 5.5.8 9.5 6 11.5-.2-5.5-2-9.5-6-11.500zM31 25.500c1.5 5.5-.8 9.5-6 11.5.2-5.5 2-9.5 6-11.500z"/>
  <path class="logo-petal is-low" d="M12.2 30.500c.8 4.5 4.5 7 9.8 6.8-2-4-5.3-6.5-9.8-6.800zM35.8 30.500c-.8 4.5-4.5 7-9.8 6.8 2-4 5.3-6.5 9.8-6.800z"/></svg>`;

export const wordmark = () => html`Chợ Tốt <em>Macao</em>`;

// Biểu tượng nét và màu của từng danh mục; ảnh thay thế trong thẻ tin vẫn dùng hình ở data/categories.js.
const LOOK = {
  'viec-lam': ['briefcase-business', 'blue'], 'tim-tro': ['house', 'green'], 'am-thuc': ['utensils', 'orange'], 'thanh-ly': ['recycle', 'purple'],
  'cho-viet': ['shopping-bag', 'red'], 'tin-tuc-luat': ['scale', 'blue'], 'sua-chuyen-nha': ['truck', 'orange'], 'gui-do': ['package', 'gold'],
  've-may-bay': ['plane', 'blue'], 'lam-dep': ['sparkles', 'pink'], 'cong-nghe': ['laptop', 'slate'], 'thuoc-my-pham': ['pill', 'green'],
  'gui-tien': ['banknote', 'green'], 'rao-vat': ['megaphone', 'red'], 'suc-khoe': ['heart-pulse', 'pink'], 'giay-to-dich-vu': ['file-text', 'purple'],
};
export const badge = (name, tone) => html`<span class="round tone-c-${tone}">${icon(name)}</span>`;
export const categoryIcon = (slug) => LOOK[slug]?.[0] ?? 'tag';
export const categoryBadge = (slug) => badge(categoryIcon(slug), LOOK[slug]?.[1] ?? 'slate');

/** Ảnh của tin. Không có ảnh, hoặc ảnh hỏng, thì hiện nền nhạt theo màu danh mục kèm biểu tượng và tên danh mục. */
export const listingPhoto = (l, src = l.images[0], alt = '', { eager = false } = {}) => html`<span class="photo">
    <span class="photo-empty is-tinted tone-c-${LOOK[l.category]?.[1] ?? 'slate'}" aria-hidden="true">${icon(categoryIcon(l.category))}<small>${getCategory(l.category).name}</small></span>
    ${src && html`<img src="${src}" alt="${alt}" loading="${eager ? 'eager' : 'lazy'}" decoding="async">`}
  </span>`;

export function topBar({ title, back = '#/', actions = '', closeIcon = false }) {
  return html`<header class="topbar">
    <button class="icon-btn" data-action="back" data-fallback="${back}" aria-label="${closeIcon ? t('action.close') : t('action.back')}">${icon(closeIcon ? 'x' : 'chevron-left')}</button>
    <h1 class="topbar-title">${title}</h1>
    <div class="topbar-actions">${actions}</div>
  </header>`;
}
export const menuButton = () => html`<button class="icon-btn" data-action="menu" aria-label="${t('menu.open')}">${icon('menu')}</button>`;

export const searchBar = ({ value = '', placeholder = t('search.placeholder'), autofocus = false, area = null } = {}) => html`
  <form class="searchbar ${area ? 'is-home' : ''}" role="search" data-search>
    ${icon('search')}
    <input type="search" name="q" value="${value}" placeholder="${placeholder}" aria-label="${t('search.label')}" autocomplete="off" maxlength="80" ${autofocus ? 'autofocus' : ''}>
    ${area && html`<button type="button" class="search-area ${area.id ? 'is-active' : ''}" data-action="area" aria-label="${area.label}">${icon('map-pin')}</button>`}
    <button type="submit" ${area ? '' : html`aria-label="${t('search.label')}"`}>${area ? t('search.go') : icon('search')}</button>
  </form>`;

export function priceText(l) {
  if (!getCategory(l.category)?.hasPrice) return '';
  if (isFree(l)) return html`<span class="price is-free">${t('free.label')}</span>`;
  if (!l.price) return html`<span class="price is-ask">${t(l.category === 'viec-lam' ? 'listing.askPay' : 'listing.askPrice')}</span>`;
  return html`<span class="price">${formatNumber(l.price)} <small>${l.currency}${l.priceUnit && ` / ${term(l.priceUnit)}`}</small></span>`;
}

export function availabilityTag(l) {
  const labels = availabilityOf(l);
  return labels && html`<span class="tag ${l.available ? 'tag-ok' : 'tag-off'}">${labels[l.available ? 0 : 1]}</span>`;
}

// Nhãn trên ảnh chỉ báo điều người xem cần biết trước khi bấm: tin không còn nhận, hoặc cửa hàng đang đóng cửa.
export const cardTag = (l) => (!l.available && availabilityTag(l)) || (l.store?.isOpen === false && html`<span class="tag tag-shut">${t('store.closed')}</span>`);
/** Chấm xanh cạnh nơi bán: cửa hàng đang mở cửa. */
const openDot = (l) => l.store?.isOpen && html`<i class="open-dot" title="${t('store.isOpen')}"></i><span class="sr-only">${t('store.isOpen')}, </span>`;
/** Dòng phụ của thẻ tin: nơi bán rồi tới lúc đăng. */
export const metaLine = (l, place = shortAreaName(l.area)) => html`<p class="meta-line">${place && html`<span>${openDot(l)}${place}</span>`}<time datetime="${l.publishedAt}">${timeAgo(l.publishedAt)}</time></p>`;

// Tình trạng tin và giờ mở cửa là hai dữ liệu độc lập, luôn ghi rõ cái nào của tin, cái nào của cửa hàng.
// Phần nào không có dữ liệu thì bỏ qua, không suy đoán.
export function statusLine(l) {
  const labels = availabilityOf(l);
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

/** Ngày vào ở: hôm nay hoặc đã qua thì vào được ngay. */
export const moveInText = (day) => day && (day <= new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Macau' }) ? t('room.now') : t('room.from', { date: formatDate(day) }));

// Việc làm và Tìm trọ: người xem so theo vài thông tin cố định, nên nêu thành nhãn thay cho đoạn mô tả.
const FACTS = {
  'viec-lam': (a) => [['user', a.jobKind === 'Tìm việc' && t('job.seeker')], ['clock', term(a.jobType)], ['utensils', a.board && a.board !== 'Không bao' && term(a.board)]],
  'tim-tro': (a) => [[/^Giường/.test(a.roomType) ? 'bed-double' : 'house', term(a.roomType)], ['', a.size && `${formatNumber(a.size)} m²`], ['calendar', moveInText(a.moveIn)], ['zap', a.utilities && t('room.utilities', { how: term(a.utilities) })], ['lock', a.deposit && t('room.deposit', { text: a.deposit })]],
};
function rowFacts(l) {
  const [first, ...rest] = FACTS[l.category](l.attributes);
  const facts = [first, ['map-pin', shortAreaName(l.area)], ...rest].filter(([, text]) => text);
  return html`<ul class="row-facts">${facts.map(([name, text]) => html`<li>${name && icon(name)}<span>${text}</span></li>`)}</ul>`;
}

/** Tin dạng hàng. seller: tắt ở trang của chính cửa hàng hoặc người bán. */
export function listingRow(l, { seller = true } = {}) {
  const facts = Boolean(FACTS[l.category]);
  return html`<article class="row-card is-${l.category} ${l.available ? '' : 'is-off'}">
    <div class="row-photo">${listingPhoto(l)}${cardTag(l)}</div>
    <div class="row-body">
      <h3><a class="stretched" href="#/tin/${l.id}">${l.title}</a></h3>
      ${priceText(l)}
      ${facts ? rowFacts(l) : html`<p class="row-desc">${l.description}</p>`}
      ${metaLine(l, seller && (l.store || facts) ? l.sellerName : facts ? '' : undefined)}
    </div>
    ${favoriteButton(l)}
  </article>`;
}

export function featuredCard(l) {
  return html`<article class="feature-card ${l.available ? '' : 'is-off'}">
    <div class="feature-photo">${listingPhoto(l)}${cardTag(l)}</div>
    <div class="feature-body">
      ${priceText(l)}
      <h3><a class="stretched" href="#/tin/${l.id}">${l.title}</a></h3>
      <div class="feature-foot">${metaLine(l)}${favoriteButton(l, { count: true })}</div>
    </div>
  </article>`;
}

export const storeAvatar = (s) => html`<span class="store-avatar">${s.logo ? photo(s.logo, '') : html`<span aria-hidden="true">${s.name.slice(0, 1)}</span>`}</span>`;
export const storeName = (s) => html`<span class="store-name">${s.name}${s.isVerified && html`<span class="verified" title="${t('store.verified')}">${icon('badge-check')}<span class="sr-only">${t('store.verifiedShort')}</span></span>`}</span>`;

const storeKind = (s) => s.storeType && html`${term(s.storeType)}${s.isOpen !== null && ' · '}`;
export function storeRow(s) {
  return html`<article class="store-row">${storeAvatar(s)}
    <div class="store-row-body"><h3><a class="stretched" href="#/cua-hang/${s.id}">${storeName(s)}</a></h3><p>${storeKind(s)}${openState(s)}</p></div>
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
/** Địa chỉ này không được nối vào dữ liệu nào thì thử lại cũng vô ích, nên nói đúng lý do. */
export const errorState = (error) => (error?.code === 'blocked' ? emptyState({ iconName: 'circle-alert', title: t('error.load'), text: t('error.noDatabase') }) : emptyState({ iconName: 'wifi-off', title: t('error.load'), text: t('error.loadText'),
  action: html`<button class="btn btn-primary" data-action="retry">${icon('refresh-cw')}${t('action.retry')}</button>` }));
export const notFound = (title = t('error.notFound'), text = t('error.notFoundText')) =>
  emptyState({ iconName: 'circle-alert', title, text, action: html`<a class="btn btn-primary" href="#/kham-pha?tab=mua-ban">${t('listing.others')}</a>` });

// Chợ chưa có tin nào: mời đăng tin đầu tiên, hoặc xem thử giao diện bằng dữ liệu mẫu.
/** Chợ hoặc danh mục chưa có tin: mời đăng, chỉ cách đăng, gợi ý nơi khác. Không bịa số lượng hay tin mẫu. */
const RELATED = { 'viec-lam': ['#/co-quan', 'landmark', 'empty.agencies'], 'giay-to-dich-vu': ['#/co-quan', 'landmark', 'empty.agencies'], 'suc-khoe': ['#/co-quan', 'landmark', 'empty.agencies'], 'tin-tuc-luat': ['#/phap-luat', 'scale', 'empty.law'] };
const SUGGEST = ['viec-lam', 'tim-tro', 'am-thuc', 'thanh-ly'];
// Mục người đang xem danh mục này hay cần tới.
const NEAR = {
  'viec-lam': ['tim-tro', 'giay-to-dich-vu', 'rao-vat'], 'tim-tro': ['sua-chuyen-nha', 'thanh-ly', 'viec-lam'], 'am-thuc': ['cho-viet', 'viec-lam', 'rao-vat'], 'thanh-ly': ['cong-nghe', 'cho-viet', 'sua-chuyen-nha'],
  'cho-viet': ['am-thuc', 'thanh-ly', 'gui-do'], 'tin-tuc-luat': ['giay-to-dich-vu', 'viec-lam', 'suc-khoe'], 'sua-chuyen-nha': ['tim-tro', 'thanh-ly', 'gui-do'], 'gui-do': ['ve-may-bay', 'gui-tien', 'cho-viet'],
  've-may-bay': ['gui-do', 'giay-to-dich-vu', 'gui-tien'], 'lam-dep': ['thuoc-my-pham', 'suc-khoe', 'viec-lam'], 'cong-nghe': ['thanh-ly', 'sua-chuyen-nha', 'cho-viet'], 'thuoc-my-pham': ['suc-khoe', 'lam-dep', 'cho-viet'],
  'gui-tien': ['gui-do', 've-may-bay', 'giay-to-dich-vu'], 'rao-vat': ['thanh-ly', 'viec-lam', 'tim-tro'], 'suc-khoe': ['thuoc-my-pham', 'giay-to-dich-vu', 'lam-dep'], 'giay-to-dich-vu': ['tin-tuc-luat', 've-may-bay', 'viec-lam'],
};
const categoryChips = (slugs, href) => html`<div class="chips chips-wrap">${slugs.map((slug) => html`<a class="chip" href="${href(slug)}">${icon(categoryIcon(slug))}${getCategory(slug).name}</a>`)}</div>`;
export const nearCategories = (category) => html`<p class="first-more">${t('few.near')}</p>${categoryChips(NEAR[category.slug] ?? SUGGEST, (slug) => `#/danh-muc/${slug}`)}`;
/** Danh mục còn ít tin: thẻ mời đăng nằm ngay sau tin cuối, thay cho khoảng trống. total: số tin của cả danh mục, để trống khi đang lọc. */
export const fewListings = (category, total) => html`<aside class="invite">${categoryBadge(category.slug)}<div><b>${t('few.title', { name: category.name })}</b>${total && html`<p>${t('few.text', { n: total })}</p>`}
    <a class="btn btn-small btn-primary" href="#/dang-tin?category=${category.slug}">${icon('plus')}${t('few.post')}</a></div>
    <div class="invite-near">${nearCategories(category)}</div></aside>`;
export function firstListing(category = null) {
  const related = RELATED[category?.slug];
  return html`<div class="state first-listing">${icon(category ? categoryIcon(category.slug) : 'tag')}<h2>${category ? t('empty.category', { name: category.name }) : t('home.first')}</h2><p>${t('empty.text')}</p>
    <a class="btn btn-primary" href="#/dang-tin${category ? `?category=${category.slug}` : ''}">${icon('plus')}${t('empty.post')}</a>
    <ol class="first-steps">${[1, 2, 3].map((n) => html`<li>${t(`empty.step${n}`)}</li>`)}</ol>
    ${related && html`<a class="first-related" href="${related[0]}">${icon(related[1])}<span><small>${t('empty.related')}</small>${t(related[2])}</span>${icon('chevron-right')}</a>`}
    ${category ? nearCategories(category) : html`<p class="first-more">${t('empty.start')}</p>${categoryChips(SUGGEST, (slug) => `#/dang-tin?category=${slug}`)}`}
    ${canTryDemo && html`<button class="text-btn" data-action="enter-demo">${t('demo.enter')}</button>`}</div>`;
}

/** Lưu ý của danh mục. Danh mục dễ bị lợi dụng có thêm cách tự bảo vệ và báo cáo. */
const CAUTION = ['gui-tien', 'thuoc-my-pham', 'viec-lam', 'tim-tro'];
export const categoryNotes = (category) => html`${category.notice && notice(category.notice)}${CAUTION.includes(category.slug) && html`<p class="notice notice-warn">${icon('alert')}<span>${t(`caution.${category.slug}`)}</span></p>`}`;

/** Ảnh trong chat, bấm để xem lớn. src rỗng: có ảnh nhưng chưa lấy được. */
export const chatPhoto = (src) => html`<button type="button" class="bubble-photo" data-action="open-photo" aria-label="${t('chat.openPhoto')}">${photo(src, '')}</button>`;

/** Mời bật thông báo đẩy. show: kết quả của canInvite(). */
export const pushInvite = (show) => show && html`<aside class="push-invite card">${icon('bell')}<div><b>${t('push.inviteTitle')}</b><p>${t('push.inviteText')}</p><div class="btn-row"><button class="btn btn-small btn-quiet" data-action="push-later">${t('gate.later')}</button><button class="btn btn-small btn-primary" data-action="push">${t('push.enable')}</button></div></div></aside>`;

// Khung chờ có dáng của trang sắp mở, kèm nút quay lại dùng được ngay.
export function skeleton(path = '') {
  const kind = path.startsWith('/tin/') ? 'detail' : /^\/(nguoi-dung|cua-hang)\/|^\/tai-khoan$/.test(path) ? 'profile' : path.startsWith('/bai/') ? 'post' : path === '/kham-pha' ? 'feed' : 'list';
  const isTab = ['/', '/kham-pha', '/tai-khoan'].includes(path);
  const market = kind === 'feed' && /[?&]tab=mua-ban/.test(location.hash);
  const card = (cls) => html`<div class="sk ${cls}"><i></i><span></span><span></span><span></span></div>`;
  return html`<div class="skeleton is-${kind}" role="status" aria-busy="true" aria-label="${t('state.loading')}">
    ${!isTab && html`<div class="sk-bar"><button class="icon-btn" data-action="back" aria-label="${t('action.back')}">${icon('chevron-left')}</button></div>`}${market ? html`<div class="sk"></div><div class="sk sk-line"></div><div class="tile-grid is-market">${[1, 2, 3, 4].map(() => card('sk-tile'))}</div>`
      : /^\/danh-muc\/./.test(path) ? html`<div class="sk sk-line"></div><div class="sk sk-line"></div><div class="row-list">${[1, 2, 3, 4].map(() => card('sk-row'))}</div>` : [1, 2, 3, 4].map(() => html`<div class="sk"></div>`)}</div>`;
}

/** Nút chuông; số chưa đọc do main.js điền. */
export const bellButton = () => html`<a class="icon-btn bell" href="#/thong-bao">${icon('bell')}<span class="sr-only">${t('nav.notifications')}</span><b class="count" data-unread hidden></b></a>`;
/** Phần nội dung phụ tải sau khi trang đã hiện. */
export const laterBox = (name) => html`<div data-later="${name}"></div>`;
/** box: ô lấy lúc trang vừa mở. Trang đã đổi thì ô không còn, dữ liệu về muộn không được vẽ vào trang mới. */
export function fillLater(box, content) {
  if (!box?.isConnected) return;
  const next = document.createElement('template');
  next.innerHTML = String(content || '');
  if (next.innerHTML !== box.innerHTML) box.replaceChildren(next.content);
}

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
