// Khám phá (#/kham-pha): dòng tin cộng đồng xen tin rao vặt. Tab, từ khóa và bộ lọc nằm trên URL.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { areaName, isDemo } from '../core/config.js';
import { readPrice } from '../core/amount.js';
import { clockIn } from '../core/format.js';
import { nextOpening } from '../core/hours.js';
import { buildHash, parseHash, pageNumber } from '../core/router.js';
import { getCategory } from '../data/categories.js';
import { listCategories, listStores, searchListings } from '../services/marketplace.js';
import { listFeed, questionToAnswer } from '../services/social.js';
import { getUser } from '../services/session.js';
import { getArea } from '../ui/actions.js';
import { logo, menuButton, bellButton, searchBar, emptyState, avatar, firstListing } from '../ui/components.js';
import { feedList, saleTile } from '../ui/social.js';
import { toSearch, filterSheet, filterButton, activeFilters, mountSearch } from './browse.js';

const PATH = '/kham-pha';
const TABS = [['danh-cho-ban', 'for-you', t('feed.forYou')], ['moi-nhat', 'latest', t('feed.latest')], ['cong-dong', 'community', t('feed.community')], ['mua-ban', 'market', t('feed.market')]];
const MARKET_KEYS = ['open', 'available', 'map', 'min', 'max', 'category', 'sort'];

// Liên kết cũ có bộ lọc tin (ví dụ ?open=1) vẫn mở đúng tab Mua bán.
const currentTab = (query) => TABS.find((t) => t[0] === query.tab) ?? (MARKET_KEYS.some((k) => query[k]) ? TABS[3] : TABS[0]);

const FILTER_LABELS = { open: t('filter.open'), available: t('filter.available'), map: t('filter.map') };
function filterChips(tab, category, query) {
  const area = getArea();
  const market = tab === 'market';
  const on = market ? Object.keys(FILTER_LABELS).filter((k) => query[k]) : [];
  const showArea = area && tab !== 'community';
  const [min, max] = market ? [readPrice(query.min).text, readPrice(query.max).text] : [];
  const price = (min || max) && `${min && max ? `${min} – ${max}` : min ? `≥ ${min}` : `≤ ${max}`} ${query.currency ?? 'MOP'}`;
  if (!on.length && !showArea && !price) return '';
  return html`<div class="chips active-chips" aria-label="${t('filter.active')}">
    ${showArea && html`<button class="chip" data-action="area">${icon('map-pin')}${t('filter.inArea', { area: areaName(area) })}</button>`}
    ${on.map((k) => html`<a class="chip" data-replace href="${buildHash(PATH, { ...query, tab: 'mua-ban', [k]: '', page: '' })}" aria-label="${t('filter.remove', { name: FILTER_LABELS[k] })}">${k === 'available' ? category?.availability?.[0] ?? FILTER_LABELS[k] : FILTER_LABELS[k]}${icon('x')}</a>`)}
    ${price && html`<a class="chip" data-replace href="${buildHash(PATH, { ...query, tab: 'mua-ban', min: '', max: '', currency: '', page: '' })}" aria-label="${t('filter.remove', { name: price })}">${price}${icon('x')}</a>`}</div>`;
}

function emptyFeed(tab, query) {
  if (query.q) return emptyState({ title: t('feed.noMatch'), text: t('feed.noMatchText', { q: query.q }), action: html`<a class="btn btn-primary" data-replace href="${buildHash(PATH, { tab: query.tab })}">${t('search.clear')}</a>` });
  if (tab === 'market' && !activeFilters(null, query) && !query.category && !getArea()) return firstListing();
  if (tab === 'market') return emptyState({ title: t('filter.noMatch'), text: t('filter.tryOther'), action: html`<a class="btn btn-primary" data-replace href="#/kham-pha?tab=mua-ban">${t('filter.clear')}</a>` });
  return emptyState({ iconName: 'message-circle', title: t('feed.empty'), text: t('feed.emptyText'), action: html`<a class="btn btn-primary" href="#/viet-bai">${t('post.write')}</a>` });
}

async function results(query) {
  const [, tab] = currentTab(query);
  const market = tab === 'market';
  const category = market ? getCategory(query.category) : null;
  const listing = market ? toSearch(category, query) : { area: getArea() };
  const { items, total, hasMore } = await listFeed({ tab, q: query.q, page: query.page, pageSize: market ? 12 : 8, listing });
  if (!total) return emptyFeed(tab, query);
  return html`${(query.q || market) && html`<p class="result-count" role="status">${t(market ? 'list.count' : 'list.results', { n: total })}</p>`}
    ${market ? html`<div class="tile-grid is-market">${items.map(saleTile)}</div>` : feedList(items)}
    ${hasMore ? html`<a class="btn btn-quiet btn-block feed-more" data-replace href="${buildHash(PATH, { ...query, page: pageNumber(query.page) + 1 })}">${t('list.more')}</a>`
      : html`<p class="feed-end">${t('feed.end')} <a href="${market ? '#/dang-tin' : '#/viet-bai'}">${market ? t('feed.endMarket') : t('feed.endStory')}</a></p>`}`;
}

const composer = (user) => html`<section class="composer" aria-label="${t('feed.compose')}">
  <a class="composer-open" href="#/viet-bai">${user ? avatar(user.displayName, '', user.avatar) : html`<span class="person-avatar">${icon('user')}</span>`}<span>${t('feed.composePrompt')}</span></a>
  <a class="composer-sell" href="#/dang-tin">${icon('tag')}${t('feed.sell')}</a></section>`;

