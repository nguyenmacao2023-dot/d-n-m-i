// Dịch một tin nhắn khi người đọc tự bấm. Đường chính: bộ dịch có sẵn của trình duyệt, chạy trên máy, nội dung không gửi đi đâu.
// Không lưu gì ở đây: bản dịch do js/ui/translate.js giữ trong bộ nhớ của trang đang mở.
import { readStore, writeStore } from '../core/storage.js';
import { isDemo, hasFeature } from '../core/config.js';

/** Đường dự phòng qua Edge Function `dich` (AI DeepSeek qua XAI247) cho máy không tự dịch được. Chỉ gửi khi người đọc đã đồng ý. Trên web chính bật bằng LIVE_READY.dich. */
export const serverOn = () => !isDemo && hasFeature('dich');

const TARGET = { vi: 'vi', 'zh-CN': 'zh', en: 'en', id: 'id', tl: 'fil' }; // ngôn ngữ giao diện -> mã của trình duyệt (zh là giản thể)
export const targetOf = (lang) => TARGET[lang] ?? 'vi';
/** Ngôn ngữ cho người dùng tự chọn khi máy không nhận ra. */
export const SOURCES = ['vi', 'zh', 'zh-Hant', 'en', 'id', 'pt'];

/* ---- Nhận ra ngôn ngữ ---- */
const plain = (text) => String(text ?? '').normalize('NFC').replace(/\b(?:https?:\/\/|www\.)\S+|\S+@\S+\.\S+/gi, ' ');
const count = (text, pattern) => text.match(pattern)?.length ?? 0;
/** Tin chỉ có số, emoji hay liên kết thì không có gì để dịch. */
export const hasWords = (text) => /\p{L}/u.test(plain(text));

export function codeOf(tag) {
  const code = String(tag ?? '');
  if (!code || /^und\b|-latn\b/i.test(code)) return null; // zh-Latn là pinyin, trình duyệt không dịch được
  if (/^(yue|zh-(hant|tw|hk|mo))\b/i.test(code)) return 'zh-Hant';
  return /^(zh|cmn)\b/i.test(code) ? 'zh' : code.toLowerCase().split('-')[0];
}
// Chữ chỉ có ở một trong hai kiểu viết, chọn trong các từ hay gặp khi nhắn tin.
const HANT = /[這個們說嗎麼還沒對過會來時間樓錢買賣請問謝澳門樣開關點電話車東兩幾邊區張萬為與發學國長見後裡讓給該聽歡應現號實單間換寫處當機話燈廳廁陽臺濟馬龍氹鐘]/gu;
const HANS = /[这个们说吗么还没对过会来时间楼钱买卖请问谢门样开关点电话车东两几边区张万为与发学国长见后里让给该听欢应现号实单换写处当机灯厅厕阳台济马龙钟]/gu;
const VI = /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]|(?<!\p{L})(?:không|còn|phòng|chào|và|có|này|mình|nhà|tháng|bán|thuê|hàng)(?!\p{L})/iu;
/** Đoán bằng mặt chữ, đúng cả với tin rất ngắn. Không chắc thì null. */
export function guess(text) {
  const words = plain(text);
  if (/[\u3041-\u30ff]/.test(words)) return 'ja';
  if (/[\uac00-\ud7af]/.test(words)) return 'ko';
  const han = count(words, /\p{Script=Han}/gu);
  if (han && han * 4 >= count(words, /\p{Script=Latin}/gu)) return count(words, HANT) > count(words, HANS) ? 'zh-Hant' : 'zh'; // một chữ Hán ngang khoảng bốn chữ cái
  return VI.test(words) ? 'vi' : null;
}

/* ---- Bộ dịch của trình duyệt ---- */
export const canTranslateHere = () => typeof globalThis.Translator?.create === 'function';
const TIMEOUT = 30000;
const ASK = 8000; // chỉ hỏi máy có gói hay chưa; có bản Chromium không bao giờ trả lời câu này
const stopped = () => new DOMException('Đã dừng', 'AbortError');
/** Chờ promise, nhưng thôi ngay khi người dùng hủy hoặc quá lâu. */
const wait = (promise, signal, ms = 0) => new Promise((done, fail) => {
  const quit = () => fail(stopped());
  if (signal?.aborted) { quit(); promise.catch(() => {}); return; }
  const timer = ms && setTimeout(() => fail(new DOMException('Quá lâu', 'TimeoutError')), ms);
  signal?.addEventListener('abort', quit, { once: true });
  promise.then(done, fail).finally(() => { clearTimeout(timer); signal?.removeEventListener('abort', quit); });
});

