// Trang Chợ (#/). Hai kiểu dùng chung dữ liệu và thứ tự: banner ba buổi, tìm kiếm, đăng tin nhanh, tám danh mục, chọn loại tin, hôm nay, tin mới.
// Tin rao tải trong lượt đầu; cộng đồng, cửa hàng và tin tức tải sau khi trang đã hiện.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { CONFIG, isDemo, areaName, shortAreaName, PRIVACY_URL } from '../core/config.js';
import { timeAgo } from '../core/format.js';
import { getCategory, availabilityOf, isOverdue } from '../data/categories.js';
import { searchListings, listStores, listListings } from '../services/marketplace.js';
import { listFeed } from '../services/social.js';
import { TOPICS } from '../services/rules.js';
import { getUser } from '../services/session.js';
import { toldSearches } from '../services/searches.js';
import { photosOf } from '../data/place-photos.js';
import { civicPhoto } from '../data/civic-photos.js';
import { getArea } from '../ui/actions.js';
import { dayBanner, mountDayBanner, dragTrack, bannerCredits } from '../ui/day-banner.js';
import { gemGrid, pageHead, secHead } from '../ui/sketch.js';
import { todayChips, todayRow, weatherAlert, mountTodayLine } from '../ui/today-line.js';
import { quickCard, quickPost, needBlock, mountQuickPost, botAsks } from '../ui/post-types.js';
import { installBar } from '../ui/install-bar.js';
import { searchBar, featuredCard, listingRow, photo, avatar, emptyState, sampleNotice, errorState, categoryIcon, bellButton, laterBox, fillLater, priceText, favoriteButton } from '../ui/components.js';
import { shopCard } from './functions.js';
import { getMode } from '../core/mode.js';
import { searchName, countNew } from './browse.js';
import { savedSearches, seenIds } from '../core/mine.js';
import { paperNotice } from '../ui/papers.js';
import { searchText, fillNew } from '../ui/mine.js';

const LATEST = 6;
const FEATURED = 6;
/* Tám ô theo bản phác thảo. Mọi danh mục còn lại và mọi công cụ nằm sau ô "Tất cả". */
const TILES = [['viec-lam', 'm-work', 'tile.jobs', 'g'], ['tim-tro', 'm-home', 'tile.rooms', 'b'], ['am-thuc', 'm-food', 'tile.food', 'o'], ['thanh-ly', 'm-bag', 'tile.used', 'v'],
  ['cho-viet', 'm-star', 'tile.viet', 'r'], ['sua-chuyen-nha', 'm-tool', 'tile.services', 'c'], ['gui-do', 'm-bus', 'tile.send', 'y'], ['', 'm-grid', 'tile.all', 's']];
const tiles = () => gemGrid(TILES.map(([slug, name, key, tone]) => [slug ? `#/danh-muc/${slug}` : '#/danh-muc', name, t(key), tone]), t('home.main'));

/* Kiểu Cơ bản: ba việc chính đứng to ở trên, năm ô còn lại thành một hàng nhỏ. */
const MAIN = ['tim-tro', 'viec-lam', 'thanh-ly'];
const tileItem = ([slug, name, key, tone]) => [slug ? `#/danh-muc/${slug}` : '#/danh-muc', name, t(key), tone];
const mainTiles = () => html`<div class="main-tiles">${gemGrid(MAIN.map((slug) => tileItem(TILES.find(([s]) => s === slug))), t('home.main'))}</div>
  <div class="more-tiles">${gemGrid(TILES.filter(([slug]) => !MAIN.includes(slug)).map(tileItem), t('tile.all'))}</div>`;

const talkCard = (p) => html`<a class="talk" href="#/bai/${p.id}"><span class="talk-head">${avatar(p.author.name, '', p.author.avatar)}<span><b>${p.author.name}</b><small>${TOPICS[p.topic]} · ${timeAgo(p.createdAt)}</small></span></span>
  <span class="talk-text">${p.content}</span><span class="talk-foot"><span>${icon('heart')}${p.likeCount}</span><span>${icon('message-circle')}${p.commentCount}</span></span></a>`;

/* Phần tải sau: hỏng thì để nguyên như đang có, không có dữ liệu thì không hiện gì. */
const LATER = {
  seen: [() => listListings(seenIds().slice(0, 8)), (items) => items.length > 0 && html`<section class="block">${secHead(t('seen.title'), '#/da-xem', t('list.viewAll'))}<div class="feature-strip">${items.map(featuredCard)}</div></section>`],
  talks: [() => listFeed({ tab: 'community', pageSize: 5 }), ({ items }) => items.length > 0 && html`<section class="block">${secHead(t('home.community'), '#/kham-pha?tab=cong-dong', t('list.viewAll'))}<div class="talk-strip">${items.map(talkCard)}</div></section>`],
  shops: [() => listStores({ limit: 8 }), (stores) => stores.length > 0 && html`<section class="block">${secHead(t('home.shops'), '#/cua-hang', t('list.viewAll'))}<div class="shop-strip">${stores.map(shopCard)}</div></section>`],
  news: [() => searchListings({ category: 'tin-tuc-luat', pageSize: 3 }), ({ items }) => items.length > 0 && html`<section class="block">${secHead(getCategory('tin-tuc-luat').name, '#/danh-muc/tin-tuc-luat', t('list.viewAll'))}<div class="row-list">${items.map(listingRow)}</div></section>`],
};
const mountLater = (root) => Object.entries(LATER).forEach(([name, [load, view]]) => { const box = root.querySelector(`[data-later=${name}]`); load().then((data) => fillLater(box, view(data)), () => {}); });

