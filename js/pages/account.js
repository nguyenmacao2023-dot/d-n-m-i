import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { formatDate, formatNumber, timeAgo } from '../core/format.js';
import { CONFIG } from '../core/config.js';
import { getUser } from '../services/session.js';
import { getPerson, listFollowedPeople, listMyPosts, listMyReports, REPORT_REASONS } from '../services/social.js';
import { postCard, followAuthor } from '../ui/social.js';
import { markNotificationsRead, getProfileStats, listMyListings, listFavorites, listFollowedStores, listNotifications, countUnread } from '../services/marketplace.js';
import { topBar, menuButton, guestState, emptyState, listingRow, storeRow, notice, photo, avatar, initialOf } from '../ui/components.js';

const MENU = [
  ['#/tai-khoan/bai-dang', 'file-text', 'Bài đăng của tôi'], ['#/tai-khoan/da-luu', 'heart', 'Tin yêu thích'], ['#/tai-khoan/tin-nhan', 'message-circle', 'Tin nhắn'],
  ['#/thong-bao', 'bell', 'Thông báo'], ['#/tai-khoan/cai-dat', 'settings', 'Cài đặt tài khoản'], ['#/tai-khoan/tro-giup', 'circle-help', 'Trợ giúp và hỗ trợ'],
];
const menu = (unread, items = MENU) => html`<nav class="menu-list card" aria-label="Tài khoản">${items.map(([href, i, label]) => html`<a href="${href}">${icon(i)}<span>${label}</span>${href === '#/thong-bao' && unread > 0 && html`<b class="badge">${unread}</b>`}${icon('chevron-right')}</a>`)}</nav>`;

export async function profilePage() {
  const user = getUser();
  const bar = html`<header class="topbar"><h1 class="topbar-title start">Tài khoản</h1><div class="topbar-actions"><a class="icon-btn" href="#/tai-khoan/cai-dat" aria-label="Cài đặt">${icon('settings')}</a></div></header>`;
  if (!user) return { title: 'Tài khoản', nav: 'profile', body: html`${bar}${guestState('Đăng nhập để đăng tin, lưu tin yêu thích và theo dõi cửa hàng.')}${menu(0, MENU.slice(4))}` };
  const [stats, unread, posts, me, people] = await Promise.all([getProfileStats(), countUnread(), listMyPosts(), getPerson(user.id), listFollowedPeople()]);
  return {
    title: 'Tài khoản', nav: 'profile',
    body: html`${bar}
      <section class="profile-head"><span class="avatar">${user.avatar ? photo(user.avatar, '') : html`<span aria-hidden="true">${initialOf(user.displayName)}</span>`}</span>
        <div><h2>${user.displayName}</h2><span class="member-badge">${icon('shield-check')}${user.badge}</span><p>${icon('calendar')}Tham gia ${formatDate(user.createdAt)}</p></div></section>
      <a class="btn btn-quiet btn-block profile-public" href="#/nguoi-dung/${user.id}">${icon(me.isPublic ? 'globe' : 'lock')}Xem hồ sơ công khai</a>
      <dl class="stats card">${[['Bài đăng', stats.listings + posts.length, '#/tai-khoan/bai-dang'], ['Lượt thích', stats.likes + posts.reduce((n, p) => n + p.likeCount, 0)], ['Đang theo dõi', stats.following + people.length, '#/tai-khoan/theo-doi'], ['Người theo dõi', stats.followers]]
        .map(([label, n, href]) => html`<div><dt>${label}</dt><dd>${href ? html`<a href="${href}">${formatNumber(n)}</a>` : formatNumber(n)}</dd></div>`)}</dl>
      ${menu(unread)}
      ${user.isDemo && notice('Bạn đang dùng tài khoản mẫu. Dữ liệu chỉ lưu trên máy này.')}
      <button class="btn btn-quiet btn-block" data-action="logout">${icon('log-out')}Đăng xuất</button>`,
  };
}

// Khung chung cho các trang con cần đăng nhập.
const guarded = (title, guestText, render, nav = 'profile') => async () => ({
  title, nav, body: html`${topBar({ title, back: '#/tai-khoan' })}${getUser() ? await render() : guestState(guestText)}`,
});

