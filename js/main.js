import { t } from './core/i18n.js';
import { html } from './core/html.js';
import { route, match, startRouter, navigate, buildHash, replaceRoute, refresh } from './core/router.js';
import { CONFIG, isDemo } from './core/config.js';
import { writeStore } from './core/storage.js';
import { readEmailLink, finishOAuth } from './services/supabase.js';
import { initOverlay, closeSheet, toast } from './ui/overlay.js';
import { initActions } from './ui/actions.js';
import { initKeyboard } from './ui/keyboard.js';
import { icon } from './ui/icons.js';
import { skeleton, errorState, notFound, topBar } from './ui/components.js';
import { getUser, loadProfile, onSessionChange } from './services/session.js';
import { countUnread } from './services/marketplace.js';
import { countMessages } from './services/chat.js';
import { initRealtime, onPing } from './services/realtime.js';
import { initPush } from './services/push.js';
import { openGate } from './ui/auth.js';
import { homePage } from './pages/home.js';
import { categoryPage } from './pages/browse.js';
import { feedPage } from './pages/feed.js';
import { postPageView, writePage, editPage } from './pages/post-view.js';
import { personPage } from './pages/person.js';
import { listingPage } from './pages/listing.js';
import { storePage, storeContactPage, listingContactPage } from './pages/store.js';
import { profilePage, myListingsPage, favoritesPage, followingPage, reportsPage, notificationsPage, settingsPage, helpPage, editProfilePage, passwordPage, recoveryPage } from './pages/account.js';
import { inboxPage, threadPage } from './pages/chat.js';
import { adminPage } from './pages/admin.js';
import { postPage, editListingPage } from './pages/post.js';
import { merchantPage } from './pages/merchant.js';
import { deleteAccountPage } from './pages/delete-account.js';
import { myStoresPage, newStorePage, editStorePage } from './pages/store-form.js';
import { onboardingPage } from './pages/onboarding.js';

route('/', homePage);
route('/gioi-thieu', onboardingPage);
route('/kham-pha', feedPage);
route('/viet-bai', writePage);
route('/bai/:id', postPageView);
route('/bai/:id/sua', editPage);
route('/nguoi-dung/:id', personPage);
route('/danh-muc/:slug', categoryPage);
route('/tin/:id', listingPage);
route('/tin/:id/lien-he', listingContactPage);
route('/tin/:id/sua', editListingPage);
route('/cua-hang/:id', storePage);
route('/cua-hang/:id/lien-he', storeContactPage);
route('/cua-hang/:id/sua', editStorePage);
route('/mo-cua-hang', newStorePage);
route('/tai-khoan/cua-hang', myStoresPage);
route('/xin-lam-thuong-gia', merchantPage);
route('/dang-tin', postPage);
route('/thong-bao', notificationsPage);
route('/tai-khoan', profilePage);
route('/tai-khoan/bai-dang', myListingsPage);
route('/tai-khoan/da-luu', favoritesPage);
route('/tai-khoan/theo-doi', followingPage);
route('/tai-khoan/bao-cao', reportsPage);
route('/tai-khoan/tin-nhan', inboxPage);
route('/tro-chuyen/:id', threadPage);
route('/tai-khoan/cai-dat', settingsPage);
route('/tai-khoan/tro-giup', helpPage);
route('/tai-khoan/ho-so', editProfilePage);
route('/mat-khau-moi', passwordPage);
route('/ma-khoi-phuc', recoveryPage);
route('/xoa-tai-khoan', deleteAccountPage);
route('/quan-tri', adminPage);

document.querySelector('meta[name=description]').content = t('app.description');
const main = document.getElementById('main');
const nav = document.getElementById('nav');
nav.setAttribute('aria-label', t('nav.label'));
const NAV = [['home', '#/', 'house', t('nav.home')], ['explore', '#/kham-pha', 'compass', t('nav.explore')], ['post', '#/dang-tin', 'plus', t('nav.post')], ['notifications', '#/thong-bao', 'bell', t('nav.notifications')], ['profile', '#/tai-khoan', 'user', t('nav.account')]];

let unread = 0;
let chats = 0;
function paintNav(active) {
  nav.innerHTML = String(html`${NAV.map(([key, href, i, label]) => html`<a href="${href}" class="nav-${key}" ${key === active ? html`aria-current="page"` : ''}><span>${icon(i)}${(key === 'notifications' ? unread : key === 'profile' ? chats : 0) > 0 && html`<i class="dot"></i>`}</span>${label}</a>`)}`);
}

let shownNav = null;
const countChats = async () => { const before = chats; const n = await countMessages(); if (n !== chats) { chats = n; paintNav(shownNav); } return n > before; };

