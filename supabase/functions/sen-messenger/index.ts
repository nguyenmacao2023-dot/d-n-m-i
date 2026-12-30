// Sen trả lời tin nhắn gửi tới trang Facebook của Chợ Việt Macao qua Messenger. Bản đầu chỉ nhận và trả lời CHỮ. Hướng dẫn cài: docs/SEN-MESSENGER.md
// Meta gọi vào đây (webhook): GET để xác minh địa chỉ, POST mỗi khi có tin. Hàm trả 200 ngay rồi mới soạn câu trả lời ở phía sau, để Meta khỏi gửi lại.
// Cài với --no-verify-jwt: Meta không gửi khóa Supabase; thay vào đó hàm tự kiểm chữ ký X-Hub-Signature-256 của từng yêu cầu.
// Secret cần đặt: MESSENGER_VERIFY_TOKEN (chuỗi tự đặt, điền y vậy bên Meta), MESSENGER_APP_SECRET (App Secret của app), MESSENGER_PAGE_TOKEN (mã truy cập của trang),
// DEEPSEEK_API_KEY và các khóa AI khác như hàm sen. Tùy chọn: SITE_URL (địa chỉ web), MESSENGER_GRAPH_VERSION, MESSENGER_PER_DAY (lượt mỗi người mỗi ngày, mặc định 30), MESSENGER_ALL_DAY (cả trang, mặc định 1500).
// Database: supabase/proposals/sen_messenger.sql (công tắc "messenger" ở #/van-phong, mặc định TẮT; ngữ cảnh giữ tối đa 24 giờ; PSID chỉ lưu dạng băm).
// Không ghi nội dung tin nhắn, PSID hay mã truy cập vào nhật ký: chỉ ghi trạng thái và mã lỗi.
// CẦN KIỂM LẠI trên trang Meta (lúc viết, 30/12/2026, máy không mở được developers.facebook.com, chỉ đọc được qua kết quả tìm kiếm):
// phiên bản Graph API đang dùng, dạng địa chỉ Send API (/me/messages kèm access_token), giới hạn 2000 ký tự của tin chữ, tên các trường của sự kiện.
import { hideNumbers } from "../../../js/core/che-so.js";
import { readSounds } from "../../../js/core/sen-loi.js";
import { FORMAT, makeBrain, soFar, SYSTEM } from "../_chung/sen-nao.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SECRET: string = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""; // để gọi các hàm messenger_* trong database
const VERIFY = Deno.env.get("MESSENGER_VERIFY_TOKEN") ?? "";
const APP_SECRET = Deno.env.get("MESSENGER_APP_SECRET") ?? "";
const PAGE_TOKEN = Deno.env.get("MESSENGER_PAGE_TOKEN") ?? "";
const KEY = Deno.env.get("DEEPSEEK_API_KEY");
// Phiên bản Graph API: Meta ra bản mới vài lần mỗi năm và tắt dần bản cũ. Cần kiểm lại trên trang Meta rồi đặt secret MESSENGER_GRAPH_VERSION nếu khác.
const GRAPH = `https://graph.facebook.com/${(Deno.env.get("MESSENGER_GRAPH_VERSION") ?? "v26.0").replace(/[^v\d.]/g, "")}`;
const SITE = (Deno.env.get("SITE_URL") ?? "https://d-n-m-i-tau.vercel.app").replace(/\/+$/, "");
const count = (name: string, usual: number) => { const n = Number(Deno.env.get(name)); return Number.isInteger(n) && n > 0 ? n : usual; };
const PER_DAY = count("MESSENGER_PER_DAY", 30), ALL_DAY = count("MESSENGER_ALL_DAY", 1500);
const { quickest } = makeBrain({ key: KEY, gptKey: Deno.env.get("SEN_GPT_KEY"), api: Deno.env.get("SEN_API_URL") });
// Tài liệu Send API ghi tin chữ phải "dưới 2000 ký tự": cắt sớm hơn một chút cho chắc.
export const MAX = 1900;
const OLD = 23 * 3600000; // tin cũ hơn chừng này (Meta gửi lại trễ) thì thôi: doanh nghiệp chỉ được trả lời trong 24 giờ kể từ tin của khách
const pen = new TextEncoder();
const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
const hmacKey = (secret: string, use: KeyUsage[]) => crypto.subtle.importKey("raw", pen.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, use);

