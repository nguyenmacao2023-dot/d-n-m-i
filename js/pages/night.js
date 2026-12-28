// "Macao về đêm": danh sách (#/macao-ve-dem), bản đồ riêng (#/macao-ve-dem/ban-do) và chi tiết (#/macao-ve-dem/:id). Dữ liệu: js/data/night-places.js.
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { AREAS, areaName } from '../core/config.js';
import { formatDate } from '../core/format.js';
import { buildHash, parseHash, replaceRoute, refresh } from '../core/router.js';
import { topBar, photo, emptyState, notFound } from '../ui/components.js';
import { openDirections, openMap, spotUrl } from '../ui/directions.js';
import { createMap, preloadMap } from '../ui/map-view.js';
import { metres, inMacao } from '../services/bus.js';
import { getEvents, checkEvents } from '../services/events.js';
import { statusOf, current, macaoDay, addDays } from '../core/event-time.js';
import { titleOf } from './events.js';
import { loadDirectory, pinNote, isShown } from '../services/noi.js';
import { CATS, CAT_IDS, catIcon, allNight, findNight, filterNight, stateOf, closureOf, closesAt } from '../services/night.js';

const PATH = '/macao-ve-dem';
const PAGE = 24;
let here = null; // vị trí người dùng, chỉ giữ trong lúc mở ứng dụng

