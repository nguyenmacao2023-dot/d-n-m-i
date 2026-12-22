// Trang danh mục (#/danh-muc/:slug) và Khám phá (#/kham-pha) dùng chung tìm kiếm, bộ lọc và phân trang.
// Mọi bộ lọc nằm trên URL nên quay lại, tải lại hay chia sẻ đều giữ nguyên kết quả.
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { CURRENCIES, areaName } from '../core/config.js';
import { buildHash, parseHash, replaceRoute, refresh } from '../core/router.js';
import { getCategory } from '../data/categories.js';
import { listCategories, searchListings } from '../services/marketplace.js';
import { getArea } from '../ui/actions.js';
import { openSheet, closeSheet } from '../ui/overlay.js';
import { topBar, menuButton, searchBar, chipLink, listingRow, emptyState, notFound, notice, photo } from '../ui/components.js';

const SORTS = [['', 'Mới nhất'], ['gia_tang', 'Giá thấp đến cao'], ['gia_giam', 'Giá cao đến thấp'], ['yeu_thich', 'Nhiều lượt thích']];
const FIXED = ['q', 'open', 'available', 'map', 'min', 'max', 'currency', 'sort', 'page', 'category', 'searching'];

function toSearch(category, query) {
  const attributes = {};
  category?.fields.filter((f) => f.filter).forEach((f) => { if (query[f.key]) attributes[f.key] = query[f.key]; });
  return { ...Object.fromEntries(FIXED.map((k) => [k, query[k]])), category: category?.slug, attributes, area: getArea() };
}

async function results(category, path, query) {
  const { items, total, hasMore } = await searchListings(toSearch(category, query));
  const area = getArea();
  if (!total) {
    const filtered = Object.keys(query).some((k) => !['page', 'category', 'searching', 'sort'].includes(k));
    return emptyState(filtered || area
      ? { title: 'Không có tin phù hợp', text: `Thử từ khóa khác hoặc bớt bộ lọc${area ? `. Đang xem khu vực ${areaName(area)}` : ''}.`,
          action: html`<div class="btn-row"><a class="btn btn-primary" data-replace href="${buildHash(path, path === '/kham-pha' ? { category: query.category } : {})}">Xóa bộ lọc</a>${area && html`<button class="btn btn-quiet" data-action="area">Đổi khu vực</button>`}</div>` }
      : { title: 'Danh mục chưa có tin', text: 'Bạn có thể là người đăng tin đầu tiên.', action: html`<a class="btn btn-primary" href="#/dang-tin?category=${category?.slug ?? ''}">Đăng tin</a>` });
  }
  return html`<p class="result-count" role="status">${total} tin${area && ` ở ${areaName(area)}`}</p>
    <div class="row-list">${items.map(listingRow)}</div>
    ${hasMore && html`<a class="btn btn-quiet btn-block" data-replace href="${buildHash(path, { ...query, page: (Number(query.page) || 1) + 1 })}">Tải thêm (còn ${total - items.length})</a>`}`;
}

function filterSheet(category, path, query) {
  const check = (name, label) => html`<label class="check"><input type="checkbox" name="${name}" value="1" ${query[name] ? 'checked' : ''}><span>${label}</span></label>`;
  const el = openSheet('Bộ lọc', html`<form class="form" data-filter-form>
    <fieldset class="checks"><legend>Tình trạng</legend>
      ${(!category || category.availability) && check('available', category?.availability?.[0] ?? 'Còn hàng')}${check('open', 'Đang mở cửa')}${check('map', 'Có bản đồ')}</fieldset>
    ${category?.fields.filter((f) => f.filter).map((f) => html`<label class="field"><span>${f.label}</span><select name="${f.key}"><option value="">Tất cả</option>${f.options.map((o) => html`<option ${query[f.key] === o ? 'selected' : ''}>${o}</option>`)}</select></label>`)}
    ${category?.hasPrice !== false && html`<div class="field-row three">
      <label class="field"><span>Giá từ</span><input type="number" inputmode="decimal" min="0" step="any" name="min" value="${query.min ?? ''}"></label>
      <label class="field"><span>Đến</span><input type="number" inputmode="decimal" min="0" step="any" name="max" value="${query.max ?? ''}"></label>
      <label class="field"><span>Loại tiền</span><select name="currency">${CURRENCIES.map((c) => html`<option ${(query.currency ?? 'MOP') === c ? 'selected' : ''}>${c}</option>`)}</select></label></div>`}
    <label class="field"><span>Sắp xếp</span><select name="sort">${SORTS.map(([v, l]) => html`<option value="${v}" ${(query.sort ?? '') === v ? 'selected' : ''}>${l}</option>`)}</select></label>
    <div class="btn-row"><button type="button" class="btn btn-quiet" data-clear>Xóa bộ lọc</button><button class="btn btn-primary">Xem kết quả</button></div>
  </form>`);
  const apply = (values) => { closeSheet(); replaceRoute(buildHash(path, { q: query.q, category: path === '/kham-pha' ? query.category : '', searching: query.searching, ...values })); refresh(); };
  el.querySelector('[data-clear]').addEventListener('click', () => apply({}));
  el.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.target));
    if (values.min && values.max && Number(values.min) > Number(values.max)) [values.min, values.max] = [values.max, values.min];
    if (!values.min && !values.max) delete values.currency;
    apply(values);
  });
}

