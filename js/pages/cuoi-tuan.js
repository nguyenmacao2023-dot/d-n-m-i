// "Chủ nhật này làm gì" (#/cuoi-tuan): gợi ý cho ngày nghỉ, gom từ dữ liệu web ĐÃ CÓ. Trang này không tự viết thêm nơi, sự kiện, giá hay giờ nào.
//   sự kiện 7 ngày tới: services/events.js (trang Sự kiện) · ngày lễ: data/holidays.js (trang Lịch) · nơi miễn phí hoặc có ghi giá: data/places.js (trang Địa điểm)
//   thời tiết ngày nghỉ: services/weather.js · bài cộng đồng có gắn link sự kiện: services/social.js · ngày nghỉ trong Lịch ca: sổ trên máy (ctm17:lich-ca)
// Luật chọn và xếp nằm ở js/core/cuoi-tuan.js (có bài thử, không AI). Ngày nghỉ của người dùng chỉ lưu trên máy (ctm17:cuoi-tuan).
import { t, lang, dataLang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { areaName } from '../core/config.js';
import { readStore, writeStore } from '../core/storage.js';
import { macaoDay, addDays } from '../core/event-time.js';
import { dayOf, fromDay } from '../core/lunar.js';
import { WINDOW, cleanChoice, restDay, shiftDayOff, weekdayOf, pickEvents, rankPlaces, isRainy, postsByEvent } from '../core/cuoi-tuan.js';
import { getEvents, checkEvents } from '../services/events.js';
import { getForecast, checkWeather, onWeather, codeOf } from '../services/weather.js';
import { listFeed } from '../services/social.js';
import { findRef } from '../services/links.js';
import { eventsFrom } from '../data/holidays.js';
import { PLACES } from '../data/places.js';
import { areaAt } from '../data/venues.js';
import { sayTime } from '../data/event-words.js';
import { titleOf } from './events.js';
import { pageHead } from '../ui/sketch.js';
import { bellButton } from '../ui/components.js';
import { weatherArt } from '../ui/weather-art.js';
import { openDirections } from '../ui/directions.js';
import { shareUrl } from '../ui/actions.js';
import { openSheet, toast } from '../ui/overlay.js';

const KEY = 'cuoi-tuan';
const SHOWN = { onDay: 6, others: 4, places: 6 }; // mục "Tất cả" chỉ hiện chừng này; còn lại có đường sang trang đầy đủ
const FILTERS = ['all', 'event', 'place', 'free'];
const LOCALE = { vi: 'vi-VN', 'zh-CN': 'zh-CN', en: 'en-GB', id: 'id-ID', tl: 'fil-PH' }[lang];
const say = (iso, options) => new Intl.DateTimeFormat(LOCALE, { ...options, timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
const SUNDAY = '2023-01-01'; // một Chủ nhật bất kỳ, để lấy tên thứ
const weekdayName = (n, width = 'long') => say(addDays(SUNDAY, n), { weekday: width });
const dayMonth = (iso) => say(iso, lang === 'zh-CN' ? { month: 'numeric', day: 'numeric' } : { day: '2-digit', month: '2-digit' }).replace('-', '/'); // có máy viết 03-01, cả web viết 03/01
const dayLine = (iso) => `${say(iso, { weekday: 'long' })}, ${dayMonth(iso)}`;
const dayShort = (iso) => `${say(iso, { weekday: 'short' })} ${dayMonth(iso)}`;
const isoOf = (dayNumber) => { const { y, m, d } = fromDay(dayNumber); return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };

const placeName = (l) => (lang === 'zh-CN' ? l.cn : l.en || l.zh);
const timeOf = (e) => (!e.time ? '' : lang === 'zh-CN' ? e.time.cn : sayTime(e.time.zh, dataLang) ?? '');
const areaOf = (e) => { const a = e.place.map(areaAt).find((x) => x && x !== 'other'); return a ? areaName(a) : ''; };
const pinOf = (e) => e.place.find((l) => l.lat);
const EVENT_ICON = { show: 'megaphone', expo: 'image-plus', sport: 'zap', festival: 'sparkles', other: 'calendar' };
const tag = (text, tone = '') => html`<span class="ct-tag ${tone}">${text}</span>`;
const acts = (kind, id, canGo) => html`<div class="ct-acts">${canGo && html`<button class="btn btn-primary" data-go="${kind}:${id}">${icon('navigation')}<span>${t('contact.directions')}</span></button>`}<button class="btn btn-quiet" data-invite="${kind}:${id}">${icon('share-2')}<span>${t('ct.invite')}</span></button></div>`;

/** Thẻ sự kiện: tên, một dòng ngày · giờ · nơi · khu lấy từ nguồn, nhãn miễn phí chỉ khi nguồn ghi miễn phí. */
const eventCard = (e, date, posts) => {
  const pin = pinOf(e);
  const meta = [dayShort(date), timeOf(e), e.place[0] && placeName(e.place[0]), areaOf(e)].filter(Boolean);
  return html`<article class="card ct-card" data-card="event" data-key="${e.key}">
    <span class="ct-face">${icon(EVENT_ICON[e.type] ?? 'calendar')}</span>
    <div class="ct-main"><h3><a href="#/su-kien/${e.key}">${titleOf(e)}</a></h3><p class="ct-meta">${meta.join(' · ')}</p></div>
    ${(e.free || e.paid || posts?.length > 0) && html`<p class="ct-tags">${e.free ? tag(t('evt.free'), 'is-free') : e.paid ? tag(t('evt.paid')) : ''}${posts?.length > 0 && html`<a class="ct-tag is-post" href="#/bai/${posts[0].id}">${icon('messages-square')}${t('ct.posts', { n: posts.length })}</a>`}</p>`}
    ${acts('event', e.key, Boolean(pin))}</article>`;
};
/** Thẻ địa điểm: tên, mô tả một dòng và giá đúng như trang Địa điểm ghi. "Miễn phí" chỉ khi dữ liệu ghi miễn phí. */
const placeCard = ({ place: p, kind, indoor }, rain) => html`<article class="card ct-card" data-card="place" data-id="${p.id}" data-kind="${kind}">
  <span class="ct-face is-place">${icon(kind === 'open' ? 'compass' : 'landmark')}</span>
  <div class="ct-main"><h3><a href="#/dia-diem/${p.id}">${p.name}</a></h3><p class="ct-meta">${areaName(p.area)}</p><p class="ct-about">${p.about}</p></div>
  <p class="ct-tags">${kind === 'free' ? tag(t('evt.free'), 'is-free') : kind === 'open' ? tag(t('place.openAir')) : ''}${rain && indoor && tag(t('ct.indoor'), 'is-in')}</p>
  ${kind === 'priced' && html`<p class="ct-price">${icon('ticket')}<span>${p.price}</span></p>`}
  ${acts('place', p.id, true)}</article>`;

/* Dự báo tới sau thì vẽ lại trang đang mở. services/weather.js không có cách gỡ người nghe, nên chỉ đăng ký đúng một hàm cho cả phiên. */
let painter = null;
const repaint = () => painter?.();
const readChoice = () => cleanChoice(readStore(KEY, null));
const shiftBook = () => { const v = readStore('lich-ca', null); return v && typeof v === 'object' ? v.days : null; };

export async function weekendPage() {
  let choice = readChoice();
  let filter = 'all';
  let posts = {}; // bài cộng đồng theo sự kiện; đọc sau khi trang đã hiện
  const today = () => macaoDay();
  const model = () => {
    const now = today();
    const day = restDay(choice, now);
    const state = getEvents();
    const { onDay, others } = pickEvents(state.items, { day, today: now });
    const forecast = getForecast();
    const wx = forecast.days.find((d) => d.date === day) ?? null;
    const sky = wx && codeOf(wx);
    const rain = Boolean(sky && isRainy(sky.art));
    const last = addDays(now, WINDOW - 1);
    const holidays = eventsFrom(dayOf(now)).map((h) => ({ ...h, date: isoOf(h.day) })).filter((h) => h.date <= last);
    const off = shiftDayOff(shiftBook(), now);
    return { now, day, state, onDay, others, wx, sky, rain, forecast, holidays, off: off && off !== day ? off : null, places: rankPlaces(PLACES, { day, rain }) };
  };

  const dayPicker = (m) => html`<section class="ct-pick" aria-label="${t('ct.myDay')}"><h2>${t('ct.myDay')}</h2>
    <div class="chips chips-wrap thiep-chips ct-days" role="group" aria-label="${t('ct.myDay')}">${[1, 2, 3, 4, 5, 6, 0].map((n) => html`<button class="chip" data-weekday="${n}" aria-pressed="${String(weekdayOf(m.day) === n)}" aria-label="${weekdayName(n)}">${weekdayName(n, 'short')}</button>`)}</div>
    ${m.off && html`<p class="notice ct-shift" data-shift>${icon('m-cal')}<span>${t('ct.shift', { day: dayLine(m.off) })} <button class="text-btn" data-use-shift="${m.off}">${t('ct.shiftUse')}</button></span></p>`}
    ${choice.date === m.day && html`<p class="muted ct-from" data-from-shift>${t('ct.fromShift')}</p>`}</section>`;
  const weather = (m) => html`<a class="card ct-wx" href="#/thoi-tiet" data-wx="${m.wx ? (m.rain ? 'rain' : 'dry') : 'none'}">${weatherArt(m.sky?.art ?? 'cloudy')}
    <span class="ct-wx-text"><b>${t('ct.wx', { day: dayLine(m.day) })}</b>
      ${m.wx ? html`<span>${Math.round(m.wx.temp.low)}–${Math.round(m.wx.temp.high)}°C${m.sky.key && ` · ${t(`weather.sky.${m.sky.key}`)}`}</span>${m.rain && html`<span class="ct-rain" data-rain>${t('ct.rain')}</span>`}`
        : html`<span>${t(m.forecast.loading ? 'forecast.loading' : 'ct.noWx')}</span>`}</span>${icon('chevron-right')}</a>`;
  const holidayRows = (m) => m.holidays.length > 0 && html`<nav class="ct-holidays" aria-label="${t('ct.holidays')}">${m.holidays.map((h) => html`<a class="card ct-holiday ${h.date === m.day ? 'is-day' : ''}" href="#/lich" data-holiday="${h.date}">
    <span class="ct-face is-holiday">${icon('m-cal')}</span><span class="ct-main"><b>${h.name}${h.forName && ` (${h.forName})`}</b><small>${dayLine(h.date)}${h.official && ` · ${t('ct.official')}`}</small></span>${icon('chevron-right')}</a>`)}</nav>`;
  const eventStatus = (m) => {
    if (m.state.items) return m.state.status === 'failed' || m.state.status === 'offline' || m.state.old ? html`<p class="muted ct-note" data-events-old>${t('ct.eventsOld')}</p>` : '';
    return html`<p class="card ct-none" data-events-wait role="status">${t(m.state.status === 'loading' ? 'evt.loading' : m.state.status === 'offline' ? 'evt.offlineNone' : 'evt.failedNone')}</p>`;
  };
  const view = () => {
    const m = model();
    const free = filter === 'free';
    const showEvents = filter !== 'place';
    const showPlaces = filter !== 'event';
    const cut = (list, n) => (filter === 'all' ? list.slice(0, n) : list);
    const onDay = m.onDay.filter((e) => !free || e.free);
    const others = m.others.filter((x) => !free || x.event.free);
    const places = m.places.filter((x) => !free || x.kind === 'free');
    const hidden = filter === 'all' && (m.onDay.length > SHOWN.onDay || m.others.length > SHOWN.others);
    const nothing = m.state.items && !onDay.length && !others.length;
    return html`${pageHead(m.day === m.now ? t('ct.hToday') : t('ct.h', { day: say(m.day, { weekday: 'long' }) }), bellButton())}
      <p class="ct-when" data-day="${m.day}">${t('ct.when', { day: dayLine(m.day) })}</p>
      ${dayPicker(m)}${weather(m)}${holidayRows(m)}
      <div class="chips chips-wrap thiep-chips ct-filters" role="group" aria-label="${t('ct.filter')}">${FILTERS.map((f) => html`<button class="chip" data-filter="${f}" aria-pressed="${String(f === filter)}">${t(`ct.f.${f}`)}</button>`)}</div>
      ${showEvents && html`<section class="ct-sec" data-sec="events"><h2>${t('ct.onDay', { day: dayLine(m.day) })}</h2>
        ${eventStatus(m)}
        ${cut(onDay, SHOWN.onDay).map((e) => eventCard(e, m.day, posts[e.key]))}
        ${m.state.items && !onDay.length && (free || !nothing) && html`<p class="card ct-none" data-none="day">${t(free ? 'ct.noneFree' : 'ct.noneDay')}</p>`}
        ${others.length > 0 && html`<h2>${t('ct.others')}</h2>${cut(others, SHOWN.others).map((x) => eventCard(x.event, x.date, posts[x.event.key]))}`}
        ${nothing && !free && html`<p class="muted ct-note" data-none="week">${t('ct.noneWeek')}</p>`}
        <a class="tl-row ct-more" href="#/su-kien?khi=week">${icon('m-cal')}<span>${t(hidden ? 'ct.moreEvents' : 'ct.allEvents')}</span>${icon('chevron-right')}</a></section>`}
      ${showPlaces && html`<section class="ct-sec" data-sec="places"><h2>${t(free ? 'ct.placesFree' : 'ct.places')}</h2>
        ${m.rain && html`<p class="muted ct-note">${t('ct.rainNote')}</p>`}
        ${cut(places, SHOWN.places).map((x) => placeCard(x, m.rain))}
        <a class="tl-row ct-more" href="#/dia-diem">${icon('m-heart')}<span>${t('ct.allPlaces')}</span>${icon('chevron-right')}</a></section>`}
      <p class="muted ct-about-page">${t('ct.about')}</p>
      <p class="muted small only-here">${icon('lock')} ${t('ct.onlyHere')}</p>`;
  };

  return {
    title: t('ct.title'), nav: 'living',
    body: html`<div class="ct" data-ct>${view()}</div>`,
    mount(root, signal) {
      const box = root.querySelector('[data-ct]');
      const paint = () => { if (box.isConnected) box.innerHTML = String(view()); };
      const save = (next) => { choice = cleanChoice(next); if (!writeStore(KEY, choice)) toast(t('error.storage'), 'error'); paint(); };
      const find = (ref) => { const [kind, id] = ref.split(/:(.*)/); const m = model(); return kind === 'event' ? [...m.onDay, ...m.others.map((x) => x.event)].find((e) => e.key === id) : m.places.find((x) => x.place.id === id)?.place; };
      box.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.weekday !== undefined) { save({ weekday: Number(b.dataset.weekday), date: null }); return; }
        if (b.dataset.useShift) { save({ ...choice, date: b.dataset.useShift }); return; }
        if (b.dataset.filter) { filter = b.dataset.filter; paint(); return; }
        if (b.dataset.go) {
          const [kind] = b.dataset.go.split(':'); const item = find(b.dataset.go);
          if (!item) return;
          const pin = kind === 'event' ? pinOf(item) : item;
          openDirections({ lat: pin.lat, lng: pin.lng, name: kind === 'event' ? titleOf(item) : item.name });
          return;
        }
        if (b.dataset.invite) {
          const [kind, id] = b.dataset.invite.split(/:(.*)/); const item = find(b.dataset.invite);
          if (!item) return;
          const name = kind === 'event' ? titleOf(item) : item.name;
          const url = shareUrl(kind === 'event' ? `#/su-kien/${id}` : `#/dia-diem/${id}`);
          const text = t('ct.inviteText', { day: dayLine(model().day), name });
          if (navigator.share) { try { await navigator.share({ title: name, text, url }); return; } catch (error) { if (error.name === 'AbortError') return; } } // người dùng đóng bảng chia sẻ; lỗi khác thì dùng hộp bên dưới
          openSheet(t('ct.invite'), html`<p class="share-url">${text} ${url}</p><nav class="menu-list card" aria-label="${t('ct.invite')}"><button data-action="copy" data-text="${`${text} ${url}`}">${icon('copy')}<span>${t('share.copy')}</span></button></nav>`);
        }
      }, { signal });
      // Dữ liệu tới sau thì vẽ lại: lịch sự kiện, dự báo, rồi bài cộng đồng có gắn sự kiện đang gợi ý.
      painter = paint;
      onWeather(repaint); // đăng ký một lần cho cả phiên; rời trang thì painter về null
      signal?.addEventListener('abort', () => { if (painter === paint) painter = null; });
      checkWeather();
      checkEvents().then(async () => {
        paint();
        const m = model();
        const keys = [...m.onDay, ...m.others.map((x) => x.event)].map((e) => e.key);
        if (!keys.length) return;
        const feed = await listFeed({ tab: 'community', pageSize: 30 }).catch((error) => { console.warn('Chưa đọc được bài cộng đồng:', error.message); return null; });
        posts = postsByEvent(feed?.items, keys, findRef);
        if (Object.keys(posts).length) paint();
      });
    },
  };
}