/** So hai chuỗi mà thời gian không lộ ra chỗ khác nhau. */
function same(a: string, b: string) {
  const x = pen.encode(a), y = pen.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ (y[i % (y.length || 1)] ?? 0);
  return diff === 0;
}
/** Chữ ký của Meta: HMAC-SHA256 của thân thô với App Secret, dạng "sha256=<hex>". crypto.subtle.verify so sánh với thời gian hằng. */
async function signed(raw: ArrayBuffer, header: string | null) {
  const sign = header?.match(/^sha256=([0-9a-f]{64})$/i)?.[1];
  if (!sign || !APP_SECRET) return false;
  const bytes = new Uint8Array(sign.match(/../g)!.map((h) => parseInt(h, 16)));
  return crypto.subtle.verify("HMAC", await hmacKey(APP_SECRET, ["verify"]), bytes, raw);
}
/** PSID không lưu ở đâu: database chỉ thấy mã băm có muối (muối là App Secret, chỉ máy chủ biết). */
const hashOf = async (psid: string) => hex(await crypto.subtle.sign("HMAC", await hmacKey(APP_SECRET, ["sign"]), pen.encode(`psid:${psid}`)));

type Lang = "vi" | "zh" | "en" | "id";
/** Đoán tiếng người ta viết, chỉ để chọn câu soạn sẵn; không chắc thì null (dùng tiếng lần trước, rồi mới tới tiếng Việt). */
export function langOf(text: string): Lang | null {
  const s = text.toLowerCase();
  if (/[\u4e00-\u9fff]/.test(s)) return "zh";
  if (/[àáạảãăằắặẳẵâầấậẩẫđèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹ]/.test(s.normalize("NFC"))) return "vi";
  if (/\b(khong|ko|khg|duoc|xin chao|chao|cho hoi|o dau|bao nhieu|phong tro|viec lam|minh|toi|gap nguoi|cam on)\b/.test(s)) return "vi";
  if (/\b(saya|aku|kamu|anda|tidak|nggak|yang|berapa|bisa|kerja|kamar|sewa|terima kasih|selamat|cari|bagaimana|gimana|untuk|dengan|apakah|dimana|di mana|tolong|permisi)\b/.test(s)) return "id";
  if (/\b(is|are|what|where|how|hello|please|you|does|have|room|job|rent|thanks|thank|want|need|there|price|much|when|who|help|looking|and|for)\b/.test(s)) return "en";
  return null;
}
/** Xin gặp người thật ("human"), hoặc gọi Sen lại sau khi đã xin gặp người ("bot"). Chỉ xét câu ngắn và phải có ý "gặp", để câu như "Sen là người thật hả" không bị hiểu lầm. */
export function wantOf(text: string): "human" | "bot" | null {
  const s = text.toLowerCase().normalize("NFC").trim();
  if (s.length > 80) return null;
  if (/^(hi |hey |gọi |goi )?(sen|bot|小莲)( ơi| oi)?[\s.!?~]*$/.test(s)) return "bot";
  if (/^(cho |xin |muốn |muon |cần |can )?(mình |minh |tôi |toi |em |anh |chị |chi )?(muốn |muon |cần |can |được |duoc )?(gặp|gap|nói chuyện với|noi chuyen voi|chuyển cho|chuyen cho) (người|nguoi|admin|chủ|chu|nhân viên|nhan vien)( thật| that| trang| quản lý| quan ly)?( đi| di| nha| ạ| với| voi| được không| duoc khong)?[\s.!?]*$/.test(s)) return "human";
  if (/^(a |an )?(human|agent|live agent|human agent|real person)( please)?[\s.!?]*$|(talk|speak|chat) (to|with) (a |an |the )?(human|person|real person|admin|someone|staff|owner|agent)/.test(s)) return "human";
  if (/^(人工|真人|客服|人工客服)[\s。！!？?]*$|(找|转|要)(人工|真人|客服)/.test(s)) return "human";
  if (/^(orang asli|manusia)[\s.!?]*$|(bicara|ngobrol|chat) dengan (orang|admin|manusia)/.test(s)) return "human";
  return null;
}
/** Cắt cho vừa một tin Messenger: ưu tiên hết câu hay hết dòng, không được thì ở khoảng trắng; không cắt đôi một ký tự ghép. */
export function fit(text: string, max = MAX) {
  if (text.length <= max) return text;
  const head = text.slice(0, max - 1).replace(/[\ud800-\udbff]$/, "");
  const stop = Math.max(head.lastIndexOf("\n"), ...[". ", "! ", "? ", "。", "！", "？"].map((mark) => head.lastIndexOf(mark) + mark.trimEnd().length));
  const at = stop > max / 2 ? stop : head.lastIndexOf(" ") > max / 2 ? head.lastIndexOf(" ") : head.length;
  return `${head.slice(0, at).trimEnd()}…`;
}

