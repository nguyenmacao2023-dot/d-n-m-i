// Sen đọc thành tiếng bằng giọng có sẵn của máy: không gửi gì đi đâu, không tốn tiền.
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { toast } from './overlay.js';

const synth = globalThis.speechSynthesis;
const VOICE = { vi: 'vi-VN', 'zh-CN': 'zh-CN', en: 'en-US' };
let reading = null; // nút đang đọc

export const canSpeak = () => Boolean(synth && globalThis.SpeechSynthesisUtterance);
export const speakButton = () => canSpeak() && html`<button type="button" class="btn btn-quiet sen-speak" data-speak aria-pressed="false">🔊 <span>${t('sen.listen')}</span></button>`;

const paint = (button, on) => { button.setAttribute('aria-pressed', String(on)); button.querySelector('span').textContent = t(on ? 'sen.stop' : 'sen.listen'); };
export function stopSpeaking() {
  if (reading) paint(reading, false);
  reading = null;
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
  const say = new SpeechSynthesisUtterance(text);
  Object.assign(say, { lang: code, rate: 0.9, ...(voice && { voice }) });
  say.onend = say.onerror = () => onEnd?.();
  synth.speak(say);
  return true;
}
export const isSpeaking = () => Boolean(synth?.speaking);

/** Bấm lần nữa vào nút đang đọc thì dừng. */
export function speak(button, text) {
  const again = reading === button;
  stopSpeaking();
  if (again) return;
  if (!speakText(text, { onEnd: () => { if (reading === button) { paint(button, false); reading = null; } } })) return;
  reading = button;
  paint(button, true);
}
