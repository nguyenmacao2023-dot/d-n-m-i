// Trang Chợ (#/): lời chào, tìm kiếm, băng báo khẩn (khi có), ba việc chính, Sen giúp bạn, bản đồ người Việt, năm mục phụ, rồi tới tin mới. Mọi phần khác nằm dưới tin mới.
// Tin rao tải trong lượt đầu; cộng đồng, cửa hàng và tin tức tải sau khi trang đã hiện.
import { t, term } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { CONFIG, isDemo, hasFeature, hasShops, areaName, shortAreaName, PRIVACY_URL } from '../core/config.js';
import { timeAgo } from '../core/format.js';
import { getCategory, availabilityOf, isOverdue } from '../data/categories.js';
import { searchListings, listStores, listListings, countAdsByArea } from '../services/marketplace.js';
import { listFeed } from '../services/social.js';
import { TOPICS } from '../services/rules.js';
import { getUser } from '../services/session.js';
import { toldSearches } from '../services/searches.js';
import { photosOf } from '../data/place-photos.js';
import { civicPhoto } from '../data/civic-photos.js';
import { getArea } from '../ui/actions.js';
import { dayBanner, mountDayBanner, dragTrack, bannerCredits, heroPhoto, hello } from '../ui/day-banner.js';
import { gemGrid, secHead } from '../ui/sketch.js';
import { todayChips, weatherAlert, urgentLine, mountTodayLine } from '../ui/today-line.js';
import { quickPost, mountQuickPost, botAsks } from '../ui/post-types.js';
import { senBlock } from '../ui/sen-giup.js';
import { installBar } from '../ui/install-bar.js';
import { searchBar, featuredCard, listingRow, photo, avatar, emptyState, sampleNotice, errorState, categoryIcon, bellButton, laterBox, fillLater, priceText, favoriteButton, storeName } from '../ui/components.js';
import { shopCard } from './functions.js';
import { searchName, countNew, openHash } from './browse.js';
import { savedSearches, seenIds } from '../core/mine.js';
import { paperNotice } from '../ui/papers.js';
import { searchText, fillNew } from '../ui/mine.js';
import { isSeeking } from '../data/goi-y.js';

const LATEST = 6;
const FEATURED = 6;
/* Ba việc người Việt tìm nhiều nhất đứng to, năm mục còn lại thành một hàng nhỏ. Mọi danh mục khác và mọi công cụ nằm sau ô "Tất cả". */
const MAIN = [['tim-tro', 'm-home', 'tile.rooms', 'b', 'tile.nRooms'], ['viec-lam', 'm-work', 'tile.jobs', 'g', 'tile.nJobs'], ['thanh-ly', 'm-bag', 'tile.trade', 'o', 'tile.nTrade']];
const MORE = [['am-thuc', 'm-food', 'tile.food', 'o'], ['gui-do', 'm-bus', 'tile.send', 'y'], ['sua-chuyen-nha', 'm-tool', 'tile.services', 'c'], ['cho-viet', 'm-star', 'tile.viet', 'r'], ['', 'm-grid', 'tile.all', 's']];
const mainTiles = () => html`<nav class="big-tiles" aria-label="${t('home.main')}">${MAIN.map(([slug, name, key, tone]) => html`<a class="is-${tone}" href="#/danh-muc/${slug}">${icon(name)}<b>${t(key)}</b><small data-count-of="${slug}"></small></a>`)}</nav>`;
const moreTiles = () => html`<div class="more-tiles">${gemGrid(MORE.map(([slug, name, key, tone]) => [slug ? `#/danh-muc/${slug}` : '#/danh-muc', name, t(key), tone]), t('tile.all'))}</div>`;
/* Số tin điền sau. Mục chưa có tin thì không ghi số 0. */
const fillCounts = (root) => countAdsByArea(MAIN.map(([slug]) => slug)).then((counts) => MAIN.forEach(([slug, , , , key]) => {
  const n = Object.values(counts[slug] ?? {}).reduce((a, b) => a + b, 0);
  const box = root.querySelector(`[data-count-of="${slug}"]`);
  if (n && box) box.textContent = t(key, { n });
}), () => {});

