// Tỷ giá tham khảo từ ExchangeRate-API (điểm truy cập mở, không cần khóa): https://www.exchangerate-api.com/docs/free
// Nguồn cập nhật mỗi ngày một lần, nên mỗi máy chỉ gọi lại khi đã tới giờ cập nhật kế tiếp của nguồn.
import { readStore, writeStore } from '../core/storage.js';

const ENDPOINT = 'https://open.er-api.com/v6/latest/MOP';
export const SOURCE = { name: 'Rates By Exchange Rate API', url: 'https://www.exchangerate-api.com' };
/** MOP là tiền gốc của phản hồi nên MOP–VND là tỷ giá trực tiếp; ba loại còn lại tính chéo qua MOP. */
export const FOREIGN = ['MOP', 'HKD', 'CNY', 'USD'];

const MINUTE = 60000;
const TIMEOUT = 12000;
const RETRY = 10 * MINUTE; // chờ sau một lần lỗi
const LATE_RETRY = 60 * MINUTE; // nguồn trễ giờ cập nhật thì hỏi lại mỗi giờ
const RATE_LIMIT_WAIT = 20 * MINUTE;
const MANUAL_GAP = MINUTE;
const DAY = 24 * 60 * MINUTE;
const LATE = 3 * 60 * MINUTE; // quá giờ cập nhật dự kiến chừng này thì báo là dữ liệu cũ

/** Trả về bản tỷ giá đã kiểm tra, hoặc null nếu thiếu hay sai bất kỳ số nào. */
export function parseRates(body, now = Date.now()) {
  if (body?.result !== 'success' || body.base_code !== 'MOP') return null;
  const rates = {};
  for (const code of [...FOREIGN, 'VND']) {
    const value = body.rates?.[code];
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
    rates[code] = value;
  }
  const updatedAt = body.time_last_update_unix * 1000;
  const nextAt = body.time_next_update_unix * 1000;
  if (rates.MOP !== 1 || !(updatedAt > 0) || updatedAt > now + DAY || !(nextAt > updatedAt)) return null;
  return { rates, updatedAt, nextAt, checkedAt: now };
}
const isSaved = (d) => Boolean(d?.rates) && [...FOREIGN, 'VND'].every((c) => d.rates[c] > 0) && d.updatedAt > 0 && d.nextAt > 0 && d.checkedAt > 0;

/** Số VND cho một đơn vị ngoại tệ. */
export const vndPer = (data, code) => data.rates.VND / data.rates[code];
export const toVnd = (data, code, amount) => amount * vndPer(data, code);
export const fromVnd = (data, code, amount) => amount / vndPer(data, code);

const saved = readStore('rates', null);
let data = isSaved(saved) ? saved : null;
let loading = null;
// Lệnh giới hạn lượt gọi của nguồn được nhớ qua lần tải lại trang.
let blockedUntil = Math.min(Number(readStore('ratesLimited', 0)) || 0, Date.now() + RATE_LIMIT_WAIT);
let limited = blockedUntil > Date.now();
let failed = limited;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());
export const onRates = (fn) => listeners.add(fn);

/** @returns {{data: object|null, status: 'loading'|'updating'|'ok'|'late'|'failed'|'offline'|'none'}} */
export function getRates(now = Date.now()) {
  if (loading) return { data, status: data ? 'updating' : 'loading' };
  if (!data) return { data, status: failed || !navigator.onLine ? 'none' : 'loading' };
  if (failed) return { data, status: navigator.onLine ? 'failed' : 'offline' };
  if (now > data.nextAt + LATE) return { data, status: navigator.onLine ? 'late' : 'offline' };
  return { data, status: 'ok' };
}

// Đồng hồ máy có thể sai, nên dù nguồn báo gì cũng kiểm tra lại sau tối đa một ngày.
const dueAt = () => (data ? Math.max(Math.min(data.nextAt, data.checkedAt + DAY), data.checkedAt + LATE_RETRY) : 0);

async function load() {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT);
  try {
    const response = await fetch(ENDPOINT, { signal: abort.signal, credentials: 'omit', cache: 'no-cache' });
    if (response.status === 429) limited = true;
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const next = parseRates(await response.json());
    if (!next) throw new Error('Phản hồi tỷ giá không hợp lệ');
    // Nguồn có thể trả bản cũ hơn từ bộ đệm trung gian: giữ số mới nhất đã có.
    data = data && next.updatedAt < data.updatedAt ? { ...data, nextAt: next.nextAt, checkedAt: next.checkedAt } : next;
    failed = false;
    writeStore('rates', data); // không lưu được thì vẫn dùng trong phiên này
  } catch (error) {
    console.warn('Không tải được tỷ giá:', error.message);
    failed = true;
    blockedUntil = Date.now() + (limited ? RATE_LIMIT_WAIT : RETRY);
    if (limited) writeStore('ratesLimited', blockedUntil);
  } finally {
    clearTimeout(timer);
    loading = null;
    notify();
  }
}
function start() {
  limited = false;
  loading ??= load();
  notify();
  return loading;
}

/** Gọi thường xuyên cũng được: chỉ dùng mạng khi nguồn đã tới giờ có dữ liệu mới. */
export function checkRates(now = Date.now()) {
  if (!loading && navigator.onLine && now >= blockedUntil && now >= dueAt()) start();
}
/** Có mạng trở lại thì thử ngay, trừ khi nguồn đang giới hạn lượt gọi. */
export function retryAfterOnline() {
  if (failed && !limited) blockedUntil = 0;
  checkRates();
}

/** Người dùng bấm làm mới. Trả về khóa thông báo đúng với những gì đã xảy ra. */
export async function refreshRates(now = Date.now()) {
  if (limited && now < blockedUntil) return { error: true, key: 'rates.limited', params: { n: Math.ceil((blockedUntil - now) / MINUTE) } };
  if (!loading && !failed && data && now - data.checkedAt < MANUAL_GAP) return { key: 'rates.justChecked' };
  const before = data?.updatedAt;
  await (loading ?? start());
  if (failed) return limited ? { error: true, key: 'rates.limited', params: { n: RATE_LIMIT_WAIT / MINUTE } } : { error: true, key: 'rates.failed' };
  return { key: data.updatedAt === before ? 'rates.noNewer' : 'rates.refreshed' };
}
