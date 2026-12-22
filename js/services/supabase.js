// Kết nối Supabase dùng chung: đăng nhập, truy vấn, tệp ảnh. Nơi duy nhất gọi mạng tới database.
// Chỉ dùng khóa publishable; quyền đọc và ghi do RLS trong database quyết định.
import { t } from '../core/i18n.js';
import { SUPABASE_URL, SUPABASE_KEY } from '../core/config.js';
import { readStore, writeStore } from '../core/storage.js';

export class ApiError extends Error {
  constructor(message, { status = 0, code = '' } = {}) { super(message); this.status = status; this.code = code; }
}
export class AuthRequiredError extends Error {}
const listeners = new Set();
/** Gọi fn khi phiên đổi: đăng nhập, đăng xuất, hết hạn hoặc đổi ở tab khác. */
export const onAuthChange = (fn) => listeners.add(fn);

let auth = readStore('auth', null); // { access_token, refresh_token, expiresAt, user: { id, email } }
export const currentAuth = () => auth;
function setAuth(next) {
  const changed = auth?.user.id !== next?.user.id;
  auth = next;
  writeStore('auth', next);
  if (changed) listeners.forEach((fn) => fn(auth));
}
window.addEventListener('storage', (e) => {
  if (e.key !== 'ctm17:auth' && e.key !== null) return;
  const before = auth?.user.id;
  auth = readStore('auth', null);
  if (before !== auth?.user.id) listeners.forEach((fn) => fn(auth));
});

async function send(path, { method = 'GET', body, headers = {}, token, timeout = 20000 } = {}) {
  const isFile = body instanceof Blob;
  let response;
  try {
    response = await fetch(SUPABASE_URL + path, {
      method, signal: AbortSignal.timeout(timeout), body: isFile || body === undefined ? body : JSON.stringify(body),
      headers: { apikey: SUPABASE_KEY, ...(token && { Authorization: `Bearer ${token}` }), ...(body !== undefined && { 'Content-Type': isFile ? body.type : 'application/json' }), ...headers },
    });
  } catch { throw new ApiError(t('error.network'), { code: 'network' }); }
  const text = await response.text().catch(() => '');
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* máy chủ trả về trang lỗi, không phải JSON */ }
  if (response.ok) return { data, response };
  const code = data?.error_code ?? data?.code ?? data?.statusCode ?? '';
  console.warn('Supabase', response.status, code, data?.message ?? data?.msg ?? '');
  throw new ApiError(messageFor(response.status, String(code)), { status: response.status, code: String(code) });
}

// Lỗi của Supabase là tiếng Anh kỹ thuật; đổi thành câu người dùng hiểu được.
const MESSAGES = {
  invalid_credentials: 'auth.error.wrong', email_not_confirmed: 'auth.error.unconfirmed', user_already_exists: 'auth.error.exists', email_exists: 'auth.error.exists',
  weak_password: 'auth.error.weak', same_password: 'auth.error.same', email_address_invalid: 'auth.error.email', validation_failed: 'auth.error.email', email_address_not_authorized: 'auth.error.mail',
  over_email_send_rate_limit: 'auth.error.mailLimit', over_request_rate_limit: 'auth.error.limit', signup_disabled: 'auth.error.closed', email_provider_disabled: 'auth.error.closed', user_banned: 'auth.error.banned',
  23514: 'error.invalid', '22P02': 'error.invalid', 22001: 'error.invalid', 42501: 'error.denied', 413: 'image.size', 415: 'image.type',
};
const messageFor = (status, code) => t(MESSAGES[code] ?? (status === 429 ? 'auth.error.limit' : status === 401 || status === 403 ? 'error.denied' : status >= 500 ? 'error.server' : 'error.generic'));

/* Phiên đăng nhập */
const keep = (s) => ({ access_token: s.access_token, refresh_token: s.refresh_token, expiresAt: Date.now() + s.expires_in * 1000, user: { id: s.user.id, email: s.user.email } });

