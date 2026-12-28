// Nói chuyện với Sen: bấm micro để nói, gõ chữ, hoặc bật "trò chuyện liên tục" rồi nói qua lại, không cần gọi tên, vẫn lướt app được.
// Đổi giọng nói thành chữ là việc của trình duyệt (âm thanh có thể được gửi tới Google hoặc Apple); câu chữ mới gửi cho Sen.
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { getUser, onSessionChange } from '../services/session.js';
import { openSheet, closeSheet, toast } from './overlay.js';
import { speak, speakText, stopSpeaking, isSpeaking, speakWait, speakEarly } from './speak.js';
import { chatOn, chatBox, mountChat, askQuestion, voiceError, openLink, spokenText, staysHere, bubbleStays, warmUp } from './sen-chat.js';
import { live } from './cat.js';
import { say, hush, hold, act, showMic } from './buddy.js';

const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
const VOICE = { vi: 'vi-VN', 'zh-CN': 'zh-CN', en: 'en-US' };
const WAKE = {
  vi: /^\s*(?:này\s+)?(?:sen|xen|sên|xên|sem|xem)\s+(?:ơi|oi)(?![\p{L}])[\s,.!?]*/iu,
  en: /^\s*(?:hey|hi|ok|okay)[\s,]+(?:sen|san|zen)(?![\p{L}])[\s,.!?]*/iu,
  'zh-CN': /^\s*(?:嘿|喂)?\s*(?:小莲|小连|小蓮)[\s，,。.！!？?]*/u,
};
const QUIET_OFF = 120000; // 2 phút không hỏi gì thì tự tắt
const HUNG = 15000; // đang nghe liên tục mà chừng này không có gì: mở lại micro
const MIC_WAIT = 12000; // bấm micro mà quá lâu không có gì: trình duyệt trong Zalo, Messenger… hay im luôn, không báo lỗi
const PAUSE = 1500; // nói xong mà máy chưa chốt câu: chừng này không có thêm chữ thì gửi luôn
const STOP = { vi: /^(thôi|thôi nhé|tắt đi|tắt mic|dừng lại|tạm biệt( sen)?)$/iu, en: /^(stop|stop listening|goodbye|bye)$/iu, 'zh-CN': /^(停|别听了|再见)$/u };
// Một tiếng lẻ ("ừ", tiếng ồn) thì không gửi, đỡ tốn lượt hỏi.
const tooShort = (text) => (lang === 'zh-CN' ? text.length < 3 : text.split(/\s+/).length < 2);

/** Tách lời gọi khỏi câu nghe được. null: không gọi Sen; '': mới gọi tên. */
export function afterWake(text, code = lang) {
  const found = text.match(WAKE[code] ?? WAKE.vi);
  return found ? text.slice(found[0].length).trim() : null;
}

// Mỗi lần nghe một câu (continuous = false): máy chốt câu nhanh hơn, ít bị đơ hơn trên Android.
function recognizer(interimResults = false) {
  const rec = new Recognition();
  Object.assign(rec, { lang: VOICE[lang] ?? 'vi-VN', continuous: false, interimResults, maxAlternatives: 1 });
  return rec;
}
const micProblem = (code) => toast(t(['not-allowed', 'service-not-allowed'].includes(code) ? 'sen.micDenied' : 'sen.micError'), 'error');

/* ----- nghe liên tục ----- */
let ears = null; // { rec, paused, timer, fails }
export const isListening = () => Boolean(ears);

