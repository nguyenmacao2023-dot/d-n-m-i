// Edge Function "turn": cấp mã dùng tạm của máy chủ trung chuyển cuộc gọi (Cloudflare Realtime TURN) cho người đã đăng nhập.
// Khóa TURN_KEY_ID và TURN_KEY_API_TOKEN chỉ nằm trong phần bí mật của Supabase. Chưa đặt khóa thì trả danh sách rỗng: ứng dụng vẫn gọi, chỉ nối thẳng.
const URL_ = Deno.env.get("SUPABASE_URL")!;
const PUBLIC: string = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}").default ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SECRET: string = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""; // chỉ để đếm lượt
const KEY_ID = (Deno.env.get("TURN_KEY_ID") ?? "").trim();
const KEY = (Deno.env.get("TURN_KEY_API_TOKEN") ?? "").trim();
const CLOUDFLARE = "https://rtc.live.cloudflare.com/v1/turn/keys";
const HOUR = 3600;
const TTL = 2 * HOUR;
// Ba địa chỉ là đủ: UDP nhanh nhất, UDP 443 cho mạng chặn cổng lạ, TLS 443 cho mạng chặn cả UDP. Nhiều hơn chỉ làm máy tìm đường lâu hơn.
const WANTED = ["turn:turn.cloudflare.com:3478?transport=udp", "turn:turn.cloudflare.com:443?transport=udp", "turns:turn.cloudflare.com:443?transport=tcp"];

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
class Refuse extends Error { status: number; code: string; constructor(status: number, code: string) { super(code); this.status = status; this.code = code; } }
class Failed extends Error {} // lỗi do hàm này tự đặt lời, chắc chắn không chứa khóa hay mã

const asServer = () => {
  const headers: Record<string, string> = { apikey: SECRET, "Content-Type": "application/json" };
  if (!SECRET.startsWith("sb_")) headers.Authorization = `Bearer ${SECRET}`; // khóa kiểu cũ là JWT
  return headers;
};
const sha256 = async (text: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");
async function limit(key: string, max: number, seconds: number) {
  const r = await fetch(`${URL_}/rest/v1/rpc/account_throttle`, { method: "POST", headers: asServer(), body: JSON.stringify({ p_key: await sha256(`${SECRET}:${key}`), p_max: max, p_seconds: seconds }), signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Failed(`throttle ${r.status}`);
  if (await r.json() !== true) throw new Refuse(429, "too_many");
}
async function canUseTurn(userId: string) {
  const r = await fetch(`${URL_}/rest/v1/rpc/can_request_turn`, { method: "POST", headers: asServer(), body: JSON.stringify({ p_user: userId }), signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Failed(`turn_check ${r.status}`);
  if (await r.json() !== true) throw new Refuse(403, "denied");
}

/** Người gọi được xác định bằng phiên của chính họ. */
async function whoIs(req: Request): Promise<string> {
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "") ?? "";
  if (!token) throw new Refuse(401, "sign_in");
  const r = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: PUBLIC, Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(4000) });
  if (r.status >= 500) throw new Failed(`user ${r.status}`);
  const id = r.ok ? (await r.json())?.id : null;
  if (!id) throw new Refuse(401, "sign_in");
  return id;
}

async function relays() {
  const r = await fetch(`${CLOUDFLARE}/${encodeURIComponent(KEY_ID)}/credentials/generate-ice-servers`, { method: "POST", headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ ttl: TTL }), signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Failed(`cloudflare ${r.status}`);
  const { iceServers } = await r.json();
  const kept = [iceServers ?? []].flat().flatMap(({ urls, username, credential }: { urls: string | string[]; username?: string; credential?: string }) => {
    const wanted = [urls].flat().filter((u) => WANTED.includes(u));
    return wanted.length && username && credential ? [{ urls: wanted, username, credential }] : [];
  });
  if (!kept.length) throw new Failed("cloudflare shape");
  return kept;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  try {
    if (req.method !== "POST") throw new Refuse(405, "bad_request");
    const me = await whoIs(req);
    if (!KEY_ID || !KEY) return json(200, { iceServers: [], ttl: 0 });
    await canUseTurn(me);
    // Mã này chuyển được mọi dữ liệu chứ không riêng cuộc gọi, nên giới hạn chặt theo người, theo giờ và theo ngày.
    await limit(`turn:${me}`, 10, HOUR);
    await limit("turn:all", 200, HOUR);
    await limit("turn:day", 1000, 24 * HOUR);
    return json(200, { iceServers: await relays(), ttl: TTL });
  } catch (error) {
    if (error instanceof Refuse) return json(error.status, { error_code: error.code });
    console.error("turn", error instanceof Failed ? error.message : (error as Error)?.name);
    return json(502, { error_code: "relay_failed" });
  }
});
