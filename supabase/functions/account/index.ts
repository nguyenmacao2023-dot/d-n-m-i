// Edge Function "account": tạo tài khoản bằng tên đăng nhập, khôi phục bằng mã, tạo mã khôi phục mới, tự xóa tài khoản.
// Khóa bí mật chỉ đọc từ biến môi trường của máy chủ. Đăng nhập thường không đi qua đây mà đi thẳng tới Supabase Auth.
import { presign } from "../video/r2.js";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SECRET: string = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const DOMAIN = "account.invalid"; // đuôi .invalid được dành riêng, không bao giờ nhận được thư
const HOUR = 3600;

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
class Refuse extends Error { status: number; code: string; constructor(status: number, code: string) { super(code); this.status = status; this.code = code; } }

// deno-lint-ignore no-explicit-any
async function call(path: string, body?: unknown, { method = "POST", token = "" } = {}): Promise<{ ok: boolean; status: number; data: any }> {
  const headers: Record<string, string> = { apikey: SECRET, "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  else if (!SECRET.startsWith("sb_")) headers.Authorization = `Bearer ${SECRET}`; // khóa kiểu cũ là JWT
  const r = await fetch(URL_ + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* không phải JSON */ }
  return { ok: r.ok, status: r.status, data };
}
async function rpc(name: string, args: unknown) {
  const r = await call(`/rest/v1/rpc/${name}`, args);
  if (!r.ok) throw new Error(`${name} ${r.status} ${r.data?.code ?? ""}`);
  return r.data;
}
const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha256 = async (text: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));

// Địa chỉ mạng chỉ dùng để đếm số lần thử và được băm trước khi lưu.
// Một đường mạng IPv6 có cả dải /64: đếm theo dải, để không đổi đuôi địa chỉ mà thử mãi được. IPv4 (kể cả dạng ::ffff:) giữ nguyên.
function network(ip: string) {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head, tail] = ip.split("::");
  const a = head ? head.split(":") : [], b = tail ? tail.split(":") : [];
  const all = tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b];
  return `${all.slice(0, 4).map((h) => (parseInt(h, 16) || 0).toString(16)).join(":")}::/64`;
}
const addressOf = (req: Request) => network(req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "?");
async function limit(key: string, max: number, seconds: number) {
  if (!await rpc("account_throttle", { p_key: await sha256(`${SECRET}:${key}`), p_max: max, p_seconds: seconds })) throw new Refuse(429, "too_many");
}

const RESERVED = new Set(["admin", "administrator", "root", "system", "support", "moderator", "quantri", "quantrivien", "hotro", "chotot", "chototmacao", "choviet", "chovietmacao", "macao"]);
const COMMON = ["12345678", "123456789", "1234567890", "11111111", "00000000", "88888888", "password", "matkhau", "qwertyui", "abc12345", "abcd1234", "iloveyou"];
function checkName(value: unknown) {
  const name = String(value ?? "").trim().toLowerCase();
  if (!/^[a-z][a-z0-9_]{2,19}$/.test(name)) throw new Refuse(400, "username_invalid");
  return name;
}
function checkPassword(value: unknown, name: string) {
  const password = typeof value === "string" ? value : "";
  if ([...password].length < 8) throw new Refuse(400, "password_short");
  if (new TextEncoder().encode(password).length > 72) throw new Refuse(400, "password_long");
  const low = password.toLowerCase();
  if ((name.length > 4 ? low.includes(name) : low === name) || new Set(low).size < 3 || COMMON.some((c) => low === c || low === `${c}123`)) throw new Refuse(400, "password_weak");
  return password;
}

// Mã 20 ký tự, bỏ các chữ dễ nhầm (I, L, O, 0, 1...). Khoảng 98 bit ngẫu nhiên nên lưu SHA-256 là đủ.
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ2345678";
function newCode() {
  let out = "";
  while (out.length < 20) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 240 && out.length < 20) out += LETTERS[b % 30];
  return out;
}
const pretty = (code: string) => code.match(/.{5}/g)!.join("-");
const hashCode = (code: unknown) => sha256(`recovery:${String(code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "")}`);
async function giveCode(user: string) {
  const code = newCode();
  await rpc("account_set_recovery", { p_user: user, p_hash: await hashCode(code) });
  return pretty(code);
}
const grant = (email: string, password: string) => call("/auth/v1/token?grant_type=password", { email, password });