function mountBrowse(root, category, path) {
  root.querySelector('[data-open-filters]')?.addEventListener('click', () => filterSheet(category, path, parseHash().query));
  const active = root.querySelector('.chips-scroll [aria-current]');
  if (active) active.parentElement.scrollLeft = active.offsetLeft - (active.parentElement.clientWidth - active.offsetWidth) / 2;
  root.querySelector('[data-sort]')?.addEventListener('change', (e) => {
    replaceRoute(buildHash(path, { ...parseHash().query, sort: e.target.value, page: '' }));
    refresh();
  });
  root.querySelector('[data-toggle-search]')?.addEventListener('click', () => {
    const { query } = parseHash();
    replaceRoute(buildHash(path, query.searching ? { ...query, searching: '', q: '' } : { ...query, searching: 1 }));
    refresh();
  });
  const input = root.querySelector('[data-search] input');
  if (!input) return;
  let timer;
  let run = 0;
  const update = async () => {
    const mine = ++run;
    const query = { ...parseHash().query, q: input.value.trim(), page: '' };
    replaceRoute(buildHash(path, query));
    const content = await results(category, path, parseHash().query);
    const box = root.querySelector('[data-results]');
    if (mine === run && box) box.innerHTML = String(content);
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(update, 250); });
  root.querySelector('[data-search]').addEventListener('submit', (e) => { e.preventDefault(); e.stopPropagation(); clearTimeout(timer); update(); input.blur(); });
}

const activeFilters = (category, q) => ['open', 'available', 'map', 'min', 'max', ...(category?.fields.filter((f) => f.filter && !f.chips).map((f) => f.key) ?? [])].filter((k) => q[k]).length;
const filterButton = (n) => html`<button class="btn btn-quiet filter-btn ${n ? 'has-filters' : ''}" data-open-filters>${icon('sliders-horizontal')}Bộ lọc${n > 0 && html`<b class="badge">${n}<span class="sr-only"> đang bật</span></b>`}</button>`;
const sortSelect = (query) => html`<select data-sort aria-label="Sắp xếp">${SORTS.map(([v, l]) => html`<option value="${v}" ${(query.sort ?? '') === v ? 'selected' : ''}>${l}</option>`)}</select>`;

export async function categoryPage({ slug }, query) {
  const category = getCategory(slug);
  if (!category) return { title: 'Không tìm thấy danh mục', nav: 'explore', body: html`${topBar({ title: 'Danh mục' })}${notFound('Không có danh mục này', 'Đường dẫn có thể đã thay đổi.')}` };
  const path = `/danh-muc/${slug}`;
  const chips = category.fields.find((f) => f.chips);
  const without = { ...query, page: '' };
  const searching = query.searching || query.q;
  return {
    title: category.name, nav: 'explore',
    body: html`
      ${topBar({ title: category.name, actions: html`<button class="icon-btn" data-toggle-search aria-label="${searching ? 'Đóng tìm kiếm' : 'Tìm trong danh mục'}">${icon(searching ? 'x' : 'search')}</button>${menuButton()}` })}
      ${searching ? searchBar({ value: query.q, placeholder: `Tìm trong ${category.name}`, autofocus: true })
        : category.banner ? html`<div class="category-banner">${photo(category.banner, '', { eager: true })}<p>${category.name}</p></div>` : ''}
      ${category.notice && notice(category.notice)}
      ${chips && html`<nav class="chips chips-scroll" aria-label="Lọc theo loại">
        ${ [chipLink('Tất cả', !query[chips.key], path, { ...without, [chips.key]: '' }), ...chips.options.map((o) => chipLink(o, query[chips.key] === o, path, { ...without, [chips.key]: o }))]}
      </nav>`}
      <div class="toolbar">${sortSelect(query)}${filterButton(activeFilters(category, query))}</div>
      <div data-results>${await results(category, path, query)}</div>`,
    mount: (root) => mountBrowse(root, category, path),
  };
}

export async function explorePage(_, query) {
  const path = '/kham-pha';
  const category = getCategory(query.category);
  const without = { ...query, page: '' };
  const toggle = (key, label) => chipLink(label, Boolean(query[key]), path, { ...without, [key]: query[key] ? '' : 1 });
  return {
    title: 'Khám phá', nav: 'explore',
    body: html`
      ${topBar({ title: 'Khám phá', actions: html`<button class="icon-btn ${getArea() ? 'is-active' : ''}" data-action="area" aria-label="Chọn khu vực">${icon('map-pin')}</button>${menuButton()}` })}
      ${searchBar({ value: query.q })}
      <div class="toolbar"><select data-category aria-label="Danh mục"><option value="">Tất cả danh mục</option>${(await listCategories()).map((c) => html`<option value="${c.slug}" ${c === category ? 'selected' : ''}>${c.name}</option>`)}</select>${filterButton(activeFilters(category, query))}</div>
      <nav class="chips chips-fit" aria-label="Lọc nhanh">${toggle('open', 'Đang mở cửa')}${(!category || category.availability) && toggle('available', category?.availability?.[0] ?? 'Còn hàng')}${toggle('map', 'Có bản đồ')}</nav>
      <div data-results>${await results(category, path, query)}</div>`,
    mount: (root) => {
      mountBrowse(root, category, path);
      // Đổi danh mục thì bỏ các bộ lọc riêng của danh mục cũ.
      root.querySelector('[data-category]').addEventListener('change', (e) => {
        const { q, open, map, ...rest } = parseHash().query;
        const available = getCategory(e.target.value)?.availability === null ? '' : rest.available;
        replaceRoute(buildHash(path, { q, open, available, map, category: e.target.value }));
        refresh();
      });
    },
  };
}