export function stopListening(note) {
  if (!ears) return;
  const { rec, timer, watch, pause } = ears;
  clearTimeout(pause);
  ears = null;
  clearTimeout(timer);
  clearTimeout(watch);
  rec.abort();
  stopSpeaking();
  hold(null);
  showMic(null);
  if (note) say(t(note), 4000); else hush();
}
function quietTimer() {
  clearTimeout(ears.timer);
  ears.timer = setTimeout(() => stopListening('sen.listenTimeout'), QUIET_OFF);
}
function listen() {
  const session = ears;
  if (!session || session.paused) return;
  const rec = recognizer(true);
  const began = Date.now();
  session.rec = rec;
  rec.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (ears !== session || session.paused) return;
      const text = e.results[i][0].transcript.trim();
      if (e.results[i].isFinal) { clearTimeout(session.pause); heard(text, e.results[i][0].confidence); }
      else if (text) {
        say(html`<p class="muted">“${text}…”</p>`, 4000); // hiện chữ ngay khi đang nói
        clearTimeout(session.pause);
        session.pause = setTimeout(() => { if (ears === session && session.rec === rec && !session.paused && !tooShort(text)) heard(text); }, PAUSE);
      }
    }
  };
  rec.onerror = (e) => { if (['not-allowed', 'service-not-allowed', 'audio-capture'].includes(e.error) && ears === session) { stopListening(); micProblem(e.error); } };
  // Nghe xong một câu hay im lặng một lúc thì trình duyệt tự ngừng: mở lại. Ngắt liên tục ngay khi mở thì máy này không nghe được.
  rec.onend = () => {
    if (ears !== session || session.paused || session.rec !== rec) return;
    session.fails = Date.now() - began < 1000 ? session.fails + 1 : 0;
    if (session.fails > 4) return stopListening('sen.micError');
    setTimeout(() => { if (ears === session && session.rec === rec) listen(); }, 300);
  };
  // Có máy để micro treo, không báo gì: lâu không nghe thấy gì thì mở lại.
  const again = () => { if (ears === session && session.rec === rec && !session.paused) { rec.abort(); listen(); } };
  const awake = () => { clearTimeout(session.watch); session.watch = setTimeout(again, HUNG); };
  const onresult = rec.onresult;
  rec.onresult = (e) => { awake(); onresult(e); };
  awake();
  // Micro cũ chưa đóng hẳn thì start() báo lỗi: thử lại, đừng đứng im.
  try { rec.start(); } catch { setTimeout(again, 500); }
}
function heard(text, sure) {
  const named = afterWake(text); // vẫn gọi "Sen ơi" được, nhưng không bắt buộc
  if (named === '') { quietTimer(); act('wave'); return say(t('sen.yes'), 6000); }
  const question = named ?? text;
  if (STOP[lang]?.test(question.replace(/[.!?。！？]+$/u, ''))) return stopListening('sen.listenStopped');
  // Đang nghe liên tục: câu máy nghe không chắc (tivi, người khác nói) thì bỏ, kẻo Sen đáp lung tung. 0 là máy không chấm điểm.
  if (named === null && (tooShort(question) || (sure > 0 && sure < 0.5))) return;
  quietTimer();
  reply(question.slice(0, 500));
}
async function reply(question) {
  const session = ears;
  session.paused = true; // không nghe lại chính giọng Sen
  clearTimeout(session.pause);
  session.rec.abort();
  const resume = () => { if (ears === session && session.paused) { session.paused = false; hold(null); listen(); } };
  // Đọc xong thì nghe tiếp.
  const tell = (text, quiet = false, onDevice = false) => {
    if (!speakText(text, { onEnd: resume, quiet, rest: true, onDevice })) return resume();
    // Có máy không báo đã đọc xong, hoặc cứ báo đang đọc mãi: quá thời gian đủ đọc thì vẫn nghe lại.
    const until = Date.now() + 8000 + text.length * 100;
    setTimeout(function check() { if (ears === session && session.paused) isSpeaking() && Date.now() < until ? setTimeout(check, 1000) : resume(); }, 2000);
  };
  hold('think');
  say(html`<p>“${question}”</p><p class="muted">${t('sen.thinking')}</p>`, 0);
  try {
    const answer = await askQuestion(question, { onWait: speakWait, onText: (part) => {
      if (ears !== session) return;
      say(html`<p class="sen-said">${part}</p>`, 0);
      speakEarly(part);
    } });
    if (ears !== session) return;
    hold(null);
    const box = say(html`<p class="sen-said">${answer.content}</p>${openLink(answer)}<button type="button" class="btn btn-quiet" data-hush>${t('action.close')}</button>`, 0);
    box.querySelector('[data-hush]').onclick = () => { stopSpeaking(); hush(); resume(); };
    // Bấm nghe tiếng Quảng: micro nghỉ trong lúc phát, kẻo nghe lại chính nó.
    box.querySelector('[data-yue]')?.addEventListener('click', (e) => {
      session.paused = true;
      session.rec.abort();
      if (!speakText(e.currentTarget.dataset.yue, { code: 'zh-HK', onEnd: resume })) resume();
      else setTimeout(resume, 8000);
    });
    tell(answer.say ?? answer.content, false, staysHere(answer));
  } catch (error) {
    if (ears !== session) return;
    hold(null);
    say(voiceError(error), 8000);
    tell(voiceError(error), true); // im lặng thì người đang nói chuyện tưởng Sen bị treo
  }
}
export function startListening() {
  if (!Recognition || !chatOn() || !getUser()) return;
  stopListening();
  stopSpeaking();
  ears = { rec: null, paused: false, timer: 0, watch: 0, fails: 0 };
  warmUp();
  quietTimer();
  showMic(() => stopListening('sen.listenStopped'));
  const box = say(html`<p><b>${t('sen.listening')}</b></p><p class="muted">${t('sen.wakeHint')}</p><button type="button" class="btn btn-danger" data-off>${t('sen.listenOff')}</button>`, 8000);
  box.querySelector('[data-off]').onclick = () => stopListening('sen.listenStopped');
  listen();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) stopListening(); });
