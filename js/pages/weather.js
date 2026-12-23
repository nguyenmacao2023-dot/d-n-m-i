// Thời tiết Macao (#/thoi-tiet): số đo mới nhất, cảnh báo đang có hiệu lực và nguồn.
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { topBar } from '../ui/components.js';
import { formatDateTime } from '../core/format.js';
import { SOURCE, getWeather, checkWeather } from '../services/weather.js';
import { weatherArt } from '../ui/weather-art.js';
import { describe, isNight, warningName, degrees, weatherStatus, watchWeather, askWeather } from '../ui/today.js';

const source = SOURCE.url[lang] ?? SOURCE.url.vi;
const refreshButton = (busy) => html`<button class="btn btn-small btn-outline" data-weather-refresh ${busy ? 'disabled' : ''}>${icon('refresh-cw')}${t('weather.refresh')}</button>`;
/** Lời cảnh báo của Cục Khí tượng, giữ nguyên văn: tiếng Trung cho bản tiếng Trung, còn lại tiếng Anh. */
const warning = (w) => { const zh = lang === 'zh-CN' && w.text?.zh; return html`<article class="wx-warn">${icon('alert')}<div><h3>${warningName(w)}</h3><p lang="${zh ? 'zh-Hant' : 'en'}">${zh || w.text?.en}</p>${w.issuedAt && html`<small>${t('weather.issued', { time: formatDateTime(Date.parse(w.issuedAt)) })}</small>`}</div></article>`; };

function warnings({ data, old }) {
  const { unread } = data;
  return html`<section class="card wx-block"><h2>${t('weather.warning')}</h2>
    ${data.warnings.map(warning)}
    ${!data.warnings.length && !unread.length && html`<p class="muted">${t(old ? 'weather.noWarningOld' : 'weather.noWarning', { time: formatDateTime(data.observedAt) })}</p>`}
    ${unread.length > 0 && html`<p class="cal-note">${icon('info')}<span>${t('weather.unread', { list: unread.map((k) => t(`weather.warn.${k}`)).join(', ') })}</span></p>`}
    <a class="ev-source" href="${source}" target="_blank" rel="noopener">${t('weather.official')}${icon('external-link')}</a></section>`;
}

function body(state) {
  const { data, status, old } = state;
  const busy = status === 'loading' || status === 'updating';
  if (!data) return html`<section class="card wx-now is-empty" role="status">${weatherArt('cloudy')}<h2>${status === 'loading' ? t('weather.loading') : t('weather.none')}</h2>${status === 'none' && html`<p>${t('weather.noneText')}</p>${refreshButton(busy)}`}</section>`;
  const { art, sky, feels } = describe(data);
  const fact = (label, value) => value && html`<div><dt>${label}</dt><dd>${value}</dd></div>`;
  return html`<section class="card wx-now ${old ? 'is-old' : ''}"><p class="wx-place">${icon('map-pin')}${t('weather.placeFull')}</p>
      <div class="wx-main">${weatherArt(art, isNight(data.observedAt))}<div><b class="wx-temp">${data.temp.toFixed(1)}°C</b><p>${sky || t('weather.noSky')}</p></div></div>
      <p class="wx-time" role="status">${weatherStatus(state)}${(status === 'failed' || status === 'offline') && html`<br>${t(status === 'offline' ? 'weather.offline' : 'weather.failed')}`}</p>
      <dl class="facts">${fact(t('weather.feelsLike'), feels)}${fact(t('weather.humidity'), `${Math.round(data.humidity)}%`)}
        ${fact(t('weather.wind'), data.wind !== null && `${data.wind.toFixed(1)} km/h${data.windDir && data.wind > 0 ? ` · ${t(`weather.dir.${data.windDir}`)}` : ''}`)}
        ${fact(t('weather.gust'), data.gust !== null && `${data.gust.toFixed(1)} km/h`)}
        ${fact(t('weather.station'), data.station)}${fact(t('weather.observed'), formatDateTime(data.observedAt))}
        ${fact(t('weather.skyAt'), data.sky?.at && formatDateTime(Date.parse(data.sky.at)))}${fact(t('weather.checked'), formatDateTime(data.checkedAt))}</dl>
      ${refreshButton(busy)}</section>
    ${warnings(state)}`;
}

let box = null;
let last = '';
function paint() {
  if (!box?.isConnected) return;
  const next = String(body(getWeather()));
  if (next === last) return;
  const focused = box.contains(document.activeElement);
  box.innerHTML = last = next;
  if (focused) box.querySelector('[data-weather-refresh]')?.focus();
}
watchWeather(() => box?.isConnected, paint);

export async function weatherPage() {
  return {
    title: t('weather.title'), nav: 'home',
    body: html`${topBar({ title: t('weather.title') })}<div class="wx-page" data-wx></div><p class="cal-about">${t('weather.about')} <a href="${source}" target="_blank" rel="noopener">${SOURCE.name}</a></p>`,
    mount(root) {
      box = root.querySelector('[data-wx]');
      last = '';
      box.addEventListener('click', (e) => { if (e.target.closest('[data-weather-refresh]')) askWeather(); });
      checkWeather();
      paint();
    },
  };
}
