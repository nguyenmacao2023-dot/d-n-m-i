// Xe buýt Macao: tìm tuyến và trạm (#/xe-buyt), một tuyến (#/xe-buyt/tuyen/:id), một trạm (#/xe-buyt/tram/:id).
// Mọi giờ ở đây là giờ theo lịch. Giờ xe đến thật chỉ có ở trang của DSAT, ứng dụng không tự đếm ngược.
import { t } from '../core/i18n.js';
import { html, raw } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { formatDate } from '../core/format.js';
import { topBar, notFound } from '../ui/components.js';
import { toast } from '../ui/overlay.js';
import { buildHash, parseHash, replaceRoute } from '../core/router.js';
import { todayInMacao, isoOf } from '../core/lunar.js';
import { loadBus, findBus, nearest, routesAt, timetable, changesFor, mentions, readable, OFFICIAL, DATASET, signName } from '../services/bus.js';
import { PLACES } from '../data/bus-text.js';
import { newsBox, mountNews, sources } from '../ui/discover.js';
import { stopPhoto } from '../ui/stop-photo.js';
import { openMap, openDirections } from '../ui/directions.js';
import { findPlaces } from '../data/places.js';

const LIST = 12;
const OLD_DAYS = 60;
const FAR = 5000; // trạm gần nhất xa hơn 5 km: người xem không ở Macao
const today = () => isoOf(todayInMacao());
const routeHref = (id, dir = 0) => buildHash(`/xe-buyt/tuyen/${encodeURIComponent(id)}`, { chieu: dir || '' });
const stopHref = (id) => `#/xe-buyt/tram/${encodeURIComponent(id)}`;

/** Tên trạm: chữ đọc được đứng trước nếu có, chữ trên biển trạm luôn hiện. */
const names = (zh, name = readable(zh)) => (name ? html`<b>${name}</b><small lang="zh-Hant">${zh}</small>` : html`<b lang="zh-Hant">${zh}</b>`);
/** Tuyến vòng có trạm đầu trùng trạm cuối: nói tới trạm giữa đường để biết xe đi về đâu. */
const stopFar = (d) => d.stops[Math.floor(d.stops.length / 2)].zh;
const ends = (dir, loop) => html`<span class="bus-ends"><span>${names(dir.from)}</span>${icon(loop ? 'refresh-cw' : 'arrow-right')}<span>${loop ? html`<b>${t('bus.loopShort')}</b><small>${t('bus.via', { name: readable(stopFar(dir)) || stopFar(dir) })}</small>` : names(dir.to)}</span></span>`;
/** Mã trạm và khu vực: phân biệt các trạm trùng tên. Chữ đầu của mã là khu vực. */
const where = (id) => `${id} · ${t({ M: 'area.peninsula.short', T: 'bus.areaTaipa', C: 'area.coloane' }[id[0]] ?? 'area.all')}`;
const plate = (id) => html`<span class="bus-no">${id}</span>`;
const isNight = (id) => /^N\d/.test(id);

const dataNote = (date) => { const old = Date.parse(today()) - Date.parse(date) > OLD_DAYS * 86400000; return html`<p class="notice ${old ? 'notice-warn' : ''}">${icon(old ? 'alert' : 'clock')}<span><b>${t('bus.byTimetable')}</b> ${t(old ? 'bus.dataOld' : 'bus.dataDate', { date: formatDate(date) })}</span></p>`; };
const liveLink = () => html`<a class="btn btn-outline btn-block" href="${OFFICIAL}" target="_blank" rel="noopener">${icon('bus')}${t('bus.live')}${icon('external-link')}</a><p class="bus-hint">${t('bus.liveHint')}</p>`;
const busSources = (date) => sources([[t('bus.src.data'), DATASET, t('bus.src.dataNote', { date: formatDate(date) })], [t('bus.src.dsat'), OFFICIAL, t('bus.src.dsatNote')], [t('bus.src.news'), 'https://www.gov.mo/zh-hant/news-search/?category_id=&entity_id=991', t('bus.src.newsNote')]]);

