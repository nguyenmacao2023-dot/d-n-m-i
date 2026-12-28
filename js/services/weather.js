// Thời tiết Macao, số đo của Cục Khí tượng và Địa vật lý Macao (DSMG) đọc qua api/weather.mjs. Trạm đo cập nhật khoảng 5 phút một lần.
// Hỏng thì chỉ hai thẻ thời tiết báo lỗi; phần còn lại của trang không phụ thuộc vào đây.
import { readStore, writeStore } from '../core/storage.js';
import { todayInMacao, isoOf } from '../core/lunar.js';

const ENDPOINT = 'api/weather';
export const SOURCE = { name: 'DSMG Macao', url: { vi: 'https://www.dsmg.gov.mo/en', 'zh-CN': 'https://www.dsmg.gov.mo/zh-hans', en: 'https://www.dsmg.gov.mo/en' } };
const MINUTE = 60000;
const CLOCK_SLACK = 12 * 60 * MINUTE; // máy người dùng chạy chậm tới nửa ngày vẫn đọc được tin mới
const TIMEOUT = 15000;
const EVERY = 10 * MINUTE; // tự hỏi lại
const RETRY = 5 * MINUTE; // chờ sau một lần lỗi
const MANUAL_GAP = MINUTE;
export const OLD = 45 * MINUTE; // số đo cũ hơn chừng này thì ghi rõ là số cũ
export const DROP = 24 * 60 * MINUTE; // cũ hơn một ngày thì không hiện nữa

/* Từ mô tả bầu trời của nguồn → [khóa dịch, hình]. Từ lạ thì hiện nguyên văn, không đoán. */
const SKY = {
  天晴: ['clear', 'clear'], 間晴: ['partly', 'partly'], 多雲: ['cloudy', 'cloudy'], 密雲: ['overcast', 'overcast'],
  小雨: ['lightRain', 'rain'], 雨: ['rain', 'rain'], 大雨: ['heavyRain', 'rain'], 驟雨: ['showers', 'rain'], 大驟雨: ['heavyShowers', 'rain'], 間晴小雨: ['sunLightRain', 'rain'], 間晴驟雨: ['sunShowers', 'rain'],
  雷雨: ['thunderRain', 'storm'], 雷暴: ['storm', 'storm'], 霧: ['fog', 'fog'], 薄霧: ['mist', 'fog'], 輕霧: ['mist', 'fog'], 煙霞: ['haze', 'fog'], 狂風: ['gale', 'wind'], 雪: ['snow', 'snow'], 大雪: ['heavySnow', 'snow'],
};
export function skyOf(sky) {
  if (!sky) return null;
  const known = SKY[sky.zh] ?? SKY[sky.zh?.replace(/[日夜]$/, '')];
  return known ? { key: known[0], art: known[1] } : { key: null, art: 'cloudy', words: sky };
}

const between = (n, min, max) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
/** Trả về bản đã kiểm tra, hoặc null nếu thiếu hay sai số chính. */
export function parseWeather(body, now = Date.now()) {
  const observedAt = Date.parse(body?.observedAt);
  if (!between(body?.temp, -10, 50) || !between(body.humidity, 0, 100) || !between(observedAt, 1, now + CLOCK_SLACK)) return null;
  return { temp: body.temp, humidity: body.humidity, wind: between(body.wind, 0, 350) ? body.wind : null, gust: between(body.gust, 0, 450) ? body.gust : null, windDir: body.windDir ?? null, feels: between(body.feels, 1, 9) ? body.feels : null,
    station: String(body.station ?? ''), sky: body.sky && typeof body.sky === 'object' ? body.sky : null, observedAt, checkedAt: now };
}

/** Cảnh báo đi riêng với số đo, vì trạm đo có thể hỏng đúng lúc có bão. Trả về null khi phản hồi không nói gì về cảnh báo. */
export function parseAlerts(body, now = Date.now()) {
  if (!Array.isArray(body?.warnings) || !Array.isArray(body.unread)) return null;
  const readAt = typeof body.readAt === 'number' ? body.readAt : Date.parse(body.readAt);
  return { warnings: body.warnings.filter((w) => w?.kind), unread: body.unread, readAt: between(readAt, 1, now) ? readAt : now };
}

