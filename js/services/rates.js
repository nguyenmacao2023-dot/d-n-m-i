// Tỷ giá tham khảo từ ExchangeRate-API (điểm truy cập mở, không cần khóa): https://www.exchangerate-api.com/docs/free
// Nguồn cập nhật mỗi ngày một lần, nên mỗi máy chỉ gọi lại khi đã tới giờ cập nhật kế tiếp của nguồn.
import { readStore, writeStore } from '../core/storage.js';
import { lang } from '../core/i18n.js';

const ENDPOINT = 'https://open.er-api.com/v6/latest/MOP';
export const SOURCE = { name: 'Rates By Exchange Rate API', url: 'https://www.exchangerate-api.com' };
/** MOP là tiền gốc của phản hồi nên MOP–VND là tỷ giá trực tiếp; ba loại còn lại tính chéo qua MOP. */
export const FOREIGN = ['MOP', 'HKD', 'CNY', 'USD'];
/** Tiền gửi về nhà: bà con người Việt, người Philippines, người Indonesia. PHP, IDR là phần thêm: nguồn thiếu hay số lạ thì chỉ bỏ hai loại này, tỷ giá tiền Việt vẫn dùng. */
export const HOME = ['VND', 'PHP', 'IDR'];
/** Tiền quê nhà của người dùng: loại đã chọn, dùng chung cho Tỷ giá, Tính lương, So chỗ gửi tiền, Sáng nay. Chưa chọn thì theo ngôn ngữ giao diện. */
export function homeCode() {
  const to = readStore('ratesView', null)?.to;
  return HOME.includes(to) ? to : { tl: 'PHP', id: 'IDR' }[lang] ?? 'VND';
}
export const saveHome = (to) => { if (HOME.includes(to)) writeStore('ratesView', { ...readStore('ratesView', null), to }); };
/** Tiền Việt và rupiah viết tới nghìn, peso tới đồng: dùng cho số ước tính theo tỷ giá tham khảo. */
export const roundHome = (n, code) => (code === 'PHP' ? Math.round(n) : Math.round(n / 1000) * 1000);
const EXTRA = { PHP: [3, 25], IDR: [800, 6000] }; // giới hạn rất rộng cho một MOP, chỉ để loại số sai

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
  for (const [code, [low, high]] of Object.entries(EXTRA)) {
    const value = body.rates?.[code];
    if (typeof value === 'number' && value >= low && value <= high) rates[code] = value;
  }
  if (rates.MOP !== 1 || !(updatedAt > 0) || updatedAt > now + DAY || !(nextAt > updatedAt)) return null;
  return { rates, updatedAt, nextAt, checkedAt: now };
}

/** Số VND cho một đơn vị ngoại tệ. */
export const vndPer = (data, code) => data.rates.VND / data.rates[code];
export const toVnd = (data, code, amount) => amount * vndPer(data, code);
export const fromVnd = (data, code, amount) => amount / vndPer(data, code);
/** Một đơn vị `from` bằng bao nhiêu `to`, tính chéo qua MOP. Thiếu loại nào thì null. */
export const rate = (data, from, to) => (data?.rates[from] > 0 && data.rates[to] > 0 ? data.rates[to] / data.rates[from] : null);

// Giới hạn rất rộng (VND cho một đơn vị), chỉ để loại số sai cỡ hàng chục, hàng trăm lần. Đây không phải tỷ giá và không bao giờ được hiển thị.
const PLAUSIBLE = { MOP: [1000, 10000], HKD: [1000, 10000], CNY: [1000, 12000], USD: [8000, 80000] };
export const isPlausible = (d) => FOREIGN.every((c) => vndPer(d, c) >= PLAUSIBLE[c][0] && vndPer(d, c) <= PLAUSIBLE[c][1]);

/** Hai bản có lệch nhau quá mức thường thấy không: 5%, nới thêm 1% cho mỗi ngày cách nhau, tối đa 20%. */
export function isBigJump(from, to) {
  const days = Math.abs(to.updatedAt - from.updatedAt) / DAY;
  const limit = Math.min(0.05 + 0.01 * days, 0.2);
  return FOREIGN.some((c) => Math.abs(vndPer(to, c) / vndPer(from, c) - 1) > limit);
}

const isRecord = (d) => Boolean(d?.rates) && [...FOREIGN, 'VND'].every((c) => Number.isFinite(d.rates[c]) && d.rates[c] > 0)
  && [d.updatedAt, d.nextAt, d.checkedAt].every((n) => Number.isFinite(n) && n > 0);
const readRecord = (key) => { const d = readStore(key, null); return isRecord(d) ? d : null; };

