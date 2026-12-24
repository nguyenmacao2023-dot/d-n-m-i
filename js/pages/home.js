// Trang chủ: đầu trang và ô tìm, lưới danh mục, rồi tùy chợ. Đủ tin: tin mới, thời tiết, banner, bản đồ, tỷ giá.
// Còn ít tin: banner, bản đồ, tỷ giá lên trước để màn hình đầu không trống, rồi tới tin mới, thời tiết, Khám phá Macao.
// Hai lượt gọi đầu đủ để vẽ phần trên; cộng đồng, cửa hàng và tin tức tải sau khi trang đã hiện.
import { t, lang, LANGS } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { CONFIG, areaName, isDemo, canTryDemo, PRIVACY_URL } from '../core/config.js';
import { timeAgo } from '../core/format.js';
import { CATEGORIES, getCategory } from '../data/categories.js';
import { searchListings, listStores } from '../services/marketplace.js';
import { listFeed } from '../services/social.js';
import { TOPICS } from '../services/rules.js';
import { getArea } from '../ui/actions.js';
import { readStore, writeStore } from '../core/storage.js';
import { ratesCard, mountRates } from '../ui/rates.js';
import { todayCards, warningSlot, mountToday } from '../ui/today.js';
import { logo, wordmark, searchBar, featuredCard, listingRow, photo, avatar, emptyState, sampleNotice, errorState, badge, categoryBadge, bellButton, laterBox, fillLater } from '../ui/components.js';
import { discoverBlock, mountDiscover } from '../ui/discover.js';
import { shopCard, breakable } from './functions.js';

const QUIET = 5; // chợ có từng này tin trở xuống thì đưa banner, bản đồ, tỷ giá và Khám phá Macao lên trên
const NEWEST = 8;
const FEATURED = 6;
/* Bảy danh mục trong lưới; ô thứ tám mở mọi chức năng, các danh mục còn lại nằm ở hàng ngay dưới. */
const MAIN = ['viec-lam', 'tim-tro', 'am-thuc', 'thanh-ly', 'cho-viet', 'gui-do', 'giay-to-dich-vu'];

const BANNERS = [
  { key: 'welcome', href: '#/kham-pha', src: 'assets/brand/banner-welcome.svg' },
  { key: 'food', href: '#/danh-muc/am-thuc', src: 'assets/photos/banner-am-thuc.webp' },
  { key: 'shop', href: '#/xin-lam-thuong-gia', src: 'assets/photos/banner-quan-an.webp' },
];
const banners = () => html`<section class="banners" aria-label="${t('home.banners')}">
  <div class="banner-track" tabindex="0" role="group" aria-label="${t('home.banners')}">${BANNERS.map(({ key, href, src }, i) => html`<a class="banner is-${key}" href="${href}">
    <img src="${src}" alt="" loading="${i ? 'lazy' : 'eager'}" decoding="async"><span class="banner-text"><small>${t(`banner.${key}.top`)}</small><b>${t(`banner.${key}.title`)}</b><span>${t(`banner.${key}.text`)}</span><i>${t(`banner.${key}.go`)}${icon('arrow-right')}</i></span></a>`)}</div>
  <span class="banner-count" aria-hidden="true">1/${BANNERS.length}</span></section>`;
function mountBanners(root) {
  const track = root.querySelector('.banner-track');
  const count = root.querySelector('.banner-count');
  track.addEventListener('scroll', () => { count.textContent = `${Math.round(track.scrollLeft / track.clientWidth) + 1}/${BANNERS.length}`; }, { passive: true });
}

/* Lối vào Bản đồ Macao. Chỉ là một liên kết có ảnh nhẹ; bản đồ thật tải khi mở #/ban-do. */
const mapPromo = () => html`<a class="map-promo" href="#/ban-do"><img src="assets/brand/banner-map.svg" alt="" decoding="async"><span class="map-promo-pin">${icon('map-pin')}</span><span class="map-promo-text"><b>${t('vm.title')}</b><span>${t('vm.promo.text')}</span><i>${t('vm.promo.go')}${icon('arrow-right')}</i></span></a>`;

const promo = (key, href) => html`<a class="promo is-${key}" href="${href}"><img src="assets/brand/banner-${key}.svg" alt="" loading="lazy" decoding="async"><span class="banner-text"><b>${t(`promo.${key}.title`)}</b><span>${t(`promo.${key}.text`)}</span><i>${t(`promo.${key}.go`)}${icon('arrow-right')}</i></span></a>`;

