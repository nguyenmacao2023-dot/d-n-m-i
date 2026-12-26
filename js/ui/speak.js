// Sen đọc thành tiếng bằng giọng có sẵn của máy: không gửi gì đi đâu, không tốn tiền.
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { toast } from './overlay.js';

const synth = globalThis.speechSynthesis;
const VOICE = { vi: 'vi-VN', 'zh-CN': 'zh-CN', en: 'en-US' };
let reading = null; // nút đang đọc
let current = null; // câu đang chờ đọc
// Người nghe bảo "nói chậm" thì chậm tới khi đóng ứng dụng.
let pace = 1;
export const setPace = (slow) => { pace = slow ? 0.75 : 1; };
const START_WAIT = 4000; // máy thiếu giọng hay im luôn, không báo gì

export const canSpeak = () => Boolean(synth && globalThis.SpeechSynthesisUtterance);
export const speakButton = () => canSpeak() && html`<button type="button" class="btn btn-quiet sen-speak" data-speak aria-pressed="false">🔊 <span>${t('sen.listen')}</span></button>`;

const paint = (button, on) => { button.setAttribute('aria-pressed', String(on)); button.querySelector('span').textContent = t(on ? 'sen.stop' : 'sen.listen'); };
export function stopSpeaking() {
  if (reading) paint(reading, false);
  reading = null;
  current = null;
  synth?.cancel();
}

/** Đọc một đoạn; `code` là mã giọng (mặc định theo ngôn ngữ ứng dụng). Trả về false nếu máy không đọc được. */
export function speakText(text, { code = VOICE[lang] ?? 'vi-VN', onEnd, quiet = false } = {}) {
  stopSpeaking();
  if (!canSpeak()) return false;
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
export const isSpeaking = () => Boolean(synth?.speaking);

let fillers = 0;
/** Phải chờ AI thì lên tiếng ngay cho người nghe biết là đã nghe; máy không đọc được thì thôi. */
export const speakWait = () => speakText(t(`sen.wait${fillers++ % 3}`), { quiet: true });
/** Chờ nói nốt câu đang dở: có máy Android nuốt câu sau nếu cắt ngang câu trước. */
export async function finishSpeaking(max = 2000) {
  for (const until = Date.now() + max; isSpeaking() && Date.now() < until;) await new Promise((done) => setTimeout(done, 100));
}

/** Bấm lần nữa vào nút đang đọc thì dừng. */
export function speak(button, text) {
  const again = reading === button;
  stopSpeaking();
  if (again) return;
  if (!speakText(text, { onEnd: () => { if (reading === button) { paint(button, false); reading = null; } } })) return;
  reading = button;
  paint(button, true);
}
