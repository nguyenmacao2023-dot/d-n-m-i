// Cơ quan & Dịch vụ công (#/co-quan, #/co-quan/:id). Dữ liệu nhập tay từ trang chính thức: js/data/gov-places.js (nơi) và js/data/gov-tasks.js (việc).
import { t, lang } from '../core/i18n.js';
import { html, raw } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { AREAS, areaName } from '../core/config.js';
import { formatDate } from '../core/format.js';
import { topBar, photo, notFound, badge } from '../ui/components.js';
import { buildHash, parseHash, replaceRoute, openedCount, keepCount } from '../core/router.js';
import { OFFICES, TYPES, SOS_LINES, STALE_DAYS, CHECKED, getOffice, findOffices } from '../data/gov-places.js';
import { TASKS, NEEDS, tasksAt } from '../data/gov-tasks.js';
import { getArticle } from '../data/law.js';
import { metres, inMacao } from '../services/bus.js';
import { macaoDay } from '../core/event-time.js';
import { sources, translated } from '../ui/discover.js';
import { mountStops } from '../ui/near-stops.js';
import { openMap, openDirections } from '../ui/directions.js';

const PAGE = 20;
const ROOT = '#/co-quan';
const AREA_IDS = [...AREAS.map((a) => a.id), 'other'];
const LOOK = { admin: 'landmark', papers: 'file-text', work: 'briefcase-business', hospital: 'heart-pulse', clinic: 'heart-pulse', park: 'footprints', transport: 'bus', social: 'users', learn: 'bookmark', safety: 'shield-check', other: 'info' };
const TONE = { papers: 'blue', stay: 'gold', work: 'orange', doctor: 'red', er: 'red', park: 'green', service: 'slate', near: 'purple' };
const areaLabel = (id) => (id === 'other' ? t('evt.area.other') : areaName(id));
const zhLang = raw('lang="zh-Hant"');
const old = (day) => (Date.parse(macaoDay()) - Date.parse(day)) / 864e5 > STALE_DAYS;
const away = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1).replace('.', ['vi', 'id'].includes(lang) ? ',' : '.')} km`);
const dial = (n) => `tel:${n.length > 4 ? '+853' : ''}${n.replace(/\D/g, '')}`;
const out = (href, label) => html`<a class="evt-link" href="${href}" target="_blank" rel="noopener">${label}${icon('external-link')}</a>`;
const picture = (p) => (p.photo ? photo(p.photo.small, p.name) : html`<span class="photo is-none"><span class="photo-empty">${icon(LOOK[p.types[0]])}<small>${t('place.noPhoto')}</small></span></span>`);

let here = null; // vị trí người dùng vừa cho xem; chỉ giữ trong lúc mở ứng dụng, không lưu, không gửi đi đâu

/* Chữ thêm để tìm: tên thủ tục bằng cả ba thứ tiếng. */
const taskWords = (p) => (p.reused ? '' : tasksAt(p.id).flatMap((x) => x.titles).join(' '));

/** Lọc và xếp. Tách khỏi giao diện để kiểm thử. */
export function pickOffices({ q = '', can = '', loai = '', khu = '', gan = false }, from = null) {
  const need = NEEDS.find((n) => n.id === can);
  const list = findOffices(q, taskWords).filter((p) => (!khu || p.area === khu) && (!loai || p.types.includes(loai)) && (!need?.types || (can === 'er' ? p.er : p.types.some((x) => need.types.includes(x)))));
  if (from && (gan || need?.near)) return list.filter((p) => p.lat).map((p) => ({ ...p, far: metres(from, p) })).sort((a, b) => a.far - b.far);
  if (!need || q) return list;
  const jobs = TASKS.filter((x) => x.need.includes(can)); // nơi làm được nhiều việc khớp nhất đứng trước
  const score = (p) => (p.reused ? 0 : jobs.filter((x) => x.at.includes(p.id)).length * 2 + (p.main ? 1 : 0));
  return list.sort((a, b) => score(b) - score(a));
}

const card = (p) => html`<article class="card place gov"><div class="place-photo">${picture(p)}</div><div class="place-main"><p class="gov-kind">${p.types.slice(0, 2).map((k) => t(`gov.type.${k}`)).join(' · ')}</p><h2><a class="stretched" href="${p.href}">${p.name}</a></h2>${lang !== 'zh-CN' && html`<small lang="zh-Hant">${p.zh}</small>`}<p>${p.does[0] ?? p.about ?? p.note}</p>
  ${p.addr && html`<p class="gov-addr" ${zhLang}>${p.addr[0]}</p>`}<span class="place-area">${icon('map-pin')}${areaLabel(p.area)}${p.far != null && html` · ${away(p.far)}`}</span></div></article>`;

/* Một việc: mở ra mới thấy chi tiết. Nút "Nơi làm" chỉ có ở trang danh sách. */
const taskRow = (x, { open = false, places = true } = {}) => {
  const line = (label, value) => value && html`<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const bullets = (items, tag) => (items.length ? html`${raw(`<${tag}>`)}${items.map((i) => html`<li>${i}</li>`)}${raw(`</${tag}>`)}` : '');
  return html`<details class="card gov-task" data-task="${x.id}" ${open ? raw('open') : ''}><summary><b>${x.title}</b>${icon('chevron-down')}</summary>
    <dl class="facts law-facts gov-stack">${line(t('gov.who'), x.who)}${line(t('gov.docs'), bullets(x.docs, 'ul'))}${line(t('gov.steps'), bullets(x.steps, 'ol'))}${line(t('gov.fee'), x.fee)}${line(t('gov.time'), x.time)}
    ${line(t('gov.booking'), x.book && out(x.book, t('gov.bookOpen')))}${line(t('gov.where'), places && x.at.map((id) => { const p = getOffice(id); return html`<a class="evt-link" href="${p.href}">${p.name}${icon('chevron-right')}</a>`; }))}
    ${line(t('gov.source'), html`${[x.url, x.url2].filter(Boolean).map((u) => html`${out(u, 'gov.mo')}${lang !== 'zh-CN' && out(translated(u), t('gov.translate'))}`)}<small>${t('gov.checkedOn', { date: formatDate(x.checked) })}</small>`)}</dl></details>`;
};

