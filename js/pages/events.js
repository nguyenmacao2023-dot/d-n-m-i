// Giải trí & Sự kiện (#/su-kien, #/su-kien/:key). Lịch đọc tự động từ Cục Du lịch Macao và gov.mo qua api/events.mjs.
import { t, dataLang as lang } from '../core/i18n.js'; // dataLang: dữ liệu chưa có bản tiếng Indonesia, người đọc tiếng Indonesia xem bản tiếng Anh
import { html, raw } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { AREAS, areaName } from '../core/config.js';
import { formatDate, formatDateTime, fold } from '../core/format.js';
import { topBar, photo, notFound, emptyState } from '../ui/components.js';
import { toast } from '../ui/overlay.js';
import { buildHash, parseHash, replaceRoute, openedCount, keepCount } from '../core/router.js';
import { statusOf, groupOf, byTime, windowOf, within, macaoDay, current } from '../core/event-time.js';
import { getEvents, checkEvents, refreshEvents, findEvent, getDetail, isSaved, toggleSaved, savedList, savedChange } from '../services/events.js';
import { vietnamese } from '../data/event-names.js';
import { sayTime, cutLinks } from '../data/event-words.js';
import { venuePhoto, areaAt } from '../data/venues.js';
import { inMacao } from '../services/bus.js';
import { mountStops } from '../ui/near-stops.js';
import { sources, translated } from '../ui/discover.js';
import { openMap, openDirections } from '../ui/directions.js';

const CALENDAR = 'https://www.macaotourism.gov.mo/zh-hant/events/';
const GOV = 'https://www.gov.mo/en/event-list/';
const PAGE = 20;
const WHEN = ['', 'today', 'week', 'month', 'next', 'day', 'always', 'past', 'saved'];
/* Nhóm nội dung: dựa vào loại và nhãn do nguồn ghi (api/events.mjs), không đoán theo ảnh. */
const KINDS = {
  tradition: (e) => e.tags.includes('tradition'), season: (e) => e.tags.includes('season'), show: (e) => e.type === 'show', expo: (e) => e.type === 'expo', sport: (e) => e.type === 'sport',
  food: (e) => e.tags.includes('food'), family: (e) => e.tags.includes('family'), other: (e) => e.type === 'other' || (e.type === 'festival' && !e.tags.length),
};
const ICONS = { tradition: 'landmark', season: 'sparkles', show: 'megaphone', expo: 'image-plus', sport: 'zap', food: 'utensils', family: 'users', other: 'calendar' };
const kindsOf = (e) => Object.keys(KINDS).filter((k) => KINDS[k](e));
const AREA_IDS = [...AREAS.map((a) => a.id), 'other'];
const areaLabel = (id) => (id === 'other' ? t('evt.area.other') : areaName(id));
const areasOf = (e) => [...new Set(e.place.map(areaAt).filter(Boolean))];

