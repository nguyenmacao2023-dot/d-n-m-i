// Trợ lý Sen: cách dùng ứng dụng, chuyện ở Macao theo tài liệu ứng dụng gửi kèm, và chuyện đời thường. Phải đăng nhập; có giới hạn lượt trong database (use_sen).
// GLM trả lời, lỗi hay lâu quá thì DeepSeek trả lời thay, sau cùng tới GPT nếu có khóa gói GPT (SEN_GPT_KEY); gọi qua nơi bán lại XAI247 (khóa mua ở xai247.xyz).
// Secret cần đặt: DEEPSEEK_API_KEY. Tùy chọn: SEN_GPT_KEY (khóa riêng, nên khóa chung hết tiền thì Sen vẫn trả lời được),
// SEN_API_URL (địa chỉ gốc, mặc định https://xai247.xyz/v1; mua thẳng từ DeepSeek thì đặt https://api.deepseek.com).
// Đổi nơi gọi thì sửa cả trang Quyền riêng tư.
// Cách gọi AI và lời dặn hệ thống nằm ở ../_chung/sen-nao.ts (dùng chung với sen-messenger). Kiến thức nằm ở kien-thuc.ts, sinh từ chữ hướng dẫn của ứng dụng: node tools/sen-kien-thuc.mjs
import { PLACES, TOPIC_IDS } from "./kien-thuc.ts";
import { type Answer, FORMAT, HOW, makeBrain, soFar, SYSTEM } from "../_chung/sen-nao.ts";
import { hideNumbers } from "../../../js/core/che-so.js";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const KEY = Deno.env.get("DEEPSEEK_API_KEY");
const { quickest } = makeBrain({ key: KEY, gptKey: Deno.env.get("SEN_GPT_KEY"), api: Deno.env.get("SEN_API_URL") });
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type", "access-control-allow-methods": "POST, OPTIONS", "access-control-max-age": "86400" };
const answer = (status: number, body: unknown) => Response.json(body, { status, headers: CORS });
const line = (v: unknown) => (typeof v === "string" ? v.replace(/[[\]]/g, "").trim().slice(0, 80) : ""); // AI hay chép cả ngoặc vuông của mẫu
const LANG: Record<string, string> = { vi: "tiếng Việt", en: "English", "zh-CN": "简体中文" };

