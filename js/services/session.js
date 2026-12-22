// Người đang đăng nhập. Tài khoản thật dùng Supabase Auth; chế độ xem thử có một tài khoản mẫu.
import { t } from '../core/i18n.js';
import { isDemo } from '../core/config.js';
import { DEMO_USER } from '../data/demo-user.js';
import { readStore, writeStore } from '../core/storage.js';
import * as api from './supabase.js';

const listeners = new Set();
export const onSessionChange = (fn) => listeners.add(fn);

// Tên hiển thị được giữ lại để vẽ trang ngay, rồi cập nhật theo database.
const fromAuth = (auth) => (auth ? { id: auth.user.id, email: auth.user.email, displayName: t('member'), avatar: null, createdAt: null, ...readStore(`profile:${auth.user.id}`, {}) } : null);
let user = isDemo ? (readStore('session', null) === DEMO_USER.id ? DEMO_USER : null) : fromAuth(api.currentAuth());

export const getUser = () => user;
function setUser(next) { user = next; listeners.forEach((fn) => fn(user)); }

export async function loadProfile() {
  if (!user || isDemo) return;
  const { id } = user;
  const [row] = await api.select('profiles', [['id', `eq.${id}`], ['select', 'display_name,created_at']]);
  if (!row) { await api.signOut(); return; } // tài khoản đã bị xóa
  rememberProfile(id, { displayName: row.display_name, createdAt: row.created_at });
}
export function rememberProfile(id, change) {
  if (user?.id !== id) return;
  const profile = { displayName: user.displayName, createdAt: user.createdAt, ...change };
  writeStore(`profile:${id}`, profile);
  user = { ...user, ...profile };
}
if (!isDemo) {
  api.onAuthChange((auth) => setUser(fromAuth(auth)));
  loadProfile().catch(() => {}); // mất mạng thì dùng tên đã lưu
}

export const signInDemo = async () => { writeStore('session', DEMO_USER.id); setUser(DEMO_USER); };
export async function signIn(input) { await api.signIn(input); await loadProfile().catch(() => {}); }
export async function signUp(input) { const done = await api.signUp(input); if (done) await loadProfile().catch(() => {}); return done; }
export async function signOut() {
  if (!isDemo) { await api.signOut(); return; }
  writeStore('session', null);
  setUser(null);
}

export const { AuthRequiredError } = api;
export function requireUser() {
  if (!user) throw new AuthRequiredError(t('error.auth'));
  return user;
}