const stopRow = (s, more = '') => html`<a class="bus-row" href="${stopHref(s.id)}"><span class="bus-pin">${icon('map-pin')}</span><span class="bus-main">${names(s.zh, s.name)}<small>${where(s.id)}</small><span class="bus-chips">${[...new Set(s.routes.map((r) => r.route.id))].slice(0, 9).map((id) => html`<i>${id}</i>`)}${new Set(s.routes.map((r) => r.route.id)).size > 9 && html`<i>…</i>`}</span></span>${more}${icon('chevron-right')}</a>`;
const routeRow = (r) => html`<a class="bus-row" href="${routeHref(r.id)}">${plate(r.id)}<span class="bus-main">${ends(r.dirs[0], r.loop)}</span>${icon('chevron-right')}</a>`;

/* Vị trí chỉ giữ trong bộ nhớ của trang đang mở: không lưu, không gửi đi. */
let here = null;
const distance = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

function results(bus, { q, gan }) {
  if (gan && here) {
    const list = nearest(bus, here);
    if (list[0].far > FAR) return html`<p class="notice">${icon('info')}<span>${t('bus.farAway')}</span></p>`;
    return html`<h2 class="bus-h">${t('bus.nearTitle')}</h2><p class="bus-hint">${t('bus.straight')}</p>${list.map(({ stop, far }) => stopRow(stop, html`<span class="bus-far">${distance(far)}</span>`))}`;
  }
  if (q) {
    const found = findBus(bus, q);
    const sights = findPlaces(q).slice(0, 3);
    if (!found.routes.length && !found.stops.length && !sights.length) return html`<p class="muted bus-none">${t('bus.noMatch', { q })}</p>`;
    return html`${sights.length > 0 && html`<h2 class="bus-h">${t('bus.sights')}</h2>${sights.map((p) => html`<a class="bus-row" href="#/dia-diem/${p.id}"><span class="bus-pin">${icon('landmark')}</span><span class="bus-main"><b>${p.name}</b><small lang="zh-Hant">${p.names.zh}</small></span>${icon('chevron-right')}</a>`)}`}
      ${found.routes.length > 0 && html`<h2 class="bus-h">${t('bus.routes', { n: found.routes.length })}</h2>${found.routes.map(routeRow)}`}
      ${found.stops.length > 0 && html`<h2 class="bus-h">${t('bus.stops', { n: found.stops.length })}</h2>${found.stops.slice(0, LIST).map((s) => stopRow(s))}${found.stops.length > LIST && html`<p class="bus-hint">${t('bus.moreStops', { n: LIST })}</p>`}`}`;
  }
  const group = (title, list) => html`<h2 class="bus-h">${title}</h2><div class="bus-plates">${list.map((r) => html`<a href="${routeHref(r.id)}" aria-label="${t('bus.route', { id: r.id })}">${r.id}</a>`)}</div>`;
  return html`${group(t('bus.dayRoutes'), bus.routes.filter((r) => !isNight(r.id)))}${group(t('bus.nightRoutes'), bus.routes.filter((r) => isNight(r.id)))}`;
}