/* Tìm kiếm đã lưu: tên có sẵn trên máy nên hiện ngay, số tin mới điền sau. */
const HOME_SEARCHES = 4;
const searchBlock = (all) => all.length > 0 && html`<section class="block" data-searches>${secHead(t('saved.title'), '#/tim-kiem-da-luu', t('list.viewAll'))}<div class="search-strip">${all.map((s) => html`<a class="card" href="${s.hash}">${searchText(searchName(s.hash))}<i class="badge" data-new hidden></i></a>`)}</div></section>`;

/* Thẻ tin của trang Chợ: hàng gọn cho kiểu Cơ bản, thẻ ảnh cho kiểu Nâng cao. */
const stateOf = (l) => { const labels = availabilityOf(l); return l.available && isOverdue(l) ? t('job.overdue') : labels ? labels[l.available ? 0 : 1] : ''; };
const itemRow = (l) => html`<article class="item-row">${photo(l.images[0], '', { emoji: getCategory(l.category).icon })}<div><h3><a class="stretched" href="#/tin/${l.id}">${l.title}</a></h3>${priceText(l)}<p>${[l.area && shortAreaName(l.area), stateOf(l)].filter(Boolean).join(' · ')}</p></div></article>`;
const photoCard = (l) => html`<article class="photo-card">${photo(l.images[0], '', { emoji: getCategory(l.category).icon })}${favoriteButton(l)}<div>${stateOf(l) && html`<span class="pill ${l.available ? '' : 'is-off'}">${stateOf(l)}</span>`}${priceText(l)}<h3><a class="stretched" href="#/tin/${l.id}">${l.title}</a></h3><p>${l.area && shortAreaName(l.area)}</p></div></article>`;
const spotCard = (l) => html`<article class="spot">${photo(l.images[0], '', { emoji: getCategory(l.category).icon, eager: true })}<div><span class="spot-tag">${t('home.featured')}</span><h3><a class="stretched" href="#/tin/${l.id}">${l.title}</a></h3>${priceText(l)}<p>${l.store && l.store.isOpen !== null ? html`<span class="${l.store.isOpen ? 'is-open' : 'is-closed'}">${t(l.store.isOpen ? 'store.isOpen' : 'store.isClosed')}</span>` : [l.area && shortAreaName(l.area), stateOf(l)].filter(Boolean).join(' · ')}</p></div></article>`;
const dots = (n) => html`<span class="dots" aria-hidden="true">${Array.from({ length: n }, () => html`<i></i>`)}</span>`;
const spots = (items) => html`<section class="spots" aria-roledescription="carousel" aria-label="${t('home.featured')}"><div class="spot-track" tabindex="0" role="group" aria-label="${t('home.featured')}">${items.map((l) => spotCard(l))}</div>
  ${items.length > 1 && html`<div class="spot-nav"><button type="button" class="icon-btn" data-spot="-1" aria-label="${t('banner.prev')}">${icon('chevron-left')}</button>${dots(items.length)}<button type="button" class="icon-btn" data-spot="1" aria-label="${t('banner.next')}">${icon('chevron-right')}</button></div>`}</section>`;
