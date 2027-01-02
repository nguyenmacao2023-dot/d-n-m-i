// Trang Chợ (#/) theo bố cục Sứ Ngọc & Đỏ Son: đầu trang gọn, tìm kiếm + lối tắt AI, dải thông tin sống 1 dòng,
// lưới 8 danh mục chính, quán nổi bật (khi có), thanh lọc ngang dính đầu và lưới tin 2 cột đồng bộ hiện ngay màn hình đầu.
// Không nạp sẵn dữ liệu địa điểm nặng hay công cụ gọi/chat để mở trang thật nhanh.
import { t, term } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { CONFIG, isDemo, hasFeature, hasShops, shortAreaName, PRIVACY_URL } from '../core/config.js';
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
import { dayBanner, mountDayBanner, dragTrack, bannerCredits } from '../ui/day-banner.js';
import { gem, ico3d, secHead } from '../ui/sketch.js';
import { todayChips, weatherAlert, urgentLine, mountTodayLine } from '../ui/today-line.js';
import { botAsks, quickPost } from '../ui/post-types.js';
import { fillNear } from '../ui/near-home.js';
import { installBar } from '../ui/install-bar.js';
import { searchBar, featuredCard, listingRow, photo, avatar, emptyState, sampleNotice, errorState, categoryIcon, bellButton, chatButton, laterBox, fillLater, priceText, favoriteButton, storeName, photoTag } from '../ui/components.js';
import { shopCard } from './functions.js';
import { searchName, countNew, openHash } from './browse.js';
import { savedSearches, seenIds } from '../core/mine.js';
import { paperNotice } from '../ui/papers.js';
import { searchText, fillNew } from '../ui/mine.js';

const LATEST = 8;
const FEATURED = 6;

/* 8 danh mục chính dùng icon 3D bóng thật trong 1 thẻ trắng (2×4 trên điện thoại, 1×8 trên máy tính). */
const QUICK_CATS = [
  ['#/danh-muc/tim-tro', 'phong-tro', 'tile.rooms', 'tim-tro'],
  ['#/danh-muc/viec-lam', 'viec-lam', 'tile.jobs', 'viec-lam'],
  ['#/danh-muc/am-thuc', 'an-uong', 'tile.food', 'am-thuc'],
  ['#/danh-muc/thanh-ly', 'mua-ban', 'tile.trade', 'thanh-ly'],
  ['#/danh-muc/gui-do', 'gui-hang', 'tile.send', 'gui-do'],
  ['#/ban-do', 'ban-do', 'hm.short', ''],
  ['#/kham-pha?tab=mua-ban&open=1', 'dang-mo', 'filter.open', ''],
  ['#/danh-muc', 'tat-ca', 'tile.all', ''],
];
const COUNT_SLUGS = ['tim-tro', 'viec-lam', 'am-thuc', 'thanh-ly'];

const catCard = () => html`<nav class="cvm-cat-card" aria-label="${t('home.main')}">${QUICK_CATS.map(([href, pic, key, slug]) => html`<a href="${href}">${ico3d(pic)}<b>${t(key)}</b>${slug && html`<small data-count-of="${slug}"></small>`}</a>`)}</nav>`;

/* Số tin điền sau. Mục chưa có tin thì không ghi số 0. */
const fillCounts = (root) => countAdsByArea(COUNT_SLUGS).then((counts) => COUNT_SLUGS.forEach((slug) => {
  const n = Object.values(counts[slug] ?? {}).reduce((a, b) => a + b, 0);
  const box = root.querySelector(`[data-count-of="${slug}"]`);
  if (n && box) box.textContent = `${n}`;
}), () => {});

