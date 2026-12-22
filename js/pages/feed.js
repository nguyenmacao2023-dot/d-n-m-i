// Khám phá (#/kham-pha): dòng tin cộng đồng xen tin rao vặt. Tab, từ khóa và bộ lọc nằm trên URL.
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { areaName } from '../core/config.js';
import { buildHash, parseHash, replaceRoute, refresh } from '../core/router.js';
import { getCategory } from '../data/categories.js';
import { listCategories } from '../services/marketplace.js';
import { listFeed } from '../services/social.js';
import { getUser } from '../services/session.js';
import { getArea } from '../ui/actions.js';
import { menuButton, searchBar, emptyState, avatar } from '../ui/components.js';
import { postCard } from '../ui/social.js';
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
  const category = tab === 'market' ? getCategory(query.category) : null;
  const listing = tab === 'market' ? toSearch(category, query) : { area: getArea() };
  const { items, total, hasMore } = await listFeed({ tab, q: query.q, page: query.page, listing });
  if (!total) return emptyFeed(tab, query);
  return html`${(query.q || tab === 'market') && html`<p class="result-count" role="status">${total} kết quả</p>`}
    <div class="feed">${items.map((p) => postCard(p))}</div>
    ${hasMore ? html`<a class="btn btn-quiet btn-block" data-replace href="${buildHash(PATH, { ...query, page: (Number(query.page) || 1) + 1 })}">Tải thêm</a>` : html`<p class="feed-end">Bạn đã xem hết</p>`}`;
}

const composer = (user) => html`<section class="composer card" aria-label="Tạo bài">
  <a class="composer-open" href="#/viet-bai">${user ? avatar(user.displayName) : html`<span class="person-avatar">${icon('user')}</span>`}<span>Bạn muốn chia sẻ gì?</span></a>
  <div><a href="#/viet-bai">${icon('pencil')}Bài cộng đồng</a><a href="#/dang-tin">${icon('tag')}Tin rao vặt</a></div></section>`;

export async function feedPage(_, query) {
  const [slug, tab] = currentTab(query);
  const market = tab === 'market';
  const category = market ? getCategory(query.category) : null;
  const searching = query.searching || query.q;
  return {
    title: 'Khám phá', nav: 'explore',
    body: html`
      <header class="topbar"><h1 class="topbar-title start">Khám phá</h1><div class="topbar-actions">
        <button class="icon-btn" data-toggle-search aria-label="${searching ? 'Đóng tìm kiếm' : 'Tìm bài viết và tin'}">${icon(searching ? 'x' : 'search')}</button>${menuButton()}</div></header>
      ${searching && searchBar({ value: query.q, placeholder: 'Tìm bài viết, tin rao vặt...', autofocus: true })}
      <nav class="feed-tabs" aria-label="Loại nội dung">${TABS.map(([s, , label]) => html`<a data-replace href="${buildHash(PATH, { tab: s, q: query.q, searching: query.searching })}" ${s === slug ? html`aria-current="true"` : ''}>${label}</a>`)}</nav>
      ${!searching && !market && html`${composer(getUser())}<p class="demo-line">Bản demo: bài viết và tương tác chỉ lưu trên máy này.</p>`}
      ${market && html`<div class="toolbar"><select data-category aria-label="Danh mục"><option value="">Tất cả danh mục</option>${(await listCategories()).map((c) => html`<option value="${c.slug}" ${c === category ? 'selected' : ''}>${c.name}</option>`)}</select>${filterButton(activeFilters(category, query, true))}</div>`}
      ${filterChips(tab, category, query)}
      <div data-results>${await results(query)}</div>`,
    mount(root) {
      mountSearch(root, PATH, results);
      root.querySelector('[data-open-filters]')?.addEventListener('click', () => filterSheet(category, PATH, { ...parseHash().query, tab: 'mua-ban' }));
      // Đổi danh mục thì bỏ các bộ lọc riêng của danh mục cũ.
      root.querySelector('[data-category]')?.addEventListener('change', (e) => {
        const { q, open, map, available, searching: s } = parseHash().query;
        const keep = getCategory(e.target.value)?.availability === null ? '' : available;
        replaceRoute(buildHash(PATH, { tab: 'mua-ban', q, searching: s, open, map, available: keep, category: e.target.value }));
        refresh();
      });
    },
  };
}
