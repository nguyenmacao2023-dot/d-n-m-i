// Trang chủ: đầu trang, tìm kiếm, thời tiết và lịch, banner, tỷ giá, bốn danh mục chính, lối vào mọi chức năng, rồi tới nội dung.
// Hai lượt gọi đầu đủ để vẽ phần trên; cộng đồng, cửa hàng và tin tức tải sau khi trang đã hiện.
import { t, lang, LANGS } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { CONFIG, areaName, isDemo, PRIVACY_URL } from '../core/config.js';
import { timeAgo } from '../core/format.js';
import { CATEGORIES, getCategory } from '../data/categories.js';
import { searchListings, listStores, listListings } from '../services/marketplace.js';
import { listFeed } from '../services/social.js';
import { TOPICS } from '../services/rules.js';
import { getArea } from '../ui/actions.js';
import { suggestions, mountSuggestions } from '../ui/suggest.js';
import { readStore, writeStore } from '../core/storage.js';
import { ratesCard, mountRates } from '../ui/rates.js';
import { todayCards, mountToday } from '../ui/today.js';
import { logo, wordmark, searchBar, featuredCard, listingRow, photo, avatar, emptyState, sampleNotice, firstListing, errorState, badge, categoryIcon, categoryBadge, bellButton, laterBox, fillLater } from '../ui/components.js';
import { discoverBlock, mountDiscover } from '../ui/discover.js';
import { shopCard, mapPromo } from './functions.js';
import { getMode } from '../core/mode.js';
import { modeSwitch } from '../ui/mode-switch.js';
import { searchName, countNew } from './browse.js';
import { savedSearches, seenIds } from '../core/mine.js';
import { paperNotice } from '../ui/papers.js';
import { searchText, fillNew } from '../ui/mine.js';

const LATEST = 5;
const FEATURED = 6;
// Kiểu cơ bản: tám ô lớn, rồi tới tin mới. Những phần còn lại nằm ở "Sống ở Macao", "Cộng đồng" và "Tất cả".
const TILES = [['#/danh-muc/viec-lam', 'briefcase-business', 'main.jobs', 'green'], ['#/danh-muc/tim-tro', 'house', 'main.rooms', 'blue'], ['#/danh-muc/am-thuc', 'utensils', 'main.food', 'orange'], ['#/danh-muc/thanh-ly', 'recycle', 'main.used', 'purple'],
  ['#/danh-muc/cho-viet', 'shopping-bag', 'tile.viet', 'red'], ['#/danh-muc/giay-to-dich-vu', 'file-text', 'tile.services', 'blue'], ['#/danh-muc/gui-do', 'package', 'tile.send', 'gold'], ['#/danh-muc', 'layout-grid', 'tile.all', 'slate']];
const nightLink = () => html`<a class="all-link" href="#/macao-ve-dem"><span class="all-icon">${icon('martini')}</span><span><b>${t('nv.title')}</b><small>${t('nv.entryNote')}</small></span>${icon('chevron-right')}</a>`;
const basicTiles = () => html`<nav class="basic-grid card" aria-label="${t('home.main')}">${TILES.map(([href, i, key, tone]) => html`<a href="${href}">${badge(i, tone)}<b>${t(key)}</b></a>`)}</nav>
  <a class="all-link today-jump" href="#/song-o-macao"><span class="all-icon">${icon('calendar')}</span><span><b>${t('home.today')}</b><small>${t('home.todayNote')}</small></span>${icon('chevron-right')}</a>`;

export const MAIN = [['viec-lam', 'jobs'], ['tim-tro', 'rooms'], ['am-thuc', 'food'], ['thanh-ly', 'used']];

