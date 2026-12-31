// Trang danh mục (#/danh-muc/:slug). Bộ lọc và ô tìm kiếm ở đây cũng được feed.js (Khám phá) dùng lại.
// Mọi bộ lọc nằm trên URL nên quay lại, tải lại hay chia sẻ đều giữ nguyên kết quả.
import { t, term } from '../core/i18n.js';
import { html, setInvalid } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { AREAS, CURRENCIES, areaName, isDemo, paysByMonth } from '../core/config.js';
import { readPrice, amountError } from '../core/amount.js';
import { mountAmounts } from '../ui/amount-input.js';
import { buildHash, parseHash, replaceRoute, refresh, pageNumber } from '../core/router.js';
import { newVisit } from '../core/fresh.js';
import { formatDate, formatPrice, wordsOf } from '../core/format.js';
import { isDay } from '../services/rules.js';
import { CATEGORIES, getCategory, picks } from '../data/categories.js';
import { searchListings } from '../services/marketplace.js';
import { getArea } from '../ui/actions.js';
import { openSheet, closeSheet } from '../ui/overlay.js';
import { saveSearchButton, seekBox } from '../ui/mine.js';
import { toldSearches } from '../services/searches.js';
import { getUser } from '../services/session.js';
import { openedSearch } from '../core/mine.js';
import { topBar, menuButton, searchBar, chipLink, listingRow, emptyState, errorState, notFound, categoryNotes, firstListing, photo } from '../ui/components.js';

const SORTS = [['', t('sort.new')], ['gia_tang', t('sort.priceUp')], ['gia_giam', t('sort.priceDown')], ['yeu_thich', t('sort.liked')]];
const FIXED = ['q', 'open', 'available', 'map', 'min', 'max', 'currency', 'sort', 'page', 'category', 'searching', 'free', 'can'];

/** Khu vực đang xem: ?khu= trên địa chỉ (mở từ bản đồ) thắng khu vực người dùng đã chọn cho cả ứng dụng. khu=all: mọi khu vực. */
export const areaOf = (query) => (query.khu === 'all' ? '' : AREAS.some((a) => a.id === query.khu) ? query.khu : getArea());
/** Địa chỉ để mở một tìm kiếm đã lưu: tìm kiếm không ghi khu vực là tìm mọi khu, không để khu đang chọn thu hẹp. */
export function openHash(hash) {
  const { path, query } = parseHash(hash);
  return query.khu ? hash : buildHash(path, { ...query, khu: 'all' });
}

export function toSearch(category, query) {
  const attributes = {};
  category?.fields.filter((f) => f.filter).forEach((f) => { if (f.type === 'checks' ? picks(query[f.key]).length : query[f.key]) attributes[f.key] = query[f.key]; });
  return { ...Object.fromEntries(FIXED.map((k) => [k, query[k]])), category: category?.slug, attributes, area: areaOf(query) };
}

