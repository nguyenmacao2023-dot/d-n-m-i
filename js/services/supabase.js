// Kết nối Supabase dùng chung: đăng nhập, truy vấn, tệp ảnh. Nơi duy nhất gọi mạng tới database.
// Chỉ dùng khóa publishable; quyền đọc và ghi do RLS trong database quyết định.
import { t } from '../core/i18n.js';
import { SUPABASE_URL, SUPABASE_KEY } from '../core/config.js';
import { readStore, writeStore } from '../core/storage.js';
import { touch } from '../core/fresh.js';
import { MIN_PASSWORD } from './rules.js';

export class ApiError extends Error {
  constructor(message, { status = 0, code = '' } = {}) { super(message); this.status = status; this.code = code; }
}
export class AuthRequiredError extends Error {}
const listeners = new Set();
/** Gọi fn(auth, elsewhere) khi phiên đổi: đăng nhập, đăng xuất, hết hạn; elsewhere là true khi đổi ở tab khác. */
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
  if (before !== auth?.user.id) listeners.forEach((fn) => fn(auth, true));
});

// Địa chỉ không nằm trong HOSTS của core/config.js: dừng trước khi có yêu cầu nào được gửi.
function needDatabase() { if (!SUPABASE_URL) throw new ApiError(t('error.noDatabase'), { code: 'blocked' }); }
async function send(path, { method = 'GET', body, headers = {}, token, timeout = 20000, keepalive = false, stop, onText } = {}) {
  needDatabase();
  const isFile = body instanceof Blob;
  let response;
  try {
    response = await fetch(SUPABASE_URL + path, {
      method, keepalive, signal: stop?.signal ?? AbortSignal.timeout(timeout), body: isFile || body === undefined ? body : JSON.stringify(body),
      headers: { apikey: SUPABASE_KEY, ...(token && { Authorization: `Bearer ${token}` }), ...(body !== undefined && { 'Content-Type': isFile ? body.type : 'application/json' }), ...headers },
    });
  } catch { throw new ApiError(t('error.network'), { code: 'network' }); }
  if (onText && response.ok && response.headers.get('content-type')?.includes('ndjson')) return { data: await readLines(response, onText), response };
  let text;
  try { text = await response.text(); } catch { throw new ApiError(t('error.network'), { code: 'network' }); } // đứt mạng khi đang nhận câu trả lời
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* máy chủ trả về trang lỗi, không phải JSON */ }
  if (response.ok) return { data, response };
  const code = data?.error_code ?? data?.code ?? data?.statusCode ?? '';
  console.warn('Supabase', response.status, code, data?.message ?? data?.msg ?? '');
  throw new ApiError(messageFor(response.status, String(code)), { status: response.status, code: String(code) });
}

/** Câu trả lời tới dần, mỗi dòng một JSON: { t } là chữ vừa thêm, { done } là kết quả trọn. */
async function readLines(response, onText) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let left = '', text = '', result = null;
  try {
    for (let end = false; !end;) {
      const { value, done } = await reader.read();
      end = done;
      const lines = (left + decoder.decode(value, { stream: !done })).split('\n');
      left = lines.pop();
      for (const row of lines) {
        const part = row && JSON.parse(row);
        if (part?.t) { text += part.t; onText(text); }
        if (part?.done) result = part.done;
      }
    }
  } catch { throw new ApiError(t('error.network'), { code: 'network' }); }
  if (!result) throw new ApiError(t('error.server'), { status: 502, code: 'ai_failed' });
  return result;
}