onSessionChange(() => stopListening());

/* ----- bảng nói chuyện ----- */
export function openTalk() {
  stopListening();
  warmUp();
  const on = chatOn(), signed = Boolean(getUser());
  const voice = on && signed && Recognition;
  const el = openSheet(t('sen.menu.talk'), html`<div class="sen-stage" aria-hidden="true"></div>
    ${!on && html`<p class="sen-soon">${t('sen.soon')}</p>`}
    ${voice && html`<p class="sen-state" role="status"></p><button type="button" class="sen-bigmic" data-mic aria-pressed="false" aria-label="${t('sen.press')}">🎤</button><p class="sen-hint">${t('sen.press')}</p>`}
    ${voice && html`<button type="button" class="btn btn-primary btn-block" data-always>${t('sen.always')}</button><p class="muted small">${t('sen.alwaysNote')}</p>`}
    ${chatBox()}`, 'is-buddy is-talk');
  let state = 'idle', rec = null, spoken = false;
  live(el.querySelector('.sen-stage'), () => (state === 'listening' || state === 'thinking' ? 'think' : isSpeaking() ? 'talk' : state));
  setTimeout(() => { if (state === 'wave') state = 'idle'; }, 2500);
  state = 'wave';

  const form = el.querySelector('.sen-form');
  mountChat(el, {
    onState: (s) => { state = s; },
    onWait: () => { if (spoken) speakWait(); },
    onText: (part) => { if (spoken && form.isConnected) speakEarly(part); },
    onFail: (text) => {
      if (!spoken) return;
      spoken = false;
      if (form.isConnected) speakText(text, { quiet: true, rest: true });
    },
    onReply: (bubble) => {
      if (!spoken) return; // hỏi bằng giọng thì đọc luôn câu trả lời
      spoken = false;
      if (!bubble.isConnected) return; // đã đóng bảng trong lúc chờ
      const button = bubble.querySelector('[data-speak]');
      if (button) speak(button, spokenText(bubble), { rest: true, onDevice: bubbleStays(bubble) });
      else toast(t('sen.noVoice'), 'error'); // trình duyệt này không biết đọc
    },
  });

  const mic = el.querySelector('[data-mic]');
  const status = el.querySelector('.sen-state');
  let waiting = 0, got = false;
  const settle = () => {
    rec = null;
    clearTimeout(waiting);
    if (!mic.isConnected) return;
    mic.setAttribute('aria-pressed', 'false');
    mic.textContent = '🎤';
    status.textContent = got ? '' : t('sen.unheard'); // không nghe được gì thì nói ra, đừng im
    if (state === 'listening') state = 'idle';
  };
  mic?.addEventListener('click', () => {
    if (rec) return rec.stop();
    stopSpeaking();
    rec = recognizer(true);
    got = false;
    const heardBy = rec;
    let pause = 0;
    const send = (text) => {
      clearTimeout(pause);
      if (got || rec !== heardBy || !form.isConnected) return;
      got = true;
      form.elements.q.value = text.slice(0, 500);
      spoken = true;
      form.requestSubmit();
      heardBy.abort();
    };
    rec.onresult = (e) => {
      const text = [...e.results].map((r) => r[0].transcript).join(' ').trim();
      if (!text || got) return;
      if (e.results[e.results.length - 1].isFinal) return send(text);
      if (form.isConnected) form.elements.q.value = text.slice(0, 500); // hiện chữ ngay khi đang nói
      clearTimeout(pause);
      clearTimeout(waiting);
      pause = setTimeout(() => send(text), PAUSE);
    };
    rec.onerror = (e) => { if (e.error !== 'aborted' && e.error !== 'no-speech') { got = true; micProblem(e.error); } }; // đã báo lỗi riêng
    rec.onend = settle;
    mic.setAttribute('aria-pressed', 'true');
    mic.textContent = '⏹';
    status.textContent = t('sen.listening');
    state = 'listening';
    try { rec.start(); } catch { got = true; settle(); return micProblem(); }
    const mine = rec;
    waiting = setTimeout(() => { if (rec === mine) { mine.abort(); settle(); } }, MIC_WAIT);
  });
  el.querySelector('[data-always]')?.addEventListener('click', () => { rec?.abort(); closeSheet(); startListening(); });
  el.addEventListener('close', () => { rec?.abort(); stopSpeaking(); }, { once: true });
}