/* Ô bản đồ: hình tĩnh vẽ sẵn (tools/ban-do-nho.mjs), nên trang chủ không phải tải thư viện bản đồ. */
const mapCard = () => html`<section class="home-map" aria-label="${t('hm.title')}"><a class="home-map-pic" href="#/ban-do" aria-label="${t('hm.open')}"><img src="assets/brand/ban-do-nho.svg" alt="" decoding="async"><b>${t('hm.title')}</b></a><div data-near-bubbles></div>
  <div class="home-map-go"><a class="btn btn-primary" href="#/ban-do">${icon('map-pin')}${t('hm.open')}</a>${hasFeature('quanhDay') ? html`<a class="btn btn-quiet" href="#/quanh-day" data-near-go>${t('hm.near')}</a>` : html`<a class="btn btn-quiet" href="#/de-xuat-dia-diem">${t('hm.add')}</a>`}</div></section>`;

const talkCard = (p) => html`<a class="talk" href="#/bai/${p.id}"><span class="talk-head">${avatar(p.author.name, '', p.author.avatar)}<span><b>${p.author.name}</b><small>${p.isCat ? t('press.tag') : TOPICS[p.topic]} · ${timeAgo(p.createdAt)}</small></span></span>
  <span class="talk-text">${p.title && html`<b class="cat-title">${p.title}</b> `}${p.content}</span><span class="talk-foot"><span>${icon('heart')}${p.likeCount}</span><span>${icon('message-circle')}${p.commentCount}</span></span></a>`;

/* Quán đang bấm nổi: một hàng vuốt ngang trên ô bản đồ, xáo thứ tự mỗi lần mở để quán nào cũng có lúc đứng đầu. Không ai nổi thì không có mục này. */
const shuffled = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const boostedBlock = (all) => {
  const stores = shuffled(all.filter((s) => s.boostUntil));
  return stores.length > 0 && html`<section class="block boosted" data-boosted><div class="block-head"><h2>${t('home.boosted')}${stores.length > 1 && ` (${stores.length})`}</h2></div>
    <div class="shop-strip">${stores.map((s) => html`<a class="boost-card" href="#/cua-hang/${s.id}">${photo(s.cover || s.logo, '', { emoji: icon('store') })}
      <span class="boost-text"><b class="boost-name">${storeName(s)}</b><small>${term(s.storeType)}${s.area && ` · ${areaName(s.area)}`}</small>${s.today && html`<small><b>${t('shop.today')}:</b> ${s.today}</small>`}</span></a>`)}</div></section>`;
};

/* Phần tải sau: hỏng thì để nguyên như đang có, không có dữ liệu thì không hiện gì. */
const LATER = {
  boosted: [() => (hasShops ? listStores({ isBoosted: true }) : Promise.resolve([])), (stores) => boostedBlock(stores)],
  seen: [() => listListings(seenIds().slice(0, 8)), (items) => items.length > 0 && html`<section class="block">${secHead(t('seen.title'), '#/da-xem', t('list.viewAll'))}<div class="feature-strip">${items.map(featuredCard)}</div></section>`],
  /* Phóng viên viết cả ngày: ở trang chủ chỉ giữ một bài của mèo, chỗ còn lại dành cho bà con. */
  talks: [() => Promise.all([listFeed({ tab: 'community', pageSize: 1, cat: 'only' }), listFeed({ tab: 'community', pageSize: 4, cat: 'none' })]).then(([cat, folk]) => ({ items: [...cat.items, ...folk.items].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)) })), ({ items }) => items.length > 0 && html`<section class="block">${secHead(t('home.community'), '#/kham-pha?tab=cong-dong', t('list.viewAll'))}<div class="talk-strip">${items.map(talkCard)}</div></section>`],
  shops: [() => listStores({ limit: 8 }), (stores) => stores.length > 0 && html`<section class="block">${secHead(t('home.shops'), '#/cua-hang', t('list.viewAll'))}<div class="shop-strip">${stores.map(shopCard)}</div></section>`],
  news: [() => searchListings({ category: 'tin-tuc-luat', pageSize: 3 }), ({ items }) => items.length > 0 && html`<section class="block">${secHead(getCategory('tin-tuc-luat').name, '#/danh-muc/tin-tuc-luat', t('list.viewAll'))}<div class="row-list">${items.map(listingRow)}</div></section>`],
};
// Máy chủ ở xa: các khối này được hỏi ngay lúc bắt đầu mở trang, cùng lượt với tin rao, không đợi vẽ xong mới hỏi. Bản giữ lại và bản mới hỏi cùng lúc thì chung một lượt.
const flying = {};
const loadLater = (name) => (flying[name] ??= LATER[name][0]().finally(() => { delete flying[name]; }));
const startLater = () => Object.fromEntries(Object.keys(LATER).map((name) => { const asked = loadLater(name); asked.catch(() => {}); return [name, asked]; }));
const mountLater = (root, ready = {}) => Object.entries(LATER).forEach(([name, [, view]]) => { const box = root.querySelector(`[data-later=${name}]`); (ready[name] ?? loadLater(name)).then((data) => fillLater(box, view(data)), () => {}); });