const talkCard = (p) => html`<a class="talk" href="#/bai/${p.id}"><span class="talk-head">${avatar(p.author.name, '', p.author.avatar)}<span><b>${p.author.name}</b><small>${p.isCat ? t('press.tag') : TOPICS[p.topic]} · ${timeAgo(p.createdAt)}</small></span></span>
  <span class="talk-text">${p.title && html`<b class="cat-title">${p.title}</b> `}${p.content}</span><span class="talk-foot"><span>${icon('heart')}${p.likeCount}</span><span>${icon('message-circle')}${p.commentCount}</span></span></a>`;

/* Quán đang bấm nổi: xáo thứ tự mỗi lần mở để quán nào cũng có lúc đứng đầu. Không ai nổi thì ẩn. */
const shuffled = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const boostedBlock = (all) => {
  const stores = shuffled(all.filter((s) => s.boostUntil));
  return stores.length > 0 && html`<section class="block boosted" data-boosted><div class="block-head"><h2>${t('home.boosted')}${stores.length > 1 ? ` (${stores.length})` : ''}</h2><span class="cvm-boost-pill">${icon('sparkles')}4h</span></div>
    <div class="shop-strip">${stores.map((s) => html`<a class="boost-card" href="#/cua-hang/${s.id}">${photo(s.cover || s.logo, '', { emoji: icon('store') })}
      <span class="boost-text"><b class="boost-name">${storeName(s)}</b><small>${term(s.storeType)}${s.area && ` · ${shortAreaName(s.area)}`}</small>${s.today && html`<small><b>${t('shop.today')}:</b> ${s.today}</small>`}</span></a>`)}</div></section>`;
};

/* Phần tải sau: hỏng thì để nguyên, không có dữ liệu thì ẩn. */
const LATER = {
  boosted: [() => (hasShops ? listStores({ isBoosted: true }) : Promise.resolve([])), (stores) => boostedBlock(stores)],
  seen: [() => listListings(seenIds().slice(0, 8)), (items) => items.length > 0 && html`<section class="block">${secHead(t('seen.title'), '#/da-xem', t('list.viewAll'))}<div class="feature-strip">${items.map(featuredCard)}</div></section>`],
  talks: [() => Promise.all([listFeed({ tab: 'community', pageSize: 1, cat: 'only' }), listFeed({ tab: 'community', pageSize: 4, cat: 'none' })]).then(([cat, folk]) => ({ items: [...cat.items, ...folk.items].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)) })), ({ items }) => items.length > 0 && html`<section class="block">${secHead(t('home.community'), '#/kham-pha?tab=cong-dong', t('list.viewAll'))}<div class="talk-strip">${items.map(talkCard)}</div></section>`],
  shops: [() => listStores({ limit: 8 }), (stores) => stores.length > 0 && html`<section class="block">${secHead(t('home.shops'), '#/cua-hang', t('list.viewAll'))}<div class="shop-strip">${stores.map(shopCard)}</div></section>`],
  news: [() => searchListings({ category: 'tin-tuc-luat', pageSize: 3 }), ({ items }) => items.length > 0 && html`<section class="block">${secHead(getCategory('tin-tuc-luat').name, '#/danh-muc/tin-tuc-luat', t('list.viewAll'))}<div class="row-list">${items.map(listingRow)}</div></section>`],
};
const flying = {};
const loadLater = (name) => (flying[name] ??= LATER[name][0]().finally(() => { delete flying[name]; }));
const startLater = () => Object.fromEntries(Object.keys(LATER).map((name) => { const asked = loadLater(name); asked.catch(() => {}); return [name, asked]; }));
const mountLater = (root, ready = {}) => Object.entries(LATER).forEach(([name, [, view]]) => { const box = root.querySelector(`[data-later=${name}]`); (ready[name] ?? loadLater(name)).then((data) => fillLater(box, view(data)), () => {}); });

const HOME_SEARCHES = 4;
const searchBlock = (all) => all.length > 0 && html`<section class="block" data-searches>${secHead(t('saved.title'), '#/tim-kiem-da-luu', t('list.viewAll'))}<div class="search-strip">${all.map((s) => html`<a class="card" href="${openHash(s.hash)}">${searchText(searchName(s.hash))}<i class="badge" data-new hidden></i></a>`)}</div></section>`;

