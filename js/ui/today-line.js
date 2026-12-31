// Thời tiết, tỷ giá và ngày âm viết gọn trên trang Chợ và Sống ở Macao. Số nào chưa có thì ghi "…" hoặc bỏ, không điền số mẫu.
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { toLunar, todayInMacao, fromDay, dayOf } from '../core/lunar.js';
import { eventsOn } from '../data/holidays.js';
import { getWeather, checkWeather, getForecast, codeOf, skyOf } from '../services/weather.js';
import { getRates, checkRates, onRates, vndPer } from '../services/rates.js';
import { watchWeather, degrees, warningBar, isNight } from './today.js';
import { weatherArt } from './weather-art.js';
import { say } from './lunar-text.js';
import { formatPrice } from '../core/format.js';
import { civicPhoto } from '../data/civic-photos.js';
import { tinKhan, stormNow } from './tin-khan.js';

export const tempText = () => { const { data, status } = getWeather(); return data ? degrees(data.temp) : status === 'loading' ? '…' : t('tl.noTemp'); };
/** 1 MOP đổi ra bao nhiêu đồng, theo nguồn tỷ giá của trang; chưa có thì trả chuỗi rỗng. */
export const mopText = () => { const { data } = getRates(); return data ? `${formatPrice(Math.round(vndPer(data, 'MOP')))}${lang === 'vi' ? 'đ' : ' VND'}` : ''; };
export const lunarShort = () => { const l = toLunar(todayInMacao()); return `${l.day}/${l.month}`; };
export const holidayToday = () => eventsOn(todayInMacao())[0]?.name ?? '';
/** Lời chúc đi cùng câu chào, chỉ vào đúng dịp. */
export function wish() {
  const day = todayInMacao();
  const { m, d } = fromDay(day);
  const l = toLunar(day);
  if (l.month === 1 && !l.isLeap && l.day <= 7) return t('tl.wish.tet');
  if (m === 12 && d >= 20 && d <= 26) return t('tl.wish.xmas');
  return (m === 12 && d === 31) || (m === 1 && d <= 2) ? t('tl.wish.newYear') : '';
}

const mop = () => (mopText() ? `1 MOP = ${mopText()}` : `1 MOP = …`);
export const todayChips = () => html`<nav class="tl-chips" data-today-line="chips" aria-label="${t('home.today')}">${chips()}</nav>`;
const chips = () => html`<a href="#/thoi-tiet">${icon('m-sun')}<span>${tempText()}</span></a><a href="#/ty-gia">${icon('m-money')}<span>${mop()}</span></a><a href="#/lich">${icon('m-cal')}<span>${t('tl.lunar', { date: lunarShort() })}</span></a>`;
/** Một dòng "Hôm nay" của kiểu Cơ bản. */
export const todayRow = (href) => html`<a class="tl-row" href="${href}" data-today-line="row">${row()}</a>`;
const row = () => html`${icon('m-news')}<span>${t('tl.today')}: ${[tempText(), mopText() && mop(), holidayToday() || t('tl.lunar', { date: lunarShort() })].filter(Boolean).join(' · ')}</span>${icon('chevron-right')}`;

/** Cảnh báo bão, mưa lớn đang có hiệu lực; không có thì không hiện gì. */
export const weatherAlert = () => html`<div class="tl-alert" data-today-line="alert" role="status">${warningBar(getWeather())}</div>`;

/** Chỗ của băng báo khẩn dưới ô tìm kiếm (ui/tin-khan.js): trống cho tới khi có tin. */
export const urgentLine = () => html`<div class="tl-khan" data-today-line="khan" role="status">${tinKhan(stormNow())}</div>`;

/** Thẻ lớn của trang Sống ở Macao, kiểu Nâng cao: thời tiết, sáu ngày tới, tỷ giá. */
const DAYS = 6;
const two = (n) => String(n).padStart(2, '0');
/** Hình trời đúng với số liệu: đang mưa mà vẽ mặt trời là báo sai. Lúc này lấy theo số đo, không có thì theo dự báo hôm nay; chưa có gì thì giữ mặt trời trang trí. */
function artNow(day) {
  const { data, old } = getWeather();
  const sky = data && !old ? skyOf(data.sky) : null;
  const art = sky?.art ?? (day && codeOf(day).art);
  return art ? weatherArt(art, isNight(Date.now())) : icon('m-sun');
}
function city() {
  const day = todayInMacao();
  const { d, m } = fromDay(day);
  const { days, today } = getForecast();
  const next = days.filter((x) => x.date > today).slice(0, DAYS);
  const name = lang === 'vi' ? 'narrow' : 'short'; // T7, CN · 周六 · Sat
  return html`<div class="city-top"><p>${t('live.card', { place: 'Macao', day: `${say(day, { weekday: 'long' })} ${two(d)}/${two(m)}` })}</p><b>${tempText()}</b><p>${[t('live.lunarLong', { date: lunarShort() }), holidayToday()].filter(Boolean).join(' · ')}</p></div>${artNow(days.find((x) => x.date === today))}
    <div class="city-foot">${next.length > 0 && html`<a class="city-days" href="#/thoi-tiet?xem=7-ngay">${next.map((x) => html`<span><small>${say(dayOf(x.date), { weekday: name })}</small>${weatherArt(codeOf(x).art)}<b>${Math.round(x.temp.high)}°</b></span>`)}</a>`}
      <a class="city-rate" href="#/ty-gia"><span>MOP → VND</span><b>${mopText().replace(' VND', '') || '…'}</b><span>${t('live.exchange')}${icon('chevron-right')}</span></a></div>`;
}
export const cityCard = () => html`<section class="city" aria-label="${t('home.today')}"><img src="${civicPhoto('dd-wynn').src}" alt="" decoding="async"><a class="city-link" href="#/thoi-tiet" aria-label="${t('weather.short')}"></a><div data-today-line="city">${city()}</div></section>`;

let boxes = [];
const VIEW = { chips, row, city, alert: () => warningBar(getWeather()), khan: () => tinKhan(stormNow()) };
const isShown = () => boxes.some((b) => b.isConnected);
function paint() {
  boxes.filter((b) => b.isConnected).forEach((b) => { const next = String(VIEW[b.dataset.todayLine]()); if (b.dataset.html !== next) { b.innerHTML = next; b.dataset.html = next; } });
}
export function mountTodayLine(root) {
  boxes = [...root.querySelectorAll('[data-today-line]')];
  if (!boxes.length) return;
  checkWeather();
  checkRates();
  paint();
  watch();
}
let watching = false;
function watch() {
  if (watching) return;
  watching = true;
  watchWeather(isShown, paint);
  onRates(() => { if (isShown()) paint(); });
}
