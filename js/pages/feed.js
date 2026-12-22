// Khám phá (#/kham-pha): dòng tin cộng đồng xen tin rao vặt. Tab, từ khóa và bộ lọc nằm trên URL.
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { areaName } from '../core/config.js';
import { clockIn } from '../core/format.js';
import { nextOpening } from '../core/hours.js';
import { buildHash, parseHash } from '../core/router.js';
import { getCategory } from '../data/categories.js';
import { listCategories, listStores, searchListings } from '../services/marketplace.js';
import { listFeed, questionToAnswer } from '../services/social.js';
import { getUser } from '../services/session.js';
import { getArea } from '../ui/actions.js';
import { logo, menuButton, searchBar, emptyState, avatar } from '../ui/components.js';
import { feedList, saleTile } from '../ui/social.js';
import { toSearch, filterSheet, filterButton, activeFilters, mountSearch } from './browse.js';

const PATH = '/kham-pha';
const TABS = [['danh-cho-ban', 'for-you', 'Dành cho bạn'], ['moi-nhat', 'latest', 'Mới nhất'], ['cong-dong', 'community', 'Cộng đồng'], ['mua-ban', 'market', 'Mua bán']];
const MARKET_KEYS = ['open', 'available', 'map', 'min', 'max', 'category', 'sort'];

// Liên kết cũ có bộ lọc tin (ví dụ ?open=1) vẫn mở đúng tab Mua bán.
const currentTab = (query) => TABS.find((t) => t[0] === query.tab) ?? (MARKET_KEYS.some((k) => query[k]) ? TABS[3] : TABS[0]);

const FILTER_LABELS = { open: 'Đang mở cửa', available: 'Còn hàng', map: 'Có bản đồ' };
function filterChips(tab, category, query) {
  const area = getArea();
  const market = tab === 'market';
  const on = market ? Object.keys(FILTER_LABELS).filter((k) => query[k]) : [];
  const showArea = area && tab !== 'community';
  if (!on.length && !showArea) return '';
  return html`<div class="chips active-chips" aria-label="Bộ lọc đang bật">
    ${showArea && html`<button class="chip" data-action="area">${icon('map-pin')}Tin ở ${areaName(area)}</button>`}
    ${on.map((k) => html`<a class="chip" data-replace href="${buildHash(PATH, { ...query, tab: 'mua-ban', [k]: '', page: '' })}" aria-label="Bỏ lọc ${FILTER_LABELS[k]}">${k === 'available' ? category?.availability?.[0] ?? FILTER_LABELS[k] : FILTER_LABELS[k]}${icon('x')}</a>`)}</div>`;
}

function emptyFeed(tab, query) {
  if (query.q) return emptyState({ title: 'Không tìm thấy bài phù hợp', text: `Không có kết quả cho “${query.q}” trong mục này.`, action: html`<a class="btn btn-primary" data-replace href="${buildHash(PATH, { tab: query.tab })}">Xóa tìm kiếm</a>` });
  if (tab === 'market') return emptyState({ title: 'Không có tin phù hợp', text: 'Thử bớt bộ lọc hoặc chọn danh mục khác.', action: html`<a class="btn btn-primary" data-replace href="#/kham-pha?tab=mua-ban">Xóa bộ lọc</a>` });
  return emptyState({ iconName: 'message-circle', title: 'Chưa có bài viết', text: 'Hãy là người mở đầu câu chuyện.', action: html`<a class="btn btn-primary" href="#/viet-bai">Viết bài</a>` });
}

async function results(query) {
  const [, tab] = currentTab(query);
  const market = tab === 'market';
  const category = market ? getCategory(query.category) : null;
  const listing = market ? toSearch(category, query) : { area: getArea() };
  const { items, total, hasMore } = await listFeed({ tab, q: query.q, page: query.page, pageSize: market ? 12 : 8, listing });
  if (!total) return emptyFeed(tab, query);
  return html`${(query.q || market) && html`<p class="result-count" role="status">${total} ${market ? 'tin' : 'kết quả'}</p>`}
    ${market ? html`<div class="tile-grid is-market">${items.map(saleTile)}</div>` : feedList(items)}
    ${hasMore ? html`<a class="btn btn-quiet btn-block feed-more" data-replace href="${buildHash(PATH, { ...query, page: (Number(query.page) || 1) + 1 })}">Tải thêm</a>`
      : html`<p class="feed-end">Bạn đã xem hết. <a href="${market ? '#/dang-tin' : '#/viet-bai'}">${market ? 'Đăng tin của bạn' : 'Kể chuyện của bạn'}</a></p>`}`;
}

const composer = (user) => html`<section class="composer" aria-label="Tạo bài">
  <a class="composer-open" href="#/viet-bai">${user ? avatar(user.displayName) : html`<span class="person-avatar">${icon('user')}</span>`}<span>Viết gì đó…</span></a>
  <a class="composer-sell" href="#/dang-tin">${icon('tag')}Đăng bán</a></section>`;