/** Việc làm: khoảng lương đang được so với lương quy về một tháng (chưa chọn "Lương tính theo"). */
const monthRange = (category, query) => paysByMonth(category?.slug) && Boolean(query.min || query.max) && !query.payPer;
const monthNote = () => html`<p class="muted small" data-pay-month>${t('filter.payMonth')}</p>`;
const FILTER_LABELS = { open: t('filter.open'), available: t('filter.available'), map: t('filter.map'), free: t('free.label'), can: t('need.wanted') };
/** Các bộ lọc đang bật: [tên, khóa trên địa chỉ, địa chỉ khi bỏ nó nếu không phải chỉ xóa khóa]. */
function filtersOn(category, path, query) {
  const [min, max] = [query.min, query.max].map((v) => { const a = readPrice(v); return a.value === null ? a.text : formatPrice(a.value); }); // viết như giá trên tin
  const price = (min || max) && `${min && max ? `${min} – ${max}` : min ? `≥ ${min}` : `≤ ${max}`} ${query.currency ?? 'MOP'}${monthRange(category, query) ? ` / ${term('tháng')}` : ''}`;
  const fields = category?.fields.filter((f) => f.filter && query[f.key]) ?? [];
  return [
    ...Object.keys(FILTER_LABELS).filter((k) => query[k]).map((k) => [k === 'available' ? category?.availability?.[0] ?? FILTER_LABELS[k] : FILTER_LABELS[k], [k]]),
    ...(price ? [[price, ['min', 'max', 'currency']]] : []),
    ...fields.flatMap((f) => (f.type === 'checks' ? picks(query[f.key]).map((v, _, all) => [term(v), [f.key], buildHash(path, { ...query, page: '', [f.key]: all.filter((o) => o !== v).join(',') })]) : [[f.type === 'date' ? (isDay(query[f.key]) ? t('filter.moveBy', { date: formatDate(query[f.key]) }) : query[f.key]) : f.isUnit ? t('filter.per', { unit: term(query[f.key]) }) : term(query[f.key]), [f.key]]])),
  ];
}
/** Hai chiều của chợ: người có và người cần. Cả chợ thì lọc bằng ?can=1, trong một danh mục thì bằng chính trường phân biệt của nó. */
const GIVE = ['thanh-ly', 'rao-vat']; // danh mục bà con hay cho tặng đồ: có sẵn nút "Cho tặng" ngay trên danh sách, khỏi mở bộ lọc
export function needSwitch(category, path, query) {
  const give = !category || GIVE.includes(category.slug);
  if (category && !category.variant && !give) return '';
  const v = category?.variant;
  const own = v && category.fields.find((f) => f.key === v.key).fallback;
  // Mỗi lựa chọn là một bộ tham số: "Cho tặng" (free=1) và "Người cần" (can=1) không đi cùng nhau, vì tin cần mua không phải đồ cho.
  const gift = [{ can: '', free: '1', ...(v && { [v.key]: '' }) }, t('free.short'), 'gift'];
  const options = v ? [[{ [v.key]: '' }, t('need.both')], [{ [v.key]: own }, term(own)], [{ [v.key]: v.value }, term(v.value)]].map(([set, label]) => [give ? { ...set, free: '' } : set, label]).concat(give ? [gift] : [])
    : [[{ can: '', free: '' }, t('filter.all')], ...(category ? [] : [[{ can: '1', free: '' }, t('need.wanted')]]), gift];
  const on = (set) => Object.entries(set).every(([k, value]) => (query[k] ?? '') === value);
  return html`<nav class="need-switch" aria-label="${t(v || !give ? 'need.label' : 'filter.quick')}">${options.map(([set, label, mark]) => html`<a data-replace href="${buildHash(path, { ...query, page: '', ...set })}" ${mark === 'gift' ? html`data-give` : ''} ${on(set) ? html`aria-current="true"` : ''}>${mark && icon(mark)}${label}</a>`)}</nav>`;
}
/** Mỗi bộ lọc đang bật một nút bỏ. Nằm trong [data-results] để luôn đi cùng từ khóa đang gõ. */
export function filterChips(category, path, query, { market = true, cls = '' } = {}) {
  const area = areaOf(query);
  const without = (keys) => buildHash(path, { ...query, page: '', ...Object.fromEntries(keys.map((k) => [k, ''])) });
  const chip = (label, keys, href = without(keys)) => html`<a class="chip" data-replace href="${href}" aria-label="${t('filter.remove', { name: label })}">${label}${icon('x')}</a>`;
  const on = market ? filtersOn(category, path, query) : [];
  if (!on.length && !area) return '';
  return html`<div class="chips active-chips ${cls}" role="group" aria-label="${t('filter.active')}">
    ${area && query.khu === area ? chip(t('filter.inArea', { area: areaName(area) }), ['khu']) : area && html`<button class="chip" data-action="area">${icon('map-pin')}${t('filter.inArea', { area: areaName(area) })}</button>`}
    ${on.map(([label, keys, href]) => chip(label, keys, href))}
    ${on.length > 1 && html`<a class="text-btn" data-replace href="${without(on.flatMap(([, keys]) => keys))}">${t('filter.clear')}</a>`}</div>`;
}

