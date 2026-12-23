// Chế độ xem thử: dữ liệu của tài khoản mẫu, chỉ lưu trên máy này.
import { t } from '../../core/i18n.js';
import { readStore, writeStore } from '../../core/storage.js';
import { touch } from '../../core/fresh.js';
import { getUser, requireUser } from '../session.js';

export const own = (key, fallback) => { const u = getUser(); return u ? readStore(`${key}:${u.id}`, fallback) : fallback; };

export function save(key, value) {
  touch();
  if (!writeStore(`${key}:${requireUser().id}`, value)) throw new Error(t('error.storage'));
}
