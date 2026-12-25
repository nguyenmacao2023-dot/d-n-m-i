// Những gì giữ riêng trên máy này: tin vừa xem, tìm kiếm đã lưu, bảng chia tiền phòng. Không gửi đi đâu.
// Tách theo người đăng nhập, để hai người dùng chung một máy không thấy của nhau.
import { readStore, writeStore } from './storage.js';
import { getUser } from '../services/session.js';

const LIMIT = { seen: 30, searches: 10 };
const GUEST = 'khach';
const keyOf = (name, userId = getUser()?.id ?? GUEST) => `${name}:${userId}`;
const list = (name) => { const v = readStore(keyOf(name), []); return Array.isArray(v) ? v : []; };

/* Tin vừa xem: chỉ nhớ mã tin, nội dung luôn đọc lại nên tin đã bán hoặc đã xóa tự biến mất. */
export const seenIds = () => list('seen').filter((id) => typeof id === 'string');
export const rememberSeen = (id) => writeStore(keyOf('seen'), [id, ...seenIds().filter((x) => x !== id)].slice(0, LIMIT.seen));
export const clearSeen = () => writeStore(keyOf('seen'), []);

/* Tìm kiếm đã lưu: { hash, at }. hash: địa chỉ chuẩn (searchHash trong pages/browse.js). at: lần cuối mở xem, để đếm tin mới từ lúc đó. */
export const savedSearches = () => list('searches').filter((s) => /^#\/(danh-muc\/|kham-pha\?)/.test(s?.hash ?? '') && !Number.isNaN(Date.parse(s.at)));
export const isSaved = (hash) => savedSearches().some((s) => s.hash === hash);
export const MAX_SEARCHES = LIMIT.searches;
/** @returns {'saved'|'removed'|'full'|'failed'} */
export function toggleSearch(hash) {
  const all = savedSearches();
  const on = !all.some((s) => s.hash === hash);
  if (on && all.length >= LIMIT.searches) return 'full';
  const next = on ? [{ hash, at: new Date().toISOString() }, ...all] : all.filter((s) => s.hash !== hash);
  return !writeStore(keyOf('searches'), next) ? 'failed' : on ? 'saved' : 'removed';
}
export function openedSearch(hash) {
  if (isSaved(hash)) writeStore(keyOf('searches'), savedSearches().map((s) => (s.hash === hash ? { hash, at: new Date().toISOString() } : s)));
}

/* Bảng chia tiền: tháng sau mở lại không phải gõ tên từng người. */
export const readSplit = () => readStore(keyOf('split'), null);
export const writeSplit = (value) => writeStore(keyOf('split'), value);

/** Xóa tài khoản: không để lại gì của người đó trên máy. */
export const clearMine = (userId) => ['seen', 'searches', 'split'].forEach((name) => writeStore(keyOf(name, userId), null));
