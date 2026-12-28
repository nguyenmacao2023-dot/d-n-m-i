// Tin mới của cơ quan nhà nước, đọc qua api/news.mjs: 'law' (pháp luật, giấy tờ, lừa đảo) và 'bus' (xe buýt, giao thông) từ gov.mo; 'vn' từ cổng Chính phủ và Bộ Công an Việt Nam.
// Chỉ có tiêu đề, ngày và liên kết. Hỏng thì chỉ khung tin này báo lỗi, phần còn lại của trang vẫn dùng được.
import { readStore, writeStore } from '../core/storage.js';

const MINUTE = 60000;
const CLOCK_SLACK = 12 * 60 * MINUTE; // máy người dùng chạy chậm tới nửa ngày vẫn đọc được tin mới
const EVERY = 15 * MINUTE;
const RETRY = 3 * MINUTE;
const MANUAL_GAP = MINUTE;
export const OLD = 24 * 60 * MINUTE; // lần đọc nguồn gần nhất cũ hơn một ngày thì ghi rõ
const TAGS = { law: ['work', 'entry', 'papers', 'scam'], bus: ['route', 'road'], vn: ['papers', 'entry', 'work', 'policy', 'tax', 'scam'] };
const DAYS = 120; // cũ hơn thì không còn là tin
/* Mỗi nguồn Việt Nam chỉ được dẫn tới đúng trang của nguồn đó. */
const VN_URL = {
  VB: /^https:\/\/vanban\.chinhphu\.vn\/\?pageid=27160&docid=\d+$/, XD: /^https:\/\/xaydungchinhsach\.chinhphu\.vn\/[a-z0-9-]+\.htm$/,
  BCP: /^https:\/\/baochinhphu\.vn\/[a-z0-9-]+\.htm$/, BCA: /^https:\/\/bocongan\.gov\.vn\/(chinh-sach-phap-luat\/)?bai-viet\/[a-z0-9-]+$/,
};
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const text = (v) => (typeof v === 'string' ? v : '');

const fromGovMo = (n) => Number.isInteger(n.id) && n.url === `https://www.gov.mo/zh-hant/news/${n.id}/`;
const fromVn = (n) => /^[a-z]+-[a-z0-9-]+$/.test(n.id) && Object.hasOwn(VN_URL, n.source) && VN_URL[n.source].test(n.url) && ['law', 'news', 'draft'].includes(n.kind);
const extra = (n) => ({ source: n.source, kind: n.kind, near: n.near === true, note: text(n.note), code: text(n.code) || null, from: DAY.test(n.from) ? n.from : null });
/** Bỏ mục thiếu, sai hoặc không có ngày; chỉ nhận liên kết tới trang chính thức của đúng nguồn. */
export function parseNews(body, topic, now = Date.now()) {
  const readAt = Date.parse(body?.readAt);
  if (!Array.isArray(body?.items) || !(readAt > 0) || readAt > now + CLOCK_SLACK) return null;
  const items = body.items.filter((n) => n && (topic === 'vn' ? fromVn(n) : fromGovMo(n)) && text(n.title) && Date.parse(n.at) <= now + 60 * MINUTE && TAGS[topic].includes(n.tag))
    .map((n) => ({ id: n.id, url: n.url, title: n.title, at: n.at, agency: String(n.agency), tag: n.tag, ...(topic === 'vn' && extra(n)) }));
  return { items, unread: Array.isArray(body.unread) ? body.unread.map(String) : [], readAt, checkedAt: now };
}

/** Nguồn nào lần này không đọc được thì giữ tin đã có của nguồn đó, không để một lần lỗi làm mất tin tốt. Nguồn đọc được mà không còn tin thì tin đó đã bị gỡ. */
export function keepUnread(next, before, now = Date.now()) {
  if (!before || !next.unread.length) return next;
  const have = new Set(next.items.map((n) => n.id));
  const kept = before.items.filter((n) => next.unread.includes(n.source ?? n.agency) && !have.has(n.id) && now - Date.parse(n.at) < DAYS * 86400000);
  return kept.length ? { ...next, items: [...next.items, ...kept].sort((a, b) => (b.near ?? 0) - (a.near ?? 0) || Date.parse(b.at) - Date.parse(a.at)) } : next;
}

const state = {};
function open(topic) {
  if (state[topic]) return state[topic];
  const saved = readStore(`news-${topic}`, null);
  const data = saved && parseNews({ ...saved, readAt: new Date(saved.readAt || 0).toISOString() }, topic);
  return (state[topic] = { data: data && { ...data, checkedAt: saved.checkedAt > 0 ? saved.checkedAt : 0 }, loading: null, failed: false, blockedUntil: 0 });
}

async function load(topic) {
  const s = open(topic);
  try {
    const response = await fetch(`api/news?topic=${topic}`, { signal: AbortSignal.timeout(15000), cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const next = parseNews(await response.json(), topic);
    if (!next) throw new Error('Phản hồi không hợp lệ');
    s.data = keepUnread(next, s.data);
    s.failed = false;
    writeStore(`news-${topic}`, s.data);
  } catch (error) {
    console.warn(`Không tải được tin ${topic}:`, error.message);
    s.failed = true;
    s.blockedUntil = Date.now() + RETRY;
  } finally { s.loading = null; }
}

/** @returns {{items: object[]|null, readAt: number|null, unread: string[], status: 'loading'|'ok'|'failed'|'offline', old: boolean}} items null: chưa đọc được lần nào. */
export function getNews(topic, now = Date.now()) {
  const { data, loading, failed } = open(topic);
  return { items: data?.items ?? null, readAt: data?.readAt ?? null, unread: data?.unread ?? [], old: Boolean(data) && now - data.readAt > OLD, status: loading ? 'loading' : !navigator.onLine ? 'offline' : failed ? 'failed' : data ? 'ok' : 'loading' };
}
/** Gọi khi mở trang: dùng bản đã lưu nếu còn mới, nếu không thì tải. Trả về promise để vẽ lại khi xong. */
export function checkNews(topic, now = Date.now()) {
  const s = open(topic);
  if (s.loading) return s.loading;
  if (!navigator.onLine || now < s.blockedUntil || (!s.failed && s.data && now - s.data.checkedAt < EVERY && now >= s.data.checkedAt)) return Promise.resolve();
  return (s.loading = load(topic));
}
/** Người dùng bấm kiểm tra lại. */
export function refreshNews(topic, now = Date.now()) {
  const s = open(topic);
  if (s.loading) return s.loading;
  if (!s.failed && s.data && now >= s.data.checkedAt && now - s.data.checkedAt < MANUAL_GAP) return Promise.resolve('fresh');
  return (s.loading = load(topic));
}

/** Tin mới trong vòng `days` ngày; dùng cho nhãn "Tin mới" trên thẻ. Tin cảnh báo lừa đảo không tính là thay đổi chính sách. */
export const freshest = (items, days, now = Date.now()) => items?.find((n) => n.tag !== 'scam' && now - Date.parse(n.at) <= days * 86400000) ?? null;