let run = 0;
let shownPath = null;
async function render({ path, query, scrollTo, isRefresh = false }) {
  // Kết quả về muộn không được vẽ đè lên form người dùng đang viết.
  const samePage = path === shownPath;
  if (isRefresh && samePage && main.querySelector('form.form, form.compose')) return;
  const mine = ++run;
  if (!samePage) closeSheet();
  const slow = setTimeout(() => { if (mine === run && !samePage) main.innerHTML = String(skeleton()); }, 150);
  let view;
  const wasIn = Boolean(getUser());
  try {
    const found = match(path);
    // Phiên bị máy chủ hủy giữa lúc đang tải trang (ví dụ vừa đổi mật khẩu trên máy khác): tải lại một lần như khách.
    const build = () => found.page(found.params, query);
    view = found ? await build().catch((error) => { if (wasIn && !getUser()) return null; throw error; }) : { title: t('page.notFound'), nav: null, body: html`${topBar({ title: t('page.notFound') })}${notFound(t('page.notFoundTitle'), t('page.linkChanged'))}` };
    if (mine !== run) return;
    if (found && wasIn && !getUser() && !/<form class="(form|compose)/.test(view?.body ?? '')) view = await build(); // form đang mở thì để yên, bấm gửi sẽ được mời đăng nhập lại
  } catch (error) {
    console.error(error);
    view = { title: t('page.error'), nav: null, body: errorState() };
  } finally {
    clearTimeout(slow);
  }
  if (mine !== run) return; // người dùng đã chuyển sang trang khác
  shownPath = path;
  const typing = samePage ? main.querySelector('.comment-bar textarea')?.value : ''; // đang gõ bình luận thì giữ chữ
  main.innerHTML = String(view.body);
  document.title = view.title === CONFIG.appName ? CONFIG.appName : `${view.title} | ${CONFIG.appName}`;
  document.body.classList.toggle('bare', Boolean(view.bare));
  document.body.classList.toggle('has-action-bar', Boolean(main.querySelector('.action-bar')));
  document.body.classList.remove('has-picked');
  document.body.classList.toggle('has-comment-bar', Boolean(main.querySelector('.comment-bar')));
  view.mount?.(main);
  if (typing && main.querySelector('.comment-bar textarea')) main.querySelector('.comment-bar textarea').value = typing;
  // Đếm thông báo cần gọi mạng: vẽ mục đang mở ngay, chấm báo cập nhật sau, không bắt trang phải chờ.
  paintNav(view.nav);
  shownNav = view.nav;
  countUnread().then((n) => { unread = n; if (mine === run) paintNav(view.nav); }).catch(() => {});
  countChats();
  if (!view.atEnd) window.scrollTo({ top: scrollTo ?? 0, behavior: 'instant' }); // trang chat tự cuộn xuống tin mới nhất
  const auto = main.querySelector('[autofocus]');
  if (auto && samePage) { auto.focus(); auto.setSelectionRange(auto.value.length, auto.value.length); } else if (!samePage) main.focus({ preventScroll: true });
}

// Ảnh hỏng: gỡ ảnh để lộ placeholder phía sau. Sự kiện error không nổi bọt nên nghe ở pha capture.
document.addEventListener('error', (e) => { if (e.target instanceof HTMLImageElement) e.target.remove(); }, true);

// Bộ lọc và "Tải thêm" thay URL hiện tại, không thêm bước vào lịch sử.
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[data-replace]');
  if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  replaceRoute(link.getAttribute('href'));
  refresh();
});
// Khách bấm Đăng tin, Viết bài hoặc Tin nhắn: hỏi ngay trên trang đang xem, "Để sau" thì không mất chỗ. Đăng nhập xong mới đi tiếp.
const NEEDS_ACCOUNT = [['#/dang-tin', 'listing.guest'], ['#/viet-bai', 'post.guest'], ['#/tai-khoan/tin-nhan', 'messages.guest']];
document.addEventListener('click', (e) => {
  const href = e.target.closest('a[href^="#/"]')?.getAttribute('href');
  const gate = !isDemo && !getUser() && href && NEEDS_ACCOUNT.find(([path]) => href.split('?')[0] === path);
  if (!gate || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  openGate(t(gate[1]), () => navigate(href), href);
});
document.addEventListener('submit', (e) => {
  if (!e.target.matches('[data-search]')) return;
  e.preventDefault();
  navigate(buildHash('/kham-pha', { q: new FormData(e.target).get('q').trim() }));
});

if (isDemo) {
  document.body.insertAdjacentHTML('afterbegin', String(html`<aside class="demo-bar"><span>${t('demo.bar')}</span><button class="text-btn" data-action="exit-demo">${t('demo.exit')}</button></aside>`));
}
// Phiên hết hạn hoặc đăng xuất ở tab khác: vẽ lại trang như khách. Đang viết dở thì để yên, bấm gửi sẽ được mời đăng nhập lại.
onSessionChange((user, elsewhere) => { if ((!user || elsewhere) && shownPath) refresh(); });
initOverlay();
initActions();
initKeyboard();
// Quay về từ Google hoặc Facebook.
const oauth = isDemo ? null : await finishOAuth();
if (oauth) {
  if (!oauth.error) await loadProfile().catch(() => {});
  toast(oauth.error ?? t('auth.signedIn'), oauth.error ? 'error' : 'ok');
}
// Bấm liên kết trong email (xác nhận tài khoản, đặt lại mật khẩu) thì quay về đây kèm phiên đăng nhập.
const isEmailLink = /^#(access_token|error)=/.test(location.hash);
if (isEmailLink && isDemo) { writeStore('demo', false); location.reload(); await new Promise(() => {}); }
const link = isEmailLink ? await readEmailLink(location.hash) : null;
if (link) {
  replaceRoute(link.type === 'recovery' ? '#/mat-khau-moi' : '#/tai-khoan');
  await loadProfile().catch(() => {});
  toast(link.error ?? t(link.type === 'recovery' ? 'auth.chooseNew' : 'auth.confirmed'), link.error ? 'error' : 'ok');
}
startRouter(render); // khách vào thẳng trang chủ, không phải qua màn hình giới thiệu hay đăng ký
initRealtime();
initPush(navigate);
onPing(async ({ event, conversationId }) => {
  const more = await countChats();
  if (event === 'message' && more && ![`#/tro-chuyen/${conversationId}`, '#/tai-khoan/tin-nhan'].includes(location.hash)) toast(t('chat.newMessage'));
});