/* Mã hình của dự báo → [khóa dịch, hình]. Chỉ ghi mã đã thấy đi cùng chữ mô tả trong dữ liệu của Cục (đọc ngày 24/12/2026); mã lạ thì không gọi tên, để câu mô tả nói. */
const CODES = { '01': ['clear', 'clear'], '02': ['partly', 'partly'], '03': ['cloudy', 'cloudy'], '04': ['overcast', 'overcast'], 10: ['lightRain', 'rain'], 12: ['rain', 'rain'], 14: ['snow', 'snow'], 16: ['showers', 'rain'], 18: ['thunderRain', 'storm'], 25: ['storm', 'storm'], 29: ['showers', 'rain'] };
/** Hình của mã lạ lấy theo từ có trong câu mô tả tiếng Anh, key = null. */
export function codeOf({ code, en }) {
  if (code && Object.hasOwn(CODES, code)) return { key: CODES[code][0], art: CODES[code][1] };
  return { key: null, art: /thunder/i.test(en) ? 'storm' : /rain|shower|drizzle/i.test(en) ? 'rain' : /fog|mist|haze/i.test(en) ? 'fog' : 'cloudy' };
}
export const OLD_FORECAST = 24 * 60 * MINUTE; // Cục ra bản mới mỗi ngày; bản phát quá một ngày thì ghi rõ là bản cũ
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
const range = (r, min, max) => (between(r?.low, min, max) && between(r.high, min, max) && r.low <= r.high ? { low: r.low, high: r.high } : null);
/** Dự báo đã kiểm tra, hoặc null. Ngày thiếu nhiệt độ thì bỏ, không điền. */
export function parseForecast(body, now = Date.now()) {
  const issuedAt = typeof body?.issuedAt === 'number' ? body.issuedAt : Date.parse(body?.issuedAt);
  if (!between(issuedAt, 1, now + CLOCK_SLACK) || !Array.isArray(body.days)) return null;
  const days = body.days.map((d) => ({ date: String(d?.date), temp: range(d?.temp, -10, 50), humidity: range(d?.humidity, 0, 100), code: /^\d{2}$/.test(d?.code) ? d.code : null, en: typeof d?.en === 'string' ? d.en : '', zh: typeof d?.zh === 'string' ? d.zh : '' }))
    .filter((d, i, all) => d.temp && isDate(d.date) && all.findIndex((x) => x.date === d.date) === i).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 7);
  return days.length ? { issuedAt, days } : null;
}
let forecast = readStore('forecast', null);
forecast = forecast && parseForecast(forecast) && forecast.checkedAt > 0 ? { ...parseForecast(forecast), checkedAt: forecast.checkedAt } : null;
let forecastFailed = false;

let data = readStore('weather', null);
if (!data || !parseWeather({ ...data, observedAt: new Date(data.observedAt || 0).toISOString() }) || !(data.checkedAt > 0)) data = null; // bản lưu trên máy bị hỏng
let alerts = parseAlerts(readStore('alerts', null));
let alertsFailed = false;
let loading = null;
let failed = false;
let blockedUntil = 0;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());
export const onWeather = (fn) => listeners.add(fn);

/** alerts null: chưa đọc được cảnh báo lần nào. old: không chắc còn đúng lúc này, vì đọc đã lâu, vừa tải hỏng hoặc đang mất mạng; khi đó không được nói "hiện không có cảnh báo".
 * @returns {{data: object|null, alerts: {warnings: object[], unread: string[], readAt: number, old: boolean}|null, status: 'loading'|'updating'|'ok'|'late'|'failed'|'offline'|'none', old: boolean}} old: số đo đã cũ, phải ghi rõ giờ và nhãn. */
