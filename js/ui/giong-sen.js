// Giọng riêng của Sen: máy chủ (api/giong) tạo tiếng từng câu, máy nào cũng nghe ra một giọng. Chưa đăng nhập, hết lượt, mạng chậm hay máy chủ hỏng
// thì trả câu lại cho js/ui/speak.js đọc bằng giọng có sẵn của điện thoại, không bao giờ im.
import { lang } from '../core/i18n.js';
import { isDemo, hasFeature } from '../core/config.js';
import { cut } from '../core/cat-cau.js';
import { getUser } from '../services/session.js';
import { accessToken } from '../services/supabase.js';
import { RECORDED } from '../data/giong-san.js';

const WAIT = 6000; // chừng này chưa có tiếng thì thôi, dùng giọng của máy
const KEEP = 24; // giữ lại vài câu vừa nghe, bấm nghe lại khỏi tạo lần nữa
const REST = { limit: 3600000, slow: 5000, broken: 60000 };

const sounds = new Map(); // câu → lời hứa có địa chỉ tệp tiếng
let audio = null;
let opened = false;
let restUntil = 0;
let line = []; // các đoạn chờ đọc: { parts, at, pace, onEnd, onFail }
let turn = 0;
let running = false;

export const voiceReady = () => lang === 'vi' && !isDemo && hasFeature('giong') && Boolean(getUser()) && Boolean(globalThis.Audio) && navigator.onLine !== false && Date.now() >= restUntil;
export const voiceBusy = () => line.length > 0;
const rest = (ms) => { restUntil = Math.max(restUntil, Date.now() + ms); };
/** Mở bảng Sen: đánh thức máy chủ trước. Không có thì dùng giọng của máy ngay từ câu đầu, kẻo câu "đợi Sen xíu" một giọng, câu trả lời một giọng. */
export async function wakeVoice() {
  if (!voiceReady()) return;
  const token = await accessToken().catch(() => null); // máy chủ chỉ nạp bộ giọng cho người đã đăng nhập
  const response = await fetch('/api/giong', { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000) }).catch(() => null);
  if (response?.status !== 200) rest(REST.broken);
}

async function make(text) {
  const token = await accessToken();
  const response = await fetch('/api/giong', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(15000) });
  if (response.status !== 200) throw Object.assign(new Error('giong'), { rest: response.status === 429 ? REST.limit : REST.broken });
  return URL.createObjectURL(await response.blob());
}
function sound(text) {
  if (Object.hasOwn(RECORDED, text)) return Promise.resolve(`assets/giong/${RECORDED[text]}.mp3`);
  let found = sounds.get(text);
  if (!found) {
    found = make(text);
    found.catch(() => sounds.delete(text));
    sounds.set(text, found);
    if (sounds.size > KEEP) { const [old, url] = sounds.entries().next().value; sounds.delete(old); url.then((u) => setTimeout(() => URL.revokeObjectURL(u), 60000), () => {}); }
  }
  return found;
}
const inTime = (promise) => new Promise((done, fail) => {
  const timer = setTimeout(() => fail(Object.assign(new Error('chậm'), { rest: REST.slow })), WAIT);
  promise.then(done, fail).finally(() => clearTimeout(timer));
});
const play = (url, pace) => new Promise((done, fail) => {
  audio ??= new Audio();
  audio.onended = done;
  audio.onerror = () => fail(new Error('tiếng hỏng'));
  audio.src = url;
  audio.defaultPlaybackRate = audio.playbackRate = pace;
  audio.play().catch(fail);
});

async function run() {
  if (running) return;
  running = true;
  const mine = turn;
  while (line.length) {
    const now = line[0];
    try {
      while (now.at < now.parts.length) {
        const url = await inTime(sound(now.parts[now.at]));
        if (turn !== mine) return;
        const next = now.parts[now.at + 1];
        if (next) sound(next).catch(() => {}); // đang đọc câu này thì tạo sẵn câu sau
        await play(url, now.pace);
        if (turn !== mine) return;
        now.at++;
      }
    } catch (error) {
      if (turn !== mine) return;
      rest(error.rest ?? REST.slow);
      const left = line;
      line = [];
      running = false;
      for (const l of left) l.onFail(l.parts.slice(l.at).join(' '));
      return;
    }
    line.shift();
    const last = !line.length;
    if (last) running = false;
    now.onEnd?.(); // có thể cho đọc câu mới ngay: lượt đó tự chạy vòng riêng
    if (last || turn !== mine) return;
  }
}
/** Đọc nối vào sau phần đang đọc. `onFail(phần chưa đọc)` khi không dùng được giọng này. */
export function sayLine(text, { pace = 1, onEnd, onFail }) {
  line.push({ parts: cut(text), at: 0, pace, onEnd, onFail });
  run();
}
export function stopVoice() {
  turn++;
  line = [];
  running = false;
  audio?.pause();
}

// iPhone chỉ cho phát tiếng nếu người dùng đã chạm: chạm vào Sen lần đầu thì phát một tệp im lặng để mở khóa.
globalThis.document?.addEventListener('click', (e) => {
  if (opened || voiceBusy() || !e.target.closest?.('[class*="sen"], [data-speak], .is-buddy') || !voiceReady()) return;
  audio ??= new Audio();
  audio.src = 'assets/giong/im.mp3';
  audio.play().then(() => { opened = true; }, () => {});
}, true);
