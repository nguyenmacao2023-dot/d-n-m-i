// Nhãn phân loại và ghi chú riêng cho từng người bạn — lưu hoàn toàn trên máy qua localStorage.
// Không gửi lên máy chủ, không lộ cho người khác hay bạn bè xem.
import { readStore, writeStore } from './storage.js';
import { fold } from './format.js';

export const FRIEND_TAGS = ['roommate', 'coworker', 'neighbor', 'shop', 'hometown'];
export const MAX_FRIEND_MEMO = 80;

const storeKey = (userId) => `friendMeta:${userId}`;

/** Chuẩn hóa nhãn và ghi chú: chỉ giữ nhãn hợp lệ không trùng, gộp khoảng trắng và cắt gọn ghi chú. */
export function cleanFriendMemo({ tags = [], note = '' } = {}) {
  const rawTags = Array.isArray(tags) ? tags : [];
  const cleanTags = [...new Set(rawTags.filter((code) => FRIEND_TAGS.includes(code)))];
  const cleanNote = String(note ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_FRIEND_MEMO);
  return { tags: cleanTags, note: cleanNote };
}

/** Đọc toàn bộ nhãn và ghi chú bạn bè riêng của một tài khoản. */
export function readFriendMeta(userId) {
  if (!userId) return {};
  const raw = readStore(storeKey(userId), null);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const [friendId, entry] of Object.entries(raw)) {
    if (!friendId || !entry || typeof entry !== 'object') continue;
    const clean = cleanFriendMemo(entry);
    if (clean.tags.length || clean.note) out[friendId] = clean;
  }
  return out;
}

/** Ghi đè bản đồ nhãn/ghi chú đã chuẩn hóa cho tài khoản đang dùng. */
export function writeFriendMeta(userId, map) {
  if (!userId) return false;
  const cleanMap = {};
  for (const [friendId, entry] of Object.entries(map ?? {})) {
    if (!friendId || !entry || typeof entry !== 'object') continue;
    const clean = cleanFriendMemo(entry);
    if (clean.tags.length || clean.note) cleanMap[friendId] = clean;
  }
  return writeStore(storeKey(userId), cleanMap);
}

/** Lấy nhãn và ghi chú riêng của một người bạn. */
export function getFriendMemo(userId, friendId) {
  if (!userId || !friendId) return { tags: [], note: '' };
  return readFriendMeta(userId)[friendId] ?? { tags: [], note: '' };
}

/** Lưu hoặc xóa (khi để trống cả nhãn lẫn ghi chú) mục riêng của một người bạn. */
export function setFriendMemo(userId, friendId, entry) {
  if (!userId || !friendId) return {};
  const map = readFriendMeta(userId);
  const clean = cleanFriendMemo(entry);
  if (clean.tags.length || clean.note) map[friendId] = clean;
  else delete map[friendId];
  writeFriendMeta(userId, map);
  return map;
}

/** Lọc danh sách bạn bè theo nhãn đang chọn và từ khóa (tên, khu, quê, nhãn, ghi chú riêng). */
export function filterFriends(friends = [], { query = '', tag = '', meta = {}, tagLabel = () => '', subOf = () => '' } = {}) {
  const words = fold(String(query ?? '').trim());
  const wantTag = FRIEND_TAGS.includes(tag) ? tag : '';
  return (friends ?? []).filter((f) => {
    const entry = meta?.[f.id] ?? { tags: [], note: '' };
    if (wantTag && !entry.tags?.includes(wantTag)) return false;
    if (!words) return true;
    const tagsText = (entry.tags ?? []).map((k) => tagLabel(k)).filter(Boolean).join(' ');
    const hay = fold(`${f.displayName ?? ''} ${subOf(f) ?? ''} ${entry.note ?? ''} ${tagsText}`);
    return hay.includes(words);
  });
}