export function getWeather(now = Date.now()) {
  const shown = data && now - data.observedAt < DROP ? data : null;
  const old = Boolean(shown) && now - shown.observedAt > OLD;
  const status = loading ? (shown ? 'updating' : 'loading') : !shown ? (failed || !navigator.onLine || data ? 'none' : 'loading') : !navigator.onLine ? 'offline' : failed ? 'failed' : old ? 'late' : 'ok';
  const warned = alerts && now - alerts.readAt < DROP ? { ...alerts, old: alertsFailed || !navigator.onLine || now - alerts.readAt > OLD } : null;
  return { data: shown, alerts: warned, status, old };
}

/** Dự báo từ hôm nay trở đi theo ngày Macao. old: bản phát đã quá một ngày. failed: lần tải gần nhất không lấy được bản dự báo. */
export function getForecast(now = Date.now()) {
  const today = isoOf(todayInMacao(now));
  const days = forecast?.days.filter((d) => d.date >= today) ?? [];
  const tomorrow = isoOf(todayInMacao(now) + 1);
  return { days, today, tomorrow: days.find((d) => d.date === tomorrow) ?? null, issuedAt: forecast?.issuedAt ?? null, checkedAt: forecast?.checkedAt ?? null, old: Boolean(days.length) && now - forecast.issuedAt > OLD_FORECAST,
    failed: forecastFailed || !navigator.onLine, loading: Boolean(loading) || (!forecast && !forecastFailed && navigator.onLine) };
}
function keepForecast(body) {
  const next = parseForecast(body);
  forecastFailed = !next;
  if (!next) return; // giữ bản tốt đã có
  forecast = { ...(forecast && next.issuedAt < forecast.issuedAt ? forecast : next), checkedAt: Date.now() };
  writeStore('forecast', forecast);
}

function keepAlerts(body) {
  const next = parseAlerts(body);
  alertsFailed = !next;
  if (!next || alerts?.readAt > next.readAt) return; // bộ đệm trung gian có thể trả bản cũ hơn
  alerts = next;
  writeStore('alerts', alerts);
}

async function load() {
  let got = false;
  try {
    const response = await fetch(ENDPOINT, { signal: AbortSignal.timeout(TIMEOUT), cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = await response.json();
    keepForecast(body?.forecast);
    keepAlerts(body);
    got = true;
    const next = parseWeather(body);
    if (!next) throw new Error('Phản hồi thời tiết không hợp lệ');
    // Bộ đệm trung gian có thể trả bản cũ hơn: giữ số đo mới nhất đã có.
    data = data && next.observedAt < data.observedAt ? { ...data, checkedAt: next.checkedAt } : next;
    failed = false;
    writeStore('weather', data);
  } catch (error) {
    console.warn('Không tải được thời tiết:', error.message);
    failed = true;
    if (!got) { forecastFailed = true; alertsFailed = true; }
    blockedUntil = Date.now() + RETRY;
  } finally {
    loading = null;
    notify();
  }
}
function start() { loading ??= load(); notify(); return loading; }

/** Gọi thường xuyên cũng được: chỉ dùng mạng khi đã qua 10 phút, hoặc 5 phút sau một lần lỗi. */
export function checkWeather(now = Date.now()) {
  if (!loading && navigator.onLine && now >= blockedUntil && (failed || !data || (!forecast && !forecastFailed) || now - data.checkedAt >= EVERY || now < data.checkedAt)) start();
}
export function retryWeather() { if (failed) blockedUntil = 0; checkWeather(); }
/** Người dùng bấm làm mới. Trả về khóa thông báo đúng với những gì đã xảy ra. */
export async function refreshWeather(now = Date.now()) {
  if (!loading && !failed && !forecastFailed && data && now >= data.checkedAt && now - data.checkedAt < MANUAL_GAP) return { key: 'weather.justChecked' };
  const before = data?.observedAt;
  const issued = forecast?.issuedAt;
  await (loading ?? start());
  if (failed) return { error: true, key: 'weather.failed' };
  if (forecastFailed) return { error: true, key: 'forecast.failed' };
  return { key: data.observedAt === before && forecast.issuedAt === issued ? 'weather.noNewer' : 'weather.refreshed' };
}
