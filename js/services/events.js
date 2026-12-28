// Lịch sự kiện Macao, đọc qua api/events.mjs (Cục Du lịch Macao và gov.mo). Hỏng thì chỉ trang sự kiện báo lỗi và vẫn hiện bản đọc được gần nhất.
import { readStore, writeStore } from '../core/storage.js';

const MINUTE = 60000;
const CLOCK_SLACK = 12 * 60 * MINUTE; // máy người dùng chạy chậm tới nửa ngày vẫn đọc được tin mới
const EVERY = 30 * MINUTE;
const RETRY = 3 * MINUTE;
const MANUAL_GAP = MINUTE;
export const OLD = 24 * 60 * MINUTE; // lần đọc nguồn gần nhất cũ hơn một ngày thì ghi rõ "cần xác minh"
const TYPES = ['festival', 'show', 'sport', 'expo', 'other'];
const TAGS = ['tradition', 'season', 'food', 'family'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const URLS = { mgto: /^https:\/\/www\.macaotourism\.gov\.mo\/zh-hant\/events\/(whatson\/\d+|calendar)$/, gov: /^https:\/\/www\.gov\.mo\/en\/event\/\d+\/$/ };
const CHANGED = ['cancelled', 'postponed', 'moved'];

const say = (v) => (v && typeof v.zh === 'string' && v.zh ? { zh: v.zh, cn: String(v.cn || v.zh), en: String(v.en || '') } : null);
const inMacao = (l) => l.lat > 22.1 && l.lat < 22.23 && l.lng > 113.52 && l.lng < 113.6;
function parseItem(x) {
  const name = say(x?.name);
  if (!name || !/^[a-z0-9-]{3,40}$/.test(x.key) || !URLS[x.src]?.test(x.url)) return null;
  const ranges = (Array.isArray(x.ranges) ? x.ranges : []).filter((r) => Array.isArray(r) && DATE.test(r[0]) && DATE.test(r[1]) && r[0] <= r[1]).map(([a, b]) => [a, b]);
  if (!ranges.length && !x.always && !x.unsure) return null; // không có ngày thì không phải sự kiện, không tự đặt ngày
  const place = (Array.isArray(x.place) ? x.place : []).map((l) => { const p = say(l); return p && { ...p, ...(inMacao(l) && { lat: Number(l.lat), lng: Number(l.lng) }) }; }).filter(Boolean);
  return {
    key: x.key, id: Number.isInteger(x.id) ? x.id : null, src: x.src, url: x.url, name, ranges, place, type: TYPES.includes(x.type) ? x.type : 'other', tags: (Array.isArray(x.tags) ? x.tags : []).filter((k) => TAGS.includes(k)),
    time: say(x.time), many: x.many === true, spot: say(x.spot), price: say(x.price), prices: x.prices === true, by: say(x.by),
    days: Array.isArray(x.days) ? x.days.filter((d) => DATE.test(d?.[0]) && /\d:\d\d/.test(d[1])).map(([a, b]) => [a, String(b)]) : null,
    free: x.free === true, paid: x.paid === true, book: x.book === true, always: x.always === true, early: x.early === true, unsure: x.unsure === true, month: /^\d{4}-\d{2}$/.test(x.month) ? x.month : null, changed: CHANGED.includes(x.changed) ? x.changed : null,
  };
}
export function parseEvents(body, now = Date.now()) {
  const readAt = Date.parse(body?.readAt);
  if (!Array.isArray(body?.items) || !(readAt > 0) || readAt > now + CLOCK_SLACK) return null;
  return { items: body.items.map(parseItem).filter(Boolean), months: (Array.isArray(body.months) ? body.months : []).map(String), unread: (Array.isArray(body.unread) ? body.unread : []).map(String), readAt, checkedAt: now };
}
/** Nguồn nào lần này không đọc được thì giữ mục đã có của nguồn đó. Nguồn đọc được mà không còn mục nào thì mục đó đã bị gỡ. */
export function keepUnread(next, before) {
  if (!before || !next.unread.length) return next;
  const have = new Set(next.items.map((x) => x.key));
  const kept = before.items.filter((x) => next.unread.includes(x.src) && !have.has(x.key));
  return kept.length ? { ...next, items: [...next.items, ...kept] } : next;
}

/* part: '' là tháng này trở đi (có lưu lại), 'past' là tháng trước (chỉ giữ trong lúc mở ứng dụng). */
const state = {};
function open(part) {
  if (state[part]) return state[part];
  const saved = part === '' ? readStore('events', null) : null;
  const data = saved && parseEvents({ ...saved, readAt: new Date(saved.readAt || 0).toISOString() });
  return (state[part] = { data: data && { ...data, checkedAt: saved.checkedAt > 0 ? saved.checkedAt : 0 }, loading: null, failed: false, blockedUntil: 0 });
}
async function load(part) {
  const s = open(part);
  try {
    const response = await fetch(`api/events${part && `?part=${part}`}`, { signal: AbortSignal.timeout(20000), cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const next = parseEvents(await response.json());
    if (!next || (!next.items.length && !part)) throw new Error('Phản hồi không hợp lệ');
    s.data = keepUnread(next, s.data);
    s.failed = false;
    if (!part) writeStore('events', s.data);
  } catch (error) {
    console.warn('Không tải được lịch sự kiện:', error.message);
    s.failed = true;
    s.blockedUntil = Date.now() + RETRY;
  } finally { s.loading = null; }
}
/** @returns {{items: object[]|null, readAt: number|null, unread: string[], months: string[], status: 'loading'|'ok'|'failed'|'offline', old: boolean}} items null: chưa đọc được lần nào. */
export function getEvents(part = '', now = Date.now()) {
  const { data, loading, failed } = open(part);
  return { items: data?.items ?? null, readAt: data?.readAt ?? null, unread: data?.unread ?? [], months: data?.months ?? [], old: Boolean(data) && now - data.readAt > OLD, status: loading ? 'loading' : !navigator.onLine ? 'offline' : failed ? 'failed' : data ? 'ok' : 'loading' };
}
export function checkEvents(part = '', now = Date.now()) {
  const s = open(part);
  if (s.loading) return s.loading;
  if (!navigator.onLine || now < s.blockedUntil || (!s.failed && s.data && now - s.data.checkedAt < EVERY && now >= s.data.checkedAt)) return Promise.resolve();
  return (s.loading = load(part));
}
export function refreshEvents(part = '', now = Date.now()) {
  const s = open(part);
  if (s.loading) return s.loading;
  if (!s.failed && s.data && now >= s.data.checkedAt && now - s.data.checkedAt < MANUAL_GAP) return Promise.resolve('fresh');
  return (s.loading = load(part));
}
export const findEvent = (key) => open('').data?.items.find((x) => x.key === key) ?? open('past').data?.items.find((x) => x.key === key) ?? null;

/* ---- Chi tiết từng chặng: chỉ hỏi khi mở trang sự kiện, giữ trong lúc mở ứng dụng ---- */
const ROWS = ['both', 'time', 'place', 'price', 'length', 'language', 'by', 'phone', 'site', 'mail'];
const link = (u) => (/^https?:\/\/[^\s"'<>]{4,400}$/.test(u) ? u : null);
const parseBlocks = (list) => (Array.isArray(list) ? list : []).slice(0, 30).map((b) => ({ head: (Array.isArray(b?.head) ? b.head : []).map(String), rows: (Array.isArray(b?.rows) ? b.rows : []).filter((r) => ROWS.includes(r?.k) && typeof r.v === 'string').map((r) => ({ k: r.k, v: r.v, links: (Array.isArray(r.links) ? r.links : []).map(link).filter(Boolean) })) }));
const details = new Map();
export function getDetail(e) {
  if (e.src !== 'mgto' || !e.id) return Promise.resolve(null);
  if (!details.has(e.id)) {
    const wait = fetch(`api/events?id=${e.id}`, { signal: AbortSignal.timeout(20000) }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((d) => { if (d?.id !== e.id) throw new Error('Phản hồi không hợp lệ'); return { zh: parseBlocks(d.zh), cn: parseBlocks(d.cn), address: say(d.address), readAt: Date.parse(d.readAt) || null }; });
    wait.catch(() => details.delete(e.id));
    details.set(e.id, wait);
  }
  return details.get(e.id);
}

/* ---- Sự kiện đã lưu: chỉ nằm trên máy này. Giữ bản chụp lúc lưu để báo khi nguồn đổi ngày, đổi nơi hoặc gỡ sự kiện. ---- */
const shot = (e) => ({ name: e.name, src: e.src, url: e.url, id: e.id, type: e.type, ranges: e.ranges, place: e.place, always: e.always, unsure: e.unsure });
export const savedEvents = () => { const all = readStore('events-saved', {}); return all && typeof all === 'object' && !Array.isArray(all) ? all : {}; };
export const isSaved = (key) => Object.hasOwn(savedEvents(), key);
/** @returns {boolean|null} true: vừa lưu, false: vừa bỏ lưu, null: máy không cho lưu */
export function toggleSaved(e) {
  const all = savedEvents();
  const had = Object.hasOwn(all, e.key);
  if (had) delete all[e.key]; else all[e.key] = { ...shot(e), savedAt: Date.now() };
  return writeStore('events-saved', all) ? !had : null;
}
/** Điều đã đổi so với lúc lưu: 'date', 'place', 'gone' (nguồn không còn liệt kê) hoặc null. */
export function savedChange(key, today) {
  const old = savedEvents()[key];
  if (!old) return null;
  const now = findEvent(key);
  const { items, unread } = getEvents();
  if (!now) return items && !unread.includes(old.src) && (old.ranges?.at(-1)?.[1] ?? '9999') >= today ? 'gone' : null;
  const left = (x) => JSON.stringify((x.ranges ?? []).filter(([, b]) => b >= today).map(([a, b]) => [a < today ? '' : a, b])); // bỏ qua phần đã qua
  if (left(old) !== left(now)) return 'date';
  return JSON.stringify((old.place ?? []).map((l) => l.zh)) !== JSON.stringify(now.place.map((l) => l.zh)) ? 'place' : null;
}
/** Mục đã lưu, kể cả khi nguồn không còn liệt kê. */
export const savedList = () => Object.entries(savedEvents()).map(([key, old]) => findEvent(key) ?? parseItem({ ...old, key, unsure: old.unsure || !(old.ranges?.length || old.always) })).filter(Boolean);