const BANNERS = [
  { key: 'welcome', href: '#/kham-pha', src: 'assets/brand/banner-welcome.svg' },
  { key: 'food', href: '#/danh-muc/am-thuc', src: 'assets/photos/banner-am-thuc.webp' },
  { key: 'shop', href: '#/xin-lam-thuong-gia', src: 'assets/photos/banner-quan-an.webp' },
];
const banners = () => html`<section class="banners" aria-label="${t('home.banners')}">
  <div class="banner-track" tabindex="0" role="group" aria-label="${t('home.banners')}">${BANNERS.map(({ key, href, src }, i) => html`<a class="banner is-${key}" href="${href}">
    <img src="${src}" alt="" loading="${i ? 'lazy' : 'eager'}" decoding="async"><span class="banner-text"><small>${t(`banner.${key}.top`)}</small><b>${t(`banner.${key}.title`)}</b><span>${t(`banner.${key}.text`)}</span><i>${t(`banner.${key}.go`)}${icon('arrow-right')}</i></span></a>`)}</div>
  <button class="icon-btn gallery-nav prev" data-step="-1" aria-label="${t('banner.prev')}">${icon('chevron-left')}</button><button class="icon-btn gallery-nav next" data-step="1" aria-label="${t('banner.next')}">${icon('chevron-right')}</button>
  <span class="banner-count" aria-hidden="true">1/${BANNERS.length}</span></section>`;
function mountBanners(root) {
  const track = root.querySelector('.banner-track');
  const count = root.querySelector('.banner-count');
  const index = () => Math.round(track.scrollLeft / track.clientWidth);
  const number = () => { count.textContent = `${index() + 1}/${BANNERS.length}`; };
  number();
  track.addEventListener('scroll', number, { passive: true });
  root.querySelectorAll('.banners [data-step]').forEach((b) => b.addEventListener('click', () => track.scrollTo({ left: ((index() + Number(b.dataset.step) + BANNERS.length) % BANNERS.length) * track.clientWidth, behavior: 'smooth' })));
}

const promo = (key, href) => html`<a class="promo is-${key}" href="${href}"><img src="assets/brand/banner-${key}.svg" alt="" loading="lazy" decoding="async"><span class="banner-text"><b>${t(`promo.${key}.title`)}</b><span>${t(`promo.${key}.text`)}</span><i>${t(`promo.${key}.go`)}${icon('arrow-right')}</i></span></a>`;

const head = (name, title, href, tone = '') => html`<div class="block-head"><h2><span class="head-icon ${tone}">${icon(name)}</span>${title}</h2>${href && html`<a href="${href}">${t('list.viewAll')}${icon('chevron-right')}</a>`}</div>`;

const talkCard = (p) => html`<a class="talk" href="#/bai/${p.id}"><span class="talk-head">${avatar(p.author.name, '', p.author.avatar)}<span><b>${p.author.name}</b><small>${TOPICS[p.topic]} · ${timeAgo(p.createdAt)}</small></span></span>
  <span class="talk-text">${p.content}</span><span class="talk-foot"><span>${icon('heart')}${p.likeCount}</span><span>${icon('message-circle')}${p.commentCount}</span></span></a>`;

const otherCategories = () => html`<nav class="cat-strip" aria-label="${t('category.label')}"><a href="#/kham-pha?tab=mua-ban&free=1">${badge('gift', 'green')}<b>${t('free.title')}</b></a>${CATEGORIES.filter((c) => c.isActive && !MAIN.some(([slug]) => slug === c.slug)).map((c) => html`<a href="#/danh-muc/${c.slug}">${categoryBadge(c.slug)}<b>${c.name}</b></a>`)}</nav>`;

/* Phần tải sau: hỏng thì để nguyên như đang có, không có dữ liệu thì không hiện gì. */
const LATER = {
  seen: [() => listListings(seenIds().slice(0, 8)), (items) => items.length > 0 && html`<section class="block">${head('history', t('seen.title'), '#/da-xem', 'is-green')}<div class="feature-strip">${items.map(featuredCard)}</div></section>`],
  talks: [() => listFeed({ tab: 'community', pageSize: 5 }), ({ items }) => items.length > 0 && html`<section class="block">${head('messages-square', t('home.community'), '#/kham-pha?tab=cong-dong', 'is-green')}<div class="talk-strip">${items.map(talkCard)}</div></section>`],
  shops: [() => listStores({ limit: 8 }), (stores) => stores.length > 0 && html`<section class="block">${head('store', t('home.shops'), '#/cua-hang', 'is-red')}<div class="shop-strip">${stores.map(shopCard)}</div></section>`],
  news: [() => searchListings({ category: 'tin-tuc-luat', pageSize: 3 }), ({ items }) => items.length > 0 && html`<section class="block">${head('newspaper', getCategory('tin-tuc-luat').name, '#/danh-muc/tin-tuc-luat', 'is-blue')}<div class="row-list">${items.map(listingRow)}</div></section>`],
};
const mountLater = (root) => Object.entries(LATER).forEach(([name, [load, view]]) => { const box = root.querySelector(`[data-later=${name}]`); load().then((data) => fillLater(box, view(data)), () => {}); });

