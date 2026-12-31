// Người đang đăng nhập. Tài khoản thật dùng Supabase Auth; chế độ xem thử có một tài khoản mẫu.
import { t } from '../core/i18n.js';
import { isDemo } from '../core/config.js';
import { DEMO_USER } from '../data/demo-user.js';
import { readStore, writeStore } from '../core/storage.js';
import * as api from './supabase.js';

const listeners = new Set();
export const onSessionChange = (fn) => listeners.add(fn);

// Tên hiển thị được giữ lại để vẽ trang ngay, rồi cập nhật theo database.
const fromAuth = (auth) => (auth ? { id: auth.user.id, email: auth.user.email, username: auth.user.username ?? null, hasPassword: auth.user.hasPassword !== false, displayName: t('member'), avatar: null, createdAt: null, role: 'user', hasRecovery: false, ...readStore(`profile:${auth.user.id}`, {}) } : null);
let user = isDemo ? (readStore('session', null) === DEMO_USER.id ? DEMO_USER : null) : fromAuth(api.currentAuth());

export const getUser = () => user;
/** Chỉ để vẽ giao diện; database tự kiểm tra vai trò khi lưu. */
export const canOpenStore = () => isDemo || ['merchant', 'admin'].includes(user?.role);
function setUser(next) { user = next; listeners.forEach((fn) => fn(user)); }

export async function loadProfile() {
  if (!user || isDemo) return;
  const { id } = user;
  const [[row], [account]] = await Promise.all([api.select('profiles', [['id', `eq.${id}`], ['select', 'display_name,avatar_url,created_at']]), api.rpc('my_account', {})]);
  if (!row) { await api.signOut(); listeners.forEach((fn) => fn(user, true)); return; } // tài khoản đã bị xóa ở máy khác: vẽ lại trang như khách
  rememberProfile(id, { displayName: row.display_name, avatar: row.avatar_url && api.publicUrl('listing-images', row.avatar_url), createdAt: row.created_at, role: account?.role ?? 'user', hasRecovery: Boolean(account?.has_recovery) });
}
export function rememberProfile(id, change) {
  if (user?.id !== id) return;
  const profile = { displayName: user.displayName, avatar: user.avatar, createdAt: user.createdAt, role: user.role, hasRecovery: user.hasRecovery, ...change }; // vai trò ở đây chỉ để vẽ giao diện, database luôn tự kiểm tra lại
  writeStore(`profile:${id}`, profile);
  user = { ...user, ...profile };
}
if (!isDemo) {
  api.onAuthChange((auth, elsewhere) => {
    setUser(fromAuth(auth));
    // Tab khác vừa vào tài khoản: tab này cũng phải vẽ lại, nếu không sẽ hiện tên người cũ mà gửi bằng người mới.
    if (elsewhere && auth) loadProfile().catch(() => {}).finally(() => listeners.forEach((fn) => fn(user, true)));
  });
  loadProfile().catch(() => {}); // mất mạng thì dùng tên đã lưu
}

// Đăng nhập nhanh: tài khoản thật với tên đăng nhập và mật khẩu ngẫu nhiên, chỉ cất trên máy này. Người dùng không cần biết hai thứ đó.
// Đăng xuất thì khóa vẫn còn trên máy để bấm lại là vào đúng tài khoản cũ. Xóa lịch sử và cookie của trình duyệt là mất hẳn.
const DEVICE = 'device-account';
const randomText = (length) => Array.from(crypto.getRandomValues(new Uint8Array(length)), (b) => 'abcdefghijklmnopqrstuvwxyz234567'[b % 32]).join('');
export const hasDeviceAccount = () => Boolean(readStore(DEVICE, null));
export const isDeviceAccount = () => Boolean(user?.username) && readStore(DEVICE, null)?.username === user.username;
/** Trả về true nếu vào lại tài khoản đã có trên máy, false nếu vừa tạo mới. */
export async function quickSignIn() {
  const saved = readStore(DEVICE, null);
  if (saved) {
    try { await signIn(saved); return true; } catch (error) {
      if (error.code !== 'invalid_credentials') throw error; // lỗi mạng: giữ khóa để lần sau thử lại
    }
  }
  const made = { username: `nhanh_${randomText(12)}`, password: randomText(32) };
  // Cất khóa trước khi tạo: mạng đứt sau khi máy chủ đã tạo xong thì lần sau vẫn vào được. Không cất được thì không tạo tài khoản mồ côi.
  if (!writeStore(DEVICE, made)) throw new Error(t('fast.noStorage'));
  const { signedIn } = await signUp(made);
  if (!signedIn) throw new Error(t('fast.retry'));
  return false;
}

export const signInDemo = async () => { writeStore('session', DEMO_USER.id); setUser(DEMO_USER); };
export async function signIn(input) { await api.signIn(input); await loadProfile().catch(() => {}); }
export async function signUp(input) { const done = await api.signUp(input); await loadProfile().catch(() => {}); return done; }
export async function recover(input) { const done = await api.recover(input); await loadProfile().catch(() => {}); return done; }
export async function renewRecoveryCode(password) { const code = await api.newRecoveryCode(password); if (user) rememberProfile(user.id, { hasRecovery: true }); return code; }
// Việc phải báo cho máy chủ khi phiên còn dùng được, ví dụ hủy cuộc gọi đang đổ chuông bên kia. Mạng chậm thì không đợi quá 3 giây.
const leavers = new Set();
export const beforeSignOut = (fn) => leavers.add(fn);
export async function signOut() {
  await Promise.race([Promise.allSettled([...leavers].map((fn) => fn())), new Promise((done) => { setTimeout(done, 3000); })]);
  if (!isDemo) { if (user) writeStore(`profile:${user.id}`, {}); await api.signOut(); return; } // không để lại tên người vừa thoát trên máy
  writeStore('session', null);
  setUser(null);
}

export async function deleteAccount(password) {
  const { id } = requireUser();
  const device = isDeviceAccount();
  await api.deleteAccount(device ? readStore(DEVICE, null).password : password);
  writeStore(`profile:${id}`, {});
  if (device) writeStore(DEVICE, null);
}

export const { AuthRequiredError } = api;
export function requireUser() {
  if (!user) throw new AuthRequiredError(t('error.auth'));
  return user;
}
