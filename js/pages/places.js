// Địa điểm du lịch (#/dia-diem, #/dia-diem/:id). Dữ liệu ở js/data/places.js, mỗi nơi ghi rõ nguồn tọa độ, ảnh và giờ mở cửa.
import { t, lang } from '../core/i18n.js';
import { html, raw } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { AREAS, areaName } from '../core/config.js';
import { fold, formatDate } from '../core/format.js';
import { topBar, photo, notFound } from '../ui/components.js';
import { buildHash, parseHash, replaceRoute } from '../core/router.js';
import { PLACES, getPlace } from '../data/places.js';
import { loadBus, nearest } from '../services/bus.js';
import { openMap, directionsTo, sources } from '../ui/discover.js';

const stay = ([a, b]) => (a % 60 || b % 60 ? t('place.minutes', { a, b }) : t('place.hoursLong', { a: a / 60, b: b / 60 }));
const other = (p) => [p.names.zh, lang === 'en' ? p.names.vi : p.names.en].filter((n) => n && n !== p.name).join(' · ');
const picture = (p, eager = false) => (p.photo ? photo(eager ? p.photo.src : p.photo.small, p.name, { eager }) : html`<span class="photo is-none"><span class="photo-empty">${icon('landmark')}<small>${t('place.noPhoto')}</small></span></span>`);
const card = (p) => html`<article class="card place"><div class="place-photo">${picture(p)}</div><div class="place-main"><h2><a class="stretched" href="#/dia-diem/${p.id}">${p.name}</a></h2><small lang="zh-Hant">${p.names.zh}</small><p>${p.about}</p><span class="place-area">${icon('map-pin')}${areaName(p.area)}</span>${p.closed && html`<span class="nw-tag is-scam place-closed">${t('place.closed')}</span>`}</div></article>`;

