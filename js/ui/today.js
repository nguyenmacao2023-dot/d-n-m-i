// Hai thẻ trên trang chủ: thời tiết Macao và lịch âm. Lịch tính ngay trên máy; thời tiết điền vào sau khi trang đã hiện.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { toast } from './overlay.js';
import { weatherArt, moonArt } from './weather-art.js';
import { clockIn, formatDate, formatDateTime } from '../core/format.js';
import { toLunar, todayInMacao, isoOf } from '../core/lunar.js';
import { eventsOn, eventsFrom } from '../data/holidays.js';
import { solarText, lunarText, yearName, untilText } from './lunar-text.js';
import { getWeather, checkWeather, refreshWeather, retryWeather, onWeather, skyOf, getForecast, codeOf } from '../services/weather.js';

const MACAO_TZ = 'Asia/Macau';
/** Giờ của số đo: cùng ngày thì chỉ ghi giờ. */
export const weatherTime = (at, now = Date.now()) => (todayInMacao(at) === todayInMacao(now) ? clockIn(MACAO_TZ, new Date(at)) : formatDateTime(at));
export const isNight = (at) => { const h = Number(clockIn(MACAO_TZ, new Date(at)).slice(0, 2)); return h < 6 || h >= 18; };
const low = (text) => text.toLocaleLowerCase();
/** Mô tả bầu trời và cảm nhận, bằng ngôn ngữ đang dùng. Từ lạ của nguồn thì giữ nguyên văn. */
export function describe(data) {
  const sky = skyOf(data.sky);
  const words = !sky ? '' : sky.key ? t(`weather.sky.${sky.key}`) : sky.words.en || sky.words.zh;
  const feels = data.feels ? t(`weather.feels.${data.feels}`) : '';
  return { art: sky?.art ?? 'cloudy', sky: words, feels, both: words && feels ? `${words}, ${low(feels)}` : words || feels };
}
export const warningName = (w) => { const level = /^\d+/.exec(w.code ?? '')?.[0]; const color = ['blue', 'yellow', 'orange', 'red', 'black'].find((c) => c === w.code?.toLowerCase()); const extra = level ? t('weather.signal', { n: level }) : color ? t(`weather.color.${color}`) : ''; return [t(`weather.warn.${w.kind}`), extra].filter(Boolean).join(' · '); };
export const degrees = (n) => `${Math.round(n)}°C`;

export function weatherStatus({ data, status, old }) {
  const time = data && weatherTime(data.observedAt);
  if (!data) return status === 'loading' ? t('weather.loading') : '';
  return status === 'updating' ? t('weather.updating') : t(old ? 'weather.oldAt' : 'weather.updatedAt', { time });
}

function weatherBody(state) {
  const { data, status } = state;
  const head = (art, main) => html`<span class="today-head">${art}<span class="today-main"><span class="today-label">${t('weather.place')}</span>${main}</span></span>`;
  if (!data) return html`<a class="today-link" href="#/thoi-tiet">${head(weatherArt('cloudy'), html`<b class="today-big">${status === 'loading' ? '…' : '—'}</b>`)}<span class="today-text">${status === 'loading' ? t('weather.loading') : t('weather.none')}</span></a>
    <span class="today-foot"><span>${status === 'none' ? t('weather.noneShort') : ''}</span></span>`;
  const { art, both } = describe(data);
  return html`<a class="today-link" href="#/thoi-tiet">${head(weatherArt(art, isNight(data.observedAt)), html`<b class="today-big">${degrees(data.temp)}</b>`)}
    <span class="today-text">${both}</span>
    <span class="today-facts"><span>${icon('droplet')}<span class="sr-only">${t('weather.humidity')}</span>${Math.round(data.humidity)}%</span>${data.wind !== null && html`<span>${icon('wind')}<span class="sr-only">${t('weather.wind')}</span>${Math.round(data.wind)} km/h</span>`}</span></a>
    <span class="today-foot"><span>${weatherStatus(state)}</span></span>`;
}

function lunarCard(day) {
  const lunar = toLunar(day);
  const now = eventsOn(day)[0];
  const next = now ?? eventsFrom(day + 1)[0];
  return html`<a class="today-card is-lunar" href="#/lich" data-lunar="${isoOf(day)}">
    <span class="today-head">${moonArt()}<span class="today-main"><span class="today-label">${t('lunar.cardLabel')}</span><b class="today-big">${lunar.isLeap ? lunarText(lunar) : t('lunar.card', { d: lunar.day, m: lunar.month })}</b><span class="today-label">${yearName(lunar.year)}</span></span></span>
    <span class="today-text">${solarText(day, true)}</span>
    <span class="today-foot">${icon('calendar')}<span>${next ? (now ? next.name : `${untilText(next.day, day)}: ${next.name}`) : t('cal.title')}</span>${icon('chevron-right')}</span></a>`;
}