/* Tìm kiếm đã lưu: tên có sẵn trên máy nên hiện ngay, số tin mới điền sau. */
const HOME_SEARCHES = 4;
const searchBlock = (all) => all.length > 0 && html`<section class="block" data-searches>${secHead(t('saved.title'), '#/tim-kiem-da-luu', t('list.viewAll'))}<div class="search-strip">${all.map((s) => html`<a class="card" href="${openHash(s.hash)}">${searchText(searchName(s.hash))}<i class="badge" data-new hidden></i></a>`)}</div></section>`;

/* Thẻ tin của trang Chợ. */
const stateOf = (l) => { const labels = availabilityOf(l); return l.available && isOverdue(l) ? t('job.overdue') : labels ? labels[l.available ? 0 : 1] : ''; };
const photoCard = (l) => html`<article class="photo-card">${photo(l.images[0], '', { emoji: getCategory(l.category).icon })}${favoriteButton(l)}<div>${stateOf(l) && html`<span class="pill ${l.available ? '' : 'is-off'}">${stateOf(l)}</span>`}${priceText(l)}<h3><a class="stretched" href="#/tin/${l.id}">${l.title}</a></h3><p>${l.area && shortAreaName(l.area)}</p></div></article>`;
const spotCard = (l) => html`<article class="spot">${photo(l.images[0], '', { emoji: getCategory(l.category).icon, eager: true })}<div><span class="spot-tag">${t('home.featured')}</span><h3><a class="stretched" href="#/tin/${l.id}">${l.title}</a></h3>${priceText(l)}<p>${l.store && l.store.isOpen !== null ? html`<span class="${l.store.isOpen ? 'is-open' : 'is-closed'}">${t(l.store.isOpen ? 'store.isOpen' : 'store.isClosed')}</span>` : [l.area && shortAreaName(l.area), stateOf(l)].filter(Boolean).join(' · ')}</p></div></article>`;
const dots = (n) => html`<span class="dots" aria-hidden="true">${Array.from({ length: n }, () => html`<i></i>`)}</span>`;
const spots = (items) => html`<section class="spots" aria-roledescription="carousel" aria-label="${t('home.featured')}"><div class="spot-track" tabindex="0" role="group" aria-label="${t('home.featured')}">${items.map((l) => spotCard(l))}</div>
  ${items.length > 1 && html`<div class="spot-nav"><button type="button" class="icon-btn" data-spot="-1" aria-label="${t('banner.prev')}">${icon('chevron-left')}</button>${dots(items.length)}<button type="button" class="icon-btn" data-spot="1" aria-label="${t('banner.next')}">${icon('chevron-right')}</button></div>`}</section>`;
function mountSpots(root, signal) {
  const box = root.querySelector('.spots');
  const marks = box ? [...box.querySelectorAll('.dots i')] : [];
  if (!marks.length) return;
  const view = dragTrack(box.querySelector('.spot-track'), (i) => marks.forEach((m, n) => m.classList.toggle('is-on', n === i)), signal);
  if (marks.length > 2) view.go(1, false); // tin đầu đứng giữa, hai bên thấy tin kế
  view.tell();
  box.addEventListener('click', (e) => { const b = e.target.closest('[data-spot]'); if (b) view.go((view.index() + Number(b.dataset.spot) + marks.length) % marks.length); });
}

/* Cả chợ chưa có tin nào: hỏi người xem đang cần gì để báo khi có tin, và mời dùng những phần đã có thật. Có tin đầu tiên là khối này tự nhường chỗ.
   Không nhắc lại lời mời đăng tin: hai khối phía trên đã mời rồi. */
