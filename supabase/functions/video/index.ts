// Edge Function "video": cấp đường dẫn ký sẵn để tải video lên, xem và dọn kho. Tệp không đi qua máy chủ này.
// Đặt đủ bốn khóa R2_* trong phần bí mật của Supabase thì video mới vào Cloudflare R2; chưa đặt thì vào kho "videos"
// của Supabase. Mỗi dòng nhớ kho của mình (cột store) nên đổi kho không làm mất video cũ.
import { presign } from "./r2.js";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const PUBLIC: string = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}").default ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SECRET: string = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const r2 = () => ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"].map((k) => (Deno.env.get(k) ?? "").trim());
const hasR2 = () => r2().every(Boolean);
const HOUR = 3600;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
class Refuse extends Error { status: number; code: string; constructor(status: number, code: string) { super(code); this.status = status; this.code = code; } }
class Failed extends Error {} // lời do hàm này tự đặt, không chứa khóa hay đường dẫn ký

const asServer = () => {
  const headers: Record<string, string> = { apikey: SECRET, "Content-Type": "application/json" };
  if (!SECRET.startsWith("sb_")) headers.Authorization = `Bearer ${SECRET}`; // khóa kiểu cũ là JWT
  return headers;
};
const REFUSED: Record<string, [number, string]> = { VD001: [507, "store_full"], VD002: [413, "your_space"], PT429: [429, "too_many"], "22023": [400, "bad_video"] };
async function rpc(name: string, args: unknown) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${name}`, { method: "POST", headers: asServer(), body: JSON.stringify(args), signal: AbortSignal.timeout(6000) });
  if (!r.ok) {
    const code = (await r.json().catch(() => null))?.code;
    if (REFUSED[code]) throw new Refuse(...REFUSED[code]);
    throw new Failed(`${name} ${r.status} ${code ?? ""}`);
  }
  return r.status === 204 ? null : await r.json();
}
async function rows(query: string, headers: Record<string, string>) {
  const r = await fetch(`${URL_}/rest/v1/videos?${query}`, { headers, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Failed(`videos ${r.status}`);
  return await r.json();
}
const sha256 = async (text: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");
async function limit(key: string, max: number, seconds: number) {
  if (await rpc("account_throttle", { p_key: await sha256(`${SECRET}:${key}`), p_max: max, p_seconds: seconds }) !== true) throw new Refuse(429, "too_many");
}
/** Người gọi được xác định bằng phiên của chính họ. */
async function whoIs(req: Request): Promise<string> {
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "") ?? "";
  if (!token || token === PUBLIC) throw new Refuse(401, "sign_in");
  const r = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: PUBLIC, Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(4000) });
  if (r.status >= 500) throw new Failed(`user ${r.status}`);
  const id = r.ok ? (await r.json())?.id : null;
  if (!id) throw new Refuse(401, "sign_in");
  return id;
}
function signed(method: string, key: string, expires: number, headers: Record<string, string> = {}) {
  const [account, keyId, secret, bucket] = r2();
  return presign({ method, host: `${account}.r2.cloudflarestorage.com`, path: `/${bucket}/${key}`, keyId, secret, expires, headers });
}

/** Kho Supabase, gọi bằng quyền máy chủ. */
const storage = (path: string, method: string, body?: unknown) =>
  fetch(`${URL_}/storage/v1/object/${path}`, { method, headers: asServer(), ...(body !== undefined && { body: JSON.stringify(body) }), signal: AbortSignal.timeout(6000) });
async function signedBySupabase(path: string, body: unknown): Promise<string> {
  const r = await storage(path, "POST", body);
  if (!r.ok) throw new Failed(`storage ${r.status}`);
  const made = await r.json();
  return `${URL_}/storage/v1${made.signedURL ?? made.url}`;
}
/** Dung lượng tệp đang nằm trong kho; null nếu chưa có. */
async function sizeOf(store: string, key: string): Promise<number | null> {
  if (store === "r2") {
    const head = await fetch(await signed("HEAD", key, 60), { method: "HEAD", signal: AbortSignal.timeout(6000) });
    return head.ok ? Number(head.headers.get("content-length")) : null;
  }
  const r = await storage(`info/videos/${key}`, "GET");
  return r.ok ? Number((await r.json()).size) : null;
}
async function remove(store: string, key: string): Promise<boolean> {
  if (store !== "r2") return (await storage("videos", "DELETE", { prefixes: [key] })).ok;
  if (!hasR2()) return false;
  const gone = await fetch(await signed("DELETE", key, 60), { method: "DELETE", signal: AbortSignal.timeout(6000) });
  return gone.ok || gone.status === 404;
}

/** Xóa video không còn gắn vào đâu. Hỏng thì để lần sau. */
async function sweep() {
  for (const { id, key, store } of await rpc("video_sweep", { p_limit: 20 })) {
    if (await remove(store, key)) await rpc("video_forget", { p_video: id });
  }
}

const videoId = (body: Record<string, unknown>) => {
  if (typeof body.id !== "string" || !UUID.test(body.id)) throw new Refuse(400, "bad_request");
  return body.id;
};
const ACTIONS: Record<string, (req: Request, body: Record<string, unknown>) => Promise<Response>> = {
  async upload(req, body) {
    const me = await whoIs(req);
    await limit(`video:up:${me}`, 30, HOUR);
    await sweep().catch((error) => console.warn("video sweep", (error as Error).message));
    const size = Number(body.size), seconds = Number(body.seconds), type = String(body.type);
    const store = hasR2() ? "r2" : "sb";
    const [made] = await rpc("video_reserve", { p_owner: me, p_mime: type, p_size: Number.isInteger(size) ? size : 0, p_seconds: Number.isInteger(seconds) ? seconds : 0, p_store: store });
    if (made.old_key) await remove(store, made.old_key).catch(() => {});
    // Gửi lại cùng tệp thì database đổi tên khóa mới và trả về old_key để bỏ tệp cũ.
    if (store === "sb" && await sizeOf(store, made.key) !== null) await remove(store, made.key);
    // R2: loại tệp và dung lượng nằm trong chữ ký. Supabase: kho tự chặn loại lạ và tệp quá 20 MB, "done" so lại dung lượng.
    const url = store === "r2"
      ? await signed("PUT", made.key, 600, { "content-type": type, "content-length": String(size) })
      : await signedBySupabase(`upload/sign/videos/${made.key}`, {});
    return json(200, { id: made.id, url });
  },
  async done(req, body) {
    const me = await whoIs(req);
    await limit(`video:done:${me}`, 60, HOUR);
    const id = videoId(body);
    const [mine] = await rows(`id=eq.${id}&owner_id=eq.${me}&select=key,size,store,ready`, asServer());
    if (!mine) throw new Refuse(404, "not_found");
    if (mine.ready) return json(200, { ok: true });
    if (await sizeOf(mine.store, mine.key) !== mine.size) throw new Refuse(409, "not_uploaded");
    const ok = await rpc("video_ready", { p_video: id, p_owner: me, p_key: mine.key });
    if (ok === false) throw new Refuse(409, "not_uploaded");
    return json(200, { ok: true });
  },
  async view(req, body) {
    const id = videoId(body);
    const token = req.headers.get("authorization")?.replace(/^Bearer /i, "") ?? "";
    const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "?";
    await limit(`video:view:${ip}`, 600, HOUR);
    // Hỏi bằng quyền của người xem: tin bị ẩn, bài chỉ cho người theo dõi thì người khác không lấy được đường dẫn.
    const seen = await rows(`id=eq.${id}&select=id`, { apikey: PUBLIC, ...(token && token !== PUBLIC && { Authorization: `Bearer ${token}` }) });
    if (!seen.length) throw new Refuse(404, "not_found");
    const [file] = await rows(`id=eq.${id}&select=key,store`, asServer());
    const url = file.store === "r2" ? await signed("GET", file.key, 6 * HOUR) : await signedBySupabase(`sign/videos/${file.key}`, { expiresIn: 6 * HOUR });
    return json(200, { url });
  },
  async sweep(req) {
    await limit(`video:sweep:${await whoIs(req)}`, 30, HOUR);
    await sweep();
    return json(200, { ok: true });
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  try {
    if (req.method !== "POST" || Number(req.headers.get("content-length") ?? 0) > 2048) throw new Refuse(400, "bad_request");
    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > 2048) throw new Refuse(400, "bad_request");
    let body = null;
    try { body = JSON.parse(raw); } catch { /* không phải JSON */ }
    const action = ACTIONS[body?.action];
    if (!Object.hasOwn(ACTIONS, body?.action ?? "")) throw new Refuse(400, "bad_request");
    return await action(req, body);
  } catch (error) {
    if (error instanceof Refuse) return json(error.status, { error_code: error.code });
    console.error("video", error instanceof Failed ? error.message : (error as Error)?.name);
    return json(502, { error_code: "video_failed" });
  }
});