async function signUp(req: Request, body: Record<string, unknown>) {
  const ip = addressOf(req);
  await limit(`try:${ip}`, 60, HOUR);
  const username = checkName(body.username);
  if (RESERVED.has(username)) throw new Refuse(409, "username_taken");
  const password = checkPassword(body.password, username);
  if (await rpc("account_name_taken", { p_username: username })) throw new Refuse(409, "username_taken");
  await limit(`signup:${ip}`, 20, HOUR);
  await limit("signup:all", 500, HOUR);
  const email = `u${hex(crypto.getRandomValues(new Uint8Array(16)))}@${DOMAIN}`;
  // Tên hiển thị ban đầu không lấy tên đăng nhập, để không lộ nửa thông tin đăng nhập ra trang công khai.
  const display_name = `Thành viên ${1000 + crypto.getRandomValues(new Uint16Array(1))[0] % 9000}`;
  const made = await call("/auth/v1/admin/users", { email, password, email_confirm: true, app_metadata: { username }, user_metadata: { display_name } });
  if (!made.ok) {
    if (await rpc("account_name_taken", { p_username: username })) throw new Refuse(409, "username_taken"); // người khác vừa đăng ký xong cùng tên
    if (made.data?.error_code === "weak_password") throw new Refuse(400, "password_weak");
    throw new Error(`create ${made.status} ${made.data?.error_code ?? ""}`);
  }
  const recoveryCode = await giveCode(made.data.id).catch(() => null); // chưa tạo được mã thì tài khoản vẫn dùng được, tạo lại trong Cài đặt
  const session = await grant(email, password);
  return json(200, { session: session.ok ? session.data : null, recoveryCode });
}

async function recover(req: Request, body: Record<string, unknown>) {
  await limit(`recover:${addressOf(req)}`, 20, HOUR);
  const username = checkName(body.username);
  const password = checkPassword(body.password, username);
  const hash = await hashCode(body.code);
  const user = await rpc("account_use_recovery", { p_username: username, p_hash: hash });
  if (!user) throw new Refuse(400, "recovery_wrong"); // không nói rõ sai tên hay sai mã
  // Đứt mạng giữa chừng cũng phải trả lại mã, không thì người dùng mất đường vào. Lỡ đã đổi được thì mã cũ còn dùng được cũng không sao.
  const changed = await call(`/auth/v1/admin/users/${user}`, { password }, { method: "PUT" }).catch(() => ({ ok: false, status: 0, data: null }));
  if (!changed.ok) {
    await rpc("account_set_recovery", { p_user: user, p_hash: hash }); // trả lại mã cũ vì chưa đổi được mật khẩu
    if (changed.data?.error_code === "weak_password") throw new Refuse(400, "password_weak");
    throw new Error(`reset ${changed.status}`);
  }
  const recoveryCode = await giveCode(user).catch(() => null);
  const session = await grant(changed.data.email, password);
  if (session.ok) await call("/auth/v1/logout?scope=others", undefined, { token: session.data.access_token }); // đuổi mọi máy đang đăng nhập bằng mật khẩu cũ
  return json(200, { session: session.ok ? session.data : null, recoveryCode });
}

// Người gọi được xác định bằng phiên của chính họ, không bao giờ bằng mã gửi kèm trong yêu cầu.
async function whoIs(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "") ?? "";
  const me = token ? await call("/auth/v1/user", undefined, { method: "GET", token }) : null;
  if (me?.status === 429) throw new Refuse(429, "too_many"); // không phải hết phiên
  if (!me?.ok) throw me && me.status >= 500 ? new Error(`user ${me.status}`) : new Refuse(401, "sign_in");
  return me;
}

// Hỏi lại mật khẩu. Máy chủ bận hay giới hạn số lần thì nói đúng vậy, không đổ cho người dùng gõ sai.
async function confirmPassword(email: string, password: unknown) {
  const check = await grant(email, String(password ?? ""));
  if (check.ok) return check.data;
  if (check.status >= 500) throw new Error(`grant ${check.status}`);
  throw new Refuse(check.status === 429 ? 429 : 400, check.status === 429 ? "too_many" : "password_wrong");
}

