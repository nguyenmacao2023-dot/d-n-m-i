// "Macao theo buổi" (#/macao-theo-gio/sang, #/macao-theo-gio/chieu): nơi hợp đi buổi sáng, buổi chiều. Buổi đêm là mục riêng "Macao về đêm".
// Không có dữ liệu riêng: gộp điểm tham quan (places.js), quán ở night-places.js và danh mục (services/noi.js), mỗi nơi một lần.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { AREAS, areaName } from '../core/config.js';
import { fold } from '../core/format.js';
import { buildHash, parseHash, replaceRoute, pageNumber } from '../core/router.js';
import { topBar, photo, emptyState, notFound } from '../ui/components.js';
import { PLACES } from '../data/places.js';
import { NIGHT } from '../data/night-places.js';
import { loadDirectory, directory, otherName, kindOf, isShown } from '../services/noi.js';
import { kindIcon } from '../services/vn-map.js';
import { timeOf } from '../ui/day-banner.js';

const PAGE = 24;
const TEASE = 4;
/* Nhóm của từng buổi: mã, biểu tượng, loại trong danh mục, loại điểm tham quan, loại ở night-places.js. Một nơi nằm ở nhóm đầu tiên khớp. */
const TIMES = {
  sang: { period: 'morning', layers: 'viet,du-lich,an-uong,mua-sam', groups: [
    ['an-sang', 'utensils', ['localfood', 'dessert', 'vietnamese'], [], []], ['ca-phe', 'smile', ['cafe'], [], ['cafe']], ['cho', 'shopping-bag', ['market'], [], []],
    ['tham-quan', 'landmark', ['heritage', 'church', 'temple', 'square'], ['heritage', 'worship'], []], ['di-dao', 'footprints', ['park', 'trail', 'viewpoint'], ['nature'], []]] },
  chieu: { period: 'afternoon', layers: 'viet,du-lich,an-uong,mua-sam,giai-tri', groups: [
    ['an-trua', 'utensils', ['restaurant', 'vietnamese', 'localfood'], [], ['restaurant']], ['mua-sam', 'shopping-bag', ['mall', 'street'], ['street'], []],
    ['bao-tang', 'landmark', ['museum', 'gallery'], ['museum'], []], ['gia-dinh', 'users', ['family'], ['fun'], ['family']], ['vui-choi', 'ticket', ['resort', 'venue'], [], ['attraction']]] },
};
const TABS = [['sang', '#/macao-theo-gio/sang', 'hr.morning.short'], ['chieu', '#/macao-theo-gio/chieu', 'hr.afternoon.short'], ['dem', '#/macao-ve-dem', 'hr.night.short']];

/* Nơi có ảnh và đã đối chiếu trước, rồi nơi có giải thưởng, rồi nơi đã xác minh, rồi phần còn lại. */
const weight = (x) => (x.photo ? 0 : x.award ? 1 : x.status === 'ok' ? 2 : x.listed ? 4 : 3);
function itemsOf(time) {
  const pick = (kinds, at) => time.groups.find((g) => kinds.some((k) => g[at].includes(k)))?.[0];
  const list = [
    ...PLACES.map((p) => ({ id: p.id, group: pick(p.types ?? [], 3), name: p.name, sub: p.names.zh === p.name ? '' : p.names.zh, find: `${Object.values(p.names).join(' ')} ${p.about}`, area: p.area, photo: p.photo?.small ?? null, kind: 'tham-quan', label: t(`place.type.${p.types[0]}`), status: 'checked', href: `#/dia-diem/${p.id}` })),
    ...NIGHT.map((v) => ({ id: v.id, group: pick([v.kind], 4), name: v.name, sub: v.zh ?? '', find: `${v.about.join(' ')} ${v.address.join(' ')}`, area: v.area, kind: v.kind, label: t(`nv.cat.${v.cats[0]}`), status: 'ref', href: `#/macao-ve-dem/${v.id}` })),
    ...directory().filter((p) => p.status !== 'dong').map((p) => ({ id: p.id, group: pick(p.cats, 2), name: p.name, sub: otherName(p), find: `${kindOf(p)} ${p.address}`, area: p.area, award: p.award, photo: p.photo?.small ?? null, kind: p.cats[0], label: kindOf(p), status: p.status, listed: true, href: p.href })),
  ].filter((x) => x.group && isShown(x));
  return list.map((x, i) => [x, i]).sort((a, b) => weight(a[0]) - weight(b[0]) || a[1] - b[1]).map(([x]) => x);
}

const card = (x) => html`<article class="card nv-card"><div class="nv-thumb">${x.photo ? photo(x.photo, x.name) : html`<span class="nv-icon is-${x.group}">${icon(kindIcon(x.kind))}</span>`}</div><div class="nv-body">
  <h3><a class="stretched" href="${x.href}">${x.name}</a></h3>${x.sub && html`<p class="nv-sub">${x.sub}</p>`}<p class="nv-meta">${x.label}${x.area && ` · ${areaName(x.area)}`}</p>
  <p class="nv-tags">${x.award && html`<span class="nv-trust is-ok">${t(`noi.award.${x.award}`)}</span>`}<span class="nv-trust ${['ok', 'checked'].includes(x.status) ? 'is-ok' : ''}">${t(`vm.status.${x.status}`)}</span></p></div></article>`;