let data = readRecord('rates');
if (data && !isPlausible(data)) data = null; // bản lưu trên máy bị hỏng hoặc bị sửa
// Bản mới lệch bất thường: giữ riêng để đối chiếu với lần cập nhật sau của nguồn, không dùng để hiển thị hay tính tiền.
let suspect = data ? readRecord('ratesSuspect') : null;
let implausible = false; // chưa có bản nào để giữ mà nguồn trả số ngoài giới hạn
let loading = null;
// Lệnh giới hạn lượt gọi của nguồn được nhớ qua lần tải lại trang.
let blockedUntil = Math.min(Number(readStore('ratesLimited', 0)) || 0, Date.now() + RATE_LIMIT_WAIT);
let limited = blockedUntil > Date.now();
let failed = limited;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());
export const onRates = (fn) => listeners.add(fn);

/** @returns {{data: object|null, status: 'loading'|'updating'|'ok'|'late'|'suspect'|'failed'|'offline'|'none'|'unverified'}} */
export function getRates(now = Date.now()) {
  if (loading) return { data, status: data ? 'updating' : 'loading' };
  if (!data && implausible) return { data, status: 'unverified' };
  if (!data) return { data, status: failed || !navigator.onLine ? 'none' : 'loading' };
  if (failed) return { data, status: navigator.onLine ? 'failed' : 'offline' };
  if (suspect) return { data, status: 'suspect' };
  if (now > data.nextAt + LATE) return { data, status: navigator.onLine ? 'late' : 'offline' };
  return { data, status: 'ok' };
}

// Đồng hồ máy có thể sai, nên dù nguồn báo gì cũng kiểm tra lại sau tối đa một ngày; lần kiểm tra ghi ở tương lai thì coi như chưa kiểm tra.
const dueAt = (now) => (data && data.checkedAt <= now && !data.rates.PHP ? data.checkedAt + LATE_RETRY // bản lưu từ trước khi có peso, rupiah: hỏi lại sớm
  : data && data.checkedAt <= now ? Math.max(Math.min(data.nextAt, data.checkedAt + DAY), data.checkedAt + LATE_RETRY) : 0);

/**
 * Quyết định có dùng bản vừa nhận không. Biến động lớn có thể là thật, nên bản lệch nhiều chỉ bị tạm giữ:
 * khi nguồn ra thêm một bản khác vẫn ở mức đó thì chấp nhận, còn khi nguồn trở về mức cũ thì bỏ.
 */
function review(next) {
  implausible = !isPlausible(next);
  if (implausible && !data) { blockedUntil = Date.now() + LATE_RETRY; return; }
  if (!data) { data = next; return; }
  // Nguồn có thể trả bản cũ hơn từ bộ đệm trung gian: giữ số mới nhất đã có.
  const isOlder = next.updatedAt < data.updatedAt;
  const confirmed = suspect && next.updatedAt > suspect.updatedAt && !isBigJump(suspect, next);
  if (!isOlder && (implausible || (isBigJump(data, next) && !confirmed))) {
    if (implausible || !suspect || next.updatedAt > suspect.updatedAt) suspect = next;
    data = { ...data, nextAt: next.nextAt, checkedAt: next.checkedAt };
  } else {
    if (!isOlder) suspect = null;
    data = isOlder ? { ...data, nextAt: next.nextAt, checkedAt: next.checkedAt } : next;
  }
}

async function load() {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT);
  try {
    const response = await fetch(ENDPOINT, { signal: abort.signal, credentials: 'omit', cache: 'no-cache' });
    if (response.status === 429) limited = true;
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const next = parseRates(await response.json());
    if (!next) throw new Error('Phản hồi tỷ giá không hợp lệ');
    review(next);
    failed = false;
    if (data) writeStore('rates', data); // không lưu được thì vẫn dùng trong phiên này
    writeStore('ratesSuspect', suspect);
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
  if (!loading && navigator.onLine && now >= blockedUntil && now >= dueAt(now)) start();
}
/** Có mạng trở lại thì thử ngay, trừ khi nguồn đang giới hạn lượt gọi. */
export function retryAfterOnline() {
  if (failed && !limited) blockedUntil = 0;
  checkRates();
}

/** Người dùng bấm làm mới. Trả về khóa thông báo đúng với những gì đã xảy ra. */
export async function refreshRates(now = Date.now()) {
  if (limited && now < blockedUntil) return { error: true, key: 'rates.limited', params: { n: Math.ceil((blockedUntil - now) / MINUTE) } };
  if (!loading && !failed && data && now >= data.checkedAt && now - data.checkedAt < MANUAL_GAP) return { key: 'rates.justChecked' };
  const before = data?.updatedAt;
  await (loading ?? start());
  if (failed) return limited ? { error: true, key: 'rates.limited', params: { n: RATE_LIMIT_WAIT / MINUTE } } : { error: true, key: 'rates.failed' };
  if (suspect || !data) return { error: true, key: 'rates.needsCheck' };
  return { key: data.updatedAt === before ? 'rates.noNewer' : 'rates.refreshed' };
}
