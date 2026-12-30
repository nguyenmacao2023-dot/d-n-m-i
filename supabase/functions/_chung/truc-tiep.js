// Phần chung của hai hàm doc-giay và viet-thu: xác thực người gọi, đếm lượt, và gọi THẲNG nhà cung cấp AI (Anthropic) bằng ANTHROPIC_API_KEY.
// Cố ý không có đường rơi về nơi bán lại (XAI247): giấy tờ và thư có tên, số thẻ, nên chỉ đi tới một nơi đã ghi trong trang Quyền riêng tư.
// Không ghi nội dung, ảnh, mã người gọi vào nhật ký; lỗi chỉ ghi mã số.
import Anthropic from "npm:@anthropic-ai/sdk";

const URL_ = Deno.env.get("SUPABASE_URL") ?? "";
const PUBLIC = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}").default ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SECRET = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""; // chỉ để đếm lượt
export const AI_KEY = Deno.env.get("ANTHROPIC_API_KEY") ?? "";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
export const preflight = () => new Response(null, { status: 204, headers: CORS });
export const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
/** Từ chối có chủ ý: trả đúng mã cho web. */
export class Refuse extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }
/** Lỗi do các hàm này tự đặt lời, chắc chắn không chứa nội dung của người dùng. */
export class Failed extends Error {}

const sha256 = async (text) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");
/** Đếm bằng account_throttle có sẵn. Khóa được băm nên bảng đếm không có mã người dùng. Không đếm được thì coi như lỗi, không gọi AI. */
export async function limit(key, max, seconds = 86400) {
  const headers = { apikey: SECRET, "Content-Type": "application/json" };
  if (!SECRET.startsWith("sb_")) headers.Authorization = `Bearer ${SECRET}`; // khóa kiểu cũ là JWT
  const r = await fetch(`${URL_}/rest/v1/rpc/account_throttle`, { method: "POST", headers, body: JSON.stringify({ p_key: await sha256(`${SECRET}:${key}`), p_max: max, p_seconds: seconds }), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Failed(`throttle ${r.status}`);
  if (await r.json() !== true) throw new Refuse(429, "too_many");
}

/** Mã người gọi, lấy từ phiên đăng nhập của họ. Không có phiên hợp lệ thì từ chối. */
export async function caller(req) {
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "") ?? "";
  if (!token) throw new Refuse(401, "sign_in");
  const r = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: PUBLIC, Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
  if (r.status === 401 || r.status === 403) throw new Refuse(401, "sign_in");
  if (!r.ok) throw new Failed(`auth ${r.status}`);
  const id = (await r.json())?.id;
  if (typeof id !== "string" || !id) throw new Refuse(401, "sign_in");
  return id;
}

/** Đọc thân yêu cầu có giới hạn cỡ; chỉ nhận đối tượng JSON với đúng các khóa đã biết. */
export async function readBody(req, maxBytes, keys) {
  if (req.method !== "POST" || Number(req.headers.get("content-length") ?? 0) > maxBytes) throw new Refuse(req.method === "POST" ? 413 : 405, req.method === "POST" ? "too_big" : "bad_request");
  const raw = await req.text();
  if (raw.length > maxBytes) throw new Refuse(413, "too_big");
  let body = null;
  try { body = JSON.parse(raw); } catch { /* không phải JSON */ }
  if (!body || typeof body !== "object" || Array.isArray(body) || !Object.keys(body).every((k) => keys.includes(k))) throw new Refuse(400, "bad_request");
  return body;
}

/** Ngày hôm nay ở Macao, dạng 2026-12-30. */
export const macaoDay = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);

/**
 * Một lượt hỏi, nhận về chữ JSON theo lược đồ. content: các khối { type: "text" } và { type: "image" }.
 * Một hạn chung cho cả lượt gọi lại của SDK. Trả lời bị cắt, bị từ chối hay sai lược đồ đều là hỏng.
 */
export async function askDirect({ model, system, content, schema, wait, maxTokens = 8000 }) {
  const client = new Anthropic({ apiKey: AI_KEY, timeout: wait, maxRetries: 1 });
  const stop = new AbortController();
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => { stop.abort(); reject(new Failed("ai timeout")); }, wait); });
  let reply;
  try {
    reply = await Promise.race([client.beta.messages.create({
      model, max_tokens: maxTokens, system,
      // Bị bộ lọc từ chối thì nhà cung cấp tự chuyển sang mô hình khác của chính họ; không đi ra ngoài nhà cung cấp này. Haiku chưa có.
      ...(model.startsWith("claude-haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }),
      output_config: { effort: "medium", format: { type: "json_schema", schema } },
      messages: [{ role: "user", content }],
    }, { signal: stop.signal }), late]);
  } catch (error) {
    if (error instanceof Failed) throw error;
    // Lời báo lỗi của nhà cung cấp có thể nhắc lại nội dung: chỉ giữ mã số.
    throw new Failed(error instanceof Anthropic.APIError ? `ai ${Number(error.status) || 0}` : "ai failed");
  } finally {
    clearTimeout(timer);
  }
  if (reply?.stop_reason !== "end_turn") throw new Failed(`ai stop ${String(reply?.stop_reason ?? "").replace(/[^a-z_]/g, "").slice(0, 30)}`);
  const text = reply.content?.find((b) => b.type === "text")?.text;
  if (typeof text !== "string") throw new Failed("ai shape");
  return text;
}

/** Khung chung: lỗi có chủ ý trả đúng mã, lỗi khác chỉ ghi tên hàm và mã lỗi. */
export const serve = (name, run) => Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return preflight();
  try {
    return await run(req);
  } catch (error) {
    if (error instanceof Refuse) return json(error.status, { error_code: error.code });
    console.error(name, error instanceof Failed ? error.message : error?.name); // không ghi nội dung, ảnh hay người gọi
    return json(502, { error_code: "server" });
  }
});
