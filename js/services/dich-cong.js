// Tự dịch nội dung CÔNG KHAI (tin rao, bài viết, bình luận) sang ngôn ngữ giao diện của người đọc, qua Edge Function `dich-cong`.
// Chỉ gửi loại và mã; máy chủ tự đọc nội dung bằng quyền của khách. Tin nhắn riêng không đi đường này (xem js/services/translate.js).
// Bản dịch được nhớ trên máy để lần sau hiện ngay và không gọi lại.
import { lang } from '../core/i18n.js';
import { isDemo, hasFeature } from '../core/config.js';
import { readStore, writeStore } from '../core/storage.js';
import { tongueOf } from '../core/sen-tieng.js';

export const autoOn = () => !isDemo && hasFeature('dichCong');
export const KINDS = ['listing', 'post', 'comment', 'store'];
const FAMILY = { vi: 'vi', 'zh-CN': 'zh', en: 'en', id: 'id', tl: 'tl' };
const MIN = 6; // ngắn hơn thì thường là tên hàng, con số: để nguyên

/**
 * Có nên dịch đoạn này cho người đang đọc không. Đoán bằng mặt chữ, không gọi mạng.
 * Giao diện tiếng Việt: chỉ dịch khi chắc là tiếng khác (bài không dấu vẫn là của bà con, để nguyên). Giao diện khác: dịch trừ khi chắc là đúng tiếng mình.
 */
export function wantsTranslation(text, to = lang) {
  const words = String(text ?? '').trim();
  if (words.length < MIN || !/\p{L}{2}/u.test(words)) return false;
  const from = tongueOf(words);
  if (from === FAMILY[to]) return false;
  return to === 'vi' ? Boolean(from) : true;
}

/* ---- Bộ nhớ trên máy: { 'listing:mã:vi': [tiêu đề, nội dung] hoặc 0 khi không cần dịch } ---- */
const STORE = 'dich-cong';
const KEEP = 150;
const ROOM = 160000; // tổng số chữ giữ lại
let memory = null;
const load = () => { if (!memory) { const saved = readStore(STORE, null); memory = new Map(saved && typeof saved === 'object' && !Array.isArray(saved) ? Object.entries(saved) : []); } return memory; };
function remember(key, value) {
  const all = load();
  all.delete(key);
  all.set(key, value);
  let size = 0;
  const kept = [...all].reverse().filter(([, v], i) => { size += v ? (v[0]?.length ?? 0) + (v[1]?.length ?? 0) : 4; return i < KEEP && size <= ROOM; }).reverse();
  memory = new Map(kept);
  writeStore(STORE, Object.fromEntries(kept));
}
const keyOf = (kind, id) => `${kind}:${id}:${lang}`;
/** undefined: chưa biết; null: không cần dịch; còn lại { title, text }. */
export function known(kind, id) {
  const v = load().get(keyOf(kind, id));
  return v === undefined ? undefined : v ? { title: v[0], text: v[1] } : null;
}

/* ---- Gọi máy chủ: mỗi lúc hai việc, cùng một bài chỉ gọi một lần ---- */
const RUN = 2;
const waiting = [];
const going = new Map();
let busy = 0;
let restUntil = 0; // máy chủ báo hết lượt hoặc lỗi: nghỉ một lúc, nội dung vẫn hiện bản gốc
function next() {
  while (busy < RUN && waiting.length) {
    const job = waiting.shift();
    busy += 1;
    job().finally(() => { busy -= 1; next(); });
  }
}
async function ask(kind, id) {
  const { SUPABASE_URL, SUPABASE_KEY } = await import('../core/config.js');
  const response = await fetch(`${SUPABASE_URL}/functions/v1/dich-cong`, { method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, id, to: lang }), signal: AbortSignal.timeout(40000) });
  const data = await response.json().catch(() => null);
  if (response.status === 404 || response.status === 413 || response.status === 400) return null; // không công khai, quá dài: thôi không hỏi lại
  if (!response.ok || !data) { restUntil = Date.now() + (response.status === 429 ? 600000 : 60000); throw new Error(`dich-cong ${response.status}`); }
  if (data.same === true) return null;
  if (typeof data.text !== 'string') throw new Error('dich-cong shape');
  return [typeof data.title === 'string' ? data.title : '', data.text];
}
/** Bản dịch của một nội dung: { title, text }, hoặc null khi không cần hay chưa dịch được. Không ném lỗi. */
export function translationOf(kind, id) {
  const had = known(kind, id);
  if (had !== undefined) return Promise.resolve(had);
  if (!autoOn() || !KINDS.includes(kind) || Date.now() < restUntil || navigator.onLine === false) return Promise.resolve(null);
  const key = keyOf(kind, id);
  if (!going.has(key)) {
    going.set(key, new Promise((done) => {
      waiting.push(() => ask(kind, id).then((value) => { remember(key, value ?? 0); done(known(kind, id)); }, () => done(null)).finally(() => going.delete(key)));
      next();
    }));
  }
  return going.get(key);
}