/* Thẻ tin đồng bộ rực rỡ: ảnh 4:3 (nhãn trạng thái + tim), tựa 2 dòng, tối đa 2 nhãn phụ thật, giá đỏ rực, avatar người bán nhỏ + khu vực/thời gian. */
const stateOf = (l) => { const labels = availabilityOf(l); return l.available && isOverdue(l) ? t('job.overdue') : labels ? labels[l.available ? 0 : 1] : ''; };
const cardTag = (l) => {
  if (!l.available) return html`<span class="pill is-off">${stateOf(l)}</span>`;
  if (l.store?.isOpen) return html`<span class="pill is-live">${t('store.isOpen')}</span>`;
  const wanted = photoTag(l);
  if (wanted) return wanted;
  if (isOverdue(l)) return html`<span class="pill is-off">${t('job.overdue')}</span>`;
  const st = stateOf(l);
  if (st) return html`<span class="pill is-ok">${st}</span>`;
  const cat = getCategory(l.category)?.name;
  return cat ? html`<span class="pill is-cat">${cat}</span>` : '';
};
const cardChips = (l) => {
  const a = l.attributes ?? {};
  const first = term(a.roomType || a.jobType || a.condition || a.dishType || a.serviceType || '') || getCategory(l.category)?.name || '';
  const second = a.board && a.board !== 'Không bao' ? term(a.board) : a.size ? `${a.size} m²` : l.area ? shortAreaName(l.area) : '';
  const items = [first, second].filter((x, i, arr) => x && arr.indexOf(x) === i).slice(0, 2);
  return items.length > 0 && html`<div class="cvm-card-tags">${items.map((txt, i) => html`<span class="cvm-tag ${i ? 'is-alt' : ''}">${txt}</span>`)}</div>`;
};
const promoDuo = () => {
  const showNear = hasFeature('quanhDay') && !isDemo;
  return html`<div class="cvm-promo-duo">
    <a class="cvm-promo is-food" href="#/kham-pha?tab=mua-ban&open=1">
      <div><span class="cvm-promo-badge">LIVE</span><b>${t('filter.open')}</b><small>${t('tile.food')} · ${t('home.shops')}</small></div>
      ${ico3d('shop-3d')}
    </a>
    <a class="cvm-promo is-community" href="${showNear ? '#/quanh-day' : '#/kham-pha?tab=cong-dong'}">
      <div><span class="cvm-promo-badge">${showNear ? 'LIVE' : 'HOT'}</span><b ${showNear ? 'data-near-go' : ''}>${t(showNear ? 'hm.near' : 'nav.explore')}</b><small>${t(showNear ? 'vm.title' : 'feed.quickAsk')}</small></div>
      ${ico3d('chat-3d')}
    </a>
  </div>`;
};
const photoCard = (l) => {
  const who = l.sellerName || l.store?.name || '';
  return html`<article class="photo-card">${photo(l.images[0], '', { emoji: getCategory(l.category).icon })}${cardTag(l)}${favoriteButton(l)}<div><h3><a class="stretched" href="#/tin/${l.id}">${l.title}</a></h3>${cardChips(l)}${priceText(l)}<p class="cvm-card-meta">${who && avatar(who, 'is-mini', l.store?.logo)}<span>${[l.area && shortAreaName(l.area), l.publishedAt && timeAgo(l.publishedAt)].filter(Boolean).join(' · ')}</span>${l.store?.isVerified && html`<span class="verified" title="${t('store.verified')}">${icon('badge-check')}</span>`}</p></div></article>`;
};

