import { t, term } from '../core/i18n.js';
import { html } from '../core/html.js';
import { autoText } from './dich-cong.js';
import { icon } from './icons.js';
import { formatDate, formatNumber, formatPrice, timeAgo, macaoToday } from '../core/format.js';
import { areaName, shortAreaName, canTryDemo, isDemo, hasFeature } from '../core/config.js';
import { getCategory, availabilityOf, isWanted, isFree, isOverdue, unitOf, seekingLabel } from '../data/categories.js';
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

export const wordmark = () => html`Chợ Việt <em>Macao</em>`;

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
  if (!l.price) return html`<span class="price is-ask">${t(l.category === 'viec-lam' ? 'listing.askPay' : isWanted(l) ? 'room.openBudget' : 'listing.askPrice')}</span>`;
  return html`<span class="price">${formatPrice(l.price)} ${l.currency}${unitOf(l) && html`<small> / ${term(unitOf(l))}</small>`}</span>`;
}

export function availabilityTag(l) {
  const labels = availabilityOf(l);
  return labels && html`<span class="tag ${l.available ? 'tag-ok' : 'tag-off'}">${labels[l.available ? 0 : 1]}</span>`;
}

// Nhãn trên ảnh chỉ báo điều người xem cần biết trước khi bấm: tin không còn nhận.
const wantedTag = (l) => l.available && seekingLabel(l) && html`<span class="tag tag-want">${seekingLabel(l)}</span>`;
/** Nhãn trên ảnh: tin đã xong, hoặc tin của người đang cần để không ai tưởng là hàng đang bán. */
export const photoTag = (l) => (l.available ? wantedTag(l) : availabilityTag(l));