/* Số khẩn cấp tách hẳn khỏi số hỏi đáp. */
const sos = () => html`<section class="gov-sos" aria-label="${t('gov.sos')}"><h2>${icon('phone')}${t('gov.sos')}</h2><div>${SOS_LINES.map(([n, key]) => html`<a href="${dial(n)}"><b>${n}</b><small>${t(`gov.sos.${key}`)}</small></a>`)}</div><p>${t('gov.sosHint')}</p></section>`;

const govSources = () => sources([[t('gov.src.gov'), 'https://www.gov.mo/', t('gov.src.govNote')], [t('place.src.mgto'), 'https://www.macaotourism.gov.mo/', t('gov.src.mgtoNote')], ['OpenStreetMap', 'https://www.openstreetmap.org/copyright', t('gov.src.osmNote')], [t('place.src.photos'), '', t('place.src.photosNote')]]);
const manual = () => html`<p class="bus-hint gov-manual">${t('gov.manual', { date: formatDate(CHECKED) })}${old(CHECKED) && html` <b>${t('gov.verify')}</b>`}</p>`;

function readState() {
  const { can, loai, khu, gan, q = '', viec } = parseHash().query;
  const one = (value, all) => (all.includes(value) ? value : '');
  return { can: one(can, NEEDS.map((n) => n.id)), loai: one(loai, TYPES), khu: one(khu, AREA_IDS), gan: Boolean(gan), q: q.slice(0, 60).trim(), viec: one(viec, TASKS.map((x) => x.id)) };
}

