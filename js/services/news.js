// Tin mới của cơ quan Macao trên gov.mo, đọc qua api/news.mjs: 'law' (pháp luật, giấy tờ, lừa đảo) và 'bus' (xe buýt, giao thông).
// Chỉ có tiêu đề, ngày và liên kết. Hỏng thì chỉ khung tin này báo lỗi, phần còn lại của trang vẫn dùng được.
import { readStore, writeStore } from '../core/storage.js';

const MINUTE = 60000;
const EVERY = 15 * MINUTE;
const RETRY = 3 * MINUTE;
const MANUAL_GAP = MINUTE;
export const OLD = 24 * 60 * MINUTE; // lần đọc nguồn gần nhất cũ hơn một ngày thì ghi rõ
const TAGS = { law: ['work', 'entry', 'papers', 'scam'], bus: ['route', 'road'] };

/** Bỏ mục thiếu hoặc sai; chỉ nhận liên kết tới gov.mo. */
export function parseNews(body, topic, now = Date.now()) {
  const readAt = Date.parse(body?.readAt);
  if (!Array.isArray(body?.items) || !(readAt > 0) || readAt > now + 15 * MINUTE) return null;
  const items = body.items.filter((n) => Number.isInteger(n?.id) && n.url === `https://www.gov.mo/zh-hant/news/${n.id}/` && typeof n.title === 'string' && n.title && Date.parse(n.at) <= now + 60 * MINUTE && TAGS[topic].includes(n.tag))
    .map(({ id, url, title, at, agency, tag }) => ({ id, url, title, at, agency: String(agency), tag }));
  return { items, unread: Array.isArray(body.unread) ? body.unread.map(String) : [], readAt, checkedAt: now };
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
    s.data = next;
    s.failed = false;
    writeStore(`news-${topic}`, next);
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