const models = new Map(); // 'vi>zh' hoặc 'detect' -> { ready, steps, stop }. Mỗi gói mở một lần, các tin cùng chiều dùng chung.
async function openModel(key, create, { signal, onStep }) {
  let model = models.get(key);
  if (!model) {
    const stop = new AbortController();
    const steps = new Set();
    model = { steps, stop, isReady: false };
    const monitor = (m) => m.addEventListener('downloadprogress', (e) => { const done = e.total > 1 ? e.loaded / e.total : e.loaded; steps.forEach((fn) => fn(Math.min(1, done || 0))); });
    model.ready = Promise.resolve().then(() => create({ signal: stop.signal, monitor }));
    models.set(key, model);
    const drop = () => { if (models.get(key) === model) models.delete(key); };
    model.ready.then((made) => { model.isReady = true; if (stop.signal.aborted) made.destroy?.(); }, drop);
  }
  const step = (n) => onStep?.(n);
  model.steps.add(step);
  try { return await wait(model.ready, signal); } finally {
    model.steps.delete(step);
    if (!model.isReady && !model.steps.size && signal?.aborted) { model.stop.abort(); models.delete(key); } // không còn ai đợi thì thôi tải
  }
}
/** Rời trang hoặc đăng xuất: dừng việc đang chạy và trả bộ nhớ. */
export function closeModels() {
  for (const model of models.values()) { model.stop.abort(); model.ready.then((made) => made.destroy?.(), () => {}); }
  models.clear();
}

async function detect(text, options) {
  const sure = guess(text);
  if (sure) return sure;
  const words = plain(text).trim();
  const letters = count(words, /\p{L}/gu);
  const Detector = globalThis.LanguageDetector;
  if (letters < 4 || typeof Detector?.create !== 'function') return null;
  try {
    if (await wait(Detector.availability(), options.signal, ASK) === 'unavailable') return null;
    const detector = await openModel('detect', (x) => Detector.create(x), options);
    const [best] = await wait(detector.detect(words), options.signal, TIMEOUT);
    return best?.confidence >= (letters < 12 ? 0.8 : 0.5) ? codeOf(best.detectedLanguage) : null; // tin ngắn dễ nhận nhầm
  } catch (error) {
    if (options.signal?.aborted) throw error;
    return null; // không nhận ra được thì hỏi người dùng, vẫn dịch được
  }
}

/**
 * Dịch ngay trên máy. from: ngôn ngữ gốc người dùng tự chọn. onStep(0..1): đang tải gói ngôn ngữ.
 * Trả về status: done (kèm text), same (đã cùng ngôn ngữ), pick (cần người dùng chọn), pair (máy không có cặp này),
 * tap (trình duyệt đòi bấm thêm lần nữa mới cho tải), none (máy không có bộ dịch). Lỗi khác thì ném ra.
 */
export async function translateHere(text, to, { from = null, signal, onStep } = {}) {
  if (!canTranslateHere()) return { status: 'none' };
  const source = from ?? await detect(text, { signal, onStep });
  if (!source) return { status: 'pick' };
  if (source === to) return { status: 'same', from: source };
  const pair = { sourceLanguage: source, targetLanguage: to };
  const state = await wait(globalThis.Translator.availability(pair), signal, ASK).catch((error) => { if (error.name === 'RangeError') return 'unavailable'; throw error; });
  if (state === 'unavailable') return { status: 'pair', from: source };
  const key = `${source}>${to}`;
  let translator;
  if (state !== 'available') onStep?.(0);
  try { translator = await openModel(key, (x) => globalThis.Translator.create({ ...pair, ...x }), { signal, onStep }); } catch (error) {
    if (error.name === 'NotAllowedError') return { status: 'tap', from: source }; // lần bấm trước đã hết hiệu lực trong lúc chờ
    if (error.name === 'NotSupportedError') return { status: 'pair', from: source };
    throw error;
  }
  onStep?.(1);
  try {
    const out = await wait(translator.translate(text, { signal }), signal, TIMEOUT);
    if (!out?.trim()) throw new Error('Bản dịch trống');
    return { status: 'done', from: source, text: out };
  } catch (error) {
    if (!signal?.aborted && models.has(key)) { models.delete(key); translator.destroy?.(); } // lần thử sau mở bộ dịch mới
    throw error;
  }
}

/* ---- Đường dự phòng qua máy chủ ---- */
const CONSENT = 'dich-dong-y-ai'; // mã người đã đồng ý gửi tin cho AI, để người dùng chung máy phải tự đồng ý lại. Đổi nơi nhận tin thì đổi tên khóa này để hỏi lại.
export const hasConsent = (userId) => Boolean(userId) && readStore(CONSENT, null) === userId;
export const setConsent = (userId) => writeStore(CONSENT, userId);
/** Chỉ gửi mã tin; máy chủ tự đọc nội dung bằng quyền của người gọi. */
export async function translateOnServer(messageId, lang, { userId, signal } = {}) {
  if (!serverOn() || !hasConsent(userId)) throw new Error('Đường dịch qua máy chủ đang tắt');
  const [{ accessToken }, { SUPABASE_URL, SUPABASE_KEY }] = await Promise.all([import('./supabase.js'), import('../core/config.js')]);
  const response = await wait(accessToken().then((token) => fetch(`${SUPABASE_URL}/functions/v1/dich`, { method: 'POST', signal, headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ message_id: messageId, to: lang }) })), signal, TIMEOUT);
  const data = await response.json().catch(() => null);
  if (!response.ok || typeof data?.text !== 'string') throw Object.assign(new Error(`dich ${response.status}`), { status: response.status });
  const from = codeOf(data.from);
  return from === targetOf(lang) ? { status: 'same', from } : { status: 'done', from, text: data.text, isRemote: true };
}