/* Tìm kiếm đã lưu */
/** Địa chỉ chuẩn của những gì đang lọc: cùng bộ lọc thì cùng địa chỉ, dù mở từ danh mục hay từ tab Mua bán. '' khi chưa lọc gì. */
export function searchHash(category, query) {
  const area = areaOf(query);
  const { attributes, ...o } = toSearch(category, query);
  const on = { q: o.q?.trim(), ...Object.fromEntries(['open', 'available', 'map', 'free', 'min', 'max'].map((k) => [k, o[k]])), ...((o.min || o.max) && { currency: o.currency ?? 'MOP' }), ...attributes, khu: area };
  if (!category && (o.can || !Object.values(on).some(Boolean))) return ''; // "đang cần" trên cả chợ chưa đổi được thành điều kiện báo tin
  return buildHash(category ? `/danh-muc/${category.slug}` : '/kham-pha', { ...(!category && { tab: 'mua-ban' }), ...on });
}
const readSearch = (hash) => { const { path, query } = parseHash(hash); return { path, query, category: getCategory(path.split('/')[2]) }; };
/** Tên của một tìm kiếm theo ngôn ngữ đang dùng: danh mục, từ khóa, từng bộ lọc rồi khu vực. */
export function searchName(hash) {
  const { path, query, category } = readSearch(hash);
  return [category?.name ?? t('feed.market'), query.q && `“${query.q}”`, ...filtersOn(category, path, query).map(([label]) => label), query.khu && areaName(query.khu)].filter(Boolean);
}
/** Điều kiện gửi lên database khi bật chuông. Lấy đúng khu vực ghi trong tìm kiếm, không lấy khu vực đang chọn cho cả ứng dụng. */
export async function searchRule(hash) {
  const [{ query, category }, { ruleOf }] = [readSearch(hash), await import('../services/search-rule.js')];
  const rule = ruleOf({ ...toSearch(category, query), area: AREAS.some((a) => a.id === query.khu) ? query.khu : '' });
  // Đặt chuông "điện thoại" là đang chờ có hàng: tin của người khác cũng cần mua thì đừng báo, trừ khi chọn đúng "Cần mua".
  if (rule && !query.needKind && (!category || category.need)) rule.fields = [...(rule.fields ?? []), { k: 'needKind', in: CATEGORIES.flatMap((c) => (c.need ? [c.variant && c.fields.find((f) => f.key === 'needKind').fallback] : [])).filter((v, i, all) => all.indexOf(v) === i), orNone: true }];
  return rule;
}
/** Số tin đăng từ lần cuối mở tìm kiếm này. */
export async function countNew({ hash, at }) {
  const { query, category } = readSearch(openHash(hash));
  return (await searchListings({ ...toSearch(category, query), page: 1, pageSize: 1, since: at })).total;
}

/** Không có tin phù hợp: bỏ bộ lọc nếu đang lọc, đổi khu vực nếu đang xem một khu. */
export const clearOrMove = (clear, area) => html`<div class="btn-row">${clear && html`<a class="btn btn-primary" data-replace href="${clear}">${t('filter.clear')}</a>`}${area && html`<button class="btn ${clear ? 'btn-quiet' : 'btn-primary'}" data-action="area">${t('area.change')}</button>`}</div>`;
/** Mỗi danh sách tải tối đa 500 tin. Còn nữa thì nói thật, không ghi là đã xem hết. */
export const cappedNote = ({ items, total, hasMore }) => !hasMore && total > items.length && html`<p class="feed-end">${t('list.capped', { n: items.length })}</p>`;