// Lỗi của Supabase là tiếng Anh kỹ thuật; đổi thành câu người dùng hiểu được.
const MESSAGES = {
  invalid_credentials: 'auth.error.wrong', email_not_confirmed: 'auth.error.unconfirmed', user_already_exists: 'auth.error.exists', email_exists: 'auth.error.exists',
  weak_password: 'auth.error.weak', same_password: 'auth.error.same', email_address_invalid: 'auth.error.email', validation_failed: 'auth.error.email', email_address_not_authorized: 'auth.error.mail',
  username_taken: 'auth.error.taken', username_invalid: 'auth.error.nameForm', password_short: 'auth.error.short', password_long: 'auth.error.long', password_weak: 'auth.error.weak', password_wrong: 'auth.error.password', recovery_wrong: 'auth.error.recovery', too_many: 'auth.error.limit', sign_in_again: 'delete.again', last_admin: 'delete.lastAdmin',
  over_email_send_rate_limit: 'auth.error.mailLimit', over_request_rate_limit: 'auth.error.limit', signup_disabled: 'auth.error.closed', email_provider_disabled: 'auth.error.closed', user_banned: 'auth.error.banned',
  store_full: 'video.storeFull', your_space: 'video.mySpace', bad_video: 'video.bad', not_uploaded: 'video.failed', video_failed: 'video.failed',
  CB031: 'error.listingGone', CB001: 'error.blockedPerson', CB003: 'chat.error.wait', CB004: 'chat.error.textFirst', PGRST202: 'error.notReady', CB002: 'store.limit', CB008: 'saved.tellFull', CB009: 'offer.already', CB010: 'offer.cannot', CB012: 'shop.boost.unverified', CB013: 'shop.boost.used', CB014: 'shop.boost.needPin', CB015: 'attach.limit', CB040: 'bb.err.limit', CB041: 'bb.err.locked', CB042: 'bb.err.needPhoto', CB043: 'pm.err.fullCloud', CB044: 'grp.err.maxOwned', CB045: 'grp.err.meetupFull', CB046: 'grp.err.pinsFull', CB047: 'alerts.err.limit', PT429: 'chat.error.fast', P0002: 'error.notFound',
  23514: 'error.invalid', '22P02': 'error.invalid', 22001: 'error.invalid', 22023: 'error.invalid', 42501: 'error.denied', 413: 'image.size', 415: 'image.type',
};
const messageFor = (status, code) => t(MESSAGES[code] ?? (status === 429 ? 'auth.error.limit' : status === 401 || status === 403 ? 'error.denied' : status >= 500 ? 'error.server' : 'error.generic'), { n: MIN_PASSWORD });

/* Phiên đăng nhập */
// app_metadata chỉ máy chủ ghi được. hasPassword: tài khoản Google/Facebook không có mật khẩu để đổi.
const userOf = (u) => ({ id: u.id, email: u.email, username: u.app_metadata?.username ?? null, hasPassword: (u.app_metadata?.providers ?? ['email']).includes('email') });
const keep = (s) => ({ access_token: s.access_token, refresh_token: s.refresh_token, expiresAt: Date.now() + s.expires_in * 1000, user: userOf(s.user) });