export const myListingsPage = guarded('Bài đăng của tôi', 'Đăng nhập để xem và quản lý bài đăng của bạn.', async () => {
  const [items, posts] = await Promise.all([listMyListings(), listMyPosts()]);
  if (!items.length && !posts.length) return emptyState({ iconName: 'file-text', title: 'Bạn chưa đăng gì', text: 'Tin rao vặt và bài cộng đồng của bạn sẽ nằm ở đây.', action: html`<a class="btn btn-primary" href="#/viet-bai">Viết bài</a>` });
  return html`${items.length > 0 && html`<h2 class="sub-title">Tin rao vặt (${items.length})</h2>`}<div class="row-list">${items.map((l) => html`<div class="managed">${listingRow(l)}<button class="btn btn-small btn-quiet" data-action="ask-delete" data-id="${l.id}" data-title="${l.title}">${icon('trash-2')}Xóa</button></div>`)}</div>
    ${posts.length > 0 && html`<h2 class="sub-title">Bài cộng đồng (${posts.length})</h2><div class="person-posts">${posts.map((p) => postCard(p))}</div>`}`;
});

export const favoritesPage = guarded('Tin yêu thích', 'Đăng nhập để xem tin bạn đã lưu.', async () => {
  const items = await listFavorites();
  return items.length ? html`<div class="row-list">${items.map(listingRow)}</div>`
    : emptyState({ iconName: 'heart', title: 'Chưa có tin yêu thích', text: 'Nhấn biểu tượng trái tim trên tin để lưu lại.', action: html`<a class="btn btn-primary" href="#/kham-pha?tab=mua-ban">Khám phá tin</a>` });
});

export const followingPage = guarded('Đang theo dõi', 'Đăng nhập để xem người và cửa hàng bạn theo dõi.', async () => {
  const [stores, people] = await Promise.all([listFollowedStores(), listFollowedPeople()]);
  return stores.length || people.length ? html`<div class="row-list">${people.map((p) => html`<article class="store-row">${avatar(p.displayName)}<div class="store-row-body"><h3><a class="stretched" href="#/nguoi-dung/${p.id}">${p.displayName}</a></h3><p>Thành viên</p></div>${followAuthor({ kind: 'user', id: p.id, isFollowed: true, canFollow: true })}</article>`)}${stores.map(storeRow)}</div>`
    : emptyState({ iconName: 'store', title: 'Chưa theo dõi ai', text: 'Nhấn Theo dõi trên bài viết, hồ sơ hoặc cửa hàng.', action: html`<a class="btn btn-primary" href="#/kham-pha">Mở Khám phá</a>` });
});

export const reportsPage = guarded('Báo cáo đã gửi', 'Đăng nhập để xem báo cáo của bạn.', async () => {
  const items = await listMyReports();
  const types = { post: 'Bài viết', comment: 'Bình luận', profile: 'Hồ sơ', listing: 'Tin rao vặt' };
  const states = { open: 'Chờ xử lý', reviewing: 'Đang xem xét', resolved: 'Đã xử lý', dismissed: 'Không vi phạm' };
  if (!items.length) return emptyState({ iconName: 'flag', title: 'Chưa có báo cáo', text: 'Báo cáo bạn gửi sẽ nằm ở đây.' });
  return html`<dl class="facts card reports">${items.map((r) => html`<div><dt>${types[r.targetType]}: ${REPORT_REASONS[r.reason]}<br><small>${timeAgo(r.createdAt)}</small></dt><dd>${states[r.status]}</dd></div>`)}</dl>${notice('Bản demo: báo cáo chỉ lưu trên máy này, chưa có quản trị viên xử lý.')}`;
});

export const messagesPage = guarded('Tin nhắn', 'Đăng nhập để xem tin nhắn.', async () => emptyState({
  iconName: 'message-circle', title: 'Tin nhắn chưa mở', text: 'Trò chuyện trong ứng dụng sẽ có sau khi kết nối máy chủ. Hiện bạn có thể gọi hoặc nhắn qua kênh liên hệ của người đăng.',
  action: html`<a class="btn btn-primary" href="#/kham-pha?tab=mua-ban">Tìm người đăng</a>` }));