async function results(category, path, query) {
  const chips = filterChips(category, path, query);
  return html`${chips}${await listing(category, path, query)}`;
}
async function listing(category, path, query) {
  const { items, total, hasMore } = await searchListings(toSearch(category, query));
  const area = areaOf(query);
  const filtered = Object.keys(query).some((k) => query[k] && !['page', 'category', 'searching', 'sort'].includes(k));
  if (!total) {
    const hash = (!query.q?.trim() || wordsOf(query.q).length > 0) && searchHash(category, query); // chỉ toàn dấu câu thì không bao giờ có tin, đừng mời chờ
    const seek = hash && seekBox(hash, category, { told: await toldSearches(), isGuest: !isDemo && !getUser() });
    return !filtered && !area ? firstListing(category, seek) : emptyState({ title: t('filter.noMatch'), text: `${t('filter.tryLess')}${area ? ` ${t('filter.viewingArea', { area: areaName(area) })}` : ''}`,
          action: html`${clearOrMove(filtered && buildHash(path), area)}${seek}` });
  }
  const byMonth = monthRange(category, query) || (paysByMonth(category?.slug) && ['gia_tang', 'gia_giam'].includes(query.sort)); // nói rõ, kẻo 45 MOP đứng trên 9.000 MOP trông như lỗi
  return html`${byMonth && monthNote()}<div class="result-head"><p class="result-count" role="status">${area ? t('list.countIn', { n: total, area: areaName(area) }) : t('list.count', { n: total })}</p>${saveSearchButton(searchHash(category, query))}</div>
    <div class="row-list">${items.map((l) => listingRow(l))}</div>
    ${hasMore && html`<a class="btn btn-quiet btn-block" data-replace href="${buildHash(path, { ...query, page: pageNumber(query.page) + 1 })}">${t('list.moreLeft', { n: total - items.length })}</a>`}${cappedNote({ items, total, hasMore })}`;
}