// Tình trạng tin và giờ mở cửa là hai dữ liệu độc lập, luôn ghi rõ cái nào của tin, cái nào của cửa hàng.
// Phần nào không có dữ liệu thì bỏ qua, không suy đoán.
export function statusLine(l) {
  const labels = availabilityOf(l);
  const parts = [];
  const isLate = l.available && isOverdue(l);
  if (labels) parts.push(html`<span class="${l.available && !isLate ? 'is-open' : 'is-closed'}">${isLate ? t('job.overdue') : labels[l.available ? 0 : 1]}</span>`);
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
export const moveInText = (day) => day && (day <= macaoToday() ? t('room.now') : t('room.from', { date: formatDate(day) }));

// Việc làm và Tìm trọ: người xem so theo vài thông tin cố định, nên nêu thành nhãn thay cho đoạn mô tả.
const FACTS = {
  'viec-lam': (a) => [['user', a.jobKind === 'Tìm việc' && t('job.seeker')], ['clock', term(a.jobType)], ['utensils', a.board && a.board !== 'Không bao' && term(a.board)]],
  'tim-tro': (a) => (a.roomKind === 'Cần thuê' ? [['user', t('room.wanted')], ['house', term(a.roomType)], ['calendar', a.wantFrom && t('room.wantFrom', { date: formatDate(a.wantFrom) })], ['users', a.wantPeople && t('room.wantPeople', { n: formatNumber(a.wantPeople) })]] : [[/^Giường/.test(a.roomType) ? 'bed-double' : 'house', term(a.roomType)], ['', a.size && `${formatNumber(a.size)} m²`], ['calendar', moveInText(a.moveIn)], ['zap', a.utilities && t('room.utilities', { how: term(a.utilities) })], ['lock', a.deposit && t('room.deposit', { text: a.deposit })]]),
};
function rowFacts(l) {
  const [first, ...rest] = FACTS[l.category](l.attributes);
  // Chỉ giữ 3 nhãn đầu cho thẻ gọn, không kín chip; đủ chi tiết xem trong trang tin.
  const facts = [first, ['map-pin', l.store && shortAreaName(l.area)], ...rest].filter(([, text]) => text).slice(0, 3);
  return html`<ul class="row-facts">${facts.map(([name, text]) => html`<li>${name && icon(name)}<span>${text}</span></li>`)}</ul>`;
}

/** Tin dạng hàng. */
export function listingRow(l) {
  const facts = Boolean(FACTS[l.category]);
  return html`<article class="row-card">
    <div class="row-photo">${photo(l.images[0], '', { emoji: getCategory(l.category).icon })}${photoTag(l)}</div>
    <div class="row-body">
      <h3><a class="stretched" href="#/tin/${l.id}" ${autoText('listing', l.id, 'title', l.title)}>${l.title}</a></h3>
      ${!facts && html`<p class="row-desc" ${autoText('listing', l.id, 'text', l.description)}>${l.description}</p>`}
      ${priceText(l)}
      ${facts && rowFacts(l)}
      <p class="row-meta"><span class="ellipsis">${icon(l.store ? 'store' : 'user')}${l.sellerName}</span>${!l.store && html`<span>${shortAreaName(l.area)}</span>`}</p>
      ${statusLine(l)}
    </div>
    ${favoriteButton(l)}
  </article>`;
}

export function featuredCard(l) {
  const c = getCategory(l.category);
  return html`<article class="feature-card">
    <div class="feature-photo">${photo(l.images[0], '', { emoji: c.icon })}${photoTag(l)}</div>
    <div class="feature-body">
      <h3><a class="stretched" href="#/tin/${l.id}" ${autoText('listing', l.id, 'title', l.title)}>${l.title}</a></h3>
      <p>${c.name}</p>
      ${priceText(l)}
      ${statusLine(l)}
      <div class="feature-foot"><span>${icon('clock')}${timeAgo(l.publishedAt)}</span>${favoriteButton(l, { count: true })}</div>
    </div>
  </article>`;
}

export const storeAvatar = (s) => html`<span class="store-avatar">${s.logo ? photo(s.logo, '') : html`<span aria-hidden="true">${s.name.slice(0, 1)}</span>`}</span>`;
export const storeName = (s) => html`<span class="store-name">${s.name}${s.isVerified && html`<span class="verified" title="${t('store.verified')}">${icon('badge-check')}<span class="sr-only">${t('store.verifiedShort')}</span></span>`}</span>`;

export function storeRow(s) {
  return html`<article class="store-row">${storeAvatar(s)}
    <div class="store-row-body"><h3><a class="stretched" href="#/cua-hang/${s.id}">${storeName(s)}</a></h3><p>${s.storeType && html`${term(s.storeType)}${s.isOpen !== null && ' · '}`}${openState(s)}</p></div>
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
  action: html`${!isDemo && html`<button class="btn btn-primary" data-action="quick-login">${icon('log-in')}${t('fast.button')}</button><p class="muted small quick-note">${t('fast.note')}</p>`}<div class="btn-row"><button class="btn ${isDemo ? 'btn-primary' : 'btn-quiet'}" data-action="login">${t('login.title')}</button>${!isDemo && html`<button class="btn btn-quiet" data-action="login" data-start="up">${t('gate.signUp')}</button>`}</div>` });
/** Địa chỉ này không được nối vào dữ liệu nào thì thử lại cũng vô ích, nên nói đúng lý do. */
export const errorState = (error) => (error?.code === 'blocked' ? emptyState({ iconName: 'circle-alert', title: t('error.load'), text: t('error.noDatabase') }) : emptyState({ iconName: 'wifi-off', title: t('error.load'), text: t(error?.status >= 500 ? 'error.server' : 'error.loadText'),
  action: html`<button class="btn btn-primary" data-action="retry">${icon('refresh-cw')}${t('action.retry')}</button>` }));
/** go: [địa chỉ, chữ trên nút] để về đúng danh sách của thứ đang tìm; không có thì về Chợ. */
export const notFound = (title = t('error.notFound'), text = t('error.notFoundText'), [href, label] = ['#/kham-pha?tab=mua-ban', t('listing.others')]) =>
  emptyState({ iconName: 'circle-alert', title, text, action: html`<a class="btn btn-primary" href="${href}">${label}</a>` });

// Chợ chưa có tin nào: mời đăng tin đầu tiên, hoặc xem thử giao diện bằng dữ liệu mẫu.
/** Chợ hoặc danh mục chưa có tin: mời đăng, chỉ cách đăng, gợi ý nơi khác. Không bịa số lượng hay tin mẫu. */
const RELATED = { 'viec-lam': ['#/co-quan', 'landmark', 'empty.agencies'], 'giay-to-dich-vu': ['#/co-quan', 'landmark', 'empty.agencies'], 'suc-khoe': ['#/co-quan', 'landmark', 'empty.agencies'], 'tin-tuc-luat': ['#/phap-luat', 'scale', 'empty.law'] };
const SUGGEST = ['viec-lam', 'tim-tro', 'am-thuc', 'thanh-ly'];
/** seek: khối dành cho người đang đi tìm (seekBox trong ui/mine.js). */
export function firstListing(category = null, seek = '') {
  const related = RELATED[category?.slug];
  return html`<div class="state first-listing">${icon(category ? categoryIcon(category.slug) : 'tag')}<h2>${category ? t('empty.category', { name: category.name }) : t('home.first')}</h2><p>${t('empty.text')}</p>
    <a class="btn btn-primary" href="#/dang-tin${category ? `?category=${category.slug}` : ''}">${icon('plus')}${t('empty.post')}</a>
    <ol class="first-steps">${[1, 2, 3].map((n) => html`<li>${t(`empty.step${n}`)}</li>`)}</ol>
    ${seek}
    ${related && html`<a class="first-related" href="${related[0]}">${icon(related[1])}<span><small>${t('empty.related')}</small>${t(related[2])}</span>${icon('chevron-right')}</a>`}
    <p class="first-more">${t(category ? 'empty.others' : 'empty.start')}</p>
    <div class="chips chips-wrap">${SUGGEST.filter((slug) => slug !== category?.slug).map((slug) => html`<a class="chip" href="${category ? `#/danh-muc/${slug}` : `#/dang-tin?category=${slug}`}">${icon(categoryIcon(slug))}${getCategory(slug).name}</a>`)}</div>
    ${canTryDemo && html`<button class="text-btn" data-action="enter-demo">${t('demo.enter')}</button>`}</div>`;
}

/** Lưu ý của danh mục. Danh mục dễ bị lợi dụng có thêm cách tự bảo vệ và báo cáo. */
const CAUTION = ['gui-tien', 'thuoc-my-pham', 'viec-lam', 'tim-tro'];
export const categoryNotes = (category) => html`${category.notice && notice(category.notice)}${CAUTION.includes(category.slug) && html`<details class="notice notice-warn note-fold"><summary>${icon('alert')}<span>${t(`caution.${category.slug}`)}</span><b>${t('note.see')}</b></summary></details>`}`;
/** Một dòng dẫn sang Kiểm tra lừa đảo, đặt cạnh lời nhắc an toàn. phone: số đang xem, điền sẵn vào ô tra. Web chính chưa có phần này thì không hiện. */
export const scamLink = (phone = '') => hasFeature('luaDao') && html`<a class="scam-link" href="${buildHash('/kiem-tra-lua-dao', phone ? { so: phone } : {})}">${icon('shield-check')}<span>${t('scam.link')}</span>${icon('chevron-right')}</a>`;

/** Ảnh trong chat, bấm để xem lớn. src rỗng: có ảnh nhưng chưa lấy được. */
export const chatPhoto = (src) => html`<button type="button" class="bubble-photo" data-action="view-photo" aria-label="${t('chat.openPhoto')}">${photo(src, '')}</button>`;

/** Mời bật thông báo đẩy. show: kết quả của canInvite(). */
export const pushInvite = (show, title = t('push.inviteTitle')) => show && html`<aside class="push-invite card">${icon('bell')}<div><b>${title}</b><p>${t('push.inviteText')}</p><div class="btn-row"><button class="btn btn-small btn-quiet" data-action="push-later">${t('gate.later')}</button><button class="btn btn-small btn-primary" data-action="push">${t('push.enable')}</button></div></div></aside>`;

// Khung chờ có dáng của trang sắp mở, kèm nút quay lại dùng được ngay.
export function skeleton(path = '') {
  const kind = path.startsWith('/tin/') ? 'detail' : /^\/(nguoi-dung|cua-hang)\/|^\/tai-khoan$/.test(path) ? 'profile' : path.startsWith('/bai/') ? 'post' : path === '/kham-pha' ? 'feed' : 'list';
  const isTab = ['/', '/kham-pha', '/tai-khoan'].includes(path);
  return html`<div class="skeleton is-${kind}" role="status" aria-busy="true" aria-label="${t('state.loading')}">
    ${!isTab && html`<div class="sk-bar"><button class="icon-btn" data-action="back" aria-label="${t('action.back')}">${icon('chevron-left')}</button></div>`}${[1, 2, 3, 4].map(() => html`<div class="sk"></div>`)}</div>`;
}

/** Nút chuông; số chưa đọc do main.js điền. */
export const bellButton = () => html`<a class="icon-btn bell" href="#/thong-bao">${icon('m-bell')}<span class="sr-only">${t('nav.notifications')}</span><b class="count" data-unread hidden></b></a>`;
/** Nút tin nhắn ở đầu trang; số tin nhắn chưa đọc do main.js điền. */
export const chatButton = () => html`<a class="icon-btn chat-btn" href="#/tai-khoan/tin-nhan">${icon('m-chat')}<span class="sr-only">${t('account.messages')}</span><b class="count" data-chat-unread hidden></b></a>`;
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
