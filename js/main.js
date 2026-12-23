import { t } from './core/i18n.js';
import { html } from './core/html.js';
import { route, match, startRouter, navigate, buildHash, replaceRoute, refresh, parseHash } from './core/router.js';
import { version, newVisit, keepShot, recallShot } from './core/fresh.js';
import { CONFIG, isDemo } from './core/config.js';
import { writeStore } from './core/storage.js';
import { readEmailLink, finishOAuth } from './services/supabase.js';
import { initOverlay, closeSheet, toast } from './ui/overlay.js';
import { initActions, getArea } from './ui/actions.js';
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
import { functionsPage, storesPage, ratesPage } from './pages/functions.js';
import { calendarPage } from './pages/calendar.js';
import { weatherPage } from './pages/weather.js';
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
route('/danh-muc', functionsPage);
route('/danh-muc/:slug', categoryPage);
route('/ty-gia', ratesPage);
route('/lich', calendarPage);
route('/thoi-tiet', weatherPage);
// Khám phá Macao: mã và dữ liệu của từng mục chỉ tải khi mở, trang chủ không phải chờ.
const later = (file, name) => async (...args) => (await import(file))[name](...args);
route('/kham-pha-macao', later('./pages/discover.js', 'discoverPage'));
route('/xe-buyt', later('./pages/bus.js', 'busPage'));
route('/xe-buyt/tuyen/:id', later('./pages/bus.js', 'busRoutePage'));
route('/xe-buyt/tram/:id', later('./pages/bus.js', 'busStopPage'));
route('/dia-diem', later('./pages/places.js', 'placesPage'));
route('/dia-diem/:id', later('./pages/places.js', 'placePage'));
route('/goc-anh', later('./pages/snaps.js', 'snapsPage'));
route('/su-kien', later('./pages/events.js', 'eventsPage'));
route('/su-kien/:id', later('./pages/events.js', 'eventPage'));
route('/co-quan', later('./pages/agencies.js', 'agenciesPage'));
route('/co-quan/:id', later('./pages/agencies.js', 'agencyPage'));
route('/phap-luat', later('./pages/law.js', 'lawPage'));
route('/phap-luat/:id', later('./pages/law.js', 'lawArticlePage'));
route('/tin/:id', listingPage);
route('/tin/:id/lien-he', listingContactPage);
route('/tin/:id/sua', editListingPage);
route('/cua-hang', storesPage);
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
const NAV = [['home', '#/', 'house', t('nav.home')], ['explore', '#/kham-pha', 'compass', t('nav.explore')], ['post', '#/dang-tin', 'plus', t('nav.post')], ['messages', '#/tai-khoan/tin-nhan', 'message-circle', t('account.messages')], ['profile', '#/tai-khoan', 'user', t('nav.account')]];

let unread = 0;
let chats = 0;
const short = (n) => (n > 99 ? '99+' : String(n));
function paintNav(active) {
  nav.innerHTML = String(html`${NAV.map(([key, href, i, label]) => html`<a href="${href}" class="nav-${key}" ${key === active ? html`aria-current="page"` : ''}><span>${icon(i)}${key === 'messages' && chats > 0 && html`<i class="dot">${short(chats)}</i>`}</span>${label}</a>`)}`);
  paintBells();
}
// Số thông báo chưa đọc trên các nút chuông của trang đang mở.
const paintBells = () => main.querySelectorAll('[data-unread]').forEach((el) => {
  el.hidden = !unread;
  el.textContent = short(unread);
});

let shownNav = null;
const countChats = async () => { const before = chats; const n = await countMessages(); if (n !== chats) { chats = n; paintNav(shownNav); } return n > before; };

