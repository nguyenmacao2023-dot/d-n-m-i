import { t } from './core/i18n.js';
import { html } from './core/html.js';
import { route, match, startRouter, navigate, buildHash, replaceRoute, refresh } from './core/router.js';
import { CONFIG } from './core/config.js';
import { readStore } from './core/storage.js';
import { initOverlay, closeSheet } from './ui/overlay.js';
import { initActions } from './ui/actions.js';
import { initKeyboard } from './ui/keyboard.js';
import { icon } from './ui/icons.js';
import { skeleton, errorState, notFound, topBar } from './ui/components.js';
import { countUnread } from './services/marketplace.js';
import { homePage } from './pages/home.js';
import { categoryPage } from './pages/browse.js';
import { feedPage } from './pages/feed.js';
import { postPageView, writePage, editPage } from './pages/post-view.js';
import { personPage } from './pages/person.js';
import { listingPage } from './pages/listing.js';
import { storePage, storeContactPage, listingContactPage } from './pages/store.js';
import { profilePage, myListingsPage, favoritesPage, followingPage, reportsPage, messagesPage, notificationsPage, settingsPage, helpPage } from './pages/account.js';
import { postPage } from './pages/post.js';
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
route('/cua-hang/:id', storePage);
route('/cua-hang/:id/lien-he', storeContactPage);
route('/dang-tin', postPage);
route('/thong-bao', notificationsPage);
route('/tai-khoan', profilePage);
route('/tai-khoan/bai-dang', myListingsPage);
route('/tai-khoan/da-luu', favoritesPage);
route('/tai-khoan/theo-doi', followingPage);
route('/tai-khoan/bao-cao', reportsPage);
route('/tai-khoan/tin-nhan', messagesPage);
route('/tai-khoan/cai-dat', settingsPage);
route('/tai-khoan/tro-giup', helpPage);

document.querySelector('meta[name=description]').content = t('app.description');
const main = document.getElementById('main');
const nav = document.getElementById('nav');
nav.setAttribute('aria-label', t('nav.label'));
const NAV = [['home', '#/', 'house', t('nav.home')], ['explore', '#/kham-pha', 'compass', t('nav.explore')], ['post', '#/dang-tin', 'plus', t('nav.post')], ['notifications', '#/thong-bao', 'bell', t('nav.notifications')], ['profile', '#/tai-khoan', 'user', t('nav.account')]];

async function renderNav(active) {
  const unread = await countUnread();
  nav.innerHTML = String(html`${NAV.map(([key, href, i, label]) => html`<a href="${href}" class="nav-${key}" ${key === active ? html`aria-current="page"` : ''}><span>${icon(i)}${key === 'notifications' && unread > 0 && html`<i class="dot"></i>`}</span>${label}</a>`)}`);
}

let run = 0;
let shownPath = null;
async function render({ path, query, scrollTo }) {
  const mine = ++run;
  const samePage = path === shownPath;
  if (!samePage) closeSheet();
  const slow = setTimeout(() => { if (mine === run && !samePage) main.innerHTML = String(skeleton()); }, 150);
  let view;
  try {
    const found = match(path);
    view = found ? await found.page(found.params, query) : { title: t('page.notFound'), nav: null, body: html`${topBar({ title: t('page.notFound') })}${notFound(t('page.notFoundTitle'), t('page.linkChanged'))}` };
  } catch (error) {
    console.error(error);
    view = { title: t('page.error'), nav: null, body: errorState() };
  } finally {
    clearTimeout(slow);
  }
  if (mine !== run) return; // người dùng đã chuyển sang trang khác
  shownPath = path;
  main.innerHTML = String(view.body);
  document.title = view.title === CONFIG.appName ? CONFIG.appName : `${view.title} | ${CONFIG.appName}`;
  document.body.classList.toggle('bare', Boolean(view.bare));
  document.body.classList.toggle('has-action-bar', Boolean(main.querySelector('.action-bar')));
  document.body.classList.toggle('has-comment-bar', Boolean(main.querySelector('.comment-bar')));
  view.mount?.(main);
  await renderNav(view.nav);
  window.scrollTo({ top: scrollTo ?? 0, behavior: 'instant' });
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
document.addEventListener('submit', (e) => {
  if (!e.target.matches('[data-search]')) return;
  e.preventDefault();
  navigate(buildHash('/kham-pha', { q: new FormData(e.target).get('q').trim() }));
});

initOverlay();
initActions();
initKeyboard();
if (!readStore('introSeen', false) && !location.hash) replaceRoute('#/gioi-thieu');
startRouter(render);