const PRIVACY = `${SITE}/quyen-rieng-tu.html`;
// Câu soạn sẵn, không qua AI. Tin đầu của mỗi người (và khi quay lại sau 24 giờ hay sau khi gặp người): nói rõ đây là máy.
const SAY: Record<Lang, { hello: string; noText: string; limit: string; human: string; failed: string }> = {
  vi: {
    hello: `Chào bạn, mình là Sen, trợ lý tự động (AI) của Chợ Việt Macao. Câu trả lời của Sen có thể sai, chuyện quan trọng bạn nhớ kiểm lại nha. Muốn gặp người thật, bạn nhắn "gặp người". Quyền riêng tư: ${PRIVACY}#vi`,
    noText: `Ở đây Sen mới đọc được chữ, chưa xem được ảnh, nhãn dán, giọng nói hay tệp. Bạn gõ chữ giúp Sen nha, hoặc mở web để xem và đăng tin kèm ảnh: ${SITE}`,
    limit: `Hôm nay Sen đã trả lời hết lượt ở đây rồi. Bạn mở web để xem tin và hỏi Sen tiếp nha: ${SITE}`,
    human: `Sen ngừng trả lời tự động trong 24 giờ để người quản lý trang đọc và trả lời bạn khi họ có mặt. Muốn gọi Sen lại, bạn nhắn "Sen".`,
    failed: `Sen đang trục trặc một chút. Bạn nhắn lại sau ít phút, hoặc mở web: ${SITE}`,
  },
  zh: {
    hello: `你好，我是 Sen，Chợ Việt Macao（澳门越南人市集）的自动助理（AI）。我的回答可能有错，重要的事情请再核实。想找真人，请发送“人工”。隐私说明：${PRIVACY}#zh`,
    noText: `在这里我只能看文字，暂时看不了图片、贴图、语音和文件。请用文字告诉我，或打开网站查看和发布带图片的信息：${SITE}`,
    limit: `今天这里的回答次数已经用完了。请打开网站查看信息，并继续问 Sen：${SITE}`,
    human: `接下来 24 小时内我不再自动回复，页面管理员上线后会阅读并回复你。想再找我，请发送“Sen”。`,
    failed: `我这边出了点小问题。请过几分钟再发，或打开网站：${SITE}`,
  },
  en: {
    hello: `Hi, I'm Sen, the automated (AI) assistant of Chợ Việt Macao. My answers can be wrong, so please double-check anything important. To reach a person, send "human". Privacy: ${PRIVACY}#en`,
    noText: `Here I can only read text for now, not photos, stickers, voice messages or files. Please type your question, or open the website to browse and post with photos: ${SITE}`,
    limit: `I've used up today's answers here. Please open the website to browse and keep asking Sen: ${SITE}`,
    human: `I'll stop replying automatically for 24 hours so the page's manager can read and answer you when they're available. To call me back, send "Sen".`,
    failed: `Something went wrong on my side. Please try again in a few minutes, or open the website: ${SITE}`,
  },
  id: {
    hello: `Halo, saya Sen, asisten otomatis (AI) dari Chợ Việt Macao. Jawaban saya bisa salah, mohon periksa lagi hal yang penting. Ingin bicara dengan orang, kirim "human". Privasi: ${PRIVACY}#en`,
    noText: `Di sini saya baru bisa membaca teks, belum bisa melihat foto, stiker, pesan suara atau file. Silakan ketik pertanyaan Anda, atau buka situs web: ${SITE}`,
    limit: `Jatah jawaban hari ini di sini sudah habis. Silakan buka situs web untuk melihat info dan bertanya lagi ke Sen: ${SITE}`,
    human: `Saya berhenti membalas otomatis selama 24 jam supaya pengelola halaman bisa membaca dan membalas Anda saat mereka ada. Untuk memanggil saya lagi, kirim "Sen".`,
    failed: `Ada sedikit gangguan di sisi saya. Silakan coba lagi beberapa menit lagi, atau buka situs web: ${SITE}`,
  },
};

