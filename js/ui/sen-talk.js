// Nói chuyện với Sen: bấm micro để nói, gõ chữ, hoặc bật "nghe liên tục" rồi vừa lướt app vừa gọi "Sen ơi".
// Đổi giọng nói thành chữ là việc của trình duyệt (âm thanh có thể được gửi tới Google hoặc Apple); câu chữ mới gửi cho Sen.
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { getUser, onSessionChange } from '../services/session.js';
import { openSheet, closeSheet, toast } from './overlay.js';
import { speak, speakText, stopSpeaking, isSpeaking } from './speak.js';
import { chatOn, chatBox, mountChat, askQuestion, errorKey, openLink } from './sen-chat.js';
import { live } from './cat.js';
import { say, hush, hold, act, showMic } from './buddy.js';

const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
const VOICE = { vi: 'vi-VN', 'zh-CN': 'zh-CN', en: 'en-US' };
const WAKE = {
  vi: /^\s*(?:này\s+)?(?:sen|xen|sên|xên|sem|xem)\s+(?:ơi|oi)(?![\p{L}])[\s,.!?]*/iu,
  en: /^\s*(?:hey|hi|ok|okay)[\s,]+(?:sen|san|zen)(?![\p{L}])[\s,.!?]*/iu,
  'zh-CN': /^\s*(?:嘿|喂)?\s*(?:小莲|小连|小蓮)[\s，,。.！!？?]*/u,
};
const QUIET_OFF = 120000; // 2 phút không ai gọi thì tự tắt
const MIC_WAIT = 12000; // bấm micro mà quá lâu không có gì: trình duyệt trong Zalo, Messenger… hay im luôn, không báo lỗi
const FOLLOW = 8000; // chỉ gọi tên rồi ngừng: câu kế tiếp trong chừng này là câu hỏi

/** Tách lời gọi khỏi câu nghe được. null: không gọi Sen; '': mới gọi tên. */
export function afterWake(text, code = lang) {
  const found = text.match(WAKE[code] ?? WAKE.vi);
  return found ? text.slice(found[0].length).trim() : null;
}

function recognizer(continuous) {
  const rec = new Recognition();
  Object.assign(rec, { lang: VOICE[lang] ?? 'vi-VN', continuous, interimResults: false, maxAlternatives: 1 });
  return rec;
}
const micProblem = (code) => toast(t(['not-allowed', 'service-not-allowed'].includes(code) ? 'sen.micDenied' : 'sen.micError'), 'error');

/* ----- nghe liên tục ----- */
let ears = null; // { rec, paused, followUntil, timer, fails }
export const isListening = () => Boolean(ears);

export function stopListening(note) {
  if (!ears) return;
  const { rec, timer } = ears;
  ears = null;
  clearTimeout(timer);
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
    for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal && ears === session && !session.paused) heard(e.results[i][0].transcript.trim());
  };
  rec.onerror = (e) => { if (['not-allowed', 'service-not-allowed', 'audio-capture'].includes(e.error) && ears === session) { stopListening(); micProblem(e.error); } };
  // Trình duyệt tự ngừng sau một lúc im lặng: mở lại. Ngắt liên tục ngay khi mở thì máy này không nghe được.
  rec.onend = () => {
    if (ears !== session || session.paused || session.rec !== rec) return;
    session.fails = Date.now() - began < 1000 ? session.fails + 1 : 0;
    if (session.fails > 4) return stopListening('sen.micError');
    setTimeout(() => { if (ears === session && session.rec === rec) listen(); }, 300);
  };
  try { rec.start(); } catch { /* đang khởi động */ }
}
function heard(text) {
  let question = afterWake(text);
  if (question === null && Date.now() < ears.followUntil) question = text;
  if (question === null) { // chuyện người khác nói: bỏ, không gửi đi đâu; nhắc một lần là phải gọi tên
    if (!ears.hinted) { ears.hinted = true; say(t('sen.wakeFirst', { text: text.slice(0, 80) }), 6000); }
    return;
  }
  quietTimer();
  if (!question) { ears.followUntil = Date.now() + FOLLOW; act('wave'); return say(t('sen.yes'), FOLLOW); }
  ears.followUntil = 0;
  reply(question.slice(0, 500));
}
async function reply(question) {
  const session = ears;
  session.paused = true; // không nghe lại chính giọng Sen
  session.rec.abort();
  const resume = () => { if (ears === session && session.paused) { session.paused = false; hold(null); listen(); } };
  hold('think');
  say(html`<p>“${question}”</p><p class="muted">${t('sen.thinking')}</p>`, 0);
  try {
    const answer = await askQuestion(question);
    if (ears !== session) return;
    hold(null);
    const box = say(html`<p class="sen-said">${answer.content}</p>${openLink(answer.topic)}<button type="button" class="btn btn-quiet" data-hush>${t('action.close')}</button>`, 0);
    box.querySelector('[data-hush]').onclick = () => { stopSpeaking(); hush(); resume(); };
    if (!speakText(answer.content, { onEnd: resume })) resume();
    // Có máy không báo đã đọc xong: nghe lại sau một lúc.
    else setTimeout(function check() { if (ears === session && session.paused) isSpeaking() ? setTimeout(check, 1000) : resume(); }, 2000);
  } catch (error) {
    if (ears !== session) return;
    say(t(errorKey(error)), 4000);
    resume();
  }
}
export function startListening() {
  if (!Recognition || !chatOn() || !getUser()) return;
  stopListening();
  stopSpeaking();
  ears = { rec: null, paused: false, followUntil: 0, timer: 0, fails: 0 };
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
  const on = chatOn(), signed = Boolean(getUser());
  const voice = on && signed && Recognition;
  const el = openSheet(t('sen.menu.talk'), html`<div class="sen-stage" aria-hidden="true"></div>
    ${!on && html`<p class="sen-soon">${t('sen.soon')}</p>`}
    ${voice && html`<p class="sen-state" role="status"></p><button type="button" class="sen-bigmic" data-mic aria-pressed="false" aria-label="${t('sen.press')}">🎤</button><p class="sen-hint">${t('sen.press')}</p>`}
    ${chatBox()}
    ${voice && html`<button type="button" class="btn btn-quiet btn-block" data-always>${t('sen.always')}</button><p class="muted small">${t('sen.alwaysNote')}</p>`}`, 'is-buddy is-talk');
  let state = 'idle', rec = null, spoken = false;
  live(el.querySelector('.sen-stage'), () => (state === 'listening' || state === 'thinking' ? 'think' : isSpeaking() ? 'talk' : state));
  setTimeout(() => { if (state === 'wave') state = 'idle'; }, 2500);
  state = 'wave';

  const form = el.querySelector('.sen-form');
  mountChat(el, {
    onState: (s) => { state = s; },
    onReply: (bubble) => {
      if (!spoken) return; // hỏi bằng giọng thì đọc luôn câu trả lời
      spoken = false;
      const button = bubble.querySelector('[data-speak]');
      if (button) speak(button, bubble.querySelector('[data-said]').textContent);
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
    rec = recognizer(false);
    got = false;
    rec.onresult = (e) => { const text = e.results[0][0].transcript.trim(); if (!text || !form.isConnected) return; got = true; form.elements.q.value = text.slice(0, 500); spoken = true; form.requestSubmit(); };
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