/* Tìm kiếm đã lưu: tên có sẵn trên máy nên hiện ngay, số tin mới điền sau. */
const HOME_SEARCHES = 4;
const searchBlock = (all) => all.length > 0 && html`<section class="block" data-searches>${head('bookmark', t('saved.title'), '#/tim-kiem-da-luu', 'is-blue')}<div class="search-strip">${all.map((s) => html`<a class="card" href="${s.hash}">${searchText(searchName(s.hash))}<i class="badge" data-new hidden></i></a>`)}</div></section>`;

/* Tin nổi bật và tin mới nhất */
async function loadListings() {
  const area = getArea();
  const [featured, recent] = await Promise.all([searchListings({ featured: true, area, pageSize: FEATURED }), searchListings({ area, pageSize: LATEST + FEATURED })]);
  // Tin đã nằm ở "Tin nổi bật" thì không lặp lại ngay bên dưới, trừ khi chợ chỉ có bấy nhiêu tin.
  const taken = new Set(featured.items.map((l) => l.id));
  const fresh = recent.items.filter((l) => !taken.has(l.id));
  const latest = (fresh.length ? fresh : recent.items).slice(0, LATEST);
  if (!area) writeStore('quiet', recent.total <= LATEST);
  return html`
    ${(isDemo || featured.items.length > 0) && html`<section class="block">${head('star', t('home.featured'), '#/kham-pha?tab=mua-ban&sort=yeu_thich', 'is-gold')}
      ${featured.items.length ? html`<div class="feature-strip">${featured.items.map(featuredCard)}</div>` : html`<p class="muted">${t('home.noFeatured', { area: areaName(area) })}</p>`}</section>`}
    ${latestBlock(latest.length ? html`<div class="row-list">${latest.map(listingRow)}</div>`
      : !area ? firstListing() : emptyState({ title: t('home.emptyArea'), text: t('home.emptyAreaText'), action: html`<button class="btn btn-primary" data-action="area">${t('area.change')}</button>` }))}`;
}
const latestBlock = (content) => html`<section class="block">${head('zap', t('home.latest'), '#/kham-pha?tab=mua-ban', 'is-gold')}
  <nav class="chips chips-fit" aria-label="${t('filter.quick')}">
    <a class="chip" href="#/kham-pha?tab=mua-ban&open=1">${icon('clock')}${t('filter.open')}</a>
    <a class="chip" href="#/kham-pha?tab=mua-ban&available=1&category=am-thuc">${icon('utensils')}${t('home.dishes')}</a>
    <a class="chip" href="#/kham-pha?tab=mua-ban&map=1">${icon('map-pin')}${t('filter.map')}</a></nav>
  ${content}</section>`;
const waiting = () => latestBlock(html`<div class="row-list" role="status" aria-busy="true" aria-label="${t('state.loading')}">${[1, 2, 3].map(() => html`<div class="sk"></div>`)}</div>`);

// Lần đầu mở ứng dụng: phần trên không cần dữ liệu nên hiện ngay, tin rao điền vào sau.
// Những lần sau chờ đủ tin rồi mới vẽ, để giữ đúng vị trí cuộn khi quay lại.
let opened = false;

