// "Tiếng Quảng mỗi ngày" (#/tieng-quang-moi-ngay): chọn 3 câu cho mỗi ngày học, đếm chuỗi ngày liền và số câu đã thuộc. Tiến độ chỉ nằm trên máy này.
// KHÔNG có câu nào viết mới: mọi câu lấy từ kho của trang Câu nói (js/data/phrases.js); tests/tieng-quang.test.mjs canh điều đó.
//
// Thứ tự dễ trước, khó sau (cố định, không ngẫu nhiên):
//   1. Chia theo số âm tiết của phiên âm Việt bính: bậc 1 = 1–2 âm tiết, bậc 2 = 3–4, bậc 3 = 5–6, bậc 4 = từ 7 trở lên.
//   2. Trong một bậc giữ đúng thứ tự của kho: nhóm Chào hỏi trước, rồi Đi làm, Thuê nhà, Mua bán, Đi lại, Khám bệnh, Khi gặp chuyện, Số và tiền.
// Nhờ vậy ngày đầu là ba câu chào ngắn nhất, câu dài nhiều vế nằm cuối.
//
// "Ngày thứ mấy" tính theo số buổi đã học xong, không theo lịch: nghỉ vài hôm rồi quay lại thì học tiếp câu kế, không bị nhảy câu.
// Học hết kho thì ôn lại từ đầu, câu từng trả lời sai được đưa lên trước.
import { readStore, writeStore } from './storage.js';
import { PHRASES } from '../data/phrases.js';

export const PER_DAY = 3;
const KEY = 'tieng-quang';
const DAY = 86400000;
const syllables = (jyutping) => jyutping.split(/[\s,]+/).filter(Boolean).length;
const band = (p) => { const n = syllables(p[1]); return n <= 2 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : 4; };
/** Mọi câu của kho theo thứ tự học. Mỗi phần tử là đúng dòng của kho: [chữ Hán, Việt bính, Việt, Trung giản thể, Anh]. */
export const ORDER = PHRASES.flatMap((g) => g.list).map((p, at) => ({ p, at, band: band(p) })).sort((a, b) => a.band - b.band || a.at - b.at).map((x) => x.p);
export const TOTAL = ORDER.length;
const AT = new Map(ORDER.map((p, i) => [p[0], i]));
export const phraseOf = (han) => ORDER[AT.get(han)] ?? null;

/** Ngày theo giờ Macao (UTC+8, không đổi giờ mùa hè), dạng 2026-12-30. */
export const macaoDay = (now = Date.now()) => new Date(now + 8 * 3600000).toISOString().slice(0, 10);
const dayBefore = (day) => new Date(Date.parse(day) - DAY).toISOString().slice(0, 10);
const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const hans = (v) => (Array.isArray(v) ? ORDER.map((p) => p[0]).filter((han) => v.includes(han)) : []);
/** Ba câu đã chốt của buổi, giữ đúng thứ tự đã lưu; thiếu hay lạ thì bỏ để tính lại. */
const listOf = (v) => (Array.isArray(v) && v.length === PER_DAY && new Set(v).size === PER_DAY && v.every((han) => AT.has(han)) ? [...v] : []);
const count = (v) => (Number.isInteger(v) && v > 0 ? v : 0);

/**
 * Trạng thái sạch từ dữ liệu trên máy (hỏng hay thiếu thì coi như mới bắt đầu).
 * lessons: số buổi đã học xong. last: ngày Macao của buổi xong gần nhất. streak: chuỗi tính tới ngày last.
 * known: câu đã trả lời đúng. wrong: câu từng trả lời sai, chờ ôn. today: buổi đang học dở hoặc vừa xong { day, lesson, list, done, missed }; list là ba câu đã chốt lúc bắt đầu buổi.
 */
export function cleanState(v) {
  const today = isDay(v?.today?.day) ? { day: v.today.day, lesson: count(v.today.lesson), list: listOf(v.today.list), done: hans(v.today.done), missed: hans(v.today.missed) } : null;
  return { lessons: count(v?.lessons), last: isDay(v?.last) ? v.last : '', streak: count(v?.streak), known: hans(v?.known), wrong: hans(v?.wrong), today };
}
export const readQuang = () => cleanState(readStore(KEY, null));
const save = (state) => writeStore(KEY, state);

/** Buổi thứ mấy (đếm từ 0) của ngày hôm nay: đang học dở hoặc đã xong hôm nay thì giữ nguyên buổi đó. */
export const lessonToday = (state, today = macaoDay()) => (state.today?.day === today ? state.today.lesson : state.lessons);
/** Hôm nay đã học xong chưa. */
export const isDoneToday = (state, today = macaoDay()) => state.last === today;
/** Chuỗi ngày liền đang có: buổi gần nhất là hôm nay hoặc hôm qua thì còn, bỏ trọn một ngày thì về 0. */
export const streakNow = (state, today = macaoDay()) => (state.last === today || state.last === dayBefore(today) ? state.streak : 0);
/** Buổi này có phải ôn lại không (đã học hết câu mới của kho). */
export const isReview = (lesson) => lesson * PER_DAY >= TOTAL;