/* Chợ chưa có tin nào: một lời mời gọn có hình, không phải khung trắng chiếm cả màn hình. */
const firstInvite = () => html`<a class="promo is-post is-first" href="#/dang-tin"><img src="assets/brand/banner-post.svg" alt="" decoding="async"><span class="banner-text"><b>${t('home.first')}</b><span>${t('empty.text')}</span><i>${icon('plus')}${t('empty.post')}</i></span></a>
  ${canTryDemo && html`<button class="text-btn" data-action="enter-demo">${t('demo.enter')}</button>`}`;

const head = (name, title, href, tone = '') => html`<div class="block-head"><h2><span class="head-icon ${tone}">${icon(name)}</span>${title}</h2>${href && html`<a href="${href}">${t('list.viewAll')}${icon('chevron-right')}</a>`}</div>`;

const talkCard = (p) => html`<a class="talk" href="#/bai/${p.id}"><span class="talk-head">${avatar(p.author.name, '', p.author.avatar)}<span><b>${p.author.name}</b><small>${TOPICS[p.topic]} · ${timeAgo(p.createdAt)}</small></span></span>
  <span class="talk-text">${p.content}</span><span class="talk-foot"><span>${icon('heart')}${p.likeCount}</span><span>${icon('message-circle')}${p.commentCount}</span></span></a>`;

const mainGrid = () => html`<nav class="main-grid" aria-label="${t('home.main')}">${MAIN.map((slug) => html`<a class="main-tile" href="#/danh-muc/${slug}">${categoryBadge(slug)}<b>${breakable(getCategory(slug).name)}</b></a>`)}
  <a class="main-tile is-all" href="#/danh-muc" aria-label="${t('all.title')}"><span class="round">${icon('layout-grid')}</span><b>${t('filter.all')}</b></a></nav>`;
const otherCategories = () => html`<nav class="cat-strip" aria-label="${t('category.label')}"><a href="#/kham-pha?tab=mua-ban&free=1">${badge('gift', 'green')}<b>${t('free.title')}</b></a>${CATEGORIES.filter((c) => c.isActive && !MAIN.includes(c.slug)).map((c) => html`<a href="#/danh-muc/${c.slug}">${categoryBadge(c.slug)}<b>${c.name}</b></a>`)}</nav>`;

/* Phần tải sau: hỏng thì để nguyên như đang có, không có dữ liệu thì không hiện gì. */
const LATER = {
  talks: [() => listFeed({ tab: 'community', pageSize: 5 }), ({ items }) => items.length > 0 && html`<section class="block">${head('messages-square', t('home.community'), '#/kham-pha?tab=cong-dong', 'is-green')}<div class="talk-strip">${items.map(talkCard)}</div></section>`],
  shops: [listStores, (stores) => stores.length > 0 && html`<section class="block">${head('store', t('home.shops'), '#/cua-hang', 'is-red')}<div class="shop-strip">${stores.slice(0, 8).map(shopCard)}</div></section>`],
  news: [() => searchListings({ category: 'tin-tuc-luat', pageSize: 3 }), ({ items }) => items.length > 0 && html`<section class="block">${head('newspaper', getCategory('tin-tuc-luat').name, '#/danh-muc/tin-tuc-luat', 'is-blue')}<div class="row-list">${items.map(listingRow)}</div></section>`],
};
const mountLater = (root) => Object.entries(LATER).forEach(([name, [load, view]]) => { const box = root.querySelector(`[data-later=${name}]`); load().then((data) => fillLater(box, view(data)), () => {}); });

/* Tin mới (vuốt ngang, ngay dưới danh mục) và tin nổi bật (phía dưới) */
async function loadListings() {
  const area = getArea();
  const [featured, recent] = await Promise.all([searchListings({ featured: true, area, pageSize: FEATURED }), searchListings({ area, pageSize: NEWEST })]);
  if (!area) writeStore('quiet', recent.total <= QUIET);
  writeStore('noListings', !recent.items.length && !area);
  // Tin đã nằm ở "Tin mới" thì không lặp lại ở "Tin nổi bật". Trùng hết thì bỏ hẳn khu này.
  const above = new Set(recent.items.map((l) => l.id));
  const more = featured.items.filter((l) => !above.has(l.id));
  return {
    newest: newestBlock(recent.items.length ? html`<div class="feature-strip">${recent.items.map(featuredCard)}</div>`
      : !area ? firstInvite() : emptyState({ title: t('home.emptyArea'), text: t('home.emptyAreaText'), action: html`<button class="btn btn-primary" data-action="area">${t('area.change')}</button>` }), recent.items.length > 0),
    featured: (more.length > 0 || (isDemo && !featured.items.length)) && html`<section class="block">${head('star', t('home.featured'), '#/kham-pha?tab=mua-ban&sort=yeu_thich', 'is-gold')}
      ${more.length ? html`<div class="row-list">${more.map(listingRow)}</div>` : html`<p class="muted">${t('home.noFeatured', { area: areaName(area) })}</p>`}</section>`,
  };
}
const newestBlock = (content, hasFilters = true) => html`<section class="block newest">${head('zap', t('home.latest'), '#/kham-pha?tab=mua-ban', 'is-gold')}
  ${content}
  ${hasFilters && html`<nav class="chips chips-fit" aria-label="${t('filter.quick')}">
    <a class="chip" href="#/kham-pha?tab=mua-ban&open=1">${icon('clock')}${t('filter.open')}</a>
    <a class="chip" href="#/kham-pha?tab=mua-ban&available=1&category=am-thuc">${icon('utensils')}${t('home.dishes')}</a>
    <a class="chip" href="#/kham-pha?tab=mua-ban&map=1">${icon('map-pin')}${t('filter.map')}</a></nav>`}</section>`;