const spotCard = (l) => html`<article class="spot">${photo(l.images[0], '', { emoji: getCategory(l.category).icon, eager: true })}<div><span class="spot-tag">${t('home.featured')}</span><h3><a class="stretched" href="#/tin/${l.id}">${l.title}</a></h3>${priceText(l)}<p>${l.store && l.store.isOpen !== null ? html`<span class="${l.store.isOpen ? 'is-open' : 'is-closed'}">${t(l.store.isOpen ? 'store.isOpen' : 'store.isClosed')}</span>` : [l.area && shortAreaName(l.area), stateOf(l)].filter(Boolean).join(' · ')}</p></div></article>`;
const dots = (n) => html`<span class="dots" aria-hidden="true">${Array.from({ length: n }, () => html`<i></i>`)}</span>`;
const spots = (items) => html`<section class="spots" aria-roledescription="carousel" aria-label="${t('home.featured')}"><div class="spot-track" tabindex="0" role="group" aria-label="${t('home.featured')}">${items.map((l) => spotCard(l))}</div>
  ${items.length > 1 && html`<div class="spot-nav"><button type="button" class="icon-btn" data-spot="-1" aria-label="${t('banner.prev')}">${icon('chevron-left')}</button>${dots(items.length)}<button type="button" class="icon-btn" data-spot="1" aria-label="${t('banner.next')}">${icon('chevron-right')}</button></div>`}</section>`;
function mountSpots(root, signal) {
  const box = root.querySelector('.spots');
  const marks = box ? [...box.querySelectorAll('.dots i')] : [];
  if (!marks.length) return;
  const view = dragTrack(box.querySelector('.spot-track'), (i) => marks.forEach((m, n) => m.classList.toggle('is-on', n === i)), signal);
  if (marks.length > 2) view.go(1, false);
  view.tell();
  box.addEventListener('click', (e) => { const b = e.target.closest('[data-spot]'); if (b) view.go((view.index() + Number(b.dataset.spot) + marks.length) % marks.length); });
}

/* Chợ chưa có tin nào: hỏi nhu cầu và dẫn sang các mục tiện ích có sẵn dữ liệu thật. */
const NEEDS = [['tim-tro', 'tile.rooms'], ['viec-lam', 'tile.jobs'], ['am-thuc', 'tile.food'], ['thanh-ly', 'tile.used'], ['gui-do', 'tile.send']];
const READY = [['#/ban-do', 'open.map', photosOf('vong-xoay-ba-ngon-den')[0]], ['#/xe-buyt', 'open.bus', civicPhoto('gt-barra')], ['#/dia-diem', 'open.sights', photosOf('tan-tich-thanh-phaolo')[0]], ['#/co-quan', 'open.offices', civicPhoto('co-dich-vu-tong-hop')]];
async function openSoon() {
  const told = await toldSearches();
  const canTell = told || (!isDemo && !getUser());
  const need = ([slug, label]) => { const hash = `#/danh-muc/${slug}`; const inner = html`${icon(told?.has(hash) ? 'check' : canTell ? 'bell' : categoryIcon(slug))}${t(label)}`;
    return canTell && !told?.has(hash) ? html`<button class="chip" data-action="watch" data-id="${hash}">${inner}</button>` : html`<a class="chip ${told?.has(hash) ? 'is-on' : ''}" href="${told?.has(hash) ? '#/tim-kiem-da-luu' : hash}">${inner}</a>`; };
  return html`<section class="block open-need"><h2>${t('open.title')}</h2><p>${t(canTell ? 'open.text' : 'open.textPlain')}</p><div class="chips chips-wrap">${NEEDS.map(need)}</div></section>
    <section class="block open-ready">${secHead(t('open.ready'), '#/song-o-macao', t('list.viewAll'))}<div class="photo-grid">${READY.map(([href, key, pic]) => html`<article class="photo-card">${photo(pic.small, '')}<div><h3><a class="stretched" href="${href}">${t(key)}</a></h3><p>${t(`${key}Text`)}</p></div></article>`)}</div>
      <p class="photo-by">${t('open.photoBy')} ${READY.map(([, , p], i) => html`${i ? ' · ' : ''}${p.by}, <a href="${p.page}" target="_blank" rel="noopener">${p.license}</a>`)}</p></section>`;
}

