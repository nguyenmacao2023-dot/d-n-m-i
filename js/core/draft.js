// Bản nháp của form đang viết, giữ trên máy này theo từng người dùng để rời trang hay mất mạng không mất chữ.
import { readStore, writeStore } from './storage.js';
import { getUser } from '../services/session.js';

export function readDraft(key, userId) {
  const draft = readStore(`draft:${key}`, null);
  return draft?.userId === userId ? draft.values : null;
}
/** Đã đăng xuất hoặc đổi người ở tab khác thì form còn mở ở đây không được ghi lại nháp. */
export const writeDraft = (key, userId, values) => { if (getUser()?.id === userId) writeStore(`draft:${key}`, { userId, values }); };
export const clearDraft = (key) => writeStore(`draft:${key}`, null);
export const clearDrafts = () => ['listing', 'post', 'store'].forEach(clearDraft);