export const notificationsPage = async () => {
  const user = getUser();
  const items = user ? await listNotifications() : [];
  const unread = items.some((n) => !n.isRead);
  return {
    title: 'Thông báo', nav: 'notifications',
    body: html`<header class="topbar"><h1 class="topbar-title start">Thông báo</h1><div class="topbar-actions">${unread && html`<button class="text-btn" data-action="read-all">Đánh dấu đã đọc</button>`}${menuButton()}</div></header>
      ${user ? html`<div class="notif-list card">${items.map((n) => html`<a href="${n.link}" data-notif="${n.id}" class="${n.isRead ? '' : 'unread'}"><span class="notif-icon">${icon({ follow: 'user-plus', listing: 'utensils', like: 'heart', comment: 'message-circle' }[n.type] ?? 'info')}</span><span><b>${n.title}${!n.isRead && html`<span class="sr-only"> (chưa đọc)</span>`}</b><span>${n.body}</span><time>${timeAgo(n.createdAt)}</time></span></a>`)}</div>${notice('Thông báo mẫu để xem giao diện.')}`
        : guestState('Đăng nhập để nhận thông báo từ cửa hàng và tin bạn quan tâm.')}`,
    mount: (root) => root.querySelectorAll('[data-notif]').forEach((a) => a.addEventListener('click', () => markNotificationsRead([a.dataset.notif]))),
  };
};

export async function settingsPage() {
  const user = getUser();
  const me = user && await getPerson(user.id);
  return { title: 'Cài đặt', nav: 'profile', body: html`${topBar({ title: 'Cài đặt', back: '#/tai-khoan' })}
    <div class="menu-list card"><button data-action="area">${icon('map-pin')}<span>Khu vực hiển thị tin</span>${icon('chevron-right')}</button>
      ${me && html`<button data-action="privacy" role="switch" aria-checked="${String(me.isPublic)}">${icon(me.isPublic ? 'globe' : 'lock')}<span>Hồ sơ công khai</span><b class="switch-state">${me.isPublic ? 'Đang bật' : 'Đang tắt'}</b>${icon('chevron-right')}</button>
      <a href="#/tai-khoan/bao-cao">${icon('flag')}<span>Báo cáo đã gửi</span>${icon('chevron-right')}</a>`}
      <a href="#/gioi-thieu">${icon('info')}<span>Xem lại màn hình giới thiệu</span>${icon('chevron-right')}</a>
      <button data-action="ask-reset">${icon('trash-2')}<span>Xóa dữ liệu trên máy này</span>${icon('chevron-right')}</button></div>
    <p class="muted small">Đổi tên, ảnh đại diện và mật khẩu sẽ có khi mở đăng nhập bằng email.</p>` };
}

const FAQ = [
  ['Chợ Tốt Macao có bán hàng hay thu tiền không?', 'Không. Nền tảng chỉ giúp tìm tin và liên hệ trực tiếp, không có giỏ hàng, thanh toán hay giao hàng.'],
  ['Làm sao giao dịch an toàn?', 'Gặp ở nơi công cộng, kiểm tra hàng trước khi trả tiền và không chuyển tiền đặt cọc cho người chưa xác minh được.'],
  ['Huy hiệu xác minh nghĩa là gì?', 'Quản trị viên đã kiểm tra thông tin cửa hàng. Cửa hàng không tự bật được huy hiệu này.'],
  ['Hỗ trợ những loại tiền nào?', 'MOP, VND, HKD, CNY và USD. Giá luôn hiện theo loại tiền người đăng chọn.'],
  ['Vì sao tin tôi đăng không thấy trên máy khác?', `${CONFIG.appName} đang ở bản xem trước nên tin chỉ lưu trên máy của bạn.`],
];
export async function helpPage() {
  return { title: 'Trợ giúp và hỗ trợ', nav: 'profile', body: html`${topBar({ title: 'Trợ giúp và hỗ trợ', back: '#/tai-khoan' })}<div class="faq card">${FAQ.map(([q, a]) => html`<details><summary>${q}${icon('chevron-right')}</summary><p>${a}</p></details>`)}</div>` };
}