/* Mở trang nhanh: bắt đầu tải ngay khi ngón tay chạm vào liên kết, và hiện lại bản vừa xem trong lúc tải bản mới. */
const hashNow = () => location.hash || '#/';
const who = () => `${getUser()?.id ?? ''}|${getArea()}`;
// Chỉ các trang đọc. Trang có form, trang bài viết (ô bình luận) và cuộc trò chuyện luôn tải mới.
const KEEP = /^#\/(kham-pha|thong-bao|danh-muc|danh-muc\/[^/?]+|cua-hang|cua-hang\/[^/?]+|tin\/[^/?]+|nguoi-dung\/[^/?]+|ty-gia|tai-khoan|tai-khoan\/(bai-dang|da-luu|theo-doi|tin-nhan))?(\?(?!.*\b(q|searching)=).*)?$/;
const AHEAD = /^#\/(kham-pha|danh-muc|danh-muc\/[^/?]+|cua-hang|cua-hang\/[^/?]+|tin\/[^/?]+|bai\/[^/?]+|nguoi-dung\/[^/?]+|tai-khoan)?(\?.*)?$/;
let ahead = null;
let aheadTimer;
const stamp = () => `${version()}|${who()}`;
function loadAhead(hash) {
  const { path, query } = parseHash(hash);
  const found = match(path);
  if (!found || ahead?.hash === hash) return;
  if (path !== shownPath) newVisit();
  ahead = { hash, stamp: stamp(), at: Date.now(), view: found.page(found.params, query) };
  ahead.view.catch(() => {}); // lỗi sẽ được xử lý khi trang thật sự mở
}
document.addEventListener('pointerdown', (e) => {
  const hash = e.button === 0 && e.target.closest?.('a[href^="#/"]')?.getAttribute('href');
  clearTimeout(aheadTimer);
  // Chạm bằng ngón tay có thể là bắt đầu cuộn: đợi một chút mới tải.
  if (hash && hash !== hashNow() && AHEAD.test(hash)) aheadTimer = setTimeout(loadAhead, e.pointerType === 'mouse' ? 0 : 50, hash);
});
['pointercancel', 'scroll'].forEach((name) => document.addEventListener(name, () => clearTimeout(aheadTimer), { passive: true, capture: true }));

let run = 0;
let shownPath = null;
let shown = null; // trang đang hiện: { hash, who, view, body }

// Vẽ lại cùng một trang: dùng lại ảnh đã tải và các phần tải sau, để không nháy và không nhảy chiều cao.
function reuse(next) {
  const images = new Map([...main.querySelectorAll('img')].filter((img) => img.complete && img.naturalWidth).map((img) => [img.outerHTML, img]));
  next.querySelectorAll('img').forEach((img) => {
    const old = images.get(img.outerHTML);
    if (old) { images.delete(img.outerHTML); img.replaceWith(old); }
  });
  next.querySelectorAll('[data-later]:empty').forEach((box) => box.append(...main.querySelector(`[data-later=${box.dataset.later}]`)?.childNodes ?? []));
}

function paint(view, body, { hash, path, content = body, samePage, scrollTo = 0 }) {
  const typing = samePage ? main.querySelector('.comment-bar textarea')?.value : ''; // đang gõ bình luận thì giữ chữ
  const next = document.createElement('template');
  next.innerHTML = content;
  if (samePage && shown?.who === who()) reuse(next.content);
  main.replaceChildren(next.content);
  shownPath = path;
  shown = { hash, who: who(), view, body };
  document.title = view.title === CONFIG.appName ? CONFIG.appName : `${view.title} | ${CONFIG.appName}`;
  document.body.classList.toggle('bare', Boolean(view.bare));
  document.body.classList.toggle('has-action-bar', Boolean(main.querySelector('.action-bar')));
  document.body.classList.remove('has-picked');
  document.body.classList.toggle('has-comment-bar', Boolean(main.querySelector('.comment-bar')));
  view.mount?.(main);
  if (typing && main.querySelector('.comment-bar textarea')) main.querySelector('.comment-bar textarea').value = typing;
  paintNav(view.nav);
  shownNav = view.nav;
  if (!view.atEnd) window.scrollTo({ top: scrollTo, behavior: 'instant' }); // trang chat tự cuộn xuống tin mới nhất
  const auto = main.querySelector('[autofocus]');
  if (auto && samePage) { auto.focus(); auto.setSelectionRange(auto.value.length, auto.value.length); } else if (!samePage) main.focus({ preventScroll: true });
}