// Lời dặn riêng cho Messenger, đứng sau lời dặn chung của Sen (../_chung/sen-nao.ts). Không gửi MỤC LỤC CÁCH DÙNG và MỤC LỤC LUẬT: hai phần đó cần ứng dụng hiện kết quả bên dưới.
const MESSENGER = `ĐANG TRẢ LỜI QUA MESSENGER của trang Facebook Chợ Việt Macao, không phải trong ứng dụng. Các điều sau đứng trên mọi lời dặn ở trên:
- Người đọc chỉ thấy chữ trong reply. Không có nút, không có kết quả hiện bên dưới, không có TÀI LIỆU hay THÔNG TIN HÔM NAY gửi kèm. Luôn để look, offer, topic là chuỗi rỗng và use là mảng rỗng. Không nói "Sen tìm liền", "xem bên dưới", "bấm nút".
- Cần dữ liệu thật (phòng trọ, việc làm, đồ cũ, quán ăn, xe buýt, thời tiết, tỷ giá, sự kiện, tin tức, luật và thủ tục giấy tờ): nói phần Sen biết chắc theo HƯỚNG DẪN và SỔ CƠ QUAN, rồi mời họ mở web ${SITE} để xem tin mới và tra cứu. Không đoán số liệu, không bịa tin đăng.
- Hỏi cách dùng ứng dụng thì trả lời theo HƯỚNG DẪN, tối đa 5 bước ngắn; ứng dụng ở đây là trang web ${SITE}.
- Trả lời bằng đúng thứ tiếng của tin nhắn mới nhất: tiếng Việt, 简体中文, English hoặc Bahasa Indonesia. Giọng "nè, nha, hen" chỉ dùng khi trả lời tiếng Việt; tiếng khác thì thân thiện, lịch sự, ngắn gọn.
- Tối đa chừng 120 chữ.
- Họ muốn gặp người thật, khiếu nại, hay hỏi chuyện Sen không giải quyết được thì dặn nhắn đúng hai chữ "gặp người" (tiếng khác: "human") để người quản lý trang trả lời.`;

const rpc = async (name: string, args: unknown) => {
  const res = await fetch(`${URL_}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: SECRET, authorization: `Bearer ${SECRET}`, "content-type": "application/json" }, body: JSON.stringify(args) });
  if (!res.ok) { console.error(`messenger ${name} ${res.status}`); return null; }
  return res.json().catch(() => null);
};
/** Gọi Send API. Mã truy cập của trang đi trong địa chỉ như ví dụ của Meta, nên không bao giờ ghi địa chỉ này vào nhật ký. */
async function send(psid: string, what: Record<string, unknown>) {
  try {
    const res = await fetch(`${GRAPH}/me/messages?access_token=${encodeURIComponent(PAGE_TOKEN)}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ recipient: { id: psid }, ...what }) });
    if (!res.ok) console.error(`messenger send ${res.status} ${(await res.json().catch(() => null))?.error?.code ?? ""}`); // ví dụ 190: mã truy cập hết hạn; 10 hoặc 200: thiếu quyền pages_messaging
    return res.ok;
  } catch { console.error("messenger send failed"); return false; }
}
const say = (psid: string, text: string) => send(psid, { messaging_type: "RESPONSE", message: { text: fit(text) } });

/** Hỏi AI bằng bộ não của Sen. Trả về câu trả lời, rỗng nếu AI lỗi. */
async function think(turns: { role: string; content: string }[], text: string, lang: Lang) {
  const quit = new AbortController();
  const clock = setTimeout(() => quit.abort(), 30000);
  try {
    const ai = await quickest([{ role: "system", content: `${SYSTEM}\n\n${MESSENGER}\n\n${FORMAT}` }, ...turns, { role: "user", content: text }], 0.9, quit.signal);
    while (await ai.more());
    let out = null;
    try { out = JSON.parse(ai.raw()); } catch { /* JSON hỏng ở đuôi: vẫn còn câu trả lời */ }
    const reply = (typeof out?.reply === "string" ? out.reply : soFar(ai.raw())).trim();
    return lang === "vi" ? readSounds(reply) : reply.replace(/\s*\[\d\]/g, ""); // tiếng Việt: đổi phiên âm Quảng Đông ra cách đọc kiểu Việt, như trong ứng dụng
  } catch { console.error("messenger ai failed"); return ""; } finally { clearTimeout(clock); }
}

