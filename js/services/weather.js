// Thời tiết Macao, số đo của Cục Khí tượng và Địa vật lý Macao (DSMG) đọc qua api/weather.mjs. Trạm đo cập nhật khoảng 5 phút một lần.
// Hỏng thì chỉ hai thẻ thời tiết báo lỗi; phần còn lại của trang không phụ thuộc vào đây.
import { readStore, writeStore } from '../core/storage.js';

const ENDPOINT = 'api/weather';
export const SOURCE = { name: 'DSMG Macao', url: { vi: 'https://www.dsmg.gov.mo/en', 'zh-CN': 'https://www.dsmg.gov.mo/zh-hans', en: 'https://www.dsmg.gov.mo/en' } };
const MINUTE = 60000;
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
  if (!between(body?.temp, -10, 50) || !between(body.humidity, 0, 100) || !between(observedAt, 1, now + 15 * MINUTE)) return null;
  const list = (v) => (Array.isArray(v) ? v : []);
  return { temp: body.temp, humidity: body.humidity, wind: between(body.wind, 0, 350) ? body.wind : null, gust: between(body.gust, 0, 450) ? body.gust : null, windDir: body.windDir ?? null, feels: between(body.feels, 1, 9) ? body.feels : null,
    station: String(body.station ?? ''), sky: body.sky && typeof body.sky === 'object' ? body.sky : null, warnings: list(body.warnings).filter((w) => w?.kind), unread: list(body.unread), observedAt, checkedAt: now };
}

let data = readStore('weather', null);
if (!data || !parseWeather({ ...data, observedAt: new Date(data.observedAt || 0).toISOString() }) || !(data.checkedAt > 0) || !Array.isArray(data.warnings)) data = null; // bản lưu trên máy bị hỏng
let loading = null;
let failed = false;
let blockedUntil = 0;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());
export const onWeather = (fn) => listeners.add(fn);

/** @returns {{data: object|null, status: 'loading'|'updating'|'ok'|'late'|'failed'|'offline'|'none', old: boolean}} old: số đo đã cũ, phải ghi rõ giờ và nhãn. */
export function getWeather(now = Date.now()) {
  const shown = data && now - data.observedAt < DROP ? data : null;
  const old = Boolean(shown) && now - shown.observedAt > OLD;
  const status = loading ? (shown ? 'updating' : 'loading') : !shown ? (failed || !navigator.onLine ? 'none' : 'loading') : !navigator.onLine ? 'offline' : failed ? 'failed' : old ? 'late' : 'ok';
  return { data: shown, status, old };
}

async function load() {
  try {
    const response = await fetch(ENDPOINT, { signal: AbortSignal.timeout(TIMEOUT), cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const next = parseWeather(await response.json());
    if (!next) throw new Error('Phản hồi thời tiết không hợp lệ');
    // Bộ đệm trung gian có thể trả bản cũ hơn: giữ số đo mới nhất đã có.
    data = data && next.observedAt < data.observedAt ? { ...data, checkedAt: next.checkedAt } : next;
    failed = false;
    writeStore('weather', data);
  } catch (error) {
    console.warn('Không tải được thời tiết:', error.message);
    failed = true;
    blockedUntil = Date.now() + RETRY;
  } finally {
    loading = null;
    notify();
  }
}
function start() { loading ??= load(); notify(); return loading; }

/** Gọi thường xuyên cũng được: chỉ dùng mạng khi đã qua 10 phút, hoặc 5 phút sau một lần lỗi. */
export function checkWeather(now = Date.now()) {
  if (!loading && navigator.onLine && now >= blockedUntil && (failed || !data || now - data.checkedAt >= EVERY || now < data.checkedAt)) start();
}
export function retryWeather() { if (failed) blockedUntil = 0; checkWeather(); }
/** Người dùng bấm làm mới. Trả về khóa thông báo đúng với những gì đã xảy ra. */
export async function refreshWeather(now = Date.now()) {
  if (!loading && !failed && data && now >= data.checkedAt && now - data.checkedAt < MANUAL_GAP) return { key: 'weather.justChecked' };
  const before = data?.observedAt;
  await (loading ?? start());
  return failed ? { error: true, key: 'weather.failed' } : { key: data.observedAt === before ? 'weather.noNewer' : 'weather.refreshed' };
}