const tabs = (map) => html`<nav class="nv-tabs" aria-label="${t('nv.view')}"><a href="#${PATH}" ${map ? '' : html`aria-current="page"`}>${icon('layout-grid')}${t('nv.list')}</a><a href="#${PATH}/ban-do" ${map ? html`aria-current="page"` : ''}>${icon('map-pin')}${t('nv.map')}</a></nav>`;
const distance = (v) => { if (!here || !v.lat) return ''; const m = metres(here, v); return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`; };
const stateTag = (v) => {
  const s = stateOf(v);
  const until = s === 'open' && closesAt(v, Date.now());
  return html`<span class="nv-state is-${s}">${t(`nv.state.${s}`)}${until && ` · ${t('nv.until', { time: until })}`}</span>`;
};
const trustTag = (v) => (v.shared ? html`<span class="nv-trust is-ok">${t('nv.trust.checked')}</span>` : v.verified ? html`<span class="nv-trust is-ok">${t('nv.trust.verified', { date: formatDate(v.verified) })}</span>` : html`<span class="nv-trust is-${v.status}">${t(`vm.status.${v.status}`)}</span>`);
const ready = () => loadDirectory().catch((error) => { console.error(error); }); // tải hỏng thì vẫn còn các nơi có sẵn
const thumb = (v) => (v.photo ? photo(v.photo, v.title) : html`<span class="nv-icon tone-${v.cats[0]}">${icon(catIcon(v.cats[0]))}</span>`);
const card = (v) => html`<article class="card nv-card"><div class="nv-thumb">${thumb(v)}</div><div class="nv-body">
  <h3><a class="stretched" href="${v.href}">${v.title}</a></h3>${v.sub && html`<p class="nv-sub">${v.sub}</p>`}
  <p class="nv-meta">${t(`nv.cat.${v.cats[0]}`)} · ${areaName(v.area)}${distance(v) && ` · ${distance(v)}`}</p>
  <p class="nv-tags">${stateTag(v)}${trustTag(v)}</p></div></article>`;

/* Sự kiện đang diễn ra và trong 7 ngày tới, lấy từ trang Sự kiện; không chép dữ liệu. */
function liveEvents(now = Date.now()) {
  const { items, old, status } = getEvents();
  const until = addDays(macaoDay(now), 7);
  const list = (items ?? []).map((e) => ({ e, s: statusOf(e, now) })).filter(({ e, s }) => s === 'now' || s === 'today' || s === 'tomorrow' || (s === 'soon' && current(e, macaoDay(now))?.[0] <= until));
  list.sort((a, b) => Number(b.s === 'now') - Number(a.s === 'now') || (current(a.e)?.[0] ?? '').localeCompare(current(b.e)?.[0] ?? ''));
  return { list, old, waiting: !items && status !== 'failed' && status !== 'offline', failed: !items && (status === 'failed' || status === 'offline') };
}
const eventRow = ({ e, s }) => html`<a class="card nv-event" href="#/su-kien/${e.key}"><span class="evt-status is-${s}">${t(`evt.status.${s}`)}</span><b>${titleOf(e)}</b><small>${current(e) ? formatDate(current(e)[0]) : ''}${current(e) && current(e)[1] !== current(e)[0] ? ` – ${formatDate(current(e)[1])}` : ''}</small></a>`;
function eventsBlock(limit) {
  const { list, old, waiting, failed } = liveEvents();
  if (waiting) return html`<p class="muted" role="status">${t('state.loading')}</p>`;
  if (failed) return html`<p class="notice notice-warn">${icon('wifi-off')}<span>${t('nv.eventsBad')} <button class="text-btn" data-action="retry">${t('action.retry')}</button></span></p>`;
  if (!list.length) return limit ? '' : emptyState({ iconName: 'calendar', title: t('nv.noEvents'), text: t('nv.noEventsText') });
  return html`${old && html`<p class="notice notice-warn">${icon('alert')}<span>${t('nv.eventsOld')}</span></p>`}${list.slice(0, limit || 40).map(eventRow)}`;
}

const state = () => {
  const { nhom, q = '', khu, mo, khuya, xep, xem } = parseHash().query;
  return { nhom: CAT_IDS.includes(nhom) ? nhom : '', q: q.slice(0, 60).trim(), khu: AREAS.some((a) => a.id === khu) ? khu : '', mo: mo === '1', khuya: khuya === '1', xep: ['ten', 'gan', 'mo'].includes(xep) ? xep : '', xem: Math.max(1, Math.min(20, Number(xem) || 1)) };
};
const href = (patch) => { const s = { ...state(), xem: 1, ...patch }; return buildHash(PATH, { ...s, xem: s.xem > 1 ? s.xem : '' }); };

function results() {
  const s = state();
  if (s.nhom === 'su-kien') return html`${eventsBlock(0)}<a class="all-link" href="#/su-kien"><span class="all-icon">${icon('calendar')}</span><span><b>${t('nv.allEvents')}</b><small>${t('nv.allEventsText')}</small></span>${icon('chevron-right')}</a>`;
  const list = filterNight(allNight().filter(isShown), s, here);
  const shown = list.slice(0, PAGE * s.xem);
  const events = !s.nhom && !s.q && !s.khu && !s.mo && !s.khuya ? eventsBlock(3) : '';
  return html`${events && html`<section class="nv-events"><h2 class="bus-h">${t('nv.happening')}</h2>${events}</section>`}
    <p class="bus-hint" role="status">${t('nv.count', { n: list.length })}</p>
    ${list.length ? html`<div class="nv-list">${shown.map(card)}</div>` : emptyState({ iconName: 'search', title: t('nv.none'), text: t('nv.noneText'), action: html`<a class="btn btn-quiet" href="#${PATH}">${t('nv.clear')}</a>` })}
    ${shown.length < list.length && html`<button class="btn btn-quiet btn-block" data-more>${t('nv.more', { n: list.length - shown.length })}</button>`}`;
}
const chips = () => { const s = state(); return html`<a class="chip" href="${href({ nhom: '' })}" data-nhom="" ${s.nhom ? '' : html`aria-current="true"`}>${t('nv.cat.all')}</a>${CATS.map(([id, i]) => html`<a class="chip" href="${href({ nhom: id })}" data-nhom="${id}" ${s.nhom === id ? html`aria-current="true"` : ''}>${icon(i)}${t(`nv.cat.${id}`)}</a>`)}`; };
const toggles = () => { const s = state(); return html`<button class="chip" data-toggle="mo" aria-pressed="${String(s.mo)}">${icon('clock')}${t('nv.openNow')}</button><button class="chip" data-toggle="khuya" aria-pressed="${String(s.khuya)}">${t('nv.late')}</button>`; };

export async function nightPage() {
  await ready();
  const s = state();
  return {
    title: t('nv.title'), nav: 'living',
    body: html`${topBar({ title: t('nv.title'), back: '#/' })}${tabs(false)}
      <p class="nv-lead">${t('nv.lead')}</p>
      <form class="searchbar" role="search" data-nv-search>${icon('search')}<input type="search" name="q" value="${s.q}" placeholder="${t('nv.search')}" aria-label="${t('nv.search')}"></form>
      <nav class="chips" aria-label="${t('nv.cats')}" data-chips>${chips()}</nav>
      <div class="nv-filters"><select data-khu aria-label="${t('field.area')}">${[{ id: '', name: t('area.all') }, ...AREAS].map((a) => html`<option value="${a.id}" ${a.id === s.khu ? 'selected' : ''}>${a.name}</option>`)}</select>
        <select data-sort aria-label="${t('nv.sort')}">${[['', 'nv.sort.fit'], ['gan', 'nv.sort.near'], ['mo', 'nv.sort.open'], ['ten', 'nv.sort.name']].map(([v, key]) => html`<option value="${v}" ${v === s.xep ? 'selected' : ''}>${t(key)}</option>`)}</select></div>
      <div class="chips" data-toggles>${toggles()}</div>
      <p class="notice">${icon('info')}<span><b>${t('vm.onlyVerified')}</b> ${t('nv.disclaimer')}</span></p>
      <div data-results>${results()}</div>`,
    mount(root, signal) {
      const $ = (q) => root.querySelector(q);
      const paint = () => { $('[data-results]').innerHTML = String(results()); $('[data-chips]').innerHTML = String(chips()); $('[data-toggles]').innerHTML = String(toggles()); };
      const show = (patch) => { replaceRoute(href(patch)); paint(); };
      let timer;
      const input = $('[data-nv-search] input');
      input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { if (input.isConnected) show({ q: input.value.trim() }); }, 200); });
      $('[data-nv-search]').addEventListener('submit', (e) => { e.preventDefault(); e.stopPropagation(); clearTimeout(timer); show({ q: input.value.trim() }); input.blur(); });
      $('[data-khu]').addEventListener('change', (e) => show({ khu: e.target.value }));
      $('[data-sort]').addEventListener('change', (e) => {
        const xep = e.target.value;
        if (xep !== 'gan' || here) { show({ xep }); return; }
        const fail = () => { if (!e.target.isConnected) return; e.target.value = state().xep; $('[data-results]').insertAdjacentHTML('afterbegin', String(html`<p class="notice notice-warn" role="status">${icon('alert')}<span>${t('nv.noGeo')}</span></p>`)); };
        if (!navigator.geolocation) { fail(); return; }
        navigator.geolocation.getCurrentPosition(({ coords }) => { const at = { lat: coords.latitude, lng: coords.longitude }; if (!inMacao(at)) { fail(); return; } here = at; if (e.target.isConnected) show({ xep: 'gan' }); }, fail, { timeout: 10000, maximumAge: 60000 });
      });
      root.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-nhom]');
        if (chip) { e.preventDefault(); show({ nhom: chip.dataset.nhom }); return; }
        const toggle = e.target.closest('[data-toggle]');
        if (toggle) { show({ [toggle.dataset.toggle]: !state()[toggle.dataset.toggle] }); return; }
        if (e.target.closest('[data-more]')) show({ xem: state().xem + 1 });
      }, { signal });
      checkEvents().then(() => { if (input.isConnected) $('[data-results]').innerHTML = String(results()); });
    },
  };
}

/* ---- Bản đồ riêng: cùng thư viện và cách ghim với Bản đồ Macao, bộ lọc của riêng nó ---- */
const mapCats = () => { const { lop } = parseHash().query; return lop === undefined ? ['an', 'vui', 'bar', 'club', 'su-kien'] : lop.split(',').filter((c) => CAT_IDS.includes(c)); };
/** Nơi nhiều nhóm chỉ có một ghim, lấy màu của nhóm đang bật đứng trước. Sự kiện chỉ ghim khi nguồn cho tọa độ. */
function mapItems(on) {
  const places = allNight().filter((v) => v.lat && isShown(v)).flatMap((v) => { const cat = v.cats.find((c) => on.includes(c)); return cat ? [{ ...v, name: v.title, tone: `nv-${cat}`, kind: cat, source: 'night' }] : []; });
  const events = on.includes('su-kien') ? liveEvents().list.flatMap(({ e, s }) => { const l = e.place.find((x) => x.lat); return l ? [{ id: `ev-${e.key}`, lat: l.lat, lng: l.lng, name: titleOf(e), title: titleOf(e), tone: 'nv-su-kien', kind: 'su-kien', source: 'night', cats: ['su-kien'], href: `#/su-kien/${e.key}`, status: s }] : []; }) : [];
  return [...places, ...events];
}