// Chỗ chờ cao bằng thứ sắp hiện: phần dưới trang không bị đẩy khi tin tải xong. Lần trước chợ trống thì chừa chỗ cho lời mời đăng tin.
const waiting = () => newestBlock(html`<div class="feature-strip ${readStore('noListings', false) ? 'is-empty' : ''}" role="status" aria-busy="true" aria-label="${t('state.loading')}">${Array.from({ length: NEWEST }, () => html`<div class="feature-card sk"></div>`)}</div>`, !readStore('noListings', false));

// Lần đầu mở ứng dụng: phần trên không cần dữ liệu nên hiện ngay, tin rao điền vào sau.
// Những lần sau chờ đủ tin rồi mới vẽ, để giữ đúng vị trí cuộn khi quay lại.
let opened = false;

export async function homePage() {
  const area = getArea();
  const pending = loadListings();
  pending.catch(() => {}); // lỗi được xử lý ở mount hoặc ở dòng dưới
  const listings = opened ? await pending : null;
  const now = LANGS.find((l) => l.id === lang);
  // Chợ còn ít tin thì đổi thứ tự (xem đầu tệp). Nhớ theo lần xem trước để trang không xô lệch khi tin tải xong.
  const quiet = readStore('quiet', true);
  const newest = html`<div data-listings="newest">${listings?.newest ?? waiting()}</div>`;
  const showcase = html`${banners()}
      ${mapPromo()}
      ${ratesCard()}`;
  return {
    title: CONFIG.appName, nav: 'home',
    body: html`
      <header class="home-top"><img class="home-sky" src="assets/brand/sky-macao.svg" alt="">
        <div class="home-bar"><a class="brand" href="#/">${logo()}<b>${wordmark()}</b></a>
          <div class="topbar-actions"><button class="lang-btn" data-action="lang" aria-label="${now.short}: ${t('lang.current', { name: now.name })}">${icon('globe')}${now.short}${icon('chevron-down')}</button>
            ${bellButton()}</div></div>
        <p class="slogan">${t('home.slogan')}</p></header>
      <h1 class="sr-only">Chợ Tốt Macao</h1>
      ${searchBar({ placeholder: t('search.home'), area: { id: area, label: t('area.current', { area: area ? areaName(area) : t('area.all') }) } })}
      ${warningSlot()}
      ${mainGrid()}
      ${otherCategories()}
      ${quiet ? [showcase, newest, todayCards(), discoverBlock()] : [newest, todayCards(), showcase]}
      <div data-listings="featured">${listings?.featured}</div>
      ${laterBox('talks')}
      ${promo('community', '#/kham-pha?tab=cong-dong')}
      ${laterBox('shops')}
      ${laterBox('news')}
      ${!quiet && html`${discoverBlock()}${promo('post', '#/dang-tin')}`}
      ${sampleNotice()}
      <footer class="home-foot"><p>${icon('heart')}${t('home.thanks')}</p><p>© ${new Date().getFullYear()} <b>Chợ Tốt Macao</b> · <a href="${PRIVACY_URL}">${t('privacy.title')}</a></p></footer>`,
    mount(root) {
      mountToday(root);
      mountRates(root);
      mountBanners(root);
      mountLater(root);
      mountDiscover(root);
      if (listings) return;
      const [newest, featured] = ['newest', 'featured'].map((name) => root.querySelector(`[data-listings=${name}]`));
      pending.then((content) => { opened = true; fillLater(newest, content.newest); fillLater(featured, content.featured); }, (error) => { console.error(error); fillLater(newest, errorState()); });
    },
  };
}