const NEEDS = [['tim-tro', 'tile.rooms'], ['viec-lam', 'tile.jobs'], ['am-thuc', 'tile.food'], ['thanh-ly', 'tile.used'], ['gui-do', 'tile.send']];
const READY = [['#/ban-do', 'open.map', photosOf('vong-xoay-ba-ngon-den')[0]], ['#/xe-buyt', 'open.bus', civicPhoto('gt-barra')], ['#/dia-diem', 'open.sights', photosOf('tan-tich-thanh-phaolo')[0]], ['#/co-quan', 'open.offices', civicPhoto('co-dich-vu-tong-hop')]];
async function openSoon() {
  const told = await toldSearches();
  const canTell = told || (!isDemo && !getUser()); // khách bấm thì được mời đăng nhập rồi bật luôn (actions.js: watch)
  const need = ([slug, label]) => { const hash = `#/danh-muc/${slug}`; const inner = html`${icon(told?.has(hash) ? 'check' : canTell ? 'bell' : categoryIcon(slug))}${t(label)}`;
    return canTell && !told?.has(hash) ? html`<button class="chip" data-action="watch" data-id="${hash}">${inner}</button>` : html`<a class="chip ${told?.has(hash) ? 'is-on' : ''}" href="${told?.has(hash) ? '#/tim-kiem-da-luu' : hash}">${inner}</a>`; };
  return html`<section class="block open-need"><h2>${t('open.title')}</h2><p>${t(canTell ? 'open.text' : 'open.textPlain')}</p><div class="chips chips-wrap">${NEEDS.map(need)}</div></section>
    <section class="block open-ready">${secHead(t('open.ready'), '#/song-o-macao', t('list.viewAll'))}<div class="photo-grid">${READY.map(([href, key, pic]) => html`<article class="photo-card">${photo(pic.small, '')}<div><h3><a class="stretched" href="${href}">${t(key)}</a></h3><p>${t(`${key}Text`)}</p></div></article>`)}</div>
      <p class="photo-by">${t('open.photoBy')} ${READY.map(([, , p], i) => html`${i ? ' · ' : ''}${p.by}, <a href="${p.page}" target="_blank" rel="noopener">${p.license}</a>`)}</p></section>`;
}

const grid = (items) => html`<div class="photo-grid">${items.map(photoCard)}</div>`;
/* Ba cách xem tin mới, đổi ngay tại chỗ. */
const LATEST_TABS = [['', 'home.tab.new'], ['ban', 'home.tab.offer'], ['can', 'home.tab.need']];
const readLatest = { ban: async (area) => (await searchListings({ area, pageSize: 30 })).items.filter((l) => !isSeeking(l)), can: async (area) => (await searchListings({ area, can: true, pageSize: LATEST })).items };
function mountLatest(root) {
  const box = root.querySelector('[data-latest]');
  const tabs = root.querySelector('[data-latest-tabs]');
  if (!box || !tabs) return;
  const first = box.innerHTML;
  tabs.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-tab]');
    if (!b || b.getAttribute('aria-pressed') === 'true') return;
    const press = () => tabs.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    press();
    if (!b.dataset.tab) { box.innerHTML = first; return; }
    box.setAttribute('aria-busy', 'true');
    let view;
    try {
      const items = (await readLatest[b.dataset.tab](getArea())).slice(0, LATEST);
      view = items.length ? grid(items) : emptyState({ title: t(b.dataset.tab === 'can' ? 'home.noNeed' : 'home.noOffer'), action: html`<a class="btn btn-primary" href="#/dang-tin${b.dataset.tab === 'can' ? '?can=1' : ''}">${t('qp.go')}</a>` });
    } catch (error) { console.error(error); view = errorState(); }
    if (b.getAttribute('aria-pressed') !== 'true') return; // đã bấm sang mục khác trong lúc chờ
    box.removeAttribute('aria-busy');
    box.innerHTML = String(view);
  });
}

async function loadListings() {
  const area = getArea();
  const [featured, recent] = await Promise.all([searchListings({ featured: true, area, pageSize: FEATURED }), searchListings({ area, pageSize: LATEST })]);
  const latest = recent.items;
  if (!latest.length && !area) return openSoon();
  // Tin đã nằm ngay phía trên thì không lặp lại ở "Tin nổi bật".
  const fresh = featured.items.filter((l) => !latest.some((x) => x.id === l.id));
  const picked = fresh.length > 2 ? [fresh.at(-1), ...fresh.slice(0, -1)] : fresh;
  return html`${latestBlock(latest.length ? grid(latest)
    : emptyState({ title: t('home.emptyArea'), text: t('home.emptyAreaText'), action: html`<button class="btn btn-primary" data-action="area">${t('area.change')}</button>` }))}
    ${picked.length > 0 && spots(picked)}`;
}
const latestBlock = (content) => html`<section class="block latest">${secHead(t('home.latestNear'), '#/kham-pha?tab=mua-ban', t('list.viewAll'))}
  <div class="latest-tabs" role="group" aria-label="${t('home.latestNear')}" data-latest-tabs>${LATEST_TABS.map(([id, key], i) => html`<button type="button" data-tab="${id}" aria-pressed="${String(i === 0)}">${t(key)}</button>`)}</div>
  <div data-latest>${content}</div>
  <nav class="chips chips-fit" aria-label="${t('filter.quick')}">
    <a class="chip" href="#/kham-pha?tab=mua-ban&open=1">${icon('clock')}${t('filter.open')}</a>
    <a class="chip" href="#/kham-pha?tab=mua-ban&available=1&category=am-thuc">${icon('utensils')}${t('home.dishes')}</a>
    <a class="chip" href="#/kham-pha?tab=mua-ban&free=1">${icon('gift')}${t('free.title')}</a></nav></section>`;