const grid = (items) => html`<div class="photo-grid">${items.map(photoCard)}</div>`;

/* Thanh lọc ngang ngay trên lưới tin: Mới nhất, Phòng trọ, Việc làm, Đồ ăn, Đang cần. */
const LATEST_TABS = [
  ['', 'home.tab.new'],
  ['tim-tro', 'tile.rooms'],
  ['viec-lam', 'tile.jobs'],
  ['am-thuc', 'tile.food'],
  ['can', 'home.tab.need'],
];
const readLatest = {
  'tim-tro': (area) => searchListings({ area, category: 'tim-tro', pageSize: LATEST }).then((x) => x.items),
  'viec-lam': (area) => searchListings({ area, category: 'viec-lam', pageSize: LATEST }).then((x) => x.items),
  'am-thuc': (area) => searchListings({ area, category: 'am-thuc', pageSize: LATEST }).then((x) => x.items),
  can: (area) => searchListings({ area, can: true, pageSize: LATEST }).then((x) => x.items),
};
function mountLatest(root) {
  const box = root.querySelector('[data-latest]');
  const tabs = root.querySelector('[data-latest-tabs]');
  if (!box || !tabs) return;
  const first = box.innerHTML;
  tabs.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-tab]');
    if (!b || b.getAttribute('aria-pressed') === 'true') return;
    tabs.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const id = b.dataset.tab;
    if (!id) { box.innerHTML = first; return; }
    box.setAttribute('aria-busy', 'true');
    let view;
    try {
      const items = (await readLatest[id](getArea())).slice(0, LATEST);
      const postHref = id === 'can' ? '#/dang-tin?can=1' : `#/dang-tin?category=${id}`;
      view = items.length ? grid(items) : emptyState({ title: t(id === 'can' ? 'home.noNeed' : 'home.noOffer'), action: html`<a class="btn btn-primary" href="${postHref}">${t('qp.go')}</a>` });
    } catch (error) { console.error(error); view = errorState(); }
    if (b.getAttribute('aria-pressed') !== 'true') return;
    box.removeAttribute('aria-busy');
    box.innerHTML = String(view);
  });
}

async function loadListings() {
  const area = getArea();
  const [featured, recent] = await Promise.all([searchListings({ featured: true, area, pageSize: FEATURED }), searchListings({ area, pageSize: LATEST })]);
  const latest = recent.items;
  if (!latest.length && !area) return openSoon();
  const fresh = featured.items.filter((l) => !latest.some((x) => x.id === l.id));
  const picked = fresh.length > 2 ? [fresh.at(-1), ...fresh.slice(0, -1)] : fresh;
  return html`${latestBlock(latest.length ? grid(latest)
    : emptyState({ title: t('home.emptyArea'), text: t('home.emptyAreaText'), action: html`<button class="btn btn-primary" data-action="area">${t('area.change')}</button>` }))}
    ${picked.length > 0 && spots(picked)}`;
}

const latestBlock = (content) => html`<section class="block latest">
  <div class="cvm-feed-bar">
    <div class="latest-tabs" role="group" aria-label="${t('home.latestNear')}" data-latest-tabs>${LATEST_TABS.map(([id, key], i) => html`<button type="button" data-tab="${id}" aria-pressed="${String(i === 0)}">${t(key)}</button>`)}</div>
    <a class="cvm-filter-link" href="#/kham-pha?tab=mua-ban">${icon('sliders-horizontal')}${t('filter.title')}</a>
  </div>
  <div data-latest>${content}</div>
</section>`;
const waiting = () => html`<section class="block latest">${secHead(t('home.latestNear'), '#/kham-pha?tab=mua-ban', t('list.viewAll'))}<div class="photo-grid" role="status" aria-busy="true" aria-label="${t('state.loading')}">${[1, 2, 3, 4].map(() => html`<div class="sk" style="height:210px"></div>`)}</div></section>`;

