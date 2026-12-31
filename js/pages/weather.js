// Thời tiết Macao (#/thoi-tiet): số đo mới nhất, cảnh báo đang có hiệu lực, dự báo 7 ngày và nguồn. ?xem=7-ngay mở thẳng phần dự báo.
import { t, lang, dataLang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { topBar } from '../ui/components.js';
import { formatDateTime, formatTenth } from '../core/format.js';
import { SOURCE, getWeather, checkWeather, getForecast, codeOf } from '../services/weather.js';
import { weatherArt } from '../ui/weather-art.js';
import { describe, isNight, warningName, degrees, weatherStatus, watchWeather, askWeather } from '../ui/today.js';
import { forecastText } from '../data/forecast-words.js';

const source = SOURCE.url[lang] ?? SOURCE.url.vi;
const forecastSource = `https://www.dsmg.gov.mo/${lang === 'zh-CN' ? 'zh-hans' : 'en'}/weather-forecast`;
const refreshButton = (busy) => html`<button class="btn btn-small btn-outline" data-weather-refresh ${busy ? 'disabled' : ''}>${icon('refresh-cw')}${t('weather.refresh')}</button>`;
/** Lời cảnh báo của Cục Khí tượng, giữ nguyên văn: tiếng Trung cho bản tiếng Trung, còn lại tiếng Anh. */
const warning = (w) => { const zh = lang === 'zh-CN' && w.text?.zh; return html`<article class="wx-warn">${icon('alert')}<div><h3>${warningName(w)}</h3><p lang="${zh ? 'zh-Hant' : 'en'}">${zh || w.text?.en}</p>${w.issuedAt && html`<small>${t('weather.issued', { time: formatDateTime(Date.parse(w.issuedAt)) })}</small>`}</div></article>`; };

function warnings({ alerts, status }) {
  if (!alerts && status === 'loading') return '';
  const { warnings: list, unread, old, readAt } = alerts ?? { warnings: [], unread: [] };
  return html`<section class="card wx-block" data-alerts><h2>${t('weather.warning')}</h2>
    ${!alerts && html`<p class="cal-note">${icon('info')}<span>${t('weather.noAlerts')}</span></p>`}
    ${old && list.length > 0 && html`<p class="cal-note">${icon('info')}<span>${t('weather.alertsAt', { time: formatDateTime(readAt) })}</span></p>`}
    ${list.map(warning)}
    ${alerts && !list.length && !unread.length && html`<p class="muted">${t(old ? 'weather.noWarningOld' : 'weather.noWarning', { time: formatDateTime(readAt) })}</p>`}
    ${unread.length > 0 && html`<p class="cal-note">${icon('info')}<span>${t('weather.unread', { list: unread.map((k) => t(`weather.warn.${k}`)).join(', ') })}</span></p>`}
    <a class="ev-source" href="${source}" target="_blank" rel="noopener">${t('weather.official')}${icon('external-link')}</a></section>`;
}

/* ---- Dự báo ---- */
const WEEKDAY = { vi: 'vi-VN', 'zh-CN': 'zh-CN', en: 'en-GB', id: 'id-ID', tl: 'fil-PH' }[lang];
/** Thứ và ngày/tháng của một ngày dự báo; đọc theo UTC vì chuỗi ngày không có giờ, nên không lệch ngày. */
const dayName = (date) => { const at = new Date(`${date}T00:00:00Z`); const show = (options) => new Intl.DateTimeFormat(WEEKDAY, { ...options, timeZone: 'UTC' }).format(at); return { week: show({ weekday: 'long' }), day: show(lang === 'zh-CN' ? { month: 'long', day: 'numeric' } : { day: 'numeric', month: 'numeric' }) }; };
function dayCard(d, { today, tomorrow }) {
  const { key, art } = codeOf(d);
  const { week, day } = dayName(d.date);
  const { lines: said, wind } = forecastText(d, dataLang);
  const plain = lang !== dataLang && !/\s\S+\s/.test(said[0]?.text ?? ''); // tiếng Indonesia, Filipino: câu gốc tiếng Anh một hai chữ ("Cloudy.") cũng chỉ là chữ đó
  const lines = key && said.length === 1 && (plain || said[0].text.replace(/[.。]$/, '').toLowerCase() === t(`weather.sky.${key}`).toLowerCase()) ? [] : said; // chỉ lặp lại chữ đã ghi cạnh hình thì bỏ
  const near = d.date === today ? t('forecast.today') : d.date === tomorrow?.date ? t('forecast.tomorrow') : '';
  return html`<li class="fc-day ${near ? 'is-near' : ''}" data-date="${d.date}">
    <div class="fc-head"><h3>${near && html`<b>${near}</b> `}<span>${week}, ${day}</span></h3></div>
    <div class="fc-main">${weatherArt(art)}<div><p class="fc-temp"><span>${t('forecast.low')} <b>${Math.round(d.temp.low)}°C</b></span><span>${t('forecast.high')} <b>${Math.round(d.temp.high)}°C</b></span></p>${key && html`<p class="fc-sky">${t(`weather.sky.${key}`)}</p>`}</div></div>
    <p class="fc-facts">${d.humidity && html`<span>${icon('droplet')}${t('weather.humidity')} ${Math.round(d.humidity.low)}–${Math.round(d.humidity.high)}%</span>`}${wind && html`<span>${icon('wind')}${wind}</span>`}</p>
    ${lines.length > 0 && html`<p class="fc-text">${lines.map((l) => (l.lang ? html`<span lang="${l.lang}">${l.text}</span> ` : `${l.text} `))}</p>`}</li>`;
}
function forecastBlock(busy) {
  const f = getForecast();
  const note = !f.days.length ? '' : f.failed ? t('forecast.keptNote', { time: formatDateTime(f.issuedAt) }) : f.old ? t('forecast.oldNote', { time: formatDateTime(f.issuedAt) }) : '';
  return html`<section class="card wx-block fc" data-forecast><h2>${t('forecast.title')}</h2>
    ${!f.days.length ? html`<div class="fc-none" role="status"><p>${f.loading ? t('forecast.loading') : t('forecast.none')}</p>${!f.loading && refreshButton(busy)}</div>` : html`<p class="wx-time" role="status">${t('forecast.issued', { time: formatDateTime(f.issuedAt) })}<br>${t('forecast.checked', { time: formatDateTime(f.checkedAt) })}</p>
    ${note && html`<p class="cal-note fc-old">${icon('info')}<span>${note}</span></p>`}
    ${f.days.length < 7 && html`<p class="muted fc-few">${t('forecast.few', { n: f.days.length })}</p>`}
    <ol class="fc-list">${f.days.map((d) => dayCard(d, f))}</ol>
    <p class="fc-about">${t('forecast.about')}</p>${refreshButton(busy)}`}
    <a class="ev-source" href="${forecastSource}" target="_blank" rel="noopener">${t('forecast.official')}${icon('external-link')}</a></section>`;
}

function body(state) {
  const { data, status, old } = state;
  const busy = status === 'loading' || status === 'updating';
  if (!data) return html`<section class="card wx-now is-empty" role="status">${weatherArt('cloudy')}<h2>${status === 'loading' ? t('weather.loading') : t('weather.none')}</h2>${status === 'none' && html`<p>${t('weather.noneText')}</p>${refreshButton(busy)}`}</section>${warnings(state)}${forecastBlock(busy)}`;
  const { art, sky, feels } = describe(data);
  const fact = (label, value) => value && html`<div><dt>${label}</dt><dd>${value}</dd></div>`;
  return html`<section class="card wx-now ${old ? 'is-old' : ''}"><h2 class="wx-title">${t('weather.now')}</h2><p class="wx-place">${icon('map-pin')}${t('weather.placeFull')}</p>
      <div class="wx-main">${weatherArt(art, isNight(data.observedAt))}<div><b class="wx-temp">${formatTenth(data.temp)}°C</b><p>${sky || t('weather.noSky')}</p></div></div>
      <p class="wx-time" role="status">${weatherStatus(state)}${(status === 'failed' || status === 'offline') && html`<br>${t(status === 'offline' ? 'weather.offline' : 'weather.failed')}`}</p>
      <dl class="facts">${fact(t('weather.feelsLike'), feels)}${fact(t('weather.humidity'), `${Math.round(data.humidity)}%`)}
        ${fact(t('weather.wind'), data.wind !== null && `${formatTenth(data.wind)} km/h${data.windDir && data.wind > 0 ? ` · ${t(`weather.dir.${data.windDir}`)}` : ''}`)}
        ${fact(t('weather.gust'), data.gust !== null && `${formatTenth(data.gust)} km/h`)}
        ${fact(t('weather.station'), data.station)}${fact(t('weather.observed'), formatDateTime(data.observedAt))}
        ${fact(t('weather.skyAt'), data.sky?.at && formatDateTime(Date.parse(data.sky.at)))}${fact(t('weather.checked'), formatDateTime(data.checkedAt))}</dl>
      ${refreshButton(busy)}</section>
    ${warnings(state)}${forecastBlock(busy)}`;
}

let box = null;
let aim = false; // mở bằng nút "Xem dự báo 7 ngày": đưa tới phần dự báo khi đã có dữ liệu, trừ khi người dùng tự cuộn trước
function reach() {
  if (!aim || !box?.isConnected) return;
  if (getForecast().days.length || !getForecast().loading) aim = false;
  box.querySelector('[data-forecast]')?.scrollIntoView({ block: 'start' });
}
let last = '';
function paint() {
  if (!box?.isConnected) return;
  const next = String(body(getWeather()));
  if (next === last) return;
  const buttons = () => [...box.querySelectorAll('[data-weather-refresh]')];
  const focused = buttons().indexOf(document.activeElement); // có hai nút làm mới: trả con trỏ về đúng nút
  box.innerHTML = last = next;
  reach();
  if (focused >= 0) buttons()[Math.min(focused, buttons().length - 1)]?.focus({ preventScroll: true });
}
watchWeather(() => box?.isConnected, paint);

export async function weatherPage(params, { xem } = {}) {
  return {
    title: t('weather.title'), nav: 'home',
    body: html`${topBar({ title: t('weather.title') })}<div class="wx-page" data-wx></div><p class="cal-about">${t('weather.about')} <a href="${source}" target="_blank" rel="noopener">${SOURCE.name}</a></p>`,
    mount(root) {
      box = root.querySelector('[data-wx]');
      last = '';
      box.addEventListener('click', (e) => { if (e.target.closest('[data-weather-refresh]')) askWeather(); });
      checkWeather();
      paint();
      // Trang luôn được cuộn về đầu sau khi vẽ, nên đợi khung hình kế tiếp; quay lại hoặc đang cuộn dở thì để yên.
      aim = false;
      if (xem === '7-ngay') requestAnimationFrame(() => { aim = window.scrollY < 1; reach(); });
      ['wheel', 'touchmove', 'keydown'].forEach((name) => box.addEventListener(name, () => { aim = false; }, { passive: true }));
    },
  };
}