const waiting = () => html`<section class="block latest">${secHead(t('home.latestNear'), '#/kham-pha?tab=mua-ban', t('list.viewAll'))}<div class="row-list" role="status" aria-busy="true" aria-label="${t('state.loading')}">${[1, 2, 3].map(() => html`<div class="sk"></div>`)}</div></section>`;

// Lần đầu mở ứng dụng: phần trên không cần dữ liệu nên hiện ngay, tin rao điền vào sau.
// Những lần sau chờ đủ tin rồi mới vẽ, để giữ đúng vị trí cuộn khi quay lại.
let opened = false;

export async function homePage() {
  const area = getArea();
  const pending = loadListings();
  pending.catch(() => {}); // lỗi được xử lý ở mount hoặc ở dòng dưới
  let later = startLater();
  const asked = Date.now();
  const listings = opened ? await pending : null;
  const searches = savedSearches().slice(0, HOME_SEARCHES);
  const help = senBlock(); // có khối Sen giúp bạn thì khối chọn loại bài đăng lùi xuống dưới tin mới
  const name = getUser()?.displayName?.trim();
  return {
    title: CONFIG.appName, nav: 'home',
    body: html`<div class="market is-full">${installBar()}
      <header class="market-top"><img class="market-photo" src="${heroPhoto().src}" alt="" decoding="async" fetchpriority="high">
        <div class="market-head"><a class="market-brand" href="#/"><img src="assets/brand/icon-192.png" alt="" width="40" height="40"><span><b>Chợ Việt Macao</b><small>${t('hr.tag')}</small></span></a><div class="page-head-actions">${bellButton()}</div></div>
        <h1 class="sr-only">Chợ Việt Macao</h1>
        <p class="market-hello">${name ? t('home.hello', { name }) : t('home.helloGuest', { hello: hello() })}</p>${todayChips()}</header>
      ${searchBar({ area: { id: area, label: t('area.current', { area: area ? areaName(area) : t('area.all') }) } })}
      ${urgentLine()}
      <div data-asks></div>
      ${mainTiles()}
      ${help}
      ${laterBox('boosted')}
      ${mapCard()}
      ${moreTiles()}
      ${!help && quickPost()}
      ${weatherAlert()}
      ${paperNotice()}
      <div data-listings>${listings ?? waiting()}</div>
      ${help && quickPost()}
      ${searchBlock(searches)}
      ${laterBox('seen')}
      ${laterBox('talks')}
      <section class="block">${secHead(t('home.explore'), '#/song-o-macao', t('list.viewAll'))}${dayBanner()}</section>
      ${laterBox('shops')}
      ${laterBox('news')}
      ${sampleNotice()}
      <footer class="home-foot"><p>${icon('heart')}${t('home.thanks')}</p><p>© ${new Date().getFullYear()} <b>Chợ Việt Macao</b> · <a href="${PRIVACY_URL}">${t('privacy.title')}</a></p>
        <p class="photo-by">${t('dc.photoBy')} ${bannerCredits().map((p, i) => html`${i ? ' · ' : ''}${p.by}, <a href="${p.page}" target="_blank" rel="noopener">${p.license}</a>`)}</p></footer></div>`,
    mount(root, signal) {
      mountDayBanner(root, signal);
      botAsks().then((note) => { const box = root.querySelector('[data-asks]'); if (note && box) box.innerHTML = String(note); });
      mountTodayLine(root);
      mountQuickPost(root, signal);
      mountSpots(root, signal);
      mountLatest(root);
      fillCounts(root);
      mountLater(root, Date.now() - asked < 60000 ? later : {}); // bản hỏi sẵn từ lâu (js/main.js) hay vẽ lại từ bản giữ thì hỏi lượt mới
      later = {};
      if (hasFeature('quanhDay') && !isDemo) import('../ui/near-home.js').then((m) => m.fillNear(root), () => {});
      if (searches.length) fillNew(root.querySelector('[data-searches]'), searches, countNew);
      if (listings) return;
      const box = root.querySelector('[data-listings]');
      const fill = (content) => { if (box.isConnected) { box.innerHTML = String(content); mountSpots(root, signal); mountLatest(root); } };
      pending.then((content) => { opened = true; fill(content); }, (error) => { console.error(error); fill(errorState()); });
    },
  };
}