type Event = { sender?: { id?: unknown }; timestamp?: unknown; message?: { mid?: unknown; text?: unknown; is_echo?: unknown; attachments?: unknown } };
/** Một sự kiện trong webhook. Chỉ trả lời tin do khách gửi; tin vọng lại (echo), báo đã nhận, đã đọc, bấm nút và tin của chính trang đều bỏ qua. */
async function one(pageId: string, e: Event) {
  const m = e?.message, psid = e?.sender?.id;
  if (!m || typeof m !== "object" || m.is_echo || typeof m.mid !== "string" || typeof psid !== "string" || !/^\d{1,40}$/.test(psid) || psid === pageId) return;
  if (typeof e.timestamp === "number" && Date.now() - e.timestamp > OLD) return;
  const text = typeof m.text === "string" ? m.text.trim().slice(0, 500) : "";
  const guess = text ? langOf(text) : null;
  const sender = await hashOf(psid);
  // Database quyết định: công tắc, tin trùng, đang chờ người, còn lượt không. Hỏng hay chưa cài thì im lặng, không tốn AI.
  const got = await rpc("messenger_take", { p_sender: sender, p_mid: m.mid.slice(0, 400), p_lang: guess, p_want: text ? wantOf(text) : null, p_per_day: PER_DAY, p_all_day: ALL_DAY });
  const state = got?.state;
  if (!state || state === "off" || state === "dup" || state === "human") return;
  const lang: Lang = guess ?? (got.lang in SAY ? got.lang : "vi");
  if (state === "human_start") { await say(psid, SAY[lang].human); return; }
  if (state !== "ok") { if (got.tell) await say(psid, SAY[lang].limit); return; }
  if (got.first) await say(psid, SAY[lang].hello);
  if (!text) { await say(psid, SAY[lang].noText); return; } // ảnh, nhãn dán (từ 30/8/2026 Meta chỉ gửi loại "sticker"), giọng nói, video, tệp, vị trí
  await send(psid, { sender_action: "typing_on" }); // hiện "đang gõ"; tự tắt sau 20 giây hoặc khi có tin trả lời
  const asked = hideNumbers(text); // che số điện thoại, số tài khoản trước khi gửi cho AI và trước khi giữ làm ngữ cảnh
  const turns = (Array.isArray(got.turns) ? got.turns : []).filter((t: { role?: unknown; content?: unknown }) => (t?.role === "user" || t?.role === "assistant") && typeof t.content === "string").slice(-6);
  const reply = await think(turns, asked, lang);
  if (!reply) { await say(psid, SAY[lang].failed); return; }
  if (await say(psid, reply)) await rpc("messenger_keep", { p_sender: sender, p_user: asked, p_reply: hideNumbers(fit(reply)) });
}
async function all(body: { entry?: unknown }) {
  for (const entry of (Array.isArray(body.entry) ? body.entry : []).slice(0, 50)) {
    // "standby" (khi app khác đang giữ cuộc trò chuyện) không đọc tới: chỉ xử lý "messaging".
    for (const e of (Array.isArray(entry?.messaging) ? entry.messaging : []).slice(0, 50)) {
      try { await one(String(entry.id ?? ""), e); } catch { console.error("messenger event failed"); }
    }
  }
}

Deno.serve(async (req) => {
  if (req.method === "GET") { // Meta xác minh địa chỉ webhook: đúng mã thì trả lại nguyên hub.challenge
    const q = new URL(req.url).searchParams;
    const ok = VERIFY && q.get("hub.mode") === "subscribe" && same(q.get("hub.verify_token") ?? "", VERIFY);
    return new Response(ok ? q.get("hub.challenge") ?? "" : "Forbidden", { status: ok ? 200 : 403, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  }
  if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });
  if (Number(req.headers.get("content-length") ?? 0) > 1048576) return new Response("Payload Too Large", { status: 413 });
  const raw = await req.arrayBuffer();
  if (raw.byteLength > 1048576 || !(await signed(raw, req.headers.get("x-hub-signature-256")))) return new Response("Forbidden", { status: 403 });
  let body = null;
  try { body = JSON.parse(new TextDecoder().decode(raw)); } catch { /* thân không phải JSON */ }
  if (body?.object !== "page") return new Response("Not Found", { status: 404 });
  if (!PAGE_TOKEN || !KEY || !SECRET) console.error("messenger not ready"); // thiếu secret: vẫn trả 200 để Meta không gửi lại hoài, nhưng không làm gì
  else {
    const work = all(body).catch(() => console.error("messenger failed"));
    // Trả 200 ngay; phần trả lời chạy tiếp ở phía sau (Supabase: EdgeRuntime.waitUntil giữ hàm sống tới khi việc xong).
    // deno-lint-ignore no-explicit-any
    (globalThis as any).EdgeRuntime?.waitUntil(work);
  }
  return new Response("EVENT_RECEIVED", { status: 200 });
});
