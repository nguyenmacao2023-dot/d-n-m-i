// Phiên đăng nhập. Giai đoạn 1 chỉ có tài khoản mẫu lưu trên máy; Giai đoạn 3 thay bằng Supabase Auth.
import { t } from '../core/i18n.js';
import { DEMO_USER } from '../data/sample.js';
import { readStore, writeStore } from '../core/storage.js';

const listeners = new Set();
let user = readStore('session', null) === DEMO_USER.id ? DEMO_USER : null;

export const getUser = () => user;
export const onSessionChange = (fn) => listeners.add(fn);

function setUser(next) {
  user = next;
  writeStore('session', next?.id ?? null);
  listeners.forEach((fn) => fn(user));
}
export const signInDemo = async () => { setUser(DEMO_USER); return user; };
export const signOut = async () => setUser(null);

export class AuthRequiredError extends Error {}
export function requireUser() {
  if (!user) throw new AuthRequiredError(t('error.auth'));
  return user;
}