export async function placesPage() {
  const state = () => { const { khu, q = '' } = parseHash().query; return { khu: AREAS.some((a) => a.id === khu) ? khu : '', q: q.slice(0, 60).trim() }; };
  const list = () => { const { khu, q } = state(); const words = fold(q).split(/\s+/).filter(Boolean); const found = PLACES.filter((p) => (!khu || p.area === khu) && words.every((w) => fold([p.name, ...Object.values(p.names), p.about].join(' ')).includes(w))); return found.length ? html`<div class="place-list">${found.map(card)}</div>` : html`<p class="muted bus-none">${t('place.noMatch')}</p>`; };
  const chips = () => { const { khu, q } = state(); return ['', ...AREAS.map((a) => a.id)].map((id) => html`<button class="chip" data-area="${id}" ${id === khu ? raw('aria-current="true"') : ''}>${id ? AREAS.find((a) => a.id === id).short ?? areaName(id) : t('filter.all')}</button>`); };
  return {
    title: t('dc.places.title'), nav: 'home',
    body: html`${topBar({ title: t('dc.places.title'), back: '#/kham-pha-macao' })}<div class="dp is-wide">
      <form class="searchbar" role="search" data-place-search>${icon('search')}<input type="search" name="q" value="${state().q}" placeholder="${t('place.placeholder')}" aria-label="${t('place.placeholder')}" autocomplete="off" maxlength="60"><button type="submit" aria-label="${t('search.label')}">${icon('search')}</button></form>
      <div class="chips" role="group" aria-label="${t('field.area')}" data-areas>${chips()}</div>
      <div data-places aria-live="polite">${list()}</div>
      ${placeSources()}</div>`,
    mount(root) {
      const input = root.querySelector('[data-place-search] input');
      const areas = root.querySelector('[data-areas]');
      const show = (next) => { replaceRoute(buildHash('/dia-diem', { ...state(), ...next })); root.querySelector('[data-places]').innerHTML = String(list()); };
      let timer;
      input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => show({ q: input.value.trim() }), 200); });
      root.querySelector('[data-place-search]').addEventListener('submit', (e) => { e.preventDefault(); e.stopPropagation(); clearTimeout(timer); show({ q: input.value.trim() }); input.blur(); });
      areas.addEventListener('click', (e) => { const b = e.target.closest('[data-area]'); if (!b) return; show({ khu: b.dataset.area }); areas.querySelectorAll('button').forEach((x) => (x === b ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current'))); });
    },
  };
}

const placeSources = () => sources([['OpenStreetMap', 'https://www.openstreetmap.org/copyright', t('place.src.osm')], [t('place.src.mgto'), 'https://www.macaotourism.gov.mo/', t('place.src.mgtoNote')], [t('place.src.photos'), '', t('place.src.photosNote')]]);

export async function placePage({ id }) {
  const p = getPlace(id);
  if (!p) return { title: t('dc.places.title'), nav: 'home', body: html`${topBar({ title: t('dc.places.title'), back: '#/dia-diem' })}${notFound(t('place.none'), t('place.noneText'))}` };
  const fact = (label, value) => value && html`<div><dt>${label}</dt><dd>${value}</dd></div>`;
  return {
    title: p.name, nav: 'home',
    body: html`${topBar({ title: t('dc.places.title'), back: '#/dia-diem', actions: html`<button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button>` })}<div class="dp">
      <figure class="place-hero">${picture(p, true)}${p.photo && html`<figcaption>${t('place.photoBy', { by: p.photo.by })} · <a href="${p.photo.page}" target="_blank" rel="noopener">${p.photo.license}</a></figcaption>`}</figure>
      <h2 class="law-title">${p.name}</h2><p class="muted" lang="zh-Hant">${other(p)}</p>
      <p class="place-about">${p.about}</p>
      <div class="btn-row"><button class="btn btn-quiet" data-map>${icon('map-pin')}${t('map.view')}</button><a class="btn btn-primary" href="${directionsTo(p, 'transit')}" target="_blank" rel="noopener noreferrer">${icon('navigation')}${t('contact.directions')}</a></div>
      ${p.note && html`<p class="notice notice-warn">${icon('alert')}<span>${p.note}</span></p>`}
      <dl class="facts card law-facts">${fact(t('field.area'), areaName(p.area))}${fact(t('place.address'), p.address && html`<span lang="zh-Hant">${p.address[0]}</span><br><span lang="pt">${p.address[1]}</span>`)}${fact(t('place.hours'), p.hours ?? t(p.open ? 'place.openAir' : 'place.noHours'))}${fact(t('place.price'), p.price)}${fact(t('place.spend'), p.stay && stay(p.stay))}${fact(t('place.asOf'), p.asOf && formatDate(p.asOf))}${fact(t('law.checked'), formatDate(p.checked))}</dl>
      ${p.official ? html`<a class="ev-source" href="${p.official}" target="_blank" rel="noopener">${t('place.official')}${icon('external-link')}</a>` : ''}
      <section data-stops></section>
      ${placeSources()}</div>`,
    mount(root) {
      root.querySelector('[data-map]').addEventListener('click', () => openMap({ ...p, text: p.names.zh, mode: 'transit' }));
      const box = root.querySelector('[data-stops]');
      loadBus().then((bus) => {
        if (!box.isConnected) return;
        box.innerHTML = String(html`<h2 class="bus-h">${t('place.stops')}</h2><p class="bus-hint">${t('bus.straight')}</p>${nearest(bus, p, 3).map(({ stop, far }) => html`<a class="bus-row" href="#/xe-buyt/tram/${encodeURIComponent(stop.id)}"><span class="bus-pin">${icon('bus')}</span><span class="bus-main">${stop.name ? html`<b>${stop.name}</b><small lang="zh-Hant">${stop.zh}</small>` : html`<b lang="zh-Hant">${stop.zh}</b>`}<span class="bus-chips">${[...new Set(stop.routes.map((r) => r.route.id))].slice(0, 9).map((n) => html`<i>${n}</i>`)}</span></span><span class="bus-far">${Math.round(far / 10) * 10} m</span>${icon('chevron-right')}</a>`)}`);
      }, () => {}); // không tải được thì trang địa điểm vẫn đầy đủ
    },
  };
}