const runs = (text: string) => { // các cụm bốn chữ liền nhau
  const words = text.toLowerCase().match(/[\p{L}\d]+(?:[.,/]\d+)*/gu) ?? [];
  return words.slice(3).map((_, i) => words.slice(i, i + 4).join(" "));
};
/** AI hay quên ghi `use`: mục nào có từ hai cụm bốn chữ y như trong câu trả lời thì coi là đã dựa vào mục đó. */
function leanedOn(reply: string, docs: string) {
  const said = new Set(runs(reply));
  return docs.split(/^(?=\[\d\] )/m).map((d) => ({ n: Number(d[1]), hits: new Set(runs(d.replace(/^\[\d\] /, "")).filter((r) => said.has(r))).size }))
    .filter((d) => d.hits > 1).sort((a, b) => b.hits - a.hits).slice(0, 3).map((d) => d.n);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return answer(405, { code: "bad_request" });
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "") ?? "";
  const input = await req.json().catch(() => null);
  if (input?.warm) return new Response(null, { status: 204, headers: CORS }); // mở bảng trò chuyện: đánh thức hàm trước, chưa tính lượt
  // Chỉ nhận vài lượt gần nhất, cắt ngắn từng câu: giữ tiền mỗi lượt gọi trong giới hạn.
  const messages = (Array.isArray(input?.messages) ? input.messages.slice(-13) : [])
    .filter((m: { role?: unknown; content?: unknown }) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim())
    // Web đã che số điện thoại, số tài khoản; che lại ở đây cho bản web cũ và người gọi thẳng hàm. Giá tiền, ngày tháng được giữ.
    .map((m: { role: "user" | "assistant"; content: string }) => ({ role: m.role, content: hideNumbers(m.content.slice(0, m.role === "user" ? 500 : 1500)) }));
  while (messages[0]?.role === "assistant") messages.shift();
  if (!token || messages.at(-1)?.role !== "user") return answer(400, { code: "bad_request" });
  if (!KEY) return answer(503, { code: "not_ready" });
  // Database kiểm tra đăng nhập và còn lượt, trước khi tốn tiền AI.
  const ask = (name: string, args: unknown) => fetch(`${URL_}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: ANON, authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(args) });
  // Hỏi luôn chủ chợ có cho Sen nghỉ không (#/van-phong), cùng lúc để không chậm thêm. Database chưa có công tắc thì coi như đang bật.
  const [allowed, on] = await Promise.all([ask("use_sen", {}), ask("cat_on", { p_desk: "sen" }).then((r) => (r.ok ? r.json() : true)).catch(() => true)]);
  if (on === false) return answer(503, { code: "not_ready" });
  if (!allowed.ok) {
    const code = (await allowed.json().catch(() => null))?.code;
    return code === "PT429" ? answer(429, { code: "limit" }) : answer(403, { code: "denied" });
  }
  // Thời tiết, ngày lễ do ứng dụng gửi kèm; cắt ngắn để giữ tiền mỗi lượt.
  const now = typeof input.now === "string" ? `\n\nTHÔNG TIN HÔM NAY: ${input.now.slice(0, 900)}` : "";
  // Bài pháp luật, thủ tục, địa điểm… ứng dụng tìm được cho câu này (js/services/sen-tra.js).
  const docs = typeof input.docs === "string" ? input.docs.trim().slice(0, 4000) : "";
  // Câu người ta nói, trình duyệt chép ra chữ: hay sai tên chỗ, sai dấu. `spoken` là các cách máy nghe khác, có khi rỗng.
  const ways = Array.isArray(input.spoken) ? input.spoken.filter((w: unknown) => typeof w === "string").slice(0, 3).map((w: string) => w.replace(/["\[\]\s]+/g, " ").trim().slice(0, 200)).filter(Boolean) : null;
  const heard = ways ? `\n\nCÂU CUỐI do máy chép lại từ giọng nói nên hay sai chữ, sai dấu, nhất là tên chỗ ở Macao và số xe buýt. Đọc theo âm, tự sửa trong đầu rồi trả lời luôn điều họ muốn hỏi, đúng như khi họ gõ tay; đừng bám vào chữ sai, đừng đùa về chữ lạ. Tên chỗ bà con hay nói: ${PLACES}.${ways.length ? ` Máy còn nghe thành: ${ways.map((w: string) => `"${w}"`).join("; ")}.` : ""} Câu đã có nghĩa, hoặc đoán được là hỏi gì, thì CẤM hỏi lại: trả lời ngay, đoán tên chỗ thì nói tên đúng trong câu trả lời để họ biết. Chỉ khi cả câu vô nghĩa thì đừng gán bừa sang chuyện khác: nói đúng một câu "Sen nghe chưa rõ, bạn nói lại giùm Sen nha", look để rỗng. Họ đang nghe chứ không đọc: nói tối đa 3 câu ngắn.` : "";
  const numbers = new Set([...docs.matchAll(/^\[(\d)\] /gm)].map((m) => Number(m[1])));
  const asked = [{ role: "system", content: `${SYSTEM}${LANG[input.lang] && input.lang !== "vi" ? "" : HOW}\n\n${FORMAT}\nTrả lời bằng ${LANG[input.lang] ?? LANG.vi}, trừ khi người dùng viết bằng tiếng khác.${now}${docs && `\n\nTÀI LIỆU\n${docs}`}${heard}` }, ...messages];
  const quit = new AbortController();
  const clock = setTimeout(() => quit.abort(), 30000);
  let ai: Answer;
  try { ai = await quickest(asked, docs ? 0.4 : 0.9, quit.signal); } catch (error) {
    clearTimeout(clock);
    const why = (error as AggregateError).errors ?? [error];
    console.error("sen failed");
    return answer(502, { code: why.some((e: Error) => e.message === "no_answer") ? "no_answer" : "ai_failed" });
  }
  const result = () => {
    let out = null;
    try { out = JSON.parse(ai.raw()); } catch { /* JSON hỏng ở đuôi: vẫn còn câu trả lời */ }
    const reply = typeof out?.reply === "string" ? out.reply : soFar(ai.raw());
    const use = Array.isArray(out?.use) ? [...new Set(out.use as number[])].filter((n) => numbers.has(n)).slice(0, 3) : [];
    return { reply, topic: TOPIC_IDS.includes(out?.topic) ? out.topic : "", look: line(out?.look), offer: line(out?.offer), use: use.length ? use : leanedOn(reply, docs) };
  };
  // Ứng dụng bản cũ: chờ trọn câu rồi trả một lần.
  if (!input.stream) {
    try { while (await ai.more()); return answer(200, result()); } catch { return answer(502, { code: "ai_failed" }); } finally { clearTimeout(clock); }
  }
  // Bản mới: mỗi dòng một JSON. { t } là phần chữ vừa thêm, dòng cuối là { done } hoặc { error }.
  const pen = new TextEncoder();
  const body = new ReadableStream({
    async start(out) {
      const put = (v: unknown) => out.enqueue(pen.encode(`${JSON.stringify(v)}\n`));
      let sent = 0;
      const flush = () => { const text = soFar(ai.raw()); if (text.length > sent) { put({ t: text.slice(sent) }); sent = text.length; } };
      try {
        do flush(); while (await ai.more());
        flush();
        put({ done: result() });
      } catch { try { put({ error: "ai_failed" }); } catch { /* người hỏi đã đóng */ } }
      clearTimeout(clock);
      try { out.close(); } catch { /* đã đóng */ }
    },
    cancel() { clearTimeout(clock); quit.abort(); },
  });
  return new Response(body, { headers: { ...CORS, "content-type": "application/x-ndjson", "cache-control": "no-store", "x-accel-buffering": "no" } });
});
