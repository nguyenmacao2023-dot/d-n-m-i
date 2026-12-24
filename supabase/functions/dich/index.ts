// Edge Function "dich": dịch MỘT tin nhắn khi người trong cuộc trò chuyện bấm Dịch, qua Azure Translator.
// CHƯA TRIỂN KHAI, giao diện cũng đang tắt (SERVER_ENABLED trong js/services/translate.js). Điều kiện để bật: docs/CHAT.md, mục Dịch tin nhắn.
// Chỉ nhận mã tin, không nhận chữ, nên không ai dùng nhờ được khóa dịch. Tin được đọc bằng phiên của chính người gọi, RLS quyết định quyền.
const URL_ = Deno.env.get("SUPABASE_URL")!;
const PUBLIC: string = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}").default ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SECRET: string = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""; // chỉ để đếm lượt, không dùng để đọc tin
const AZURE_KEY = Deno.env.get("AZURE_TRANSLATOR_KEY") ?? "";
const AZURE_REGION = Deno.env.get("AZURE_TRANSLATOR_REGION") ?? "";
const AZURE = "https://api.cognitive.microsofttranslator.com/translate";
const TO: Record<string, string> = { vi: "vi", "zh-CN": "zh-Hans", en: "en" };
const MAX = 2000; // bằng giới hạn một tin nhắn
const HOUR = 3600;

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
class Refuse extends Error { constructor(public status: number, public code: string) { super(code); } }
class Failed extends Error {} // lỗi do hàm này tự đặt lời, chắc chắn không chứa nội dung tin

const sha256 = async (text: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");
async function limit(key: string, max: number, seconds: number) {
  const headers: Record<string, string> = { apikey: SECRET, "Content-Type": "application/json" };
  if (!SECRET.startsWith("sb_")) headers.Authorization = `Bearer ${SECRET}`; // khóa kiểu cũ là JWT
  const r = await fetch(`${URL_}/rest/v1/rpc/account_throttle`, { method: "POST", headers, body: JSON.stringify({ p_key: await sha256(`${SECRET}:${key}`), p_max: max, p_seconds: seconds }), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Failed(`throttle ${r.status}`);
  if (await r.json() !== true) throw new Refuse(429, "too_many");
}

/** Đọc bằng phiên của người gọi. */
async function asCaller(path: string, token: string) {
  const r = await fetch(URL_ + path, { headers: { apikey: PUBLIC, Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
  if (r.status === 401 || r.status === 403) throw new Refuse(401, "sign_in");
  if (!r.ok) throw new Failed(`read ${r.status}`);
  return await r.json();
}

async function translate(text: string, to: string) {
  const headers: Record<string, string> = { "Ocp-Apim-Subscription-Key": AZURE_KEY, "Content-Type": "application/json; charset=UTF-8" };
  if (AZURE_REGION) headers["Ocp-Apim-Subscription-Region"] = AZURE_REGION;
  const r = await fetch(`${AZURE}?api-version=3.0&textType=plain&to=${to}`, { method: "POST", headers, body: JSON.stringify([{ Text: text }]), signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Failed(`azure ${r.status}`); // câu trả lời của Azure có thể nhắc lại nội dung, không đọc và không ghi
  const [first] = await r.json();
  const out = first?.translations?.[0]?.text;
  if (typeof out !== "string") throw new Failed("azure shape");
  return { text: out, from: first.detectedLanguage?.language ?? null };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  try {
    const raw = req.method === "POST" && Number(req.headers.get("content-length") ?? 0) <= 512 ? await req.text() : "";
    let body = null;
    try { body = raw.length <= 512 ? JSON.parse(raw) : null; } catch { /* không phải JSON */ }
    const known = body && typeof body === "object" && Object.keys(body).every((k) => k === "message_id" || k === "to");
    if (!known || !/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(String(body.message_id)) || !Object.hasOwn(TO, body.to)) throw new Refuse(400, "bad_request");
    const token = req.headers.get("authorization")?.replace(/^Bearer /i, "") ?? "";
    if (!token) throw new Refuse(401, "sign_in");
    if (!AZURE_KEY) throw new Refuse(503, "not_ready");
    const me = await asCaller("/auth/v1/user", token);
    if (!me?.id) throw new Refuse(401, "sign_in");
    const [message] = await asCaller(`/rest/v1/messages?select=body&id=eq.${body.message_id}`, token);
    const text = String(message?.body ?? "").trim();
    if (!text) throw new Refuse(404, "not_found"); // không có tin, không phải người trong cuộc và tin không có chữ đều trả lời như nhau
    if (text.length > MAX) throw new Refuse(413, "too_long");
    await limit(`dich:${me.id}`, 30, HOUR);
    await limit(`dich-ngay:${me.id}`, 100, 24 * HOUR);
    return json(200, await translate(text, TO[body.to]));
  } catch (error) {
    if (error instanceof Refuse) return json(error.status, { error_code: error.code });
    console.error("dich", error instanceof Failed ? error.message : (error as Error).name); // không ghi nội dung tin, mã tin hay người gọi
    return json(502, { error_code: "server" });
  }
});