let opened = false;

export async function homePage() {
  const area = getArea();
  const pending = loadListings();
  pending.catch(() => {});
  let later = startLater();
  const asked = Date.now();
  const listings = opened ? await pending : null;
  const searches = savedSearches().slice(0, HOME_SEARCHES);
  return {
    title: CONFIG.appName, nav: 'home',
    body: html`<div class="market is-full">${installBar()}
      <div class="cvm-hero">
        <header class="cvm-home-head">
          <div class="cvm-home-brand">
            <a class="cvm-brand-link" href="#/"><img src="assets/brand/icon-192.png" alt="" width="32" height="32"><b>Chợ Việt Macao</b></a>
            <button type="button" class="cvm-area-pill" data-action="area" aria-label="${t('area.current', { area: area ? shortAreaName(area) : t('area.all') })}">${icon('map-pin')}<span>${area ? shortAreaName(area) : t('area.macao')}</span>${icon('chevron-down')}</button>
          </div>
          <h1 class="sr-only">Chợ Việt Macao</h1>
          <div class="page-head-actions">${chatButton()}${bellButton()}</div>
        </header>
        <div class="cvm-search-row">
          ${searchBar({ area: { id: area, label: t('area.current', { area: area ? shortAreaName(area) : t('area.all') }) } })}
          ${hasFeature('dangNhanh') && html`<a class="cvm-ai-shot" href="#/dang-nhanh" aria-label="${t('post.aiBannerTitle')}" title="${t('post.aiBannerTitle')}">${icon('camera')}</a>`}
        </div>
        <div class="cvm-live-strip">${todayChips()}<a class="cvm-bus-chip" href="#/xe-buyt">${icon('bus')}${t('live.bus')}</a></div>
      </div>
      ${urgentLine()}
      ${weatherAlert()}
      ${paperNotice()}
      <div data-asks></div>
      ${catCard()}
      ${promoDuo()}
      ${laterBox('boosted')}
      <div data-listings>${listings ?? waiting()}</div>
      ${quickPost()}
      ${searchBlock(searches)}
      ${laterBox('seen')}
      ${laterBox('talks')}
      ${laterBox('shops')}
      <section class="block">${secHead(t('home.explore'), '#/song-o-macao', t('list.viewAll'))}${dayBanner()}</section>
      ${laterBox('news')}
      ${sampleNotice()}
      <footer class="home-foot"><p>${icon('heart')}${t('home.thanks')}</p><p>© ${new Date().getFullYear()} <b>Chợ Việt Macao</b> · <a href="${PRIVACY_URL}">${t('privacy.title')}</a></p>
        <p class="photo-by">${t('dc.photoBy')} ${bannerCredits().map((p, i) => html`${i ? ' · ' : ''}${p.by}, <a href="${p.page}" target="_blank" rel="noopener">${p.license}</a>`)}</p></footer></div>`,
    mount(root, signal) {
      mountDayBanner(root, signal);
      botAsks().then((note) => { const box = root.querySelector('[data-asks]'); if (note && box) box.innerHTML = String(note); });
      mountTodayLine(root);
      mountSpots(root, signal);
      mountLatest(root);
      fillCounts(root);
      if (hasFeature('quanhDay') && !isDemo) fillNear(root);
      mountLater(root, Date.now() - asked < 60000 ? later : {});
      later = {};
      if (searches.length) fillNew(root.querySelector('[data-searches]'), searches, countNew);
      if (listings) return;
      const box = root.querySelector('[data-listings]');
      const fill = (content) => { if (box.isConnected) { box.innerHTML = String(content); mountSpots(root, signal); mountLatest(root); } };
      pending.then((content) => { opened = true; fill(content); }, (error) => { console.error(error); fill(errorState()); });
    },
  };
}
