// Dữ liệu riêng của người đang đăng nhập, lưu trên máy này. Giai đoạn kết nối sẽ thay bằng Supabase.
import { t } from '../core/i18n.js';
import { readStore, writeStore } from '../core/storage.js';
import { getUser, requireUser } from './session.js';

export const own = (key, fallback) => { const u = getUser(); return u ? readStore(`${key}:${u.id}`, fallback) : fallback; };

export function save(key, value) {
  if (!writeStore(`${key}:${requireUser().id}`, value)) throw new Error(t('error.storage'));
}