export function filterSheet(category, path, query) {
  const check = (name, label) => html`<label class="check"><input type="checkbox" name="${name}" value="1" ${query[name] ? 'checked' : ''}><span>${label}</span></label>`;
  const el = openSheet(t('filter.title'), html`<form class="form" data-filter-form>
    <fieldset class="checks"><legend>${t('filter.status')}</legend>
      ${(!category || category.availability) && check('available', category?.availability?.[0] ?? t('filter.available'))}${check('open', t('filter.open'))}${check('map', t('filter.map'))}${category?.hasPrice !== false && !category?.noFree && check('free', t('free.label'))}</fieldset>
    ${category?.fields.filter((f) => f.filter).map((f) => (f.type === 'checks' ? html`<fieldset class="checks"><legend>${f.filterLabel ?? f.label}</legend>${f.options.map((o) => html`<label class="check"><input type="checkbox" name="${f.key}" value="${o}" ${picks(query[f.key]).includes(o) ? 'checked' : ''}><span>${term(o)}</span></label>`)}</fieldset>` : f.type === 'date' ? html`<label class="field"><span>${f.filterLabel}</span><input type="date" name="${f.key}" value="${isDay(query[f.key]) ? query[f.key] : ''}"></label>` : html`<label class="field"><span>${f.filterLabel ?? f.label}</span><select name="${f.key}"><option value="">${t('filter.all')}</option>${f.options.map((o) => html`<option value="${o}" ${query[f.key] === o ? 'selected' : ''}>${term(o)}</option>`)}</select></label>`))}
    ${category?.hasPrice !== false && html`<div class="field-row three">
      <label class="field"><span>${t('filter.priceFrom')}</span><input type="text" inputmode="decimal" autocomplete="off" maxlength="40" name="min" value="${readPrice(query.min).text}" aria-describedby="err-range range-hint"></label>
      <label class="field"><span>${t('filter.priceTo')}</span><input type="text" inputmode="decimal" autocomplete="off" maxlength="40" name="max" value="${readPrice(query.max).text}" aria-describedby="err-range range-hint"></label>
      <label class="field"><span>${t('field.currency')}</span><select name="currency">${CURRENCIES.map((c) => html`<option ${(query.currency ?? 'MOP') === c ? 'selected' : ''}>${c}</option>`)}</select></label>
      <em class="error" id="err-range" role="alert"></em><small id="range-hint">${t('rates.hint')}</small></div>${paysByMonth(category?.slug) && monthNote()}`}
    <label class="field"><span>${t('filter.sort')}</span><select name="sort">${SORTS.map(([v, l]) => html`<option value="${v}" ${(query.sort ?? '') === v ? 'selected' : ''}>${l}</option>`)}</select></label>
    <div class="btn-row sheet-stick"><button type="button" class="btn btn-quiet" data-clear>${t('filter.clear')}</button><button class="btn btn-primary">${t('filter.show')}</button></div>
  </form>`);
  const apply = (values) => { closeSheet(); replaceRoute(buildHash(path, { q: query.q, tab: query.tab, category: query.category, searching: query.searching, khu: query.khu, can: query.can, ...values })); refresh(); };
  el.querySelector('[data-clear]').addEventListener('click', () => apply({}));
  const form = el.querySelector('form');
  const range = [form.elements.min, form.elements.max].filter(Boolean);
  // Trả về ô giá sai đầu tiên, nếu có.
  const checkRange = () => {
    if (!range.length) return null;
    range.forEach((input) => setInvalid(input, Boolean(readPrice(input.value).error)));
    const wrong = range.find((input) => input.hasAttribute('aria-invalid'));
    form.querySelector('#err-range').textContent = wrong ? amountError(readPrice(wrong.value).error) : '';
    return wrong;
  };
  range.forEach((input) => {
    input.addEventListener('input', (e) => { if (!e.isComposing) checkRange(); });
    input.addEventListener('compositionend', checkRange);
  });
  mountAmounts(form, (x) => (range.includes(x) ? readPrice : null));
  checkRange();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const wrong = checkRange();
    if (wrong) { wrong.focus(); return; }
    const values = Object.fromEntries(new FormData(form));
    category?.fields.filter((f) => f.filter && f.type === 'checks').forEach((f) => { values[f.key] = new FormData(form).getAll(f.key).join(','); });
    // Trên URL giá là số thường (1500, 1234.56), không có dấu ngăn hàng nghìn.
    const [min, max] = [readPrice(values.min).value, readPrice(values.max).value];
    const [low, high] = min !== null && max !== null && min > max ? [max, min] : [min, max];
    Object.assign(values, { min: low ?? '', max: high ?? '' });
    if (min === null && max === null) delete values.currency;
    apply(values);
  });
}

// render(query) trả về nội dung mới cho [data-results] mỗi khi người dùng gõ tìm kiếm.
export function mountSearch(root, path, render) {
  root.querySelector('[data-toggle-search]')?.addEventListener('click', () => {
    const { query } = parseHash();
    replaceRoute(buildHash(path, query.searching || query.q ? { ...query, searching: '', q: '' } : { ...query, searching: 1 }));
    refresh();
  });
  const input = root.querySelector('[data-search] input');
  if (!input) return;
  const box = root.querySelector('[data-results]'); // giữ đúng ô của trang này: root dùng chung cho mọi trang
  let timer;
  let run = 0;
  const update = async (asked = false) => {
    if (!input.isConnected) return; // đã sang trang khác trong lúc chờ gõ xong
    const mine = ++run;
    if (asked || !parseHash().query.q) newVisit(); // chữ đầu tiên hoặc bấm Tìm; gõ tiếp thì dùng lại danh sách cửa hàng đang có
    const query = { ...parseHash().query, q: input.value.trim(), page: '' };
    replaceRoute(buildHash(path, query));
    // Tab và danh mục ở trên không vẽ lại khi gõ: đưa từ khóa mới vào liên kết của chúng.
    root.querySelectorAll('a[data-replace]').forEach((a) => {
      if (box.contains(a)) return;
      const [to, params] = a.getAttribute('href').split('?');
      a.setAttribute('href', buildHash(to.slice(1), { ...Object.fromEntries(new URLSearchParams(params)), q: query.q, searching: 1 }));
    });
    const slow = setTimeout(() => { if (mine === run) box.setAttribute('aria-busy', 'true'); }, 150);
    const content = await render(parseHash().query).catch((error) => errorState(error)); // không để kết quả của từ khóa cũ nằm dưới từ khóa mới
    clearTimeout(slow);
    if (mine !== run || !box?.isConnected) return;
    box.removeAttribute('aria-busy');
    box.innerHTML = String(content);
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(update, 250); });
  root.querySelector('[data-search]').addEventListener('submit', (e) => { e.preventDefault(); e.stopPropagation(); clearTimeout(timer); update(true); input.blur(); });
}

