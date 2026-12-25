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

/** Bấm lần nữa vào nút đang đọc thì dừng. */
export function speak(button, text) {
  const again = reading === button;
  stopSpeaking();
  if (again) return;
  const want = VOICE[lang] ?? 'vi-VN';
  const voices = synth.getVoices();
  const voice = voices.find((v) => v.lang.replace('_', '-').toLowerCase().startsWith(want.slice(0, 2)));
  // Danh sách giọng có khi chưa nạp xong (rỗng): cứ để máy tự chọn theo lang.
  if (voices.length && !voice) return toast(t('sen.noVoice'), 'error');
  const say = new SpeechSynthesisUtterance(text);
  Object.assign(say, { lang: want, rate: 0.9, ...(voice && { voice }) });
  say.onend = say.onerror = () => { if (reading === button) { paint(button, false); reading = null; } };
  reading = button;
  paint(button, true);
  synth.speak(say);
}