/**
 * Ba câu của một buổi. Còn câu mới thì lấy theo thứ tự; thiếu (buổi cuối của kho, hoặc đã hết kho) thì bù bằng câu ôn:
 * câu từng trả lời sai trước, rồi đi vòng lại từ đầu kho. wrong là danh sách lúc bắt đầu buổi.
 */
export function lessonPhrases(lesson, wrong = []) {
  const fresh = ORDER.slice(lesson * PER_DAY, lesson * PER_DAY + PER_DAY);
  const picked = new Set(fresh.map((p) => p[0]));
  const out = [...fresh];
  const add = (p) => { if (p && out.length < PER_DAY && !picked.has(p[0])) { picked.add(p[0]); out.push(p); } };
  hans(wrong).forEach((han) => add(phraseOf(han)));
  const from = Math.max(0, lesson * PER_DAY - TOTAL); // số chỗ ôn đã dùng ở các buổi trước: vòng ôn đi tiếp, không lặp mãi ba câu đầu
  for (let k = 0; out.length < PER_DAY && k < TOTAL; k += 1) add(ORDER[(from + k) % TOTAL]);
  return out;
}

/** Ba câu của hôm nay. Buổi đã bắt đầu thì dùng danh sách đã chốt, để trả lời sai giữa chừng không làm đổi câu. */
export const todayPhrases = (state, today = macaoDay()) => (state.today?.day === today && state.today.list.length ? state.today.list.map(phraseOf) : lessonPhrases(state.lessons, state.wrong));

/**
 * Câu hỏi nhanh của một câu: hai nghĩa, một đúng, một của câu khác trong kho. Chọn cố định theo câu và buổi (không ngẫu nhiên) để tải lại trang không đổi đề.
 * meaning: cột nghĩa đang dùng (2 Việt, 3 Trung, 4 Anh). Trả về [{ text, right }, { text, right }].
 */
export function quizOf(p, lesson, meaning = 2) {
  const at = AT.get(p[0]);
  const seed = at * 7 + lesson * 3;
  let other = ORDER[(at + 1 + (seed % 12)) % TOTAL];
  for (let k = 1; other[meaning] === p[meaning] && k < TOTAL; k += 1) other = ORDER[(at + k) % TOTAL]; // hai lựa chọn không được trùng chữ
  const pair = [{ text: p[meaning], right: true }, { text: other[meaning], right: false }];
  return seed % 2 ? pair.reverse() : pair;
}

/**
 * Ghi một lần trả lời. Sai: nhớ câu để ôn, không trừ gì, cho thử lại. Đúng: câu vào danh sách đã thuộc; đủ ba câu thì xong buổi và tính chuỗi ngày.
 * Hàm thuần, trả về trạng thái mới.
 */
export function answer(state, han, right, today = macaoDay()) {
  if (!AT.has(han) || isDoneToday(state, today)) return state;
  const list = todayPhrases(state, today).map((p) => p[0]);
  if (!list.includes(han)) return state;
  const now = state.today?.day === today ? { ...state.today, list } : { day: today, lesson: state.lessons, list, done: [], missed: [] };
  if (!right) return { ...state, wrong: hans([...state.wrong, han]), today: { ...now, missed: hans([...now.missed, han]) } };
  const done = hans([...now.done, han]);
  // Trả lời đúng ngay lần đầu thì câu ra khỏi danh sách cần ôn; hôm nay vừa sai rồi mới đúng thì còn ở lại để lần sau ôn.
  const next = { ...state, known: hans([...state.known, han]), wrong: now.missed.includes(han) ? state.wrong : state.wrong.filter((x) => x !== han), today: { ...now, done } };
  if (!list.every((x) => done.includes(x))) return next;
  return { ...next, lessons: now.lesson + 1, last: today, streak: state.last === dayBefore(today) ? state.streak + 1 : 1 };
}
/** Ghi câu trả lời xuống máy. Trả về trạng thái mới, hoặc null nếu máy không ghi được. */
export function saveAnswer(han, right, today = macaoDay()) {
  const next = answer(readQuang(), han, right, today);
  return save(next) ? next : null;
}
/** Số liệu cho ba ô đầu trang. */
export const summary = (state = readQuang(), today = macaoDay()) => ({ streak: streakNow(state, today), known: state.known.length, done: state.today?.day === today ? Math.min(PER_DAY, state.today.done.length) : 0, total: TOTAL });