export async function busPage() {
  const bus = await loadBus();
  const state = () => { const { q = '', gan } = parseHash().query; return { q: q.slice(0, 60).trim(), gan: Boolean(gan) }; };
  return {
    title: t('dc.bus.title'), nav: 'home',
    body: html`${topBar({ title: t('dc.bus.title'), back: '#/kham-pha-macao' })}<div class="dp">
      ${dataNote(bus.date)}
      <form class="searchbar" role="search" data-bus-search>${icon('search')}<input type="search" name="q" value="${state().q}" placeholder="${t('bus.placeholder')}" aria-label="${t('bus.placeholder')}" autocomplete="off" maxlength="60"><button type="submit" aria-label="${t('search.label')}">${icon('search')}</button></form>
      <div class="chips bus-quick"><button class="chip is-near" data-near>${icon('locate-fixed')}${t('bus.near')}</button>${PLACES.map((zh) => { const name = readable(zh) || readable(`氹仔${zh}`) || zh; return html`<button class="chip" data-place="${zh}" data-say="${name}">${name.split(',')[0]}</button>`; })}</div>
      <div data-bus-results aria-live="polite">${results(bus, state())}</div>
      ${liveLink()}
      ${newsBox('bus', { title: t('bus.news'), none: t('bus.noNews') })}
      ${busSources(bus.date)}</div>`,
    mount(root) {
      const box = root.querySelector('[data-bus-results]');
      const input = root.querySelector('[data-bus-search] input');
      const show = (query) => { replaceRoute(buildHash('/xe-buyt', query)); box.innerHTML = String(results(bus, state())); };
      let timer;
      input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { if (input.isConnected) show({ q: input.value.trim() }); }, 200); }); // đã sang trang khác thì thôi, không ghi đè địa chỉ của trang đó
      root.querySelector('[data-bus-search]').addEventListener('submit', (e) => { e.preventDefault(); e.stopPropagation(); clearTimeout(timer); show({ q: input.value.trim() }); input.blur(); });
      root.querySelector('.bus-quick').addEventListener('click', (e) => {
        const place = e.target.closest('[data-place]');
        if (place) { input.value = place.dataset.place; show({ q: input.value }); return; }
        const near = e.target.closest('[data-near]');
        if (!near) return;
        if (!navigator.geolocation) { toast(t('bus.noGeo'), 'error'); return; }
        near.disabled = true;
        navigator.geolocation.getCurrentPosition(({ coords }) => {
          near.disabled = false;
          here = { lat: coords.latitude, lng: coords.longitude };
          if (!box.isConnected) return;
          input.value = '';
          show({ gan: 1 });
        }, (error) => { near.disabled = false; toast(t(error.code === 1 ? 'bus.geoDenied' : 'bus.geoFailed'), 'error'); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
      });
      mountNews(root);
    },
  };
}

const changeCard = (c) => html`<article class="notice notice-warn bus-change">${icon('alert')}<span>${c.text} <a href="${c.source}" target="_blank" rel="noopener">DSAT, ${formatDate(c.issued)}${icon('external-link')}</a></span></article>`;
const every = ({ min, max }) => (min === max ? t('bus.every1', { n: min }) : t('bus.every', { min, max }));
function hours(route) {
  const groups = timetable(route);
  return html`<section class="card bus-times"><h2>${t('bus.hours')}</h2><p class="bus-hint">${t(route.loop ? 'bus.hoursLoop' : 'bus.hoursBoth')}</p>
    ${groups.map((g) => html`<h3>${g.period}</h3>${g.rows.length ? html`<p class="bus-first"><span>${t('bus.first')} <b>${g.first}</b></span><span>${t('bus.last')} <b>${g.last}</b></span></p>
      <table><thead class="sr-only"><tr><th>${t('bus.colTime')}</th><th>${t('bus.colEvery')}</th></tr></thead><tbody>${g.rows.map((r) => html`<tr><td>${r.start} – ${r.end}</td><td>${every(r)}</td></tr>`)}</tbody></table>` : html`<p class="muted">${t('bus.noService')}</p>`}`)}</section>`;
}

export async function busRoutePage({ id }) {
  const bus = await loadBus();
  const route = bus.routes.find((r) => r.id === id);
  if (!route) return { title: t('dc.bus.title'), nav: 'home', body: html`${topBar({ title: t('dc.bus.title'), back: '#/xe-buyt' })}${notFound(t('bus.noRoute'), t('bus.noRouteText'))}` };
  const dir = parseHash().query.chieu === '1' && route.dirs[1] ? 1 : 0;
  const now = route.dirs[dir];
  return {
    title: t('bus.route', { id }), nav: 'home',
    body: html`${topBar({ title: t('bus.route', { id }), back: '#/xe-buyt', actions: html`<button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button>` })}<div class="dp">
      <section class="card bus-card">${plate(id)}<div>${ends(now, route.loop)}</div></section>
      ${changesFor(id, today()).map(changeCard)}
      ${dataNote(bus.date)}
      ${route.dirs.length > 1 && html`<nav class="chips chips-fit" aria-label="${t('bus.direction')}">${route.dirs.map((d, i) => html`<a class="chip" data-replace href="${routeHref(id, i)}" ${i === dir ? raw('aria-current="true"') : ''}>${t('bus.towards', { name: readable(d.to) || d.to })}</a>`)}</nav>`}
      <section class="card bus-line"><h2>${t('bus.stops', { n: now.stops.length })}</h2><ol>${now.stops.map((s, i) => html`<li><a href="${stopHref(s.id)}"><span>${names(s.zh, s.name)}</span><i>${now.bays[i]}</i></a></li>`)}</ol></section>
      ${hours(route)}
      ${liveLink()}
      ${newsBox('bus', { title: t('bus.newsFor', { id }), none: t('bus.noNewsFor', { id }) })}
      ${busSources(bus.date)}</div>`,
    mount(root) { mountNews(root, { pick: (n) => mentions(n.title, id) }); },
  };
}