const unreadWarning = (data) => data?.unread?.length > 0 && html`<p class="cal-note">${icon('info')}<span>${t('weather.unread', { list: data.unread.map((k) => t(`weather.warn.${k}`)).join(', ') })}</span></p>`;
const warnings = ({ data, old }) => (data?.warnings.length ? html`<a class="today-warn" href="#/thoi-tiet">${icon('alert')}<span><b>${t('weather.warning')}: ${data.warnings.map(warningName).join('; ')}</b>${old && html`<small>${t('weather.oldAt', { time: weatherTime(data.observedAt) })}</small>`}</span>${icon('chevron-right')}</a>` : '');

/** Cảnh báo thời tiết đứng ngay dưới ô tìm, vì dải thời tiết nằm thấp hơn trong trang. */
export const warningSlot = () => html`<div class="today-alert" data-warnings role="status">${warnings(getWeather())}</div>`;

export const todayCards = () => { const state = getWeather(); return html`<section class="today" data-today-cards aria-label="${t('today.label')}">
  <div class="today-card is-weather" data-state="${state.status}" data-old="${String(state.old)}"><div data-weather>${weatherBody(state)}</div><button class="today-refresh" data-weather-refresh aria-label="${t('weather.refresh')}">${icon('refresh-cw')}</button></div>
  ${lunarCard(todayInMacao())}<div class="today-ahead" data-ahead>${nextBar()}</div><div class="today-unread" data-warnings-unread>${unreadWarning(state.data)}</div></section>`; };

/** Một dòng cho ngày mai và lối vào dự báo 7 ngày. */
export const span = ({ low: min, high: max }) => `${Math.round(min)}–${Math.round(max)}°C`;
function nextBar() {
  const { tomorrow, loading, old, issuedAt } = getForecast();
  const key = tomorrow && codeOf(tomorrow).key;
  const line = tomorrow ? html`<b>${t('forecast.tomorrow')}:</b> ${span(tomorrow.temp)}${key && `, ${low(t(`weather.sky.${key}`))}`}${old && html` <small>(${t('forecast.oldShort', { date: formatDate(issuedAt) })})</small>`}` : loading ? t('forecast.loading') : t('forecast.noTomorrow');
  return html`<a class="today-next" href="#/thoi-tiet?xem=7-ngay"><span>${line}</span><span class="today-more">${t('forecast.open')}${icon('chevron-right')}</span></a>`;
}

let box = null;
let alertBox = null;
const set = (el, content) => { const next = String(content); if (el.dataset.html !== next) { el.innerHTML = next; el.dataset.html = next; } };
function paint() {
  if (!box?.isConnected) return;
  const state = getWeather();
  const card = box.querySelector('.is-weather');
  card.dataset.state = state.status;
  card.dataset.old = state.old;
  box.querySelector('[data-weather-refresh]').disabled = state.status === 'loading' || state.status === 'updating';
  set(box.querySelector('[data-weather]'), weatherBody(state));
  set(alertBox, warnings(state));
  set(box.querySelector('[data-warnings-unread]'), unreadWarning(state.data) || '');
  set(box.querySelector('[data-ahead]'), nextBar());
  const day = todayInMacao(); // sang ngày mới theo giờ Macao thì đổi thẻ lịch
  const lunar = box.querySelector('[data-lunar]');
  if (lunar.dataset.lunar !== isoOf(day)) lunar.outerHTML = String(lunarCard(day));
}
export async function askWeather() { const { key, error } = await refreshWeather(); toast(t(key), error ? 'error' : 'ok'); }

export function mountToday(root) {
  box = root.querySelector('[data-today-cards]');
  alertBox = root.querySelector('[data-warnings]');
  box.querySelector('[data-weather-refresh]').addEventListener('click', askWeather);
  checkWeather();
  paint();
}

/** Mỗi phút xem lại một lần khi có nơi đang hiện thời tiết; không gọi mạng nếu chưa tới giờ. */
export function watchWeather(isShown, repaint) {
  const tick = () => { if (isShown() && !document.hidden) { checkWeather(); repaint(); } };
  onWeather(repaint);
  setInterval(tick, 60000);
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('online', () => { if (isShown()) { retryWeather(); repaint(); } });
  window.addEventListener('offline', repaint);
}
watchWeather(() => box?.isConnected, paint);