const own = (v) => (lang === 'zh-CN' ? v.cn : v.zh);
/** Tên hiện chính. Bản tiếng Việt: tên do ban biên tập viết; chưa có thì dùng tên tiếng Anh của nguồn. */
export const titleOf = (e) => (lang === 'zh-CN' ? e.name.cn : (lang === 'vi' && vietnamese(e.name.zh, e.ranges[0]?.[0])?.[0]) || e.name.en || e.name.zh);
const subtitle = (e) => { const title = titleOf(e); return [e.name.zh, lang === 'zh-CN' ? e.name.en : ''].find((n) => n && n !== title) ?? ''; };
const placeName = (l) => (lang === 'zh-CN' ? l.cn : l.en || l.zh);
const placesText = (e) => (!e.place.length ? t('evt.noPlace') : e.place.length > 2 ? t('evt.places', { name: placeName(e.place[0]), n: e.place.length - 1 }) : e.place.map(placeName).join(' · '));
/* Chữ gốc của nguồn: dịch được chắc chắn thì hiện bản dịch, không thì giữ nguyên văn và đánh dấu ngôn ngữ cho máy đọc màn hình. */
const said = (v, cut = (x) => x) => {
  if (!v) return '';
  if (lang === 'zh-CN') return html`<span lang="zh-Hans">${cut(v.cn)}</span>`;
  const text = sayTime(cut(v.zh), lang);
  return text ?? html`<span lang="${/\p{Script=Han}/u.test(v.zh) ? 'zh-Hant' : 'en'}">${cut(v.zh)}</span>`;
};
const rangeText = ([a, b], early) => (a === b ? formatDate(a) : early ? t('evt.until', { b: formatDate(b), a: formatDate(a) }) : `${formatDate(a)} – ${formatDate(b)}`);
const monthText = (m) => (lang === 'en' ? new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-01`)) : t('evt.monthOf', { m: Number(m.slice(5)), y: m.slice(0, 4) }));
function whenText(e, today) {
  if (e.always) return t('evt.always');
  if (!e.ranges.length) return e.month ? t('evt.inMonth', { m: monthText(e.month) }) : t('evt.status.unsure');
  const next = current(e, today) ?? e.ranges.at(-1);
  const more = e.ranges.length - 1;
  return html`${rangeText(next, e.early && e.ranges[0] === next)}${more > 0 && html` <small>${t('evt.moreDates', { n: more })}</small>`}`;
}
const statusTag = (s) => html`<span class="evt-status is-${s}">${t(`evt.status.${s}`)}</span>`;
const moneyTag = (e) => (e.free ? html`<span class="nw-tag is-entry">${t('evt.free')}</span>` : e.paid ? html`<span class="nw-tag is-scam">${t('evt.paid')}</span>` : '');
const picture = (e, big = false) => {
  const p = venuePhoto(e.place);
  return p ? photo(big ? p.src : p.small ?? p.src, t('evt.photoAlt', { place: placeName(p.place) }), { eager: big }) : html`<span class="photo is-none"><span class="photo-empty">${icon(ICONS[kindsOf(e)[0]] ?? 'calendar')}</span></span>`;
};
const saveButton = (e, label = false) => html`<button class="${label ? 'btn btn-quiet' : 'icon-btn'} evt-save" data-save="${e.key}" aria-pressed="${String(isSaved(e.key))}" aria-label="${t(isSaved(e.key) ? 'evt.unsave' : 'evt.save')}">${icon('bookmark')}${label && html`<span>${t(isSaved(e.key) ? 'evt.saved' : 'evt.save')}</span>`}</button>`;
const card = (e, today) => {
  const change = isSaved(e.key) && savedChange(e.key, today);
  const money = e.free || e.paid;
  return html`<article class="card place evt"><div class="place-photo">${picture(e)}</div><div class="place-main"><p class="evt-top">${statusTag(statusOf(e))}${e.changed === 'moved' && html`<span class="evt-status is-cancelled">${t('evt.moved')}</span>`}</p><h2><a class="stretched" href="#/su-kien/${e.key}">${titleOf(e)}</a></h2>
    <p class="evt-line">${icon('calendar')}<span>${whenText(e, today)}</span></p><p class="evt-line">${icon('map-pin')}<span>${placesText(e)}</span></p>${change && html`<p class="evt-line is-changed">${icon('alert')}<span>${t(`evt.change.${change}`)}</span></p>`}${money && html`<p class="evt-tags">${moneyTag(e)}</p>`}</div>${saveButton(e)}</article>`;
};

/** Dòng trạng thái đọc nguồn. */
function readLine({ items, readAt, unread, status, old }) {
  const time = readAt && formatDateTime(readAt);
  const main = status === 'loading' && !items ? t('evt.loading') : !items ? t(status === 'offline' ? 'evt.offlineNone' : 'evt.failedNone') : status === 'offline' ? t('news.offline', { time }) : status === 'failed' ? t('evt.failed', { time }) : old ? t('evt.old', { time }) : t('evt.readAt', { time });
  return { text: [main, unread.length > 0 && t('evt.unread', { list: unread.map((s) => t(`evt.src.${s}`)).join(', ') })].filter(Boolean).join(' '), bad: status === 'failed' || status === 'offline' || old || unread.length > 0 };
}
const eventSources = () => sources([[t('evt.src.mgto'), CALENDAR, t('evt.src.mgtoNote')], [t('evt.src.gov'), GOV, t('evt.src.govNote')], [t('place.src.photos'), '', t('evt.src.photosNote')]]);

/** Mọi chữ có thể dùng để tìm, đã bỏ dấu. */
const keys = new WeakMap();
const searchKey = (e) => {
  if (!keys.has(e)) { const v = vietnamese(e.name.zh); keys.set(e, fold([...(v ?? []), ...Object.values(e.name), ...e.place.flatMap((l) => [l.zh, l.cn, l.en]), e.by?.zh, e.by?.cn, e.spot?.zh, e.spot?.cn, ...kindsOf(e).map((k) => t(`evt.kind.${k}`))].filter(Boolean).join(' '))); }
  return keys.get(e);
};
const matches = (e, q) => { const key = searchKey(e); return fold(q).split(/\s+/).filter(Boolean).every((w) => key.includes(w)); };

function readState() {
  const { khi = '', loai = '', khu = '', gia = '', tt = '', xep = '', ngay = '', q = '' } = parseHash().query;
  const one = (v, list) => (list.includes(v) ? v : '');
  const date = /^\d{4}-\d{2}-\d{2}$/.test(ngay) && !Number.isNaN(Date.parse(ngay)) ? ngay : '';
  return { khi: one(khi, WHEN) === 'day' && !date ? '' : one(khi, WHEN), loai: one(loai, Object.keys(KINDS)), khu: one(khu, AREA_IDS), gia: one(gia, ['free', 'paid']), tt: one(tt, ['now', 'soon']), xep: one(xep, ['area']), ngay: date, q: q.slice(0, 60).trim() };
}
/** Danh sách theo bộ lọc. Tách riêng để kiểm thử được. */
export function pickEvents(state, { items = [], past = [], saved = [] }, now = Date.now()) {
  const { khi, loai, khu, gia, tt, xep, q } = state;
  const window = khi === 'day' ? [state.ngay, state.ngay] : windowOf(khi, now);
  const seen = new Set();
  const pool = khi === 'saved' ? saved : khi === 'past' || (khi === 'day' && state.ngay < macaoDay(now)) ? [...items, ...past] : items;
  const list = pool.filter((e) => {
    if (seen.has(e.key)) return false;
    seen.add(e.key);
    const s = statusOf(e, now);
    if (khi === 'saved') { /* giữ tất cả, kể cả đã qua */ } else if (khi === 'past') { if (s !== 'past') return false; } else if (khi === 'always') { if (s !== 'always') return false; } else if (khi === 'day') { if (e.always || !within(e, window)) return false; } else if (s === 'past' || s === 'always') return false;
    else if (window && !within(e, window)) return s === 'unsure' && e.month === window[0].slice(0, 7) && matchRest(e);
    return matchRest(e);
    function matchRest() {
      return (!loai || KINDS[loai](e)) && (!khu || areasOf(e).includes(khu)) && (!gia || e[gia]) && (!q || matches(e, q))
        && (!tt || (tt === 'now' ? s === 'now' || (s === 'today' && true) : s === 'soon' || s === 'tomorrow'));
    }
  });
  const time = byTime(now);
  const area = (e) => { const i = AREA_IDS.indexOf(areasOf(e)[0]); return i < 0 ? 9 : i; };
  return list.sort(xep === 'area' ? (a, b) => area(a) - area(b) || time(a, b) : time);
}

export async function eventsPage() {
  let shown = openedCount(PAGE);
  const view = () => {
    const state = readState();
    const now = Date.now();
    const today = macaoDay(now);
    const main = getEvents();
    const needPast = state.khi === 'past' || (state.khi === 'day' && state.ngay < today);
    const past = needPast ? getEvents('past') : null;
    const list = pickEvents(state, { items: main.items ?? [], past: past?.items ?? [], saved: savedList() }, now);
    if (!main.items && state.khi !== 'saved') return main.status === 'loading' ? html`<div class="evt-wait" aria-hidden="true">${[1, 2, 3].map(() => html`<div class="sk"></div>`)}</div>` : emptyState({ iconName: 'wifi-off', title: t('evt.cannot'), text: t('evt.cannotText'), action: html`<div class="btn-row"><button class="btn btn-primary" data-evt-refresh>${icon('refresh-cw')}${t('action.retry')}</button><a class="btn btn-quiet" href="${CALENDAR}" target="_blank" rel="noopener">${t('evt.goSource')}${icon('external-link')}</a></div>` });
    const next = windowOf('next', now)[0].slice(0, 7);
    const nextOut = state.khi === 'next' && main.items && !main.months.includes(next);
    const hint = nextOut ? t('evt.nextNot', { m: monthText(next) }) : state.khi === 'always' ? t('evt.alwaysHint') : state.khi === 'past' ? t('evt.pastHint') : state.khi === 'saved' ? t('evt.savedHint') : '';
    const grouped = state.xep !== 'area' && ['', 'today', 'week', 'month', 'next', 'day'].includes(state.khi);
    const part = list.slice(0, shown);
    let last = null;
    const area = (e) => areasOf(e)[0] ?? '';
    return html`${hint && html`<p class="notice">${icon('info')}<span>${hint}</span></p>`}${needPast && past.status === 'loading' && !past.items && html`<p class="bus-hint">${t('evt.loading')}</p>`}${needPast && ['failed', 'offline'].includes(past.status) && html`<p class="notice notice-warn">${icon('alert')}<span>${t('evt.pastFailed')}</span></p>`}
      <p class="bus-hint">${t('evt.count', { n: list.length })}</p>
      ${list.length ? html`<div class="place-list">${part.map((e) => { const g = state.xep === 'area' ? `a${area(e)}` : grouped ? groupOf(e, now) : null; const head = g !== last && g !== null && (state.xep === 'area' ? (area(e) ? areaLabel(area(e)) : t('evt.noPlace')) : t(`evt.group.${g}`)); last = g; return html`${head && html`<h2 class="evt-group">${head}</h2>`}${card(e, today)}`; })}</div>${list.length > part.length && html`<button class="btn btn-quiet btn-block evt-more" data-evt-more>${t('evt.more', { n: list.length - part.length })}</button>`}`
    : html`<p class="muted bus-none">${t(state.khi === 'saved' && !savedList().length ? 'evt.savedNone' : 'evt.none')}</p>`}`;
  };
  const chip = (key, id, label, iconName) => html`<button class="chip" data-key="${key}" data-value="${id}" ${id === readState()[key] ? raw('aria-current="true"') : ''}>${iconName && icon(iconName)}${label}</button>`;
  const select = (key, label, options) => html`<label><span>${label}</span><select data-select="${key}">${options.map(([id, text]) => html`<option value="${id}" ${id === readState()[key] ? raw('selected') : ''}>${text}</option>`)}</select></label>`;
  const s = readState();
  return {
    title: t('evt.title'), nav: 'home',
    body: html`${topBar({ title: t('evt.title'), back: '#/kham-pha-macao' })}<div class="dp is-wide">
      <form class="searchbar" role="search" data-evt-search>${icon('search')}<input type="search" name="q" value="${s.q}" placeholder="${t('evt.placeholder')}" aria-label="${t('evt.placeholder')}" autocomplete="off" maxlength="60"><button type="submit" aria-label="${t('search.label')}">${icon('search')}</button></form>
      <div class="chips" role="group" aria-label="${t('evt.when')}" data-pick>${WHEN.filter((w) => w !== 'day').map((w) => chip('khi', w, t(`evt.when.${w || 'all'}`)))}</div>
      <div class="chips place-types" role="group" aria-label="${t('evt.kind')}" data-pick>${chip('loai', '', t('evt.kind.all'))}${Object.keys(KINDS).map((k) => chip('loai', k, t(`evt.kind.${k}`), ICONS[k]))}</div>
      <details class="evt-filter" ${s.khu || s.gia || s.tt || s.xep || s.khi === 'day' ? raw('open') : ''}><summary>${icon('sliders-horizontal')}${t('evt.filter')}${icon('chevron-down')}</summary><div class="evt-selects">
        ${select('gia', t('evt.price'), [['', t('evt.anyPrice')], ['free', t('evt.free')], ['paid', t('evt.paid')]])}${select('khu', t('field.area'), [['', t('area.all')], ...AREA_IDS.map((id) => [id, areaLabel(id)])])}
        ${select('tt', t('evt.state'), [['', t('evt.anyState')], ['now', t('evt.status.now')], ['soon', t('evt.status.soon')]])}${select('xep', t('evt.sort'), [['', t('evt.sort.time')], ['area', t('evt.sort.area')]])}
        <label class="evt-day"><span>${t('evt.day')}</span><input type="date" data-evt-day value="${s.khi === 'day' ? s.ngay : ''}" min="2026-01-01" max="2028-12-31"></label></div></details>
      <div class="evt-read"><p class="nw-status" role="status" data-evt-status></p><button class="icon-btn" data-evt-refresh aria-label="${t('evt.refresh')}">${icon('refresh-cw')}</button></div>
      <div data-events aria-live="polite" aria-busy="false">${view()}</div>
      ${eventSources()}</div>`,
    mount(root) {
      const box = root.querySelector('[data-events]');
      const line = root.querySelector('[data-evt-status]');
      const input = root.querySelector('[data-evt-search] input');
      const paint = () => {
        if (!box.isConnected) return;
        const main = getEvents();
        const { text, bad } = readLine(main);
        line.textContent = text;
        line.classList.toggle('is-bad', bad);
        root.querySelector('.evt-read [data-evt-refresh]').disabled = main.status === 'loading';
        box.innerHTML = String(view());
      };
      const load = () => { const { khi, ngay } = readState(); const jobs = [checkEvents()]; if (khi === 'past' || (khi === 'day' && ngay < macaoDay())) jobs.push(checkEvents('past')); jobs.forEach((j) => j.then(paint)); };
      const show = (next) => {
        shown = PAGE;
        const state = { ...readState(), ...next };
        if (state.khi !== 'day') { state.ngay = ''; root.querySelector('[data-evt-day]').value = ''; }
        replaceRoute(buildHash('/su-kien', state));
        keepCount(PAGE);
        root.querySelectorAll('[data-pick] [data-key]').forEach((x) => (x.dataset.value === readState()[x.dataset.key] ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current')));
        load();
        paint();
      };
      let timer;
      input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { if (input.isConnected) show({ q: input.value.trim() }); }, 200); }); // đã sang trang khác thì thôi, không ghi đè địa chỉ của trang đó
      root.querySelector('[data-evt-search]').addEventListener('submit', (e) => { e.preventDefault(); e.stopPropagation(); clearTimeout(timer); show({ q: input.value.trim() }); input.blur(); });
      root.querySelectorAll('[data-pick]').forEach((row) => row.addEventListener('click', (e) => { const b = e.target.closest('[data-key]'); if (b) show({ [b.dataset.key]: b.dataset.value }); }));
      root.querySelectorAll('[data-select]').forEach((el) => el.addEventListener('change', () => show({ [el.dataset.select]: el.value })));
      root.querySelector('[data-evt-day]').addEventListener('change', (e) => show(e.target.value ? { khi: 'day', ngay: e.target.value } : { khi: '', ngay: '' }));
      // Nghe trên khung của trang này, không phải #main: #main còn mãi nên mỗi lần mở trang lại thêm một lần xử lý, bấm Lưu một lần thành lưu rồi bỏ lưu.
      root.querySelector('.dp').addEventListener('click', async (e) => {
        if (e.target.closest('[data-evt-more]')) { const from = shown; shown += PAGE; keepCount(shown); paint(); box.querySelectorAll('.evt h2 a')[from]?.focus({ preventScroll: true }); return; }
        if (onSave(e)) { if (readState().khi === 'saved') paint(); return; }
        if (!e.target.closest('[data-evt-refresh]')) return;
        const jobs = [refreshEvents()];
        if (readState().khi === 'past') jobs.push(refreshEvents('past'));
        paint();
        const [said] = await Promise.all(jobs);
        paint();
        const { status } = getEvents();
        toast(t(said === 'fresh' ? 'evt.justChecked' : status === 'ok' ? 'evt.checked' : status === 'offline' ? 'evt.offlineNone' : 'evt.failedNone'), status === 'ok' ? 'ok' : 'error');
      });
      load();
      paint();
      const tick = setInterval(() => { if (!box.isConnected) clearInterval(tick); else if (!document.hidden) checkEvents().then(() => { if (shown === PAGE) paint(); }); }, 60000); // tự bỏ qua khi chưa đủ 30 phút; vẽ lại để trạng thái theo đúng giờ
    },
  };
}
/** Nút lưu dùng chung cho danh sách và trang chi tiết. */
function onSave(e) {
  const b = e.target.closest('[data-save]');
  if (!b) return false;
  const item = findEvent(b.dataset.save) ?? savedList().find((x) => x.key === b.dataset.save);
  const now = item ? toggleSaved(item) : null;
  if (now === null) { toast(t('evt.cannotSave'), 'error'); return true; }
  b.setAttribute('aria-pressed', String(now));
  b.setAttribute('aria-label', t(now ? 'evt.unsave' : 'evt.save'));
  if (b.querySelector('span')) b.querySelector('span').textContent = t(now ? 'evt.saved' : 'evt.save');
  toast(t(now ? 'evt.savedToast' : 'evt.unsavedToast'));
  return true;
}

/* ---- Trang một sự kiện ---- */
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const blockRow = (r) => {
  const cut = r.k === 'price' && r.links.length ? cutLinks : (x) => x;
  const text = lang === 'zh-CN' ? cut(r.v) : ['time', 'price', 'both'].includes(r.k) ? sayTime(cut(r.v), lang) ?? cut(r.v) : r.v;
  const isHan = lang !== 'zh-CN' && /\p{Script=Han}/u.test(text);
  const onlyLinks = ['site', 'mail'].includes(r.k) && r.links.length > 0;
  return html`<div><dt>${t(`evt.row.${r.k}`)}</dt><dd>${!onlyLinks && html`<span ${isHan ? raw('lang="zh-Hant"') : ''}>${text}</span>`}${r.links.map((u) => html` <a class="evt-link" href="${u}" target="_blank" rel="noopener noreferrer nofollow">${host(u)}${icon('external-link')}</a>`)}</dd></div>`;
};
function detailView(e, detail) {
  const blocks = lang === 'zh-CN' ? detail.cn : detail.zh;
  if (!blocks.length) return '';
  return html`<h2 class="bus-h">${t(blocks.length > 1 ? 'evt.sessions' : 'evt.details')}</h2><p class="bus-hint">${t(lang === 'zh-CN' ? 'evt.detailsHintCn' : 'evt.detailsHint')}</p>
    ${blocks.map((b) => html`<section class="card evt-block ${b.rows.length ? '' : 'is-head'}">${b.head.length > 0 && html`<h3 ${lang === 'zh-CN' ? '' : raw('lang="zh-Hant"')}>${b.head.join(' · ')}</h3>`}${b.rows.length > 0 && html`<dl class="facts law-facts">${b.rows.map(blockRow)}</dl>`}</section>`)}`;
}

export async function eventPage({ id }) {
  if (!findEvent(id)) await checkEvents();
  let e = findEvent(id);
  if (!e) { await checkEvents('past'); e = findEvent(id); }
  e ??= savedList().find((x) => x.key === id);
  const head = (actions = '') => topBar({ title: t('evt.title'), back: '#/su-kien', actions });
  if (!e) {
    const { status } = getEvents();
    return { title: t('evt.title'), nav: 'home', body: html`${head()}${status === 'ok' ? notFound(t('evt.gone'), t('evt.goneText'), ['#/su-kien', t('evt.title')]) : emptyState({ iconName: 'wifi-off', title: t('evt.cannot'), text: t('evt.cannotText'), action: html`<button class="btn btn-primary" data-action="retry">${icon('refresh-cw')}${t('action.retry')}</button>` })}` };
  }
  const today = macaoDay();
  const status = statusOf(e);
  const v = lang === 'vi' ? vietnamese(e.name.zh, e.ranges[0]?.[0]) : null;
  const pic = venuePhoto(e.place);
  const change = isSaved(e.key) && savedChange(e.key, today);
  const spots = e.place.map((l, i) => ({ ...l, i, can: Boolean(l.lat) && inMacao(l) }));
  const { readAt, old, unread } = getEvents(getEvents().items?.some((x) => x.key === e.key) ? '' : 'past');
  const stale = old || unread.includes(e.src);
  const fact = (label, value) => value && html`<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const dates = e.always ? t('evt.alwaysLong') : e.days ? html`<ul class="evt-dates">${e.days.map(([d, h]) => html`<li>${formatDate(d)}, ${h}</li>`)}</ul>` : e.ranges.length > 1 ? html`<ul class="evt-dates">${e.ranges.map((r) => html`<li>${rangeText(r)}</li>`)}</ul>` : whenText(e, today);
  const price = e.price ? said(e.price, cutLinks) : e.free ? t('evt.free') : t('evt.noPrice');
  return {
    title: titleOf(e), nav: 'home',
    body: html`${head(html`<button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button>`)}<div class="dp">
      <figure class="place-hero">${picture(e, true)}<figcaption>${pic ? html`${t('evt.photoNote', { place: placeName(pic.place) })} ${t('place.photoBy', { by: pic.by })} · <a href="${pic.page}" target="_blank" rel="noopener">${pic.license}</a>` : t('evt.noPhoto')}</figcaption></figure>
      <p class="evt-top">${statusTag(status)}${moneyTag(e)}${kindsOf(e).map((k) => html`<a class="evt-kind" href="${buildHash('/su-kien', { loai: k })}">${t(`evt.kind.${k}`)}</a>`)}</p>
      <h2 class="law-title">${titleOf(e)}</h2>${subtitle(e) && html`<p class="muted" lang="${/\p{Script=Han}/u.test(subtitle(e)) ? 'zh-Hant' : 'en'}">${subtitle(e)}</p>`}${lang === 'vi' && v && e.name.en && e.name.en !== e.name.zh && html`<p class="muted" lang="en">${e.name.en}</p>`}
      ${e.changed && html`<p class="notice notice-warn">${icon('alert')}<span>${t(`evt.changed.${e.changed}`)}</span></p>`}${change && html`<p class="notice notice-warn">${icon('alert')}<span>${t(`evt.change.${change}`)}</span></p>`}${stale && html`<p class="notice notice-warn">${icon('alert')}<span>${t('evt.verify')}</span></p>`}
      ${v?.[1] && html`<section class="evt-intro"><p>${v[1]}</p><p class="bus-hint">${t('evt.ownWords')}</p></section>`}
      <dl class="facts card law-facts">${fact(t('evt.row.date'), dates)}${e.early && fact(t('evt.note'), t('evt.earlyNote', { a: formatDate(e.ranges[0][0]) }))}${!e.days && fact(t('evt.row.time'), e.time ? said(e.time) : t(e.many ? 'evt.manyTimes' : 'evt.noTime'))}${fact(t('evt.row.price'), e.prices && !e.price ? t('evt.manyPrices') : price)}${e.book && fact(t('evt.booking'), t('evt.needBook'))}${fact(t('evt.row.by'), e.by && html`<span ${lang === 'zh-CN' ? '' : raw('lang="zh-Hant"')}>${own(e.by)}</span>`)}</dl>
      <h2 class="bus-h">${t(spots.length > 1 ? 'evt.venues' : 'evt.venue')}</h2>${spots.length ? spots.map((l) => html`<div class="card evt-venue"><p><b>${placeName(l)}</b>${placeName(l) !== l.zh && html` <span lang="zh-Hant">${l.zh}</span>`}${areaAt(l) && html`<small>${areaLabel(areaAt(l))}</small>`}</p>
        ${l.can ? html`<div class="btn-row"><button class="btn btn-quiet" data-map="${l.i}">${icon('map-pin')}${t('map.view')}</button><button class="btn btn-primary" data-directions="${l.i}">${icon('navigation')}${t('contact.directions')}</button></div>` : html`<p class="bus-hint">${t('evt.noPoint')}</p>`}</div>`) : html`<p class="muted">${t('evt.noPlace')}</p>`}
      <p class="bus-hint" data-address hidden></p><section data-stops></section>
      <section data-detail aria-live="polite">${e.src === 'mgto' && e.id && html`<p class="bus-hint">${t('evt.detailLoading')}</p>`}</section>
      <div class="btn-row evt-end">${saveButton(e, true)}<a class="btn btn-primary" href="${e.url}" target="_blank" rel="noopener">${t('evt.source')}${icon('external-link')}</a></div>
      ${lang !== 'zh-CN' && html`<p class="nw-links"><a href="${translated(e.url, e.src === 'gov' ? 'en' : 'zh-TW')}" target="_blank" rel="noopener noreferrer">${t('news.translate')}${icon('languages')}</a></p>`}
      <p class="bus-hint">${t('evt.checkedAt', { src: t(`evt.src.${e.src}`), time: readAt ? formatDateTime(readAt) : '–' })} ${t('evt.beforeGo')}</p>
      ${eventSources()}</div>`,
    mount(root) {
      const at = (i) => { const l = spots[i]; return { lat: l.lat, lng: l.lng, name: placeName(l), text: l.zh }; };
      root.querySelector('.dp').addEventListener('click', (ev) => {
        const m = ev.target.closest('[data-map]');
        const d = ev.target.closest('[data-directions]');
        if (m && root.contains(m) && m.dataset.map) openMap({ ...at(m.dataset.map), mode: 'transit' }); else if (d && root.contains(d) && d.dataset.directions) openDirections(at(d.dataset.directions)); else onSave(ev);
      });
      const box = root.querySelector('[data-detail]');
      getDetail(e).then((detail) => {
        if (!box.isConnected || !detail) return;
        box.innerHTML = String(detailView(e, detail));
        const line = root.querySelector('[data-address]');
        if (detail.address && spots.length === 1) { line.hidden = false; line.lang = lang === 'zh-CN' ? 'zh-Hans' : 'zh-Hant'; line.textContent = own(detail.address); }
      }, () => { if (box.isConnected) box.innerHTML = String(html`<p class="notice notice-warn">${icon('alert')}<span>${t('evt.detailFailed')}</span></p>`); });
      const first = spots.find((l) => l.can);
      if (first) mountStops(root.querySelector('[data-stops]'), first, spots.length > 1 ? placeName(first) : '');
    },
  };
}