export async function dayPage({ buoi }) {
  const time = TIMES[buoi];
  const top = { title: t('hr.day.title'), back: '#/' };
  if (!time) return { title: top.title, nav: 'living', body: html`${topBar(top)}${notFound(t('place.none'), t('place.noneText'), ['#/song-o-macao', t('nav.living')])}` };
  const PATH = `/macao-theo-gio/${buoi}`;
  const failed = !(await loadDirectory().catch((error) => { console.error(error); return null; }));
  const all = itemsOf(time);
  const state = () => { const { nhom, khu, q = '', xem } = parseHash().query; return { nhom: time.groups.some(([g]) => g === nhom) ? nhom : '', khu: AREAS.some((a) => a.id === khu) ? khu : '', q: q.slice(0, 60).trim(), xem: pageNumber(xem) }; };
  const href = (next) => { const s = { ...state(), xem: 1, ...next }; return buildHash(PATH, { ...s, xem: s.xem > 1 ? s.xem : '' }); };
  const isNow = timeOf() === time.period;
  const matches = ({ khu, q }) => { const words = fold(q).split(/\s+/).filter(Boolean); return all.filter((x) => (!khu || x.area === khu) && words.every((w) => fold(`${x.name} ${x.sub} ${x.label} ${x.find} ${x.area ? areaName(x.area) : ''}`).includes(w))); };
  const results = () => {
    const s = state();
    const found = matches(s);
    const list = s.nhom ? found.filter((x) => x.group === s.nhom) : found;
    const count = html`<p class="bus-hint" role="status">${t('nv.count', { n: list.length })}</p>`;
    if (!list.length) return html`${count}${emptyState({ iconName: 'search', title: t('nv.none'), text: t('nv.noneText'), action: html`<a class="btn btn-quiet" href="#${PATH}">${t('nv.clear')}</a>` })}`;
    if (!s.nhom && !s.q) {
      return html`${count}${time.groups.map(([g, i]) => { const own = list.filter((x) => x.group === g); return own.length > 0 && html`<section class="by-part"><h2 class="by-head">${icon(i)}<span>${t(`day.${g}`)}</span>${own.length > TEASE && html`<a href="${href({ nhom: g })}" data-nhom="${g}">${t('day.all', { n: own.length })}</a>`}</h2><div class="nv-list">${own.slice(0, TEASE).map(card)}</div></section>`; })}`;
    }
    const shown = list.slice(0, PAGE * s.xem);
    return html`${count}<div class="nv-list">${shown.map(card)}</div>${shown.length < list.length && html`<button class="btn btn-quiet btn-block" data-more>${t('nv.more', { n: list.length - shown.length })}</button>`}`;
  };
  const chips = () => { const s = state(); const chip = (id, i, label) => html`<a class="chip" href="${href({ nhom: id })}" data-nhom="${id}" ${id === s.nhom ? html`aria-current="true"` : ''}>${i && icon(i)}${label}</a>`; return html`${chip('', '', t('nv.cat.all'))}${time.groups.map(([g, i]) => chip(g, i, t(`day.${g}`)))}`; };
  const title = t(`hr.${time.period}.title`);
  return {
    title, nav: 'living',
    body: html`${topBar({ ...top, title })}
      <nav class="nv-tabs is-three" aria-label="${t('hr.day.title')}">${TABS.map(([id, link, key]) => html`<a href="${link}" ${id === buoi ? html`aria-current="page"` : ''}>${t(key)}</a>`)}</nav>
      <p class="nv-lead">${t(`hr.${time.period}.text`)}${isNow && html` · <b>${t('day.now')}</b>`}</p>
      <form class="searchbar" role="search" data-day-search>${icon('search')}<input type="search" name="q" value="${state().q}" placeholder="${t('nv.search')}" aria-label="${t('nv.search')}" autocomplete="off" maxlength="60"></form>
      <nav class="chips" aria-label="${t('nv.cats')}" data-chips>${chips()}</nav>
      <div class="nv-filters"><select data-khu aria-label="${t('field.area')}">${[{ id: '', name: t('area.all') }, ...AREAS].map((a) => html`<option value="${a.id}" ${a.id === state().khu ? 'selected' : ''}>${a.name}</option>`)}</select><a class="btn btn-quiet" href="#/ban-do?lop=${time.layers}">${icon('map-pin')}${t('nv.map')}</a></div>
      ${failed && html`<p class="notice notice-warn">${icon('wifi-off')}<span>${t('vm.storesBad')} <button class="text-btn" data-action="retry">${t('action.retry')}</button></span></p>`}
      <p class="notice">${icon('info')}<span><b>${t('vm.shownRule')}</b> ${t('day.note')}</span></p>
      <div data-results>${results()}</div>
      <a class="all-link" href="#/su-kien"><span class="all-icon">${icon('calendar')}</span><span><b>${t('nv.allEvents')}</b><small>${t('nv.allEventsText')}</small></span>${icon('chevron-right')}</a>`,
    mount(root, signal) {
      const $ = (q) => root.querySelector(q);
      const show = (next) => { replaceRoute(href(next)); $('[data-results]').innerHTML = String(results()); $('[data-chips]').innerHTML = String(chips()); };
      const input = $('[data-day-search] input');
      let timer;
      input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { if (input.isConnected) show({ q: input.value.trim() }); }, 200); });
      $('[data-day-search]').addEventListener('submit', (e) => { e.preventDefault(); e.stopPropagation(); clearTimeout(timer); show({ q: input.value.trim() }); input.blur(); });
      $('[data-khu]').addEventListener('change', (e) => show({ khu: e.target.value }));
      root.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-nhom]');
        if (chip) { e.preventDefault(); show({ nhom: chip.dataset.nhom }); if (chip.closest('.by-head')) window.scrollTo({ top: 0, behavior: 'instant' }); return; }
        if (e.target.closest('[data-more]')) show({ xem: state().xem + 1 });
      }, { signal });
    },
  };
}
