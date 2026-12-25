// Thời tiết: chữ, cảnh báo và nhịp hỏi lại, dùng chung cho trang Thời tiết, trang Chợ và Sống ở Macao.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { toast } from './overlay.js';
import { clockIn, formatDateTime } from '../core/format.js';
import { todayInMacao } from '../core/lunar.js';
import { checkWeather, refreshWeather, retryWeather, onWeather, skyOf } from '../services/weather.js';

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

const unreadWarning = (alerts) => alerts?.unread.length > 0 && html`<p class="cal-note">${icon('info')}<span>${t('weather.unread', { list: alerts.unread.map((k) => t(`weather.warn.${k}`)).join(', ') })}</span></p>`;
export const warningBar = ({ alerts }) => html`${unreadWarning(alerts)}${warnings(alerts)}`;
const warnings = (alerts) => (alerts?.warnings.length ? html`<a class="today-warn" href="#/thoi-tiet">${icon('alert')}<span><b>${t('weather.warning')}: ${alerts.warnings.map(warningName).join('; ')}</b>${alerts.old && html`<small>${t('weather.alertsAt', { time: weatherTime(alerts.readAt) })}</small>`}</span>${icon('chevron-right')}</a>` : '');

/** Khoảng nhiệt độ của một ngày. */
export const span = ({ low: min, high: max }) => `${Math.round(min)}–${Math.round(max)}°C`;
export async function askWeather() { const { key, error } = await refreshWeather(); toast(t(key), error ? 'error' : 'ok'); }

/** Mỗi phút xem lại một lần khi có nơi đang hiện thời tiết; không gọi mạng nếu chưa tới giờ. */
export function watchWeather(isShown, repaint) {
  const tick = () => { if (isShown() && !document.hidden) { checkWeather(); repaint(); } };
  onWeather(repaint);
  setInterval(tick, 60000);
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('online', () => { if (isShown()) { retryWeather(); repaint(); } });
  window.addEventListener('offline', repaint);
}