const clocks = () => html`Macao <b>${clockIn('Asia/Macau')}</b><span>Việt Nam <b>${clockIn('Asia/Ho_Chi_Minh')}</b></span>`;

const WHEN = ['hôm nay', 'ngày mai'];
/** "Macao lúc này": mọi con số đều đếm từ dữ liệu đang có, không có thì không hiện. */
async function nowRail() {
  const area = getArea();
  const [question, stores, nearby] = await Promise.all([questionToAnswer(), listStores(), area ? searchListings({ area }) : null]);
  const open = stores.filter((s) => s.isOpen);
  const next = stores.map((s) => ({ s, at: nextOpening(s.openingHours) })).filter((x) => x.at).sort((a, b) => a.at.inDays - b.at.inDays || a.at.time.localeCompare(b.at.time))[0];
  return html`<section class="now" aria-labelledby="nowTitle"><h2 id="nowTitle">Macao lúc này</h2>
    <div class="now-track">
      ${question && html`<a class="now-card is-ask" href="#/bai/${question.id}?viet=1"><small>${question.commentCount ? `Mới có ${question.commentCount} câu trả lời` : 'Chưa ai trả lời'}</small><b>${question.content}</b></a>`}
      ${open.length ? html`<a class="now-card" href="#/kham-pha?tab=mua-ban&open=1"><small>${open.length} cửa hàng đang mở</small><b>${open.map((s) => s.name).join(', ')}</b></a>`
        : next && html`<a class="now-card" href="#/cua-hang/${next.s.id}"><small>Các cửa hàng đã đóng</small><b>${next.s.name} mở lại lúc ${next.at.time} ${WHEN[next.at.inDays] ?? `sau ${next.at.inDays} ngày`}</b></a>`}
      ${area ? html`<a class="now-card" href="#/kham-pha?tab=mua-ban"><small>Mua bán quanh bạn</small><b>${nearby.total ? `${nearby.total} tin ở ${areaName(area)}` : `Chưa có tin ở ${areaName(area)}`}</b></a>`
        : html`<button class="now-card" data-action="area"><small>Mua bán quanh bạn</small><b>Chọn khu bạn ở để chỉ xem tin gần đó</b></button>`}
    </div></section>`;
}

const categoryRail = (categories, current, query) => {
  // Đổi danh mục thì bỏ các bộ lọc riêng của danh mục cũ.
  const { q, searching, open, map, available } = query;
  const link = (c) => buildHash(PATH, { tab: 'mua-ban', q, searching, open, map, available: c?.availability === null ? '' : available, category: c?.slug });
  return html`<div class="market-bar">${filterButton(activeFilters(current, query, true))}
    <nav class="chips chips-scroll" aria-label="Danh mục">
      <a class="chip" data-replace href="${link(null)}" ${current ? '' : html`aria-current="true"`}>Tất cả</a>
      ${categories.map((c) => html`<a class="chip" data-replace data-category="${c.slug}" href="${link(c)}" ${c === current ? html`aria-current="true"` : ''}><span aria-hidden="true">${c.icon}</span>${c.name}</a>`)}</nav></div>`;
};

export async function feedPage(_, query) {
  const [slug, tab] = currentTab(query);
  const market = tab === 'market';
  const category = market ? getCategory(query.category) : null;
  const searching = query.searching || query.q;
  return {
    title: 'Khám phá', nav: 'explore',
    body: html`
      <div class="explore-top"><header class="topbar">${logo()}
        <div class="explore-title"><h1>Khám phá</h1><p data-clocks>${clocks()}</p></div>
        <div class="topbar-actions"><button class="icon-btn" data-toggle-search aria-label="${searching ? 'Đóng tìm kiếm' : 'Tìm bài viết và tin'}">${icon(searching ? 'x' : 'search')}</button>${menuButton()}</div></header>
        ${searching ? searchBar({ value: query.q, placeholder: 'Tìm bài viết, tin rao vặt...', autofocus: true }) : composer(getUser())}</div>
      <nav class="feed-tabs" aria-label="Loại nội dung">${TABS.map(([s, , label]) => html`<a data-replace href="${buildHash(PATH, { tab: s, q: query.q, searching: query.searching })}" ${s === slug ? html`aria-current="true"` : ''}><span>${label}</span></a>`)}</nav>
      <p class="demo-line">Bản demo: dữ liệu mẫu, tương tác chỉ lưu trên máy này.</p>
      ${tab === 'for-you' && !searching && await nowRail()}
      ${market && categoryRail(await listCategories(), category, query)}
      ${filterChips(tab, category, query)}
      <div data-results>${await results(query)}</div>`,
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
