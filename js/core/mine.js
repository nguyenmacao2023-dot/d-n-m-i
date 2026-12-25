// Những gì giữ riêng trên máy này (riêng tìm kiếm có bật chuông thì có thêm một bản trong tài khoản, xem services/searches.js): tin vừa xem, tìm kiếm đã lưu, bảng chia tiền phòng, hạn giấy tờ, bảng so chỗ gửi tiền, ghi chú riêng cho từng tin. Không gửi đi đâu.
// Tách theo người đăng nhập, để hai người dùng chung một máy không thấy của nhau.
import { readStore, writeStore } from './storage.js';
import { touch } from './fresh.js';
import { getUser } from '../services/session.js';

const LIMIT = { seen: 30, searches: 10, papers: 20, notes: 200 };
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
  touch();
  const next = on ? [{ hash, at: new Date().toISOString() }, ...all] : all.filter((s) => s.hash !== hash);
  return !writeStore(keyOf('searches'), next) ? 'failed' : on ? 'saved' : 'removed';
}
/** Thêm các tìm kiếm đã bật chuông ở máy khác. Không cắt bớt cho đủ mười: cái nào còn reo thì phải nhìn thấy để tắt được. */
export function adoptSearches(rows) {
  const more = rows.filter((r) => !isSaved(r.hash));
  if (more.length) writeStore(keyOf('searches'), [...more, ...savedSearches()]);
}
export function openedSearch(hash) {
  if (isSaved(hash)) writeStore(keyOf('searches'), savedSearches().map((s) => (s.hash === hash ? { hash, at: new Date().toISOString() } : s)));
}

/* Bảng chia tiền: tháng sau mở lại không phải gõ tên từng người. */
export const readSplit = () => readStore(keyOf('split'), null);
export const writeSplit = (value) => writeStore(keyOf('split'), value);

/* So chỗ gửi tiền: lần sau chỉ sửa tỷ giá. */
export const readRemit = () => readStore(keyOf('remit'), null);
export const writeRemit = (value) => writeStore(keyOf('remit'), value);

/* Hạn giấy tờ: { id, kind, date, name }, hạn gần nhất lên trước. Không hỏi và không giữ số giấy tờ. */
export const MAX_PAPERS = LIMIT.papers;
export const readPapers = () => list('papers').filter((p) => typeof p?.id === 'string' && /^\d{4}-\d\d-\d\d$/.test(p.date) && !Number.isNaN(Date.parse(p.date))).map((p) => ({ id: p.id, kind: String(p.kind), date: p.date, name: String(p.name ?? '') })).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
export const writePapers = (all) => writeStore(keyOf('papers'), all);

/* Ghi chú riêng cho tin: { id, text }, mới sửa đứng đầu. Quá 200 thì bỏ cái cũ nhất. */
export const NOTE_LENGTH = 500;
export const MAX_NOTES = LIMIT.notes;
const notes = () => list('notes').filter((n) => typeof n?.id === 'string' && typeof n.text === 'string' && n.text);
export const noteOf = (id) => notes().find((n) => n.id === id)?.text ?? '';
/** Chữ trống là xóa. Trả về false khi máy không cho ghi. */
export function writeNote(id, text) {
  const clean = String(text ?? '').trim().slice(0, NOTE_LENGTH);
  touch(); // trang vừa xem còn giữ trong bộ nhớ có thể đang mang ghi chú cũ
  return writeStore(keyOf('notes'), [...(clean ? [{ id, text: clean }] : []), ...notes().filter((n) => n.id !== id)].slice(0, LIMIT.notes));
}

/** Xóa tài khoản: không để lại gì của người đó trên máy. */
export const clearMine = (userId) => ['seen', 'searches', 'split', 'papers', 'remit', 'notes'].forEach((name) => writeStore(keyOf(name, userId), null));