export async function agenciesPage() {
  let shown = openedCount(PAGE);
  let note = '';
  const sorted = (s) => here && (s.gan || NEEDS.find((n) => n.id === s.can)?.near);
  const list = () => {
    const s = readState();
    const found = pickOffices(s, here);
    const jobs = s.viec ? TASKS.filter((x) => x.id === s.viec) : s.can ? TASKS.filter((x) => x.need.includes(s.can)) : [];
    return html`${note && html`<p class="notice notice-warn" role="alert">${icon('alert')}<span>${note}</span></p>`}
      ${s.can === 'er' && html`<p class="notice notice-warn">${icon('alert')}<span>${t('gov.erNote')}</span></p>`}
      ${jobs.length > 0 && html`<h2 class="bus-h">${t('gov.tasks')}</h2><p class="bus-hint">${t('gov.tasksHint')}</p><div class="gov-tasks">${jobs.map((x) => taskRow(x, { open: x.id === s.viec }))}</div>`}
      ${found.length ? html`<h2 class="bus-h">${s.can ? t('gov.where') : t('gov.places')}</h2><p class="bus-hint" role="status">${t('gov.count', { n: found.length })}${sorted(s) && html` · ${t('gov.byDistance')}`}</p><div class="place-list">${found.slice(0, shown).map(card)}</div>
        ${found.length > shown && html`<button class="btn btn-quiet btn-block evt-more" data-more>${t('gov.more', { n: found.length - shown })}</button>`}`
        : html`<p class="muted bus-none">${t('gov.noMatch')}</p><button class="btn btn-quiet btn-block" data-clear>${t('gov.clear')}</button>`}`;
  };
  const s0 = readState();
  const chip = (id, label) => html`<button class="chip" data-type="${id}" ${id === s0.loai ? raw('aria-current="true"') : ''}>${label}</button>`;
  return {
    title: t('dc.offices.title'), nav: 'home',
    body: html`${topBar({ title: t('dc.offices.title'), back: '#/kham-pha-macao', actions: html`<button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button>` })}<div class="dp is-wide">
      <form class="searchbar" role="search" data-gov-search>${icon('search')}<input type="search" name="q" value="${s0.q}" placeholder="${t('gov.placeholder')}" aria-label="${t('gov.placeholder')}" autocomplete="off" maxlength="60"><button type="submit" aria-label="${t('search.label')}">${icon('search')}</button></form>
      <section class="gov-need" aria-labelledby="gov-need"><h2 class="bus-h" id="gov-need">${t('gov.needTitle')}</h2><div role="group" aria-labelledby="gov-need">${NEEDS.map((n) => html`<button data-need="${n.id}" aria-pressed="${String(n.id === s0.can)}">${badge(n.icon, TONE[n.id])}<span>${t(`gov.need.${n.id}`)}</span></button>`)}</div></section>
      ${sos()}
      <div class="chips" role="group" aria-label="${t('gov.type')}" data-types>${chip('', t('gov.anyType'))}${TYPES.map((k) => chip(k, t(`gov.type.${k}`)))}</div>
      <div class="gov-row"><button class="chip is-near" data-near aria-pressed="${String(Boolean(sorted(s0)))}">${icon('locate-fixed')}${t('gov.near')}</button><label><span class="sr-only">${t('field.area')}</span><select data-area><option value="">${t('area.all')}</option>${AREA_IDS.map((id) => html`<option value="${id}" ${id === s0.khu ? raw('selected') : ''}>${areaLabel(id)}</option>`)}</select></label></div>
      <div data-list aria-live="polite">${list()}</div>
      ${manual()}${govSources()}</div>`,
    mount(root) {
      const box = root.querySelector('[data-list]');
      const input = root.querySelector('[data-gov-search] input');
      const area = root.querySelector('[data-area]');
      const near = root.querySelector('[data-near]');
      const paint = () => {
        const s = readState();
        box.innerHTML = String(list());
        root.querySelectorAll('[data-need]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.need === s.can)));
        root.querySelectorAll('[data-type]').forEach((b) => (b.dataset.type === s.loai ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
        near.setAttribute('aria-pressed', String(Boolean(sorted(s))));
        area.value = s.khu;
      };
      const show = (next) => { shown = PAGE; note = ''; replaceRoute(buildHash('/co-quan', { ...readState(), gan: readState().gan ? 1 : '', viec: '', ...next })); keepCount(PAGE); paint(); };
      /* Định vị chỉ khi người dùng bấm. Từ chối hoặc đang ở ngoài Macao thì vẫn có danh sách, kèm lời nhắc chọn khu vực. */
      const locate = () => {
        const fail = (key) => { near.disabled = false; here = null; note = t(key); if (box.isConnected) paint(); };
        if (!navigator.geolocation) { fail('gov.noGeo'); return; }
        near.disabled = true;
        navigator.geolocation.getCurrentPosition(({ coords }) => {
          const at = { lat: coords.latitude, lng: coords.longitude };
          if (!inMacao(at)) { fail('gov.outside'); return; }
          near.disabled = false;
          here = at;
          note = '';
          if (box.isConnected) paint();
        }, (error) => fail(error.code === 1 ? 'gov.denied' : 'gov.geoFailed'), { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
      };
      let timer;
      input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { if (input.isConnected) show({ q: input.value.trim() }); }, 200); }); // đã sang trang khác thì thôi, không ghi đè địa chỉ của trang đó
      root.querySelector('[data-gov-search]').addEventListener('submit', (e) => { e.preventDefault(); e.stopPropagation(); clearTimeout(timer); show({ q: input.value.trim() }); input.blur(); });
      root.querySelector('.gov-need').addEventListener('click', (e) => {
        const id = e.target.closest('[data-need]')?.dataset.need;
        if (!id) return;
        const off = id === readState().can;
        input.value = '';
        show({ can: off ? '' : id, loai: '', q: '', gan: '' });
        if (!off && NEEDS.find((n) => n.id === id).near) locate();
        if (!off) box.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      });
      root.querySelector('[data-types]').addEventListener('click', (e) => { const b = e.target.closest('[data-type]'); if (b) show({ loai: b.dataset.type, can: '' }); });
      area.addEventListener('change', () => show({ khu: area.value }));
      near.addEventListener('click', () => {
        const on = near.getAttribute('aria-pressed') === 'true';
        const wasNeed = NEEDS.find((n) => n.id === readState().can)?.near;
        show({ gan: on ? '' : 1, ...(on && wasNeed ? { can: '' } : {}) });
        if (!on) locate();
      });
      box.addEventListener('click', (e) => {
        if (e.target.closest('[data-more]')) { shown += PAGE; keepCount(shown); box.innerHTML = String(list()); box.querySelectorAll('.place-list h2 a')[shown - PAGE]?.focus({ preventScroll: true }); }
        if (e.target.closest('[data-clear]')) { input.value = ''; show({ can: '', loai: '', khu: '', q: '', gan: '' }); }
      });
    },
  };
}

const PARTS = { er: 'gov.part.er', spec: 'gov.part.spec', gp: 'gov.part.gp' };
export async function agencyPage({ id }) {
  const p = getOffice(id);
  const head = (actions = '') => topBar({ title: t('dc.offices.title'), back: ROOT, actions });
  if (!p) return { title: t('dc.offices.title'), nav: 'home', body: html`${head()}${notFound(t('gov.none'), t('gov.noneText'))}` };
  const fact = (label, value) => value && html`<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const jobs = tasksAt(p.id);
  const want = parseHash().query.viec;
  const laws = p.law.map((x) => getArticle(x, macaoDay())).filter(Boolean);
  const names = [[t('gov.name.zh'), p.zh, 'zh-Hant'], [t(p.ownEn ? 'gov.name.enOwn' : 'gov.name.en'), p.en, 'en'], [t('gov.name.pt'), p.pt, 'pt']].filter(([, n]) => n && n !== p.name);
  const caption = p.photo && html`<figcaption>${t('place.photoBy', { by: p.photo.by })} · <a href="${p.photo.page}" target="_blank" rel="noopener">${p.photo.license}</a></figcaption>`;
  return {
    title: p.name, nav: 'home',
    body: html`${head(html`<button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button>`)}<div class="dp">
      ${p.photo ? html`<figure class="place-hero">${photo(p.photo.src, p.name, { eager: true })}${caption}</figure>` : html`<p class="gov-nophoto">${badge(LOOK[p.types[0]], 'green')}<span>${t('gov.noPhoto')}</span></p>`}
      <h2 class="law-title">${p.name}</h2><p class="muted" lang="zh-Hant">${lang === 'zh-CN' ? p.zh !== p.name && p.zh : p.zh}</p>
      <p class="place-tags"><span class="place-area">${icon('map-pin')}${areaLabel(p.area)}</span>${p.types.map((k) => html`<a href="${buildHash('/co-quan', { loai: k })}">${t(`gov.type.${k}`)}</a>`)}${p.private && html`<span class="evt-status">${t('gov.private')}</span>`}${old(p.checked) && html`<span class="evt-status is-unsure">${t('gov.verify')}</span>`}</p>
      ${p.about && html`<p class="place-about">${p.about}</p>`}
      ${p.lat ? html`<div class="btn-row"><button class="btn btn-quiet" data-map>${icon('map-pin')}${t('map.view')}</button><button class="btn btn-primary" data-directions>${icon('navigation')}${t('contact.directions')}</button></div>` : html`<p class="notice">${icon('info')}<span>${t('gov.noPoint')}</span></p>`}
      ${p.note && html`<p class="notice notice-warn">${icon('alert')}<span>${p.note}</span></p>`}
      ${p.does.length > 0 && html`<h2 class="bus-h">${t('gov.does')}</h2><ul class="gov-does">${p.does.map((x) => html`<li>${x}</li>`)}</ul>`}
      ${p.parts.length > 0 && html`<h2 class="bus-h">${t('gov.parts')}</h2><dl class="facts card law-facts gov-stack">${p.parts.map(([k, x]) => fact(t(PARTS[k]), x))}</dl>`}
      ${jobs.length > 0 && html`<h2 class="bus-h">${t('gov.tasksHere')}</h2><p class="bus-hint">${t('gov.tasksHint')}</p><div class="gov-tasks">${jobs.map((x) => taskRow(x, { open: x.id === want, places: x.at.length > 1 }))}</div>`}
      <h2 class="bus-h">${t('gov.contact')}</h2>
      <dl class="facts card law-facts">${names.map(([label, n, code]) => fact(label, html`<span lang="${code}">${n}</span>`))}${fact(t('place.address'), p.addr && html`<span lang="zh-Hant">${p.addr[0]}</span>${p.addr[1] && html`<br><span lang="pt">${p.addr[1]}</span>`}`)}${fact(t('gov.phone'), p.tel.length > 0 && p.tel.map(([n, key]) => html`<a class="evt-link gov-tel" href="${dial(n)}">${n}</a><small>${t(`gov.tel.${key ?? 'main'}`)}</small><br>`))}
        ${fact('Email', p.mail && html`<a class="evt-link" href="mailto:${p.mail}">${p.mail}</a>`)}${fact(t('gov.web'), p.web && out(p.web, p.web.replace(/^https?:\/\/(www\.)?|\/$/g, '')))}${fact(t('gov.hours'), p.hours ?? t('gov.noHours'))}${fact(t('gov.fee'), p.fee)}${fact(t('gov.booking'), p.book && out(p.book, t('gov.bookOpen')))}${fact(t('gov.checked'), html`${formatDate(p.checked)}<br><small>${t('gov.byHand')}</small>`)}</dl>
      ${p.urls.map((u, i) => html`<a class="ev-source" href="${u}" target="_blank" rel="noopener">${t('gov.official')}${p.urls.length > 1 ? ` ${i + 1}` : ''}${icon('external-link')}</a>`)}
      ${lang !== 'zh-CN' && html`<p class="bus-hint">${t('gov.sourceLang')} ${out(translated(p.urls[0]), t('gov.translate'))}</p>`}
      ${laws.length > 0 && html`<h2 class="bus-h">${t('gov.laws')}</h2>${laws.map((a) => html`<a class="bus-row" href="#/phap-luat/${a.id}"><span class="bus-pin">${icon('scale')}</span><span class="bus-main"><b>${a.title}</b></span>${icon('chevron-right')}</a>`)}`}
      <section data-stops></section>
      <p class="bus-hint gov-manual">${t('gov.disclaimer')}</p>${govSources()}</div>`,
    mount(root) {
      if (!p.lat) return;
      root.querySelector('[data-map]').addEventListener('click', () => openMap({ lat: p.lat, lng: p.lng, name: p.name, text: p.addr?.[0] ?? p.zh, mode: 'transit' }));
      root.querySelector('[data-directions]').addEventListener('click', () => openDirections({ lat: p.lat, lng: p.lng, name: p.name }));
      mountStops(root.querySelector('[data-stops]'), p);
    },
  };
}