// Chỉ một tab làm mới tại một thời điểm, vì mỗi refresh token chỉ dùng được một lần.
const lock = (fn) => (navigator.locks ? navigator.locks.request('ctm17-auth', fn) : fn());
let refreshing = null;
const refresh = (stale) => (refreshing ??= lock(async () => {
  auth = readStore('auth', auth);
  if (!auth || auth.access_token !== stale) return; // tab khác vừa làm mới hoặc đăng xuất
  try {
    const { data } = await send('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: auth.refresh_token } });
    setAuth(keep(data));
  } catch (error) {
    if (error.status < 400 || error.status >= 500 || error.status === 429) throw error; // lỗi mạng hoặc máy chủ: giữ phiên, thử lại sau
    setAuth(null);
  }
}).finally(() => { refreshing = null; }));

async function token() {
  if (auth && auth.expiresAt - Date.now() < 60000) await refresh(auth.access_token);
  return auth?.access_token;
}
async function authed(path, options) {
  const wasSignedIn = Boolean(auth);
  const used = await token();
  // Phiên hết hạn: vẫn đọc được phần công khai như khách, còn thao tác ghi thì mời đăng nhập lại.
  const stillIn = () => { if (wasSignedIn && !auth && options?.method) throw new AuthRequiredError(t('error.auth')); };
  stillIn();
  try {
    return await send(path, { ...options, token: used });
  } catch (error) {
    if (!used || (error.status !== 401 && error.code !== '403')) throw error;
    await refresh(used); // máy chủ đã từ chối dù máy này tưởng còn hạn, ví dụ đồng hồ máy chạy sai
    stillIn();
    if (auth?.access_token === used) throw error;
    return send(path, { ...options, token: auth?.access_token });
  }
}

const appUrl = () => encodeURIComponent(location.origin + location.pathname);
/** Trả về true nếu đã đăng nhập ngay, false nếu cần bấm liên kết trong email. */
export async function signUp({ email, password, displayName }) {
  const { data } = await send(`/auth/v1/signup?redirect_to=${appUrl()}`, { method: 'POST', body: { email, password, data: { display_name: displayName } } });
  if (!data.access_token) return false;
  setAuth(keep(data));
  return true;
}
export async function signIn({ email, password }) {
  const { data } = await send('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
  setAuth(keep(data));
}
export async function signOut() {
  const used = auth?.access_token;
  setAuth(null); // thoát trên máy này ngay cả khi mất mạng
  if (used) await send('/auth/v1/logout?scope=local', { method: 'POST', token: used }).catch(() => {});
}
export const sendReset = (email) => send(`/auth/v1/recover?redirect_to=${appUrl()}`, { method: 'POST', body: { email } });
export const resendConfirm = (email) => send(`/auth/v1/resend?redirect_to=${appUrl()}`, { method: 'POST', body: { type: 'signup', email } });
export const setPassword = (password) => authed('/auth/v1/user', { method: 'PUT', body: { password } });

/** Liên kết trong email quay về dạng #access_token=... hoặc #error=... Trả về { type } hoặc { error }, null nếu không phải. */
export async function readEmailLink(hash) {
  if (!/^#(access_token|error)=/.test(hash)) return null;
  const p = new URLSearchParams(hash.slice(1));
  if (!p.get('access_token')) return { error: t('auth.linkExpired') };
  try {
    const { data } = await send('/auth/v1/user', { token: p.get('access_token') });
    setAuth(keep({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: Number(p.get('expires_in')) || 3600, user: data }));
    return { type: p.get('type') };
  } catch (error) { return { error: error.code === 'network' ? error.message : t('auth.linkExpired') }; }
}

/* Bảng dữ liệu (PostgREST). params: mảng [tên, giá trị] để một cột có thể lọc nhiều lần. */
const queryOf = (params) => params.filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
export async function select(table, params) { return (await authed(`/rest/v1/${table}?${queryOf(params)}`)).data; }
export async function selectCounted(table, params) {
  const { data, response } = await authed(`/rest/v1/${table}?${queryOf(params)}`, { headers: { Prefer: 'count=exact' } });
  return { rows: data, total: Number(response.headers.get('content-range')?.split('/')[1]) || 0 };
}
export const count = async (table, params) => (await selectCounted(table, [...params, ['limit', 1]])).total;
export async function insert(table, row, { ignoreDuplicates = false, returning = '' } = {}) {
  const Prefer = `${ignoreDuplicates ? 'resolution=ignore-duplicates,' : ''}return=${returning ? 'representation' : 'minimal'}`;
  return (await authed(`/rest/v1/${table}${returning ? `?select=${returning}` : ''}`, { method: 'POST', body: row, headers: { Prefer } })).data?.[0];
}
// Khi RLS chặn, sửa và xóa không báo lỗi mà chỉ đổi 0 dòng. Hai hàm này trả về số dòng thực sự đã đổi.
export const update = async (table, params, change, key = 'id') => (await authed(`/rest/v1/${table}?${queryOf([...params, ['select', key]])}`, { method: 'PATCH', body: change, headers: { Prefer: 'return=representation' } })).data.length;
export const remove = async (table, params, key = 'id') => (await authed(`/rest/v1/${table}?${queryOf([...params, ['select', key]])}`, { method: 'DELETE', headers: { Prefer: 'return=representation' } })).data.length;
export const rpc = async (name, args) => (await authed(`/rest/v1/rpc/${name}`, { method: 'POST', body: args })).data;

/* Tệp ảnh */
export const publicUrl = (bucket, path) => `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
export const uploadFile = (bucket, path, blob) => authed(`/storage/v1/object/${bucket}/${path}`, { method: 'POST', body: blob, timeout: 60000, headers: { 'Cache-Control': 'max-age=31536000' } });
export const removeFiles = (bucket, paths) => authed(`/storage/v1/object/${bucket}`, { method: 'DELETE', body: { prefixes: paths } });
export async function signFiles(bucket, paths, seconds) {
  const { data } = await authed(`/storage/v1/object/sign/${bucket}`, { method: 'POST', body: { paths, expiresIn: seconds } });
  return new Map(data.filter((f) => f.signedURL).map((f) => [f.path, `${SUPABASE_URL}/storage/v1${f.signedURL}`]));
}