const clocks = () => html`${t('area.macao')} <b>${clockIn('Asia/Macau')}</b><span>${t('country.vietnam')} <b>${clockIn('Asia/Ho_Chi_Minh')}</b></span>`;

/** "${t('now.title')}": mọi con số đều đếm từ dữ liệu đang có, không có thì không hiện. */
async function nowRail() {
  const area = getArea();
  const [question, stores, nearby] = await Promise.all([questionToAnswer(), listStores(), area ? searchListings({ area }) : null]);
  const open = stores.filter((s) => s.isOpen);
  const next = stores.map((s) => ({ s, at: nextOpening(s.openingHours) })).filter((x) => x.at).sort((a, b) => a.at.inDays - b.at.inDays || a.at.time.localeCompare(b.at.time))[0];
  return html`<section class="now" aria-labelledby="nowTitle"><h2 id="nowTitle">${t('now.title')}</h2>
    <div class="now-track">
      ${question && html`<a class="now-card is-ask" href="#/bai/${question.id}?viet=1"><small>${question.commentCount ? t('now.fewAnswers', { n: question.commentCount }) : t('now.noAnswers')}</small><b>${question.content}</b></a>`}
      ${open.length ? html`<a class="now-card" href="#/kham-pha?tab=mua-ban&open=1"><small>${t('now.openCount', { n: open.length })}</small><b>${open.map((s) => s.name).join(', ')}</b></a>`
        : next && html`<a class="now-card" href="#/cua-hang/${next.s.id}"><small>${t('now.allClosed')}</small><b>${t(['now.reopens', 'now.reopensTomorrow'][next.at.inDays] ?? 'now.reopensLater', { name: next.s.name, time: next.at.time, n: next.at.inDays })}</b></a>`}
      ${area ? html`<a class="now-card" href="#/kham-pha?tab=mua-ban"><small>${t('now.nearby')}</small><b>${nearby.total ? t('list.countIn', { n: nearby.total, area: areaName(area) }) : t('now.noneNearby', { area: areaName(area) })}</b></a>`
        : html`<button class="now-card" data-action="area"><small>${t('now.nearby')}</small><b>${t('now.pickArea')}</b></button>`}
    </div></section>`;
}

const categoryRail = (categories, current, query) => {
  // Đổi danh mục thì bỏ các bộ lọc riêng của danh mục cũ.
  const { q, searching, open, map, available } = query;
  const link = (c) => buildHash(PATH, { tab: 'mua-ban', q, searching, open, map, available: c?.availability === null ? '' : available, category: c?.slug });
  return html`<div class="market-bar">${filterButton(activeFilters(current, query, true))}
    <nav class="chips chips-scroll" aria-label="${t('category.label')}">
      <a class="chip" data-replace href="${link(null)}" ${current ? '' : html`aria-current="true"`}>${t('filter.all')}</a>
      ${categories.map((c) => html`<a class="chip" data-replace data-category="${c.slug}" href="${link(c)}" ${c === current ? html`aria-current="true"` : ''}><span aria-hidden="true">${c.icon}</span>${c.name}</a>`)}</nav></div>`;
};

export async function feedPage(_, query) {
  const [slug, tab] = currentTab(query);
  const market = tab === 'market';
  const category = market ? getCategory(query.category) : null;
  const searching = query.searching || query.q;
  const [rail, list] = await Promise.all([tab === 'for-you' && !searching && nowRail(), results(query)]);
  return {
    title: t('nav.explore'), nav: 'explore',
    body: html`
      <div class="explore-top"><header class="topbar">${logo()}
        <div class="explore-title"><h1>${t('nav.explore')}</h1><p data-clocks>${clocks()}</p></div>
        <div class="topbar-actions"><button class="icon-btn" data-toggle-search aria-label="${searching ? t('search.close') : t('search.postsAndListings')}">${icon(searching ? 'x' : 'search')}</button>${bellButton()}${menuButton()}</div></header>
        ${searching ? searchBar({ value: query.q, placeholder: t('search.postsPlaceholder'), autofocus: true }) : composer(getUser())}</div>
      <nav class="feed-tabs" aria-label="${t('feed.kinds')}">${TABS.map(([s, , label]) => html`<a data-replace href="${buildHash(PATH, { tab: s, q: query.q, searching: query.searching })}" ${s === slug ? html`aria-current="true"` : ''}><span>${label}</span></a>`)}</nav>
      ${isDemo ? html`<p class="demo-line">${t('feed.demo')}</p>` : html`<div class="feed-gap"></div>`}
      ${tab === 'for-you' && !searching && rail}
      ${market && categoryRail(await listCategories(), category, query)}
      ${filterChips(tab, category, query)}
      <div data-results>${list}</div>`,
    mount(root) {
      mountSearch(root, PATH, results);
      root.querySelector('[data-open-filters]')?.addEventListener('click', () => filterSheet(category, PATH, { ...parseHash().query, tab: 'mua-ban' }));
      const active = root.querySelector('.market-bar [aria-current]');
      if (active) active.parentElement.scrollLeft = active.offsetLeft - 8;
      // Chạm lại tab đang mở hoặc đổi tab khi đã cuộn sâu: về đầu danh sách, tab vẫn ở mép trên.
      const tabs = root.querySelector('.feed-tabs');
      tabs.addEventListener('click', (e) => { if (e.target.closest('a')) window.scrollTo({ top: Math.min(window.scrollY, root.querySelector('.explore-top').offsetHeight), behavior: 'instant' }); }, true);
      const clock = root.querySelector('[data-clocks]');
      const timer = setInterval(() => { if (clock.isConnected) clock.innerHTML = String(clocks()); else clearInterval(timer); }, 15000);
    },
  };
}
