import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { formatDate, formatNumber, timeAgo } from '../core/format.js';
import { CONFIG } from '../core/config.js';
import { getUser } from '../services/session.js';
import { getProfileStats, listMyListings, listFavorites, listFollowedStores, listNotifications, countUnread } from '../services/marketplace.js';
import { topBar, menuButton, guestState, emptyState, listingRow, storeRow, notice, photo } from '../ui/components.js';

const MENU = [
  ['#/tai-khoan/bai-dang', 'file-text', 'Bài đăng của tôi'], ['#/tai-khoan/da-luu', 'heart', 'Tin yêu thích'], ['#/tai-khoan/tin-nhan', 'message-circle', 'Tin nhắn'],
  ['#/thong-bao', 'bell', 'Thông báo'], ['#/tai-khoan/cai-dat', 'settings', 'Cài đặt tài khoản'], ['#/tai-khoan/tro-giup', 'circle-help', 'Trợ giúp và hỗ trợ'],
];
const menu = (unread, items = MENU) => html`<nav class="menu-list card" aria-label="Tài khoản">${items.map(([href, i, label]) => html`<a href="${href}">${icon(i)}<span>${label}</span>${href === '#/thong-bao' && unread > 0 && html`<b class="badge">${unread}</b>`}${icon('chevron-right')}</a>`)}</nav>`;

export async function profilePage() {
  const user = getUser();
  const bar = html`<header class="topbar"><h1 class="topbar-title start">Tài khoản</h1><div class="topbar-actions"><a class="icon-btn" href="#/tai-khoan/cai-dat" aria-label="Cài đặt">${icon('settings')}</a></div></header>`;
  if (!user) return { title: 'Tài khoản', nav: 'profile', body: html`${bar}${guestState('Đăng nhập để đăng tin, lưu tin yêu thích và theo dõi cửa hàng.')}${menu(0, MENU.slice(4))}` };
  const [stats, unread] = await Promise.all([getProfileStats(), countUnread()]);
  return {
    title: 'Tài khoản', nav: 'profile',
    body: html`${bar}
      <section class="profile-head"><span class="avatar">${user.avatar ? photo(user.avatar, '') : html`<span aria-hidden="true">${user.displayName.slice(0, 1)}</span>`}</span>
        <div><h2>${user.displayName}</h2><span class="member-badge">${icon('shield-check')}${user.badge}</span><p>${icon('calendar')}Tham gia ${formatDate(user.createdAt)}</p></div></section>
      <dl class="stats card">${[['Bài đăng', stats.listings, '#/tai-khoan/bai-dang'], ['Lượt thích', stats.likes], ['Đang theo dõi', stats.following, '#/tai-khoan/theo-doi'], ['Người theo dõi', stats.followers]]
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
  const items = await listMyListings();
  if (!items.length) return emptyState({ iconName: 'file-text', title: 'Bạn chưa đăng tin nào', text: 'Tin bạn đăng sẽ nằm ở đây.', action: html`<a class="btn btn-primary" href="#/dang-tin">Đăng tin</a>` });
  return html`<div class="row-list">${items.map((l) => html`<div class="managed">${listingRow(l)}<button class="btn btn-small btn-quiet" data-action="ask-delete" data-id="${l.id}" data-title="${l.title}">${icon('trash-2')}Xóa</button></div>`)}</div>`;
});

export const favoritesPage = guarded('Tin yêu thích', 'Đăng nhập để xem tin bạn đã lưu.', async () => {
  const items = await listFavorites();
  return items.length ? html`<div class="row-list">${items.map(listingRow)}</div>`
    : emptyState({ iconName: 'heart', title: 'Chưa có tin yêu thích', text: 'Nhấn biểu tượng trái tim trên tin để lưu lại.', action: html`<a class="btn btn-primary" href="#/kham-pha">Khám phá tin</a>` });
});

export const followingPage = guarded('Đang theo dõi', 'Đăng nhập để xem cửa hàng bạn theo dõi.', async () => {
  const stores = await listFollowedStores();
  return stores.length ? html`<div class="row-list">${stores.map(storeRow)}</div>`
    : emptyState({ iconName: 'store', title: 'Chưa theo dõi cửa hàng nào', text: 'Mở một cửa hàng và nhấn Theo dõi.', action: html`<a class="btn btn-primary" href="#/danh-muc/am-thuc">Xem quán ăn</a>` });
});

export const messagesPage = guarded('Tin nhắn', 'Đăng nhập để xem tin nhắn.', async () => emptyState({
  iconName: 'message-circle', title: 'Tin nhắn chưa mở', text: 'Trò chuyện trong ứng dụng sẽ có sau khi kết nối máy chủ. Hiện bạn có thể gọi hoặc nhắn qua kênh liên hệ của người đăng.',
  action: html`<a class="btn btn-primary" href="#/kham-pha">Tìm người đăng</a>` }));

export const notificationsPage = async () => {
  const user = getUser();
  const items = user ? await listNotifications() : [];
  const unread = items.some((n) => !n.isRead);
  return {
    title: 'Thông báo', nav: 'notifications',
    body: html`<header class="topbar"><h1 class="topbar-title start">Thông báo</h1><div class="topbar-actions">${unread && html`<button class="text-btn" data-action="read-all">Đánh dấu đã đọc</button>`}${menuButton()}</div></header>
      ${user ? html`<div class="notif-list card">${items.map((n) => html`<a href="${n.link}" class="${n.isRead ? '' : 'unread'}"><span class="notif-icon">${icon({ follow: 'user', listing: 'utensils' }[n.type] ?? 'info')}</span><span><b>${n.title}${!n.isRead && html`<span class="sr-only"> (chưa đọc)</span>`}</b><span>${n.body}</span><time>${timeAgo(n.createdAt)}</time></span></a>`)}</div>${notice('Thông báo mẫu để xem giao diện.')}`
        : guestState('Đăng nhập để nhận thông báo từ cửa hàng và tin bạn quan tâm.')}`,
  };
};

export async function settingsPage() {
  return { title: 'Cài đặt', nav: 'profile', body: html`${topBar({ title: 'Cài đặt', back: '#/tai-khoan' })}
    <div class="menu-list card"><button data-action="area">${icon('map-pin')}<span>Khu vực hiển thị tin</span>${icon('chevron-right')}</button>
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