function mountSpots(root) {
  const box = root.querySelector('.spots');
  const marks = box ? [...box.querySelectorAll('.dots i')] : [];
  if (!marks.length) return;
  const view = dragTrack(box.querySelector('.spot-track'), (i) => marks.forEach((m, n) => m.classList.toggle('is-on', n === i)));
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

async function loadListings(full) {
  const area = getArea();
  const [featured, recent] = await Promise.all([full ? searchListings({ featured: true, area, pageSize: FEATURED }) : { items: [] }, searchListings({ area, pageSize: LATEST + FEATURED })]);
  // Tin đã nằm ở "Tin nổi bật" thì không lặp lại ngay bên dưới, trừ khi chợ chỉ có bấy nhiêu tin.
  const taken = new Set(featured.items.map((l) => l.id));
  const fresh = recent.items.filter((l) => !taken.has(l.id));
  const latest = (fresh.length ? fresh : recent.items).slice(0, LATEST);
  if (!latest.length && !area) return openSoon();
  const picked = featured.items.length > 2 ? [featured.items.at(-1), ...featured.items.slice(0, -1)] : featured.items;
  return html`${picked.length > 0 && spots(picked)}
    ${latestBlock(full, latest.length ? html`<div class="${full ? 'photo-grid' : 'item-list'}">${latest.map(full ? photoCard : itemRow)}</div>`
      : emptyState({ title: t('home.emptyArea'), text: t('home.emptyAreaText'), action: html`<button class="btn btn-primary" data-action="area">${t('area.change')}</button>` }))}`;
}
const latestBlock = (full, content) => html`<section class="block latest">${secHead(t(full ? 'home.latestNear' : 'home.latestShort'), '#/kham-pha?tab=mua-ban', t('list.viewAll'))}
  ${content}
  <nav class="chips chips-fit" aria-label="${t('filter.quick')}">
    <a class="chip" href="#/kham-pha?tab=mua-ban&open=1">${icon('clock')}${t('filter.open')}</a>
    <a class="chip" href="#/kham-pha?tab=mua-ban&available=1&category=am-thuc">${icon('utensils')}${t('home.dishes')}</a>
    <a class="chip" href="#/kham-pha?tab=mua-ban&free=1">${icon('gift')}${t('free.title')}</a>
    <a class="chip" href="#/kham-pha?tab=mua-ban&map=1">${icon('map-pin')}${t('filter.map')}</a></nav></section>`;
const waiting = (full) => latestBlock(full, html`<div class="row-list" role="status" aria-busy="true" aria-label="${t('state.loading')}">${[1, 2, 3].map(() => html`<div class="sk"></div>`)}</div>`);

// Lần đầu mở ứng dụng: phần trên không cần dữ liệu nên hiện ngay, tin rao điền vào sau.
// Những lần sau chờ đủ tin rồi mới vẽ, để giữ đúng vị trí cuộn khi quay lại.
let opened = false;

export async function homePage() {
  const area = getArea();
  const full = getMode() === 'advanced';
  const pending = loadListings(full);
  pending.catch(() => {}); // lỗi được xử lý ở mount hoặc ở dòng dưới
  const listings = opened ? await pending : null;
  const searches = savedSearches().slice(0, HOME_SEARCHES);
  const search = searchBar({ area: { id: area, label: t('area.current', { area: area ? areaName(area) : t('area.all') }) } });
  const foot = html`${sampleNotice()}
      <footer class="home-foot"><p>${icon('heart')}${t('home.thanks')}</p><p>© ${new Date().getFullYear()} <b>Chợ Việt Macao</b> · <a href="${PRIVACY_URL}">${t('privacy.title')}</a></p>
        <p class="photo-by">${t('dc.photoBy')} ${bannerCredits().map((p, i) => html`${i ? ' · ' : ''}${p.by}, <a href="${p.page}" target="_blank" rel="noopener">${p.license}</a>`)}</p></footer>`;
  const card = quickCard();
  const top = card || quickPost(); // chưa bật Đăng tin nhanh thì khối chọn loại tin lên thay chỗ đó
  const rest = html`${card && quickPost()}
      ${!full && todayRow('#/song-o-macao')}
      ${weatherAlert()}
      ${paperNotice()}
      <div data-listings>${listings ?? waiting(full)}</div>`;
  return {
    title: CONFIG.appName, nav: 'home',
    body: full ? html`<div class="market is-full">${installBar()}
      <header class="market-top"><div class="market-head"><a class="market-brand" href="#/"><img src="assets/brand/icon-192.png" alt="" width="40" height="40"><span><b>Chợ Việt Macao</b><small>${t('hr.tag')}</small></span></a><div class="page-head-actions">${bellButton()}</div></div>
        <h1 class="sr-only">Chợ Việt Macao</h1>
        ${dayBanner()}${todayChips()}</header>
      ${search}
      ${top}
      <div data-asks></div>
      ${tiles()}
      ${rest}
      ${searchBlock(searches)}
      ${laterBox('seen')}
      ${laterBox('talks')}
      ${laterBox('shops')}
      ${laterBox('news')}
      ${foot}</div>` : html`<div class="market">${installBar()}
      ${pageHead('Chợ Việt Macao', bellButton())}
      <div data-asks></div>
      ${search}
      ${mainTiles()}
      <div data-listings>${listings ?? waiting(full)}</div>
      ${needBlock()}
      ${weatherAlert()}
      ${paperNotice()}
      ${todayRow('#/song-o-macao')}
      ${dayBanner()}
      ${foot}</div>`,
    mount(root) {
      mountDayBanner(root);
      botAsks().then((note) => { const box = root.querySelector('[data-asks]'); if (note && box) box.innerHTML = String(note); });
      mountTodayLine(root);
      mountQuickPost(root);
      mountSpots(root);
      if (full) {
        mountLater(root);
        if (searches.length) fillNew(root.querySelector('[data-searches]'), searches, countNew);
      }
      if (listings) return;
      const box = root.querySelector('[data-listings]');
      const fill = (content) => { if (box.isConnected) { box.innerHTML = String(content); mountSpots(root); } };
      pending.then((content) => { opened = true; fill(content); }, (error) => { console.error(error); fill(errorState()); });
    },
  };
}