// Chỉ một tab làm mới tại một thời điểm, vì mỗi refresh token chỉ dùng được một lần.
const lock = (fn) => (navigator.locks ? navigator.locks.request('ctm17-auth', fn) : fn());
let refreshing = null;
const refresh = (stale) => (refreshing ??= lock(async () => {
  auth = readStore('auth', auth);
  if (!auth || auth.access_token !== stale) return; // tab khác vừa làm mới hoặc đăng xuất
  const used = auth.refresh_token;
  try {
    const { data } = await send('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: used } });
    if (readStore('auth', auth)?.refresh_token !== used) return; // trong lúc chờ đã đăng xuất hoặc đổi người: không bật lại phiên cũ
    setAuth({ ...keep(data), recovery: auth.recovery });
  } catch (error) {
    if (error.status < 400 || error.status >= 500 || error.status === 429) throw error; // lỗi mạng hoặc máy chủ: giữ phiên, thử lại sau
    const other = readStore('auth', null); // tab khác vừa đổi mã mà máy này đọc trễ một nhịp: dùng phiên của tab đó
    if (other && other.access_token !== stale) auth = other; else setAuth(null);
  }
}).finally(() => { refreshing = null; }));

async function token() {
  if (auth && auth.expiresAt - Date.now() < 60000) await refresh(auth.access_token);
  return auth?.access_token;
}
/** Mã phiên còn hạn, cho kênh báo tức thì. */
export const accessToken = token;
const PUBLIC_READ = /^\/rest\/v1\/(listings|posts|post_comments|stores|places|public_authors)\?/;
async function authed(path, options) {
  const who = auth?.user.id;
  let used;
  try { used = await token(); } catch (error) {
    // Máy chủ đăng nhập đang lỗi mà phiên đã hết hạn: phần ai cũng xem được thì vẫn đọc như khách. Gì của riêng mình thì giữ nguyên lỗi, để không hiện nhầm là trống.
    if (!(error.status >= 500) || options?.method || !PUBLIC_READ.test(path) || path.includes(who)) throw error;
    return send(path, options);
  }
  // Phiên hết hạn: vẫn đọc được phần công khai như khách, còn thao tác ghi thì mời đăng nhập lại. Đổi người giữa chừng cũng vậy: không ghi thay người khác.
  const stillIn = () => { if (who && auth?.user.id !== who && options?.method) throw new AuthRequiredError(t('error.auth')); };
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

const appUrl = () => location.origin + location.pathname;

/** Tên đăng nhập được đổi thành địa chỉ nội bộ ở máy chủ, còn mật khẩu do Supabase Auth kiểm tra. Tài khoản cũ dùng email vẫn vào được bằng email. */
export async function signIn({ username, password }) {
  const name = username.trim();
  const email = name.includes('@') ? name : (await send('/rest/v1/rpc/login_handle', { method: 'POST', body: { p_username: name } })).data;
  const { data } = await send('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
  setAuth(keep(data));
}
const account = async (body, token) => (await send('/functions/v1/account', { method: 'POST', body, token, timeout: 30000 })).data;
async function enter({ session, recoveryCode }, input) {
  // Máy chủ đã làm xong nhưng chưa mở được phiên (ví dụ đang đông người): tự đăng nhập tiếp, không được nữa thì mời đăng nhập.
  if (session) setAuth(keep(session)); else await signIn(input).catch(() => {});
  return { signedIn: Boolean(auth), recoveryCode };
}
export const signUp = async ({ username, password }) => enter(await account({ action: 'signup', username, password }), { username, password });
export async function recover({ username, code, password }) {
  const done = await enter(await account({ action: 'recover', username, code, password }), { username, password });
  if (done.signedIn) await keepOnlyThisDevice();
  return done;
}
/* Việc cần phiên đăng nhập của hàm "account". Máy chủ bảo phiên hỏng thì làm mới một lần rồi gửi lại, như authed():
   đồng hồ máy chạy sai thì mã đã hết hạn mà máy tưởng còn. Đã đổi sang người khác thì không gửi lại.
   onLost: lệnh đã đi mà không biết máy chủ làm tới đâu. */
async function accountAsMe(body, onLost) {
  const used = await token();
  if (!used) throw new AuthRequiredError(t('error.auth'));
  const who = auth.user.id;
  const post = (with_) => account(body, with_).catch((error) => { if (error.code === 'network' || error.status >= 500) onLost?.(who); throw error; });
  try { return await post(used); } catch (error) {
    if (error.code !== 'sign_in') throw error;
    await refresh(used);
    if (auth?.user.id !== who || auth.access_token === used) throw error;
    return post(auth.access_token);
  }
}
export async function newRecoveryCode(password) {
  try { return (await accountAsMe({ action: 'new-code', password })).recoveryCode; } catch (error) {
    throw error.code === 'sign_in' ? new AuthRequiredError(t('error.auth')) : error;
  }
}
/** Xóa hẳn tài khoản đang đăng nhập. Mã sign_in_again: tài khoản Google/Facebook cần đăng nhập lại rồi mới xóa được. */
let lostDelete = null; // người đã bấm xóa mà câu trả lời không về
export async function deleteAccount(password) {
  const who = auth?.user.id;
  try { await accountAsMe({ action: 'delete', password }, (id) => { lostDelete = id; }); } catch (error) {
    if (error.code !== 'sign_in') throw error;
    setAuth(null);
    // Chỉ nhắc "đã được xóa" khi trước đó có lệnh xóa mất câu trả lời. Còn lại máy chủ chưa làm gì cả.
    throw new ApiError(t(lostDelete === who ? 'delete.gone' : 'delete.notDone'), error);
  }
  setAuth(null);
}
/** Google/Facebook mà tài khoản này đang dùng. */
export const myProviders = async () => ((await authed('/auth/v1/user')).data.app_metadata?.providers ?? []).filter((p) => p !== 'email');
export async function signOut() {
  const used = auth?.access_token;
  setAuth(null); // thoát trên máy này ngay cả khi mất mạng
  if (used) await send('/auth/v1/logout?scope=local', { method: 'POST', token: used }).catch(() => {});
}
export const sendReset = (email) => send(`/auth/v1/recover?redirect_to=${encodeURIComponent(appUrl())}`, { method: 'POST', body: { email } });
/** Vừa bấm liên kết đặt lại mật khẩu trong email thì không cần mật khẩu cũ. */
export const isRecovering = () => Boolean(auth?.recovery);
// Đổi hoặc lấy lại mật khẩu: máy khác đã bị đăng xuất thì cũng thôi nhận thông báo đẩy. Database chưa có hàm này thì bỏ qua.
const keepOnlyThisDevice = () => authed('/rest/v1/rpc/keep_push_device', { method: 'POST', body: { p_endpoint: readStore('push', null)?.endpoint ?? null } }).catch(() => {});
/** Hỏi lại mật khẩu cũ để người mượn máy không chiếm được tài khoản. Đổi xong, các máy khác bị đăng xuất. */
export async function changePassword({ current, password }) {
  if (!isRecovering()) {
    if (!auth) throw new AuthRequiredError(t('error.auth'));
    try {
      setAuth(keep((await send('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: auth.user.email, password: current } })).data));
    } catch (error) { throw error.code === 'invalid_credentials' ? new ApiError(t('auth.error.password'), error) : error; }
  }
  await authed('/auth/v1/user', { method: 'PUT', body: { password } });
  await keepOnlyThisDevice();
  if (auth) setAuth({ ...auth, recovery: undefined });
}

/* Google và Facebook. Dùng PKCE: trang chỉ nhận một mã tạm, và chỉ trình duyệt đã bắt đầu mới đổi được mã đó lấy phiên. */
let enabled = null;
/** Nhà cung cấp nào đã được bật thật trong Supabase. */
export const oauthProviders = () => (enabled ??= send('/auth/v1/settings').then(({ data }) => ({ google: Boolean(data.external?.google), facebook: Boolean(data.external?.facebook) })).catch((error) => { enabled = null; throw error; }));
const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
/** back: trang cần quay lại sau khi đăng nhập, mặc định là trang đang xem. */
export async function startOAuth(provider, back = location.hash) {
  needDatabase();
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  writeStore('oauth', { verifier, back: back || '#/' });
  location.assign(`${SUPABASE_URL}/auth/v1/authorize?${new URLSearchParams({ provider, redirect_to: appUrl(), code_challenge: challenge, code_challenge_method: 's256' })}`);
}
/** Khi nhà cung cấp đưa người dùng quay về (?code= hoặc ?error=). Trả về null nếu không phải, {} nếu đã vào, { error } nếu không vào được. */
export async function finishOAuth() {
  const query = new URLSearchParams(location.search);
  const code = query.get('code');
  if (!code && !query.get('error')) return null;
  const pending = readStore('oauth', null);
  writeStore('oauth', null);
  history.replaceState(null, '', location.pathname + (pending?.back ?? '#/tai-khoan')); // bỏ mã khỏi thanh địa chỉ
  if (query.get('error') === 'access_denied') return { error: t('auth.oauth.cancelled') };
  if (/email/i.test(query.get('error_description') ?? '')) return { error: t('auth.oauth.noEmail') };
  if (!code || !pending) return { error: t('auth.oauth.failed') };
  try {
    const { data } = await send('/auth/v1/token?grant_type=pkce', { method: 'POST', body: { auth_code: code, code_verifier: pending.verifier } });
    setAuth(keep(data));
    return {};
  } catch (error) { return { error: error.code === 'network' ? error.message : t('auth.oauth.failed') }; }
}

/** Liên kết trong email quay về dạng #access_token=... hoặc #error=... Trả về { type }, { error } hoặc { kept } khi giữ phiên cũ; null nếu không phải.
    askSwitch(tên đang dùng hoặc null, tên trong liên kết) => Promise<boolean>: liên kết có thể do người lạ gửi để người bấm dùng nhầm tài khoản của họ, nên khách cũng được hỏi. */
export async function readEmailLink(hash, askSwitch = async () => false) {
  if (!/^#(access_token|error)=/.test(hash)) return null;
  const p = new URLSearchParams(hash.slice(1));
  if (!p.get('access_token')) return { error: t('auth.linkExpired') };
  try {
    const { data } = await send('/auth/v1/user', { token: p.get('access_token') });
    const nameOf = (u) => u.username ?? u.email;
    if (auth?.user.id !== data.id && !await askSwitch(auth ? nameOf(auth.user) : null, nameOf(userOf(data)))) return { kept: true };
    setAuth({ ...keep({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: Number(p.get('expires_in')) || 3600, user: data }), recovery: p.get('type') === 'recovery' || undefined });
    return { type: p.get('type') };
  } catch (error) { return { error: error.code === 'network' ? error.message : t('auth.linkExpired') }; }
}

/* Bảng dữ liệu (PostgREST). params: mảng [tên, giá trị] để một cột có thể lọc nhiều lần. */
const queryOf = (params) => params.filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
// Lượt ghi nào cũng làm các trang đang giữ lại hết giá trị (core/fresh.js). Các lệnh chỉ đọc thì không.
const READS = /^\/rest\/v1\/rpc\/(unread_messages|my_conversations|my_account|listing_contact|accepts_calls|incoming_call|call_state|admin_\w+|near_list|near_story|tips_of|spot_people|shots|my_spots|my_places|my_quick_posts|my_offers|my_anon|offer_state|sen_wrong_list|scam_admin_list|press_posts|quick_lesson_stats|friend_list|friend_status|friend_mutuals|friend_code_lookup|my_personal_pins|group_list|group_detail|my_room_records|room_record_get|my_paper_reminders|my_rate_alerts|mark_conversation_read|log_store_hit|save_push_device)$/; // ba lệnh cuối chỉ ghi sổ việc đã xem và máy nhận thông báo, không đổi nội dung trang nào đang giữ
const write = (path, options) => authed(path, options).finally(() => { if (!READS.test(path)) touch(); });
export async function select(table, params) { return (await authed(`/rest/v1/${table}?${queryOf(params)}`)).data; }
export async function selectCounted(table, params) {
  const { data, response } = await authed(`/rest/v1/${table}?${queryOf(params)}`, { headers: { Prefer: 'count=exact' } });
  return { rows: data, total: Number(response.headers.get('content-range')?.split('/')[1]) || 0 };
}
export const count = async (table, params) => (await selectCounted(table, [...params, ['limit', 1]])).total;
export async function insert(table, row, { ignoreDuplicates = false, returning = '' } = {}) {
  const Prefer = `${ignoreDuplicates ? 'resolution=ignore-duplicates,' : ''}return=${returning ? 'representation' : 'minimal'}`;
  return (await write(`/rest/v1/${table}${returning ? `?select=${returning}` : ''}`, { method: 'POST', body: row, headers: { Prefer } })).data?.[0];
}
// Khi RLS chặn, sửa và xóa không báo lỗi mà chỉ đổi 0 dòng. Hai hàm này trả về số dòng thực sự đã đổi.
export const update = async (table, params, change, key = 'id') => (await write(`/rest/v1/${table}?${queryOf([...params, ['select', key]])}`, { method: 'PATCH', body: change, headers: { Prefer: 'return=representation' } })).data.length;
export const remove = async (table, params, key = 'id') => (await write(`/rest/v1/${table}?${queryOf([...params, ['select', key]])}`, { method: 'DELETE', headers: { Prefer: 'return=representation' } })).data.length;
export const rpc = async (name, args, options) => (await write(`/rest/v1/rpc/${name}`, { ...options, method: 'POST', body: args })).data;

/** Khóa công khai để trình duyệt đăng ký nhận thông báo đẩy. */
export const pushKey = async () => (await send('/functions/v1/push', { method: 'POST', body: { kind: 'key' } })).data.key;

/** AI viết bài từ tin đăng nhanh (functions/viet-tin), chỉ quản trị viên. Hàm tự bỏ cuộc sau 120 giây (ADMIN_TOTAL), cộng 15 giây tách tin: 145 giây ở đây phải dài hơn thế. */
export const writePost = async (body) => (await authed('/functions/v1/viet-tin', { method: 'POST', body, timeout: 145000 })).data;

/** AI viết giúp người đăng (functions/viet-giup), cần đăng nhập. */
/** Hỏi Sen. `onText` nhận phần chữ đã có mỗi khi có thêm; quá `firstBy` mili giây mà chưa có chữ nào thì thôi chờ. */
export async function askSen(body, { onText = () => {}, firstBy } = {}) {
  const stop = new AbortController();
  const timers = [setTimeout(() => stop.abort(), 40000), firstBy && setTimeout(() => stop.abort(), firstBy)];
  try {
    return (await authed('/functions/v1/sen', { method: 'POST', body: { ...body, stream: true }, stop, onText: (text) => { clearTimeout(timers[1]); onText(text); } })).data;
  } finally { timers.forEach(clearTimeout); }
}
/** Đánh thức hàm Sen trước khi người ta kịp hỏi. */
export const wakeSen = () => authed('/functions/v1/sen', { method: 'POST', body: { warm: true }, timeout: 8000 }).catch(() => {});
export const writeHelp = async (body) => (await authed('/functions/v1/viet-giup', { method: 'POST', body, timeout: 90000 })).data;
/** "Chụp là hiểu" (functions/doc-giay) và "Viết giúp thư" (functions/viet-thu), cần đăng nhập. Hai hàm tự bỏ cuộc sau 75 và 60 giây. */
export const readPaper = async (body, stop) => (await authed('/functions/v1/doc-giay', { method: 'POST', body, ...(stop ? { stop } : { timeout: 90000 }) })).data;
export const writeLetter = async (body) => (await authed('/functions/v1/viet-thu', { method: 'POST', body, timeout: 75000 })).data;
/** Quản trị viên nhờ AI nhìn lại ảnh đã cắt của một tin chờ (functions/viet-tin). */
export const checkPhotos = async (body) => (await authed('/functions/v1/viet-tin', { method: 'POST', body, timeout: 40000 })).data;

/** Hỏi một chú mèo trong văn phòng (functions/van-phong), chỉ quản trị viên. */
export const askOffice = async (body) => (await authed('/functions/v1/van-phong', { method: 'POST', body: { kind: 'ask', ...body }, timeout: 60000 })).data;

/** Mã dùng tạm cho máy chủ trung chuyển cuộc gọi (functions/turn). */
/** Cấp đường dẫn ký sẵn cho video (functions/video). Xem thì khách cũng gọi được. */
export const video = async (body) => (await authed('/functions/v1/video', { method: 'POST', body, timeout: 20000 })).data;
export const relayKeys = async () => (await authed('/functions/v1/turn', { method: 'POST', body: {}, timeout: 5000 })).data;

/* Tệp ảnh */
export const publicUrl = (bucket, path) => `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
export const uploadFile = (bucket, path, blob) => write(`/storage/v1/object/${bucket}/${path}`, { method: 'POST', body: blob, timeout: 60000, headers: { 'Cache-Control': 'max-age=31536000' } });
/** Tải tệp lớn lên, có báo phần trăm và hủy giữa chừng được (fetch chưa làm được việc này). */
export async function uploadWithProgress(bucket, path, blob, { onProgress, signal } = {}) {
  needDatabase();
  const used = await token();
  if (!used) throw new AuthRequiredError(t('error.auth'));
  await new Promise((done, fail) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${SUPABASE_URL}/storage/v1/object/${bucket}/${path}`);
    Object.entries({ apikey: SUPABASE_KEY, Authorization: `Bearer ${used}`, 'Content-Type': blob.type, 'Cache-Control': 'max-age=31536000' }).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.timeout = 180000;
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(e.loaded / e.total); };
    const lost = () => fail(new ApiError(t('error.network'), { code: 'network' }));
    xhr.onerror = lost;
    xhr.ontimeout = lost;
    xhr.onabort = () => fail(new ApiError(t('chat.cancelled'), { code: 'cancelled' }));
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) { done(); return; }
      let data = null;
      try { data = JSON.parse(xhr.responseText); } catch { /* trang lỗi, không phải JSON */ }
      const code = String(data?.statusCode ?? data?.code ?? xhr.status);
      fail(new ApiError(messageFor(xhr.status, code), { status: xhr.status, code: data?.code === 'KeyAlreadyExists' ? '409' : code }));
    };
    signal?.addEventListener('abort', () => xhr.abort());
    xhr.send(blob);
  });
}
export const removeFiles = (bucket, paths) => write(`/storage/v1/object/${bucket}`, { method: 'DELETE', body: { prefixes: paths } });
export async function signFiles(bucket, paths, seconds) {
  const { data } = await authed(`/storage/v1/object/sign/${bucket}`, { method: 'POST', body: { paths, expiresIn: seconds } });
  return new Map(data.filter((f) => f.signedURL).map((f) => [f.path, `${SUPABASE_URL}/storage/v1${f.signedURL}`]));
}
/** "Thực đơn nhiều thứ tiếng" (functions/thuc-don): chủ quán gửi ảnh tờ thực đơn, cần đăng nhập. Hàm tự bỏ cuộc sau 75 giây. */
export const readMenu = async (body, stop) => (await authed('/functions/v1/thuc-don', { method: 'POST', body, stop })).data;
