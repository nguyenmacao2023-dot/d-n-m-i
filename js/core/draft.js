// Bản nháp của form đang viết, giữ trên máy này theo từng người dùng để rời trang hay mất mạng không mất chữ.
import { readStore, writeStore } from './storage.js';

export function readDraft(key, userId) {
  const draft = readStore(`draft:${key}`, null);
  return draft?.userId === userId ? draft.values : null;
}
export const writeDraft = (key, userId, values) => writeStore(`draft:${key}`, { userId, values });
export const clearDraft = (key) => writeStore(`draft:${key}`, null);
export const clearDrafts = () => ['listing', 'post', 'store'].forEach(clearDraft);
