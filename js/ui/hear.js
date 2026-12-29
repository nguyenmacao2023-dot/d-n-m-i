// Đổi giọng nói thành chữ. Việc này do trình duyệt làm (âm thanh có thể được gửi tới Google hoặc Apple); ứng dụng chỉ nhận chữ.
import { t, lang } from '../core/i18n.js';
import { toast } from './overlay.js';

export const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
export const MIC_WAIT = 12000; // bấm micro mà quá lâu không có gì: trình duyệt trong Zalo, Messenger… hay im luôn, không báo lỗi
const VOICE = { vi: 'vi-VN', 'zh-CN': 'zh-CN', en: 'en-US' };

// Mỗi lần nghe một câu (continuous = false): máy chốt câu nhanh hơn, ít bị đơ hơn trên Android.
export function recognizer(interimResults = false) {
  const rec = new Recognition();
  Object.assign(rec, { lang: VOICE[lang] ?? 'vi-VN', continuous: false, interimResults, maxAlternatives: 1 });
  return rec;
}
// Máy chỉ có một micro: bên nào bắt đầu nghe thì bên đang nghe phải nhường.
let release = null;
export function takeMic(next) { const was = release; release = next; was?.(); }
export const micProblem = (code) => toast(t(['not-allowed', 'service-not-allowed'].includes(code) ? 'sen.micDenied' : 'sen.micError'), 'error');

/** Nghe để điền vào một ô gõ. Ngừng lấy hơi thì nghe tiếp; im hẳn, rời trang, chuyển ứng dụng hoặc gọi stop() thì thôi.
    onText(mọi chữ nghe được từ lúc bấm); onEnd({ heard, failed }) gọi đúng một lần. Trả về { stop }. */
export function dictate({ onText, onEnd }) {
  let rec = null;
  let kept = ''; // các câu đã chốt
  let timer = 0;
  let on = true;
  const finish = (failed = false) => {
    if (!on) return;
    on = false;
    clearTimeout(timer);
    removeEventListener('hashchange', stop);
    document.removeEventListener('visibilitychange', hidden);
    rec.abort();
    onEnd({ heard: Boolean(kept), failed });
  };
  const stop = () => finish();
  const hidden = () => { if (document.hidden) stop(); };
  const listen = () => {
    if (!on) return;
    const mine = recognizer(true);
    const before = kept;
    rec = mine;
    const wait = () => { clearTimeout(timer); timer = setTimeout(stop, MIC_WAIT); };
    mine.onresult = (e) => {
      const text = [...e.results].map((r) => r[0].transcript).join(' ').trim();
      if (!on || rec !== mine || !text) return;
      wait();
      kept = [before, text].filter(Boolean).join(' ');
      onText(kept);
    };
    mine.onerror = (e) => { if (on && !['aborted', 'no-speech'].includes(e.error)) { micProblem(e.error); finish(true); } };
    // Hết một câu thì trình duyệt tự ngừng: có chữ thì nghe câu tiếp, không có chữ nào là người nói đã xong.
    mine.onend = () => { if (on && rec === mine) { if (kept === before) stop(); else timer = (clearTimeout(timer), setTimeout(listen, 300)); } };
    wait();
    try { mine.start(); } catch { setTimeout(() => { if (on) { micProblem(); finish(true); } }); }
  };
  takeMic(stop);
  addEventListener('hashchange', stop);
  document.addEventListener('visibilitychange', hidden);
  listen();
  return { stop };
}