// Tạo mã mới phải nhập lại mật khẩu, để người mượn máy không lấy được đường vào lâu dài.
async function renewCode(req: Request, body: Record<string, unknown>) {
  const me = await whoIs(req);
  if (!me.data.app_metadata?.username) throw new Refuse(400, "no_username");
  await limit(`renew:${me.data.id}`, 10, HOUR);
  const check = await confirmPassword(me.data.email, body.password);
  await call("/auth/v1/logout?scope=local", undefined, { token: check.access_token });
  return json(200, { recoveryCode: await giveCode(me.data.id) });
}

// Ảnh nằm ngoài database nên không tự mất theo tài khoản. optional=true: kho ảnh của đề xuất chưa bật thì bỏ qua khi 404/400.
async function removeFolder(bucket: string, folder: string, optional = false) {
  for (let round = 0; ; round++) {
    const found = await call(`/storage/v1/object/list/${bucket}`, { prefix: `${folder}/`, limit: 500, offset: 0 });
    if (optional && (found.status === 404 || found.status === 400)) return;
    if (!found.ok || round > 20) throw new Error(`list ${bucket} ${found.status}`);
    if (!found.data.length) return;
    const files = found.data.filter((f: { id: string | null }) => f.id !== null); // thư mục con không có mã; lệnh xóa bỏ qua nó mà không báo lỗi
    for (const f of found.data) if (f.id === null) await removeFolder(bucket, `${folder}/${f.name}`, optional);
    if (!files.length) continue;
    const gone = await call(`/storage/v1/object/${bucket}`, { prefixes: files.map((f: { name: string }) => `${folder}/${f.name}`) }, { method: "DELETE" });
    if (!gone.ok) throw new Error(`files ${bucket} ${gone.status}`);
  }
}
// Video không nằm trong thư mục người dùng: tên tệp ghi ở bảng videos (video.sql). Chỉ xóa tệp, dòng để lại cho hàm "video"
// dọn sau khi đường dẫn tải hết hạn, nên tệp tải muộn cũng không nằm lại.
async function removeVideos(user: string) {
  const found = await call(`/rest/v1/videos?owner_id=eq.${user}&select=key,store&limit=1000`, undefined, { method: "GET" });
  if (found.status === 404) return; // database chưa có phần video
  if (!found.ok) throw new Error(`videos ${found.status}`);
  const rows: { key: string; store: string }[] = found.data;
  const here = rows.filter((v) => v.store !== "r2").map((v) => v.key);
  if (here.length) {
    const gone = await call("/storage/v1/object/videos", { prefixes: here }, { method: "DELETE" });
    if (!gone.ok) throw new Error(`files videos ${gone.status}`);
  }
  const [account, keyId, secret, bucket] = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"].map((k) => (Deno.env.get(k) ?? "").trim());
  if (!account || !keyId || !secret || !bucket) return;
  for (const { key } of rows.filter((v) => v.store === "r2")) {
    const url = await presign({ method: "DELETE", host: `${account}.r2.cloudflarestorage.com`, path: `/${bucket}/${key}`, keyId, secret, expires: 60, headers: {} });
    const gone = await fetch(url, { method: "DELETE" });
    if (!gone.ok && gone.status !== 404) throw new Error(`files r2 ${gone.status}`);
  }
}
async function removeRoomRecords(user: string) {
  const found = await call("/rest/v1/rpc/room_records_of_owner", { p_owner: user });
  if (found.status === 404 || found.data?.code === "PGRST202") return; // database chưa có bien_ban_phong.sql
  if (!found.ok) throw new Error(`room_records ${found.status}`);
  if (!Array.isArray(found.data)) return;
  for (const id of found.data) {
    if (typeof id === "string" && id) await removeFolder("room-records", id, true);
  }
}
async function removeFiles(user: string) {
  for (const bucket of ["listing-images", "post-images", "chat-images", "chat-media"]) await removeFolder(bucket, user);
  for (const bucket of ["personal-pins"]) await removeFolder(bucket, user, true);
  await removeRoomRecords(user);
  await removeVideos(user);
}
// Cuộc trò chuyện mất ở cả hai phía, nên ảnh, video, tin thoại người kia gửi trong đó cũng không còn ai xem được nữa.
const CHAT_FILES = [["chat-images", "image_path"], ["chat-media", "media_path"]];
async function chatFilesOfOthers(user: string, column: string) {
  const paths: string[] = [];
  for (;;) {
    const found = await call(`/rest/v1/messages?select=${column},conversations!inner(id)&${column}=not.is.null&sender_id=neq.${user}&conversations.or=(buyer_id.eq.${user},seller_id.eq.${user})&order=id&limit=500&offset=${paths.length}`, undefined, { method: "GET" });
    if (!found.ok) throw new Error(`chat files ${found.status}`);
    paths.push(...found.data.map((m: Record<string, string>) => m[column]));
    if (found.data.length < 500) return paths;
  }
}
const FRESH = 10 * 60 * 1000;
// Tự xóa tài khoản: phải nhập lại mật khẩu; tài khoản Google/Facebook không có mật khẩu thì phải vừa đăng nhập lại.
async function removeAccount(req: Request, body: Record<string, unknown>) {
  const { data: me } = await whoIs(req);
  await limit(`delete:${me.id}`, 10, HOUR);
  if ((me.app_metadata?.providers ?? ["email"]).includes("email")) {
    const check = await confirmPassword(me.email, body.password);
    await call("/auth/v1/logout?scope=local", undefined, { token: check.access_token });
  } else if (!(Date.now() - Date.parse(me.last_sign_in_at) < FRESH)) throw new Refuse(403, "sign_in_again");
  const admins = await call("/rest/v1/user_roles?role=eq.admin&select=user_id", undefined, { method: "GET" });
  if (!admins.ok) throw new Error(`admins ${admins.status}`);
  if (admins.data.length === 1 && admins.data[0].user_id === me.id) throw new Refuse(409, "last_admin"); // không để ứng dụng mất người quản trị
  const others = await Promise.all(CHAT_FILES.map(([bucket, column]) => chatFilesOfOthers(me.id, column).then((paths) => ({ bucket, paths }))));
  await removeFiles(me.id); // làm trước: hỏng giữa chừng thì tài khoản còn đó để thử lại, không để ảnh mồ côi
  const gone = await call(`/auth/v1/admin/users/${me.id}`, undefined, { method: "DELETE" });
  if (!gone.ok && gone.status !== 404) {
    const msg = String(gone.data?.msg ?? gone.data?.message ?? gone.data?.error_code ?? "");
    if (msg.includes("CB099") || msg.includes("quản trị viên cuối cùng") || msg.includes("last_admin")) throw new Refuse(409, "last_admin");
    throw new Error(`delete ${gone.status}`);
  }
  try {
    await removeFiles(me.id); // ảnh vừa tải lên từ máy khác trong lúc đang xóa
    for (const { bucket, paths } of others) for (let i = 0; i < paths.length; i += 500) await call(`/storage/v1/object/${bucket}`, { prefixes: paths.slice(i, i + 500) }, { method: "DELETE" });
  } catch (error) { console.error("account", (error as Error).message); }
  return json(200, { deleted: true });
}

const ACTIONS: Record<string, (req: Request, body: Record<string, unknown>) => Promise<Response>> = { signup: signUp, recover, "new-code": renewCode, delete: removeAccount };
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  try {
    if (req.method !== "POST" || Number(req.headers.get("content-length") ?? 0) > 4096) throw new Refuse(400, "bad_request");
    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > 4096) throw new Refuse(400, "bad_request");
    let body = null;
    try { body = JSON.parse(raw); } catch { /* không phải JSON */ }
    const action = body && typeof body === "object" && Object.hasOwn(ACTIONS, body.action) ? ACTIONS[body.action] : null;
    if (!action) throw new Refuse(400, "bad_request");
    return await action(req, body);
  } catch (error) {
    if (error instanceof Refuse) return json(error.status, { error_code: error.code });
    console.error("account", (error as Error).message); // không ghi tên, mật khẩu hay mã
    return json(500, { error_code: "server" });
  }
});