function mountBrowse(root, category, path) {
  root.querySelector('[data-open-filters]')?.addEventListener('click', () => filterSheet(category, path, parseHash().query));
  const active = root.querySelector('.chips-scroll [aria-current]');
  if (active) active.parentElement.scrollLeft = active.offsetLeft - (active.parentElement.clientWidth - active.offsetWidth) / 2;
  root.querySelector('[data-sort]')?.addEventListener('change', (e) => {
    replaceRoute(buildHash(path, { ...parseHash().query, sort: e.target.value, page: '' }));
    refresh();
  });
  openedSearch(searchHash(category, parseHash().query));
  mountSearch(root, path, (query) => results(category, path, query));
}

export const activeFilters = (category, q, withChips = false) => Number(Boolean(q.min || q.max)) + ['open', 'available', 'map', 'free', 'can'].filter((k) => q[k]).length
  + (category?.fields.filter((f) => f.filter && (withChips || !f.chips)) ?? []).reduce((n, f) => n + (f.type === 'checks' ? picks(q[f.key]).length : Number(Boolean(q[f.key]))), 0);
export const filterButton = (n) => html`<button class="btn btn-quiet filter-btn ${n ? 'has-filters' : ''}" data-open-filters>${icon('sliders-horizontal')}${t('filter.title')}${n > 0 && html`<b class="badge">${n}<span class="sr-only"> ${t('filter.on')}</span></b>`}</button>`;
const sortSelect = (query) => html`<select data-sort aria-label="${t('filter.sort')}">${SORTS.map(([v, l]) => html`<option value="${v}" ${(query.sort ?? '') === v ? 'selected' : ''}>${l}</option>`)}</select>`;

export async function categoryPage({ slug }, query) {
  const category = getCategory(slug);
  if (!category) return { title: t('category.notFound'), nav: 'home', body: html`${topBar({ title: t('category.label') })}${notFound(t('category.notFoundTitle'), t('page.linkChanged'))}` };
  const path = `/danh-muc/${slug}`;
  const chips = category.fields.find((f) => f.chips);
  const without = { ...query, page: '' };
  const searching = query.searching || query.q;
  return {
    title: category.name, nav: 'home',
    body: html`
      ${topBar({ title: category.name, actions: html`<button class="icon-btn" data-toggle-search aria-label="${searching ? t('search.close') : t('search.inCategory')}">${icon(searching ? 'x' : 'search')}</button>${menuButton()}` })}
      ${searching ? searchBar({ value: query.q, placeholder: t('search.in', { name: category.name }), autofocus: true })
        : category.banner ? html`<div class="category-banner">${photo(category.banner, '', { eager: true })}<p>${category.name}</p></div>` : ''}
      ${categoryNotes(category)}
      ${chips && html`<nav class="chips chips-scroll" aria-label="${t('filter.byType')}">
        ${[chipLink(t('filter.anyType'), !query[chips.key], path, { ...without, [chips.key]: '' }), ...chips.options.map((o) => chipLink(term(o), query[chips.key] === o, path, { ...without, [chips.key]: o }))]}
      </nav>`}
      ${needSwitch(category, path, query)}
      <div class="toolbar">${sortSelect(query)}${filterButton(activeFilters(category, query))}</div>
      <h2 class="sr-only">${t('menu.allListings')}</h2><div data-results>${await results(category, path, query)}</div>`,
    mount: (root) => mountBrowse(root, category, path),
  };
}