export async function homePage() {
  const area = getArea();
  const pending = loadListings();
  pending.catch(() => {}); // lỗi được xử lý ở mount hoặc ở dòng dưới
  const listings = opened ? await pending : null;
  const now = LANGS.find((l) => l.id === lang);
  // Chợ còn ít tin thì đưa Khám phá Macao lên trên. Nhớ theo lần xem trước để trang không xô lệch khi tin tải xong.
  const quiet = readStore('quiet', true);
  const searches = savedSearches().slice(0, HOME_SEARCHES);
  const full = getMode() === 'advanced';
  const bar = html`<div class="home-bar"><a class="brand" href="#/">${logo()}<b>${wordmark()}</b></a>
    <div class="topbar-actions"><button class="lang-btn" data-action="lang" aria-label="${now.short}: ${t('lang.current', { name: now.name })}">${icon('globe')}${now.short}${icon('chevron-down')}</button>
      ${bellButton()}</div></div>`;
  const top = full
    ? html`<header class="home-top hero"><img class="hero-photo" src="assets/photos/macao/dd-studio-city.webp" alt="">${bar}
        <p class="hero-title">${t('hero.title')}</p><p class="slogan">${t('home.slogan')}</p>
        <a class="hero-credit" href="https://commons.wikimedia.org/wiki/File:Studio_City_15-10-2024(1).jpg" rel="noopener" target="_blank">LN9267 · CC BY-SA 4.0</a></header>`
    : html`<header class="home-top">${bar}</header>`;
  const search = searchBar({ area: { id: area, label: t('area.current', { area: area ? areaName(area) : t('area.all') }) } });
  const foot = html`${sampleNotice()}
      <footer class="home-foot"><p>${icon('heart')}${t('home.thanks')}</p><p>© ${new Date().getFullYear()} <b>Chợ Việt Macao</b> · <a href="${PRIVACY_URL}">${t('privacy.title')}</a></p></footer>`;
  return {
    title: CONFIG.appName, nav: 'home',
    body: full ? html`
      ${top}
      <h1 class="sr-only">Chợ Việt Macao</h1>
      ${search}
      ${modeSwitch()}
      ${paperNotice()}
      <nav class="main-grid" aria-label="${t('home.main')}">${MAIN.map(([slug, key]) => html`<a class="main-tile is-${key}" href="#/danh-muc/${slug}">${icon(categoryIcon(slug))}<b>${t(`main.${key}`)}</b></a>`)}</nav>
      <a class="all-link" href="#/danh-muc"><span class="all-icon">${icon('layout-grid')}</span><span><b>${t('all.title')}</b><small>${t('all.short')}</small></span>${icon('chevron-right')}</a>
      ${otherCategories()}
      ${suggestions()}
      ${nightLink()}
      ${todayCards()}
      ${banners()}
      ${mapPromo()}
      ${ratesCard()}
      ${quiet && discoverBlock()}
      ${searchBlock(searches)}
      <div data-listings>${listings ?? waiting()}</div>
      ${laterBox('seen')}
      ${laterBox('talks')}
      ${promo('community', '#/kham-pha?tab=cong-dong')}
      ${laterBox('shops')}
      ${laterBox('news')}
      ${!quiet && html`${discoverBlock()}${promo('post', '#/dang-tin')}`}
      ${foot}` : html`
      ${top}
      <h1 class="sr-only">Chợ Việt Macao</h1>
      ${search}
      ${modeSwitch()}
      ${paperNotice()}
      ${basicTiles()}
      ${suggestions()}
      ${nightLink()}
      <div data-listings>${listings ?? waiting()}</div>
      ${foot}`,
    mount(root) {
      mountSuggestions(root);
      if (full) {
        mountToday(root);
        mountRates(root);
        mountBanners(root);
        mountLater(root);
        mountDiscover(root);
        if (searches.length) fillNew(root.querySelector('[data-searches]'), searches, countNew);
      }
      if (listings) return;
      const box = root.querySelector('[data-listings]');
      const fill = (content) => { if (box.isConnected) box.innerHTML = String(content); };
      pending.then((content) => { opened = true; fill(content); }, (error) => { console.error(error); fill(errorState()); });
    },
  };
}