function paintSkeleton(path) {
  shown = null;
  main.innerHTML = String(skeleton(path));
  document.body.classList.remove('bare', 'has-action-bar', 'has-picked', 'has-comment-bar');
  window.scrollTo({ top: 0, behavior: 'instant' });
}

async function render({ path, query, scrollTo, isRefresh = false }) {
  // Kết quả về muộn không được vẽ đè lên form người dùng đang viết.
  let samePage = path === shownPath;
  if (isRefresh && samePage && main.querySelector('form.form, form.compose')) return;
  const mine = ++run;
  const hash = hashNow();
  clearTimeout(aheadTimer);
  const early = !isRefresh && ahead?.hash === hash && ahead.stamp === stamp() && Date.now() - ahead.at < 5000 ? ahead.view : null;
  ahead = null;
  if (!samePage && !early) newVisit(); // tải trước thì lượt xem đã bắt đầu từ lúc chạm
  if (!samePage) closeSheet();
  if (shown && shown.hash !== hash && KEEP.test(shown.hash)) keepShot(shown.hash, { ...shown, content: main.innerHTML });
  const shot = isRefresh || samePage ? null : recallShot(hash, who());
  if (shot) { paint(shot.view, shot.body, { hash, path, content: shot.content, samePage: false, scrollTo }); samePage = true; }
  else if (!samePage) { const tab = NAV.find((x) => x[1] === `#${path}`); if (tab) paintNav(tab[0]); }
  const slow = setTimeout(() => { if (mine === run && !samePage) paintSkeleton(path); }, 90);
  let view;
  const wasIn = Boolean(getUser());
  try {
    const found = match(path);
    // Phiên bị máy chủ hủy giữa lúc đang tải trang (ví dụ vừa đổi mật khẩu trên máy khác): tải lại một lần như khách.
    const build = () => found.page(found.params, query);
    view = found ? await (early?.catch(build) ?? build()).catch((error) => { if (wasIn && !getUser()) return null; throw error; }) : { title: t('page.notFound'), nav: null, body: html`${topBar({ title: t('page.notFound') })}${notFound(t('page.notFoundTitle'), t('page.linkChanged'))}` };
    if (mine !== run) return;
    if (found && wasIn && !getUser() && !/<form class="(form|compose)/.test(view?.body ?? '')) view = await build(); // form đang mở thì để yên, bấm gửi sẽ được mời đăng nhập lại
  } catch (error) {
    console.error(error);
    if (shot && mine === run) { clearTimeout(slow); toast(t('error.loadText'), 'error'); return; } // còn bản vừa xem thì giữ lại và nói rõ là chưa tải được bản mới
    view = { title: t('page.error'), nav: null, body: errorState() };
  } finally {
    clearTimeout(slow);
  }
  if (mine !== run) return; // người dùng đã chuyển sang trang khác
  const body = String(view.body);
  // Bản giữ lại vẫn đúng, hoặc người dùng đã bắt đầu gõ vào đó: để yên.
  const settled = shot && (body === shot.body || (main.contains(document.activeElement) && document.activeElement.matches('input, textarea, select')));
  if (!settled) paint(view, body, { hash, path, samePage, scrollTo: shot ? window.scrollY : scrollTo ?? 0 });
  // Đếm thông báo cần gọi mạng: vẽ mục đang mở ngay, số chưa đọc cập nhật sau, không bắt trang phải chờ.
  countUnread().then((n) => { unread = n; if (mine === run) paintBells(); }).catch(() => {});
  countChats();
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