export async function nightMapPage() {
  preloadMap();
  await ready();
  const on = new Set(mapCats());
  const switches = () => html`${CATS.map(([id, i]) => html`<button class="chip nv-switch tone-${id}" role="switch" aria-checked="${String(on.has(id))}" data-group="${id}">${icon(i)}${t(`nv.cat.${id}`)}</button>`)}`;
  return {
    title: t('nv.mapTitle'), nav: 'living',
    body: html`${topBar({ title: t('nv.mapTitle'), back: `#${PATH}` })}${tabs(true)}
      <div class="nv-switches" role="group" aria-label="${t('nv.cats')}" data-switches>${switches()}</div>
      <div class="btn-row"><button class="btn btn-small btn-quiet" data-all>${t('nv.showAll')}</button><button class="btn btn-small btn-quiet" data-none>${t('nv.hideAll')}</button></div>
      <div class="vm-mapbox nv-mapbox"><div class="vm-map" data-map><p class="vm-wait" role="status">${t('state.loading')}</p></div></div>
      <p class="bus-hint" data-count role="status"></p><p class="notice notice-warn" data-note role="status" hidden></p>
      <div data-chosen aria-live="polite"></div>
      <a class="all-link" href="#/ban-do"><span class="all-icon">${icon('map-pin')}</span><span><b>${t('nv.generalMap')}</b><small>${t('nv.generalMapText')}</small></span>${icon('chevron-right')}</a>`,
    mount(root, signal) {
      const $ = (q) => root.querySelector(q);
      let view = null;
      let items = [];
      const chosen = (id) => {
        const v = items.find((x) => x.id === id);
        $('[data-chosen]').innerHTML = v ? String(html`<div class="card nv-picked"><b>${v.title}</b><small>${t(`nv.cat.${v.kind}`)}${v.near && ` · ${pinNote(v)}`}</small>
          <p class="nv-tags">${v.kind === 'su-kien' ? html`<span class="evt-status is-${v.status}">${t(`evt.status.${v.status}`)}</span>` : html`${stateTag(v)}${trustTag(v)}`}</p>
          <div class="btn-row"><a class="btn btn-quiet" href="${v.href}">${t('nv.details')}</a><button class="btn btn-primary" data-go="${v.id}">${icon('navigation')}${t('contact.directions')}</button></div></div>`) : '';
      };
      const update = () => {
        items = mapItems([...on]);
        $('[data-switches]').innerHTML = String(switches());
        $('[data-count]').textContent = items.length ? t('nv.onMap', { n: items.length }) : t(on.size ? 'nv.none' : 'nv.allOff');
        view?.show(items);
        chosen(null);
      };
      const set = (ids) => { on.clear(); ids.forEach((c) => on.add(c)); replaceRoute(buildHash(`${PATH}/ban-do`, { lop: [...on].join(',') || 'none' })); update(); };
      root.addEventListener('click', (e) => {
        const g = e.target.closest('[data-group]');
        if (g) { const c = g.dataset.group; set(on.has(c) ? [...on].filter((x) => x !== c) : [...on, c]); $(`[data-group="${c}"]`)?.focus(); return; }
        if (e.target.closest('[data-all]')) { set(CAT_IDS); return; }
        if (e.target.closest('[data-none]')) { set([]); return; }
        const go = e.target.closest('[data-go]');
        if (go) { const v = items.find((x) => x.id === go.dataset.go); openDirections({ lat: v.lat, lng: v.lng, name: v.title }); }
      }, { signal });
      const tiles = (ok) => { const note = $('[data-note]'); if (!note) return; note.hidden = ok; note.textContent = ok ? '' : t('nv.tilesBad'); };
      (async () => {
        try {
          const box = $('[data-map]');
          const made = await createMap(box, { onPick: (id) => { view.pick(id); chosen(id); }, onTiles: tiles });
          if (!made) return;
          view = made;
          box.querySelector('.vm-wait')?.remove();
          update();
        } catch (error) { console.error(error); tiles(false); }
      })();
      update();
      checkEvents().then(() => { if ($('[data-map]')?.isConnected) update(); });
    },
  };
}

const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
export async function nightPlacePage({ id }) {
  if (!findNight(id)) await ready();
  const v = findNight(id);
  if (!v) return { title: t('nv.title'), nav: 'living', body: html`${topBar({ title: t('nv.title'), back: `#${PATH}` })}${notFound(t('place.none'), t('place.noneText'))}` };
  const closed = closureOf(v.id);
  const fact = (label, value) => html`<div><dt>${label}</dt><dd>${value || html`<span class="muted">${t('nv.noInfo')}</span>`}</dd></div>`;
  const at = v.lat && { lat: v.lat, lng: v.lng, name: v.title };
  return {
    title: v.title, nav: 'living',
    body: html`${topBar({ title: t('nv.title'), back: `#${PATH}`, actions: html`<button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button>` })}
      ${v.shot ? html`<figure class="noi-shot"><div class="vm-hero">${photo(v.shot.src, v.title)}</div><figcaption class="bus-hint">${t('place.photoBy', { by: v.shot.by })} · <a href="${v.shot.page}" target="_blank" rel="noopener">${v.shot.license}</a></figcaption></figure>`
        : html`<div class="nv-hero tone-${v.cats[0]}">${icon(catIcon(v.cats[0]))}<small>${t('nv.noPhoto')}</small></div>`}
      <h2 class="law-title">${v.title}</h2>${v.sub && html`<p class="muted">${v.sub}</p>`}
      <p class="nv-tags">${stateTag(v)}${trustTag(v)}</p>
      <p class="place-about">${v.text}</p>
      ${closed && html`<p class="notice notice-warn">${icon('alert')}<span>${t('nv.closure', { from: formatDate(closed.from), to: formatDate(closed.to) })}</span></p>`}
      ${v.conflict && html`<p class="notice notice-warn">${icon('alert')}<span>${t('nv.conflict')}</span></p>`}
      ${at ? html`<div class="btn-row"><button class="btn btn-quiet" data-map>${icon('map-pin')}${t('map.view')}</button><button class="btn btn-primary" data-directions>${icon('navigation')}${t('contact.directions')}</button></div>${v.near && html`<p class="bus-hint">${pinNote(v)}</p>`}` : html`<p class="notice">${icon('map-pin')}<span>${t('nv.noPoint')}</span></p>`}
      <dl class="facts card law-facts">${fact(t('nv.type'), v.cats.map((c) => t(`nv.cat.${c}`)).join(', '))}${fact(t('field.area'), areaName(v.area))}
        ${fact(t('place.address'), (v.address[0] || v.address[1]) && html`${v.address[0] && html`<span lang="zh-Hant">${v.address[0]}</span><br>`}${v.address[1]}`)}
        ${fact(t('place.hours'), v.hoursText && html`<span lang="${/\p{Script=Han}/u.test(v.hoursText) ? 'zh-Hant' : 'en'}">${v.hoursText}</span>`)}${fact(t('place.price'), v.price)}${v.age && fact(t('nv.age'), v.age)}
        ${fact(t('nv.rating'), '')}${fact(t('nv.phone'), v.phone && html`<a href="tel:${v.phone.replace(/[^\d+]/g, '')}">${v.phone}</a>`)}
        ${fact(t('nv.site'), v.site && /^https?:\/\//.test(v.site) && html`<a href="${v.site}" target="_blank" rel="noopener">${host(v.site)}</a>`)}${fact(t('nv.checked'), formatDate(v.verified ?? v.checked))}</dl>
      <section><h2 class="bus-h">${t('nv.sources')}</h2><ul class="nv-sources">${v.sources.map((x) => html`<li><a href="${x.url}" target="_blank" rel="noopener">${x.label ?? host(x.url)}${icon('external-link')}</a>${x.official && html` <small>${t('nv.official')}</small>`}</li>`)}</ul>
      <p class="bus-hint">${t('nv.sourceNote')}</p></section>`,
    mount(root) {
      root.querySelector('[data-map]')?.addEventListener('click', () => openMap({ ...at, mode: 'walking' }));
      root.querySelector('[data-directions]')?.addEventListener('click', () => openDirections(at));
    },
  };
}