export async function busStopPage({ id }) {
  const bus = await loadBus();
  const stop = bus.stops.find((s) => s.id === id);
  if (!stop) return { title: t('dc.bus.title'), nav: 'home', body: html`${topBar({ title: t('dc.bus.title'), back: '#/xe-buyt' })}${notFound(t('bus.noStop'), t('bus.noStopText'))}` };
  const list = (to = '') => {
    const found = routesAt(stop, to);
    if (!found.length) return html`<p class="muted bus-none">${to ? t('bus.noDirect', { q: to }) : t('bus.lastStop')}</p>`;
    return found.map((r) => { const d = r.route.dirs[r.dir]; return html`<a class="bus-row" href="${routeHref(r.route.id, r.dir)}">${plate(r.route.id)}<span class="bus-main"><small>${t(r.target ? 'bus.getOff' : r.route.loop ? 'bus.loop' : 'bus.to')}</small>${r.target ? names(r.target.zh, r.target.name) : names(r.route.loop ? stopFar(d) : d.to)}<small>${r.target ? t('bus.after', { n: r.count }) : ''}${stop.bays.length > 1 ? html` ${t('bus.bay', { id: r.bay })}` : ''}</small></span>${icon('chevron-right')}</a>`; });
  };
  return {
    title: stop.name || stop.zh, nav: 'home',
    body: html`${topBar({ title: t('bus.stop'), back: '#/xe-buyt', actions: html`<button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button>` })}<div class="dp">
      <section class="card bus-stop"><h2>${names(stop.zh, stop.name)}</h2>${signName(stop.zh) && signName(stop.zh) !== stop.name && html`<p class="bus-hint">${t('bus.sign')} <span lang="pt">${signName(stop.zh)}</span></p>`}<p class="bus-hint">${t('bus.stopId', { id: where(stop.id) })}</p>
        ${stopPhoto(stop.id, stop.name || stop.zh)}
        <div class="btn-row"><button class="btn btn-quiet" data-map>${icon('map-pin')}${t('map.view')}</button><button class="btn btn-primary" data-directions>${icon('navigation')}${t('bus.walk')}</button></div></section>
      ${dataNote(bus.date)}
      <section><h2 class="bus-h">${t('bus.routesHere')}</h2>
        <label class="bus-to">${icon('navigation')}<input type="search" data-to placeholder="${t('bus.whereTo')}" aria-label="${t('bus.whereTo')}" autocomplete="off" maxlength="60"></label>
        <div data-to-list aria-live="polite">${list()}</div></section>
      ${liveLink()}${busSources(bus.date)}</div>`,
    mount(root) {
      root.querySelector('[data-map]').addEventListener('click', () => openMap({ ...stop, name: stop.name || stop.zh, text: stop.name ? stop.zh : '', mode: 'walking' }));
      root.querySelector('[data-directions]').addEventListener('click', () => openDirections({ ...stop, name: stop.name || stop.zh }, { mode: 'walking' }));
      const box = root.querySelector('[data-to-list]');
      let timer;
      root.querySelector('[data-to]').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => { box.innerHTML = String(html`${list(e.target.value.trim())}`); }, 200); });
    },
  };
}
