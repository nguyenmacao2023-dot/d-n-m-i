// Sen đọc thành tiếng: tiếng Việt thì dùng giọng riêng của Sen (js/ui/giong-sen.js); không được thì dùng giọng có sẵn của máy, như các tiếng khác.
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { toast } from './overlay.js';
import { voiceReady, voiceBusy, sayLine, stopVoice } from './giong-sen.js';

const synth = globalThis.speechSynthesis;
const VOICE = { vi: 'vi-VN', 'zh-CN': 'zh-CN', en: 'en-US', id: 'id-ID', tl: 'fil-PH' };
let reading = null; // nút đang đọc
let current = null; // câu đang chờ đọc
let early = ''; // câu đầu đã đọc trước, trong lúc AI còn viết phần sau
// Người nghe bảo "nói chậm" thì chậm tới khi đóng ứng dụng.
let pace = 1;
export const setPace = (slow) => { pace = slow ? 0.75 : 1; };
const START_WAIT = 4000; // máy thiếu giọng hay im luôn, không báo gì

/** Máy có sẵn giọng đọc; tiếng Quảng, tiếng Trung, tiếng Anh cần cái này. */
export const canPhoneSpeak = () => Boolean(synth && globalThis.SpeechSynthesisUtterance);
export const canSpeak = () => voiceReady() || canPhoneSpeak();
export const speakButton = () => canSpeak() && html`<button type="button" class="btn btn-quiet sen-speak" data-speak aria-pressed="false">🔊 <span>${t('sen.listen')}</span></button>`;

const paint = (button, on) => { button.setAttribute('aria-pressed', String(on)); button.querySelector('span').textContent = t(on ? 'sen.stop' : 'sen.listen'); };
export function stopSpeaking() {
  if (reading) paint(reading, false);
  reading = null;
  current = null;
  early = '';
  stopVoice();
  synth?.cancel();
}

/** AI đang viết: đọc luôn câu đầu tiên khi nó đã trọn, sau câu "đợi Sen xíu". */
export function speakEarly(text) {
  const first = !early && text.match(/^[^]{12,}?(?:[^\d\s][.!?…](?=\s)|\n)/)?.[0];
  if (first && speakText(first, { quiet: true, queue: true })) early = first;
}
/** Đọc phần còn lại của câu trả lời, nối tiếp phần đang đọc (`queue`), không cắt ngang. */
function speakRest(text, options) {
  const said = text.startsWith(early) ? early : '';
  early = '';
  const rest = text.slice(said.length);
  if (rest.trim()) return speakText(rest, { ...options, queue: true });
  finishSpeaking(20000).then(() => options.onEnd?.());
  return true;
}

/** Đọc một đoạn; `queue`: đọc nối sau phần đang đọc; `rest`: bỏ phần speakEarly đã đọc; `code` là mã giọng (mặc định theo ngôn ngữ ứng dụng); `onDevice`: chữ riêng tư, chỉ đọc bằng giọng của máy, không gửi đi tạo tiếng. Trả về false nếu máy không đọc được. */
export function speakText(text, { code = VOICE[lang] ?? 'vi-VN', onEnd, quiet = false, queue = false, rest = false, onDevice = false } = {}) {
  if (rest) return speakRest(text, { code, onEnd, quiet, onDevice });
  if (!queue) stopSpeaking();
  // Đang đọc dở bằng giọng của máy thì đọc nốt giọng đó, kẻo một câu hai giọng.
  const byPhone = () => phone(text, { code, onEnd, quiet });
  if (onDevice || code !== 'vi-VN' || !voiceReady() || (queue && synth?.speaking)) {
    if (!voiceBusy()) return byPhone();
    const turn = () => { if (!byPhone()) onEnd?.(); }; // giọng Sen còn đang nói câu trước: đợi, kẻo hai giọng đè lên nhau
    sayLine('', { onEnd: turn, onFail: turn });
    return true;
  }
  sayLine(text, { pace, onEnd, onFail: (left) => { if (!phone(left, { code, onEnd, quiet })) onEnd?.(); } });
  return true;
}
/** Đọc bằng giọng có sẵn của máy, nối sau câu máy đang đọc. */
function phone(text, { code, onEnd, quiet }) {
  if (!canPhoneSpeak()) { if (!quiet) toast(t('sen.noVoice'), 'error'); return false; }
  const voices = synth.getVoices();
  const norm = (v) => v.lang.replace('_', '-').toLowerCase();
  // Tiếng Quảng Đông (zh-HK) phải đúng giọng đó; các tiếng khác đúng ngôn ngữ là được.
  const voice = voices.find((v) => norm(v) === code.toLowerCase()) ?? (code === 'zh-HK' ? voices.find((v) => norm(v).startsWith('yue')) : voices.find((v) => norm(v).startsWith(code.slice(0, 2))));
  // Danh sách giọng có khi chưa nạp xong (rỗng): cứ để máy tự chọn theo lang.
  if (voices.length && !voice) { if (!quiet) toast(t('sen.noVoice'), 'error'); return false; }
  // Không đọc biểu tượng và dấu ngã điệu đà thành tiếng.
  const say = new SpeechSynthesisUtterance(text.replace(/[\p{Extended_Pictographic}\uFE0F~]/gu, ''));
  Object.assign(say, { lang: code, rate: (code === 'zh-HK' ? 0.9 : 1) * pace, pitch: code === 'zh-HK' ? 1 : 1.3, ...(voice && { voice }) });
  let started = false;
  const silent = () => { // không phát được tiếng nào: nói ra bằng chữ
    if (current !== say) return;
    current = null;
    if (!quiet) toast(t('sen.noVoice'), 'error');
    onEnd?.();
  };
  say.onstart = () => { started = true; };
  say.onend = () => onEnd?.();
  say.onerror = () => (started ? onEnd?.() : silent());
  current = say;
  synth.speak(say);
  setTimeout(() => { if (!started && !synth.speaking) silent(); }, START_WAIT);
  return true;
}
export const isSpeaking = () => voiceBusy() || Boolean(synth?.speaking);

let fillers = 0;
/** Phải chờ AI thì lên tiếng ngay cho người nghe biết là đã nghe; máy không đọc được thì thôi. */
export const speakWait = () => speakText(t(`sen.wait${fillers++ % 3}`), { quiet: true });
/** Chờ nói nốt câu đang dở. */
async function finishSpeaking(max = 2000) {
  for (const until = Date.now() + max; isSpeaking() && Date.now() < until;) await new Promise((done) => setTimeout(done, 100));
}

/** Bấm lần nữa vào nút đang đọc thì dừng. */
export function speak(button, text, { rest = false, onDevice = false } = {}) {
  const again = reading === button;
  if (!rest) stopSpeaking();
  if (again) return;
  if (!speakText(text, { rest, onDevice, onEnd: () => { if (reading === button) { paint(button, false); reading = null; } } })) return;
  reading = button;
  paint(button, true);
}
