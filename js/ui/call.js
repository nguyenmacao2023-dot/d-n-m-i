// Màn hình gọi thoại và kết nối giữa hai máy. Tiếng nói đi thẳng từ máy này sang máy kia (WebRTC, luôn mã hóa), không đi qua và không được lưu ở máy chủ của chợ.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { ICE_SERVERS } from '../core/config.js';
import { icon } from './icons.js';
import { avatar } from './components.js';
import { toast } from './overlay.js';
import { clock } from './chat-tools.js';
import { getUser, onSessionChange, beforeSignOut } from '../services/session.js';
import { onPing, isLive } from '../services/realtime.js';
import { closePush } from '../services/push.js';
import { callSetting, startCall, incomingCall, callState, answerCall, endCall, whoIs, wasMissed } from '../services/calls.js';

const RING = 45; // giây chờ người kia nghe; database tự đóng sau 50 giây
const CONNECT = 20; // giây chờ hai máy nối được với nhau sau khi đã nghe
const RECONNECT = 15; // giây chờ nối lại khi rớt giữa chừng
const UNHEARD = 15; // đang đổ chuông mà không hỏi được máy chủ quá chừng này giây thì thôi reo; có mạng lại mà bên kia còn gọi thì reo tiếp

// Mỗi lúc một cuộc gọi. phase: asking xin micro; ringing đang chờ nghe; incoming có người gọi đến; connecting đang nối; live đang nói; over vừa xong.
let now = null;
let box = null;
let mini = null;

/* ---- Chuông: tạo bằng âm thanh của trình duyệt, không cần tệp. Trình duyệt chỉ cho phát sau khi người dùng đã chạm vào trang. ---- */
let sound = null;
let ringing = 0;
function unlock() { try { sound ??= new AudioContext(); if (sound.state === 'suspended') sound.resume().catch(() => {}); } catch { /* máy không hỗ trợ */ } }
function beep(notes) {
  if (sound?.state !== 'running') return;
  for (const [hz, at, length] of notes) {
    const tone = sound.createOscillator();
    const gain = sound.createGain();
    const from = sound.currentTime + at;
    tone.frequency.value = hz;
    gain.gain.setValueAtTime(0, from);
    gain.gain.linearRampToValueAtTime(0.16, from + 0.02);
    gain.gain.setValueAtTime(0.16, from + length - 0.04);
    gain.gain.linearRampToValueAtTime(0, from + length);
    tone.connect(gain).connect(sound.destination);
    tone.start(from);
    tone.stop(from + length);
  }
}
function ring(incoming) {
  hush();
  const chime = () => { beep([[660, 0, 0.22], [880, 0.24, 0.22], [660, 0.6, 0.22], [880, 0.84, 0.22]]); if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.([350, 150, 350]); };
  // Mở nhiều tab thì mỗi nhịp chỉ một tab kêu: tab nào phát được tiếng và lấy được khóa trước. Tab đó đóng thì tab khác kêu tiếp.
  const once = () => {
    if (!incoming) beep([[440, 0, 1]]);
    else if (!navigator.locks) chime();
    else if (sound?.state === 'running') navigator.locks.request('ctm17-chuong', { ifAvailable: true }, (lock) => { if (!lock || !ringing) return undefined; chime(); return new Promise((done) => { setTimeout(done, 2000); }); }).catch(() => {});
  };
  ringing = setInterval(once, incoming ? 2400 : 3600);
  once();
}
function hush() { clearInterval(ringing); ringing = 0; if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(0); }

/* ---- Giao diện ---- */
const LABEL = { asking: 'call.asking', ringing: 'call.ringing', incoming: 'call.incoming', connecting: 'call.connecting' };
const status = (c) => (c.phase === 'over' ? c.note : c.phase === 'live' ? (c.lostAt ? t('call.reconnecting') : clock((Date.now() - c.since) / 1000)) : t(LABEL[c.phase]));
const round = (name, label, text, cls = '', attrs = '') => html`<div class="call-key"><button type="button" class="${cls}" data-call="${name}" aria-label="${label}" ${attrs}>${icon(text)}</button><span aria-hidden="true">${label}</span></div>`;
function draw() {
  if (!box) {
    box = document.createElement('dialog');
    box.className = 'call';
    box.setAttribute('aria-labelledby', 'callName');
    box.addEventListener('cancel', (e) => { e.preventDefault(); if (now && now.phase !== 'incoming') shrink(); }); // phím Esc không được làm mất cuộc gọi
    box.addEventListener('close', () => { if (now && !now.isSmall) draw(); }); // trình duyệt vẫn đóng khi bấm Esc nhiều lần: mở lại để còn nghe hoặc từ chối được
    box.addEventListener('click', onClick);
    mini = document.createElement('button');
    mini.type = 'button';
    mini.className = 'call-mini';
    mini.hidden = true;
    mini.addEventListener('click', () => { if (now) { now.isSmall = false; draw(); } });
    document.body.append(box, mini);
  }
  if (!now) { if (box.open) box.close(); box.innerHTML = ''; mini.hidden = true; return; }
  const c = now;
  const keys = c.phase === 'over' ? '' : c.phase === 'incoming'
    ? html`${round('decline', t('call.decline'), 'phone', 'is-end')}${round('accept', t('call.accept'), 'phone', 'is-accept', c.isBusy ? html`disabled` : '')}`
    : html`${c.noMic ? round('mic', t('call.micRetry'), 'mic-off', 'is-on') : round('mute', t(c.muted ? 'call.unmute' : 'call.mute'), c.muted ? 'mic-off' : 'mic', c.muted ? 'is-on' : '', html`aria-pressed="${String(Boolean(c.muted))}"`)}${round('end', t('call.end'), 'phone', 'is-end')}${round('shrink', t('call.shrink'), 'chevron-down')}`;
  const focus = box.contains(document.activeElement) && document.activeElement.dataset?.call;
  box.dataset.phase = c.phase;
  box.innerHTML = String(html`<div class="call-inner"><div class="call-who">${avatar(c.name, 'is-large', c.photo)}<h2 id="callName">${c.name}</h2><p data-status role="status">${status(c)}</p>
    ${c.phase === 'live' && c.isSilent && html`<button type="button" class="btn btn-small btn-quiet" data-call="listen">${t('call.listen')}</button>`}
    ${c.noMic && c.phase !== 'over' && html`<p role="alert">${t('call.micLost')}</p>`}
    ${['ringing', 'connecting', 'live'].includes(c.phase) && html`<p class="call-tip">${t('call.keepOpen')}</p>`}</div><div class="call-keys">${keys}</div></div>`);
  mini.hidden = !c.isSmall;
  if (c.isSmall) { if (box.open) box.close(); tick(); } else if (!box.open) box.showModal(); // nằm trên bảng đang mở chứ không đóng bảng đó: người dùng có thể đang viết dở hoặc đang xem mã khôi phục
  if (focus) box.querySelector(`[data-call="${focus}"]`)?.focus();
}
/* Đồng hồ: chỉ thay chữ, không vẽ lại nút đang bấm. */
function tick() {
  const el = box?.querySelector('[data-status]');
  if (!now || !el) return;
  const text = status(now);
  if (el.textContent !== text) { el.setAttribute('role', now.phase === 'live' && !now.lostAt ? 'timer' : 'status'); el.textContent = text; }
  if (now.isSmall) mini.innerHTML = String(html`${icon('phone')}<span>${now.name}</span><b>${text}</b>`);
}
function shrink() { now.isSmall = true; draw(); }
function onClick(e) {
  const c = now;
  const key = e.target.closest('[data-call]')?.dataset.call;
  if (!c || !key) return;
  if (key === 'accept') accept(c);
  if (key === 'decline' || key === 'end') hangUp(c);
  if (key === 'shrink') shrink();
  if (key === 'listen') c.audio.play().then(() => { c.isSilent = false; draw(); }, () => {});
  if (key === 'mic') renewMic(c);
  if (key === 'mute') { c.muted = !c.muted; c.stream?.getAudioTracks().forEach((track) => { track.enabled = !c.muted; }); draw(); }
}
const move = (c, phase) => { if (c === now) { c.phase = phase; draw(); } };

/* ---- Kết nối ---- */
async function openMic() {
  try { return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (error) {
    throw new Error(t({ NotAllowedError: 'chat.micDenied', SecurityError: 'chat.micDenied', NotFoundError: 'chat.micNone' }[error.name] ?? 'call.micBusy'));
  }
}
/** Micro dừng giữa cuộc gọi (rút tai nghe, thu lại quyền, ứng dụng khác chiếm): mở lại, không được thì nói rõ và để nút thử lại. Tự gọi track.stop() thì không có sự kiện này. */
const watchMic = (c) => c.stream.getAudioTracks().forEach((track) => track.addEventListener('ended', () => renewMic(c)));
async function renewMic(c) {
  if (c !== now || c.phase === 'over' || c.isRenewing) return;
  c.isRenewing = true;
  try {
    const stream = await openMic();
    const isOver = () => c !== now || c.phase === 'over';
    if (isOver()) { stream.getTracks().forEach((track) => track.stop()); return; }
    c.stream.getTracks().forEach((track) => track.stop());
    c.stream = stream;
    watchMic(c);
    const [track] = stream.getAudioTracks();
    track.enabled = !c.muted;
    await c.pc?.getSenders()[0]?.replaceTrack(track);
    c.noMic = false;
  } catch (error) { if (c === now && c.phase !== 'over') { c.noMic = true; toast(error.message, 'error'); } } finally { c.isRenewing = false; if (c === now) draw(); }
}
function connect(c) {
  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  c.pc = pc;
  c.audio = new Audio();
  c.audio.autoplay = true;
  pc.ontrack = ({ track, streams }) => {
    c.audio.srcObject = streams[0] ?? new MediaStream([track]);
    c.audio.play().catch((error) => { if (error.name === 'NotAllowedError' && c === now) { c.isSilent = true; draw(); } });
  };
  pc.onconnectionstatechange = () => {
    if (c !== now) return;
    if (pc.connectionState === 'connected') { c.lostAt = 0; if (!c.since) { c.since = Date.now(); keepAwake(); } move(c, 'live'); }
    if (['disconnected', 'failed'].includes(pc.connectionState) && c.since && !c.lostAt) { c.lostAt = Date.now(); tick(); }
    if (pc.connectionState === 'failed' && !c.since) fail(c);
  };
  // Đường báo riêng giữa hai máy: bên kia gác máy thì biết ngay, không phải chờ máy chủ.
  const line = pc.createDataChannel('ctm', { negotiated: true, id: 0 });
  line.onmessage = ({ data }) => { if (data === 'bye') { finish(c, t('call.over')); endCall(c.id).catch(() => {}); } }; // bên kia có thể vừa đăng xuất nên không tự báo máy chủ được
  c.line = line;
  return pc;
}
/** Chờ tìm đủ đường kết nối rồi gửi một lần, tối đa 2,5 giây. */
const gathered = (pc) => new Promise((done) => {
  if (pc.iceGatheringState === 'complete') { done(); return; }
  pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') done(); });
  setTimeout(done, 2500);
});
async function describe(pc, description) { await pc.setLocalDescription(description); await gathered(pc); return pc.localDescription.sdp; }

/** Gọi cho người trong một cuộc trò chuyện. */
export async function placeCall(conversationId) {
  if (now && now.phase !== 'over') { now.isSmall = false; draw(); return; }
  unlock();
  const c = begin({ id: crypto.randomUUID(), conversationId, isOut: true, phase: 'asking', name: '…', photo: null });
  whoIs(conversationId).then((who) => { Object.assign(c, who); if (c === now) draw(); }, () => {});
  try {
    c.stream = await openMic();
    if (c !== now) { release(c); return; }
    watchMic(c);
    const pc = connect(c);
    c.stream.getTracks().forEach((track) => pc.addTrack(track, c.stream));
    const offer = await describe(pc, await pc.createOffer());
    if (c !== now) return;
    c.isSent = true;
    const result = await startCall(c.id, conversationId, offer);
    if (c !== now) { endCall(c.id).catch(() => {}); return; } // đã bấm hủy trong lúc gửi
    if (result === 'busy') { finish(c, t('call.busy')); return; }
    if (result === 'ended') { finish(c, t('call.over')); return; }
    c.ringAt = Date.now();
    move(c, 'ringing');
    ring(false);
  } catch (error) {
    if (c !== now) return;
    finish(c, error.message);
    if (c.isSent && error.code === 'network') endCall(c.id).catch(() => {}); // lệnh gọi có thể đã tới nơi dù máy này báo mất mạng
    if (error.code === 'CB007') lookForCall(); // có thể người kia đang gọi mình
  }
}

async function accept(c) {
  if (c.phase !== 'incoming' || c.isBusy) return;
  c.isBusy = true;
  unlock();
  hush();
  draw();
  try {
    c.stream = await openMic();
    if (c !== now) { release(c); return; }
    watchMic(c);
    move(c, 'connecting');
    c.joinAt = Date.now();
    const pc = connect(c);
    await pc.setRemoteDescription({ type: 'offer', sdp: c.offer });
    c.stream.getTracks().forEach((track) => pc.addTrack(track, c.stream));
    const answer = await describe(pc, await pc.createAnswer());
    if (c !== now) return;
    if (!await answerCall(c.id, answer)) finish(c, t('call.over'));
    else if (c !== now) endCall(c.id).catch(() => {}); // vừa bấm gác máy trong lúc gửi
  } catch (error) {
    if (c !== now) return;
    c.isBusy = false;
    if (c.phase === 'incoming') { toast(error.message, 'error'); ring(true); draw(); return; } // chưa có micro: còn đang reo thì cho thử lại
    finish(c, error.message);
    endCall(c.id).catch(() => {});
  }
}

/* ---- Theo dõi ---- */
let looking = false;
let lookAgain = false; // có tín hiệu tới trong lúc đang hỏi: câu trả lời sắp về có thể đã cũ
async function lookForCall() {
  if (looking) { lookAgain = true; return; }
  if ((now && now.phase !== 'over') || !getUser()) return;
  looking = true;
  lookAgain = false;
  try {
    const found = await incomingCall();
    if (!found || (now && now.phase !== 'over')) return;
    const who = await whoIs(found.conversationId).catch(() => ({ name: t('member'), photo: null }));
    if (now && now.phase !== 'over') return;
    begin({ ...found, ...who, isOut: false, phase: 'incoming', ringAt: Date.now() });
    ring(true);
  } catch { /* mất mạng: lần nối lại sau sẽ hỏi lại */ } finally { looking = false; if (lookAgain) lookForCall(); }
}
/** Hỏi database. Dùng khi có tín hiệu báo tới, và định kỳ để không phụ thuộc vào tín hiệu đó. */
async function check(c) {
  if (c !== now || c.isChecking || !c.ringAt) return;
  c.isChecking = true;
  const askedAt = Date.now();
  try {
    const { status: state, answer } = await callState(c.id).catch((error) => { c.cutAt ||= askedAt; throw error; });
    if (c !== now) return;
    c.cutAt = 0;
    if (state === 'ended') {
      if (c.phase === 'incoming') { const { name } = c; clear(c); if (await wasMissed(c.id)) toast(t('call.missedFrom', { name })); } else finish(c, t(c.phase === 'ringing' ? 'call.noAnswer' : 'call.over'));
    } else if (state === 'active' && c.phase === 'incoming' && !c.isBusy) { clear(c); toast(t('call.elsewhere')); } else if (state === 'active' && c.isOut && answer && !c.hasAnswer) {
      c.hasAnswer = true;
      hush();
      c.joinAt = Date.now();
      if (c.phase === 'ringing') move(c, 'connecting');
      await c.pc.setRemoteDescription({ type: 'answer', sdp: answer });
    }
  } catch { /* mất mạng thì hỏi lại lần sau; không nối được máy thì hết giờ chờ sẽ báo */ } finally { c.isChecking = false; }
}
function watch(c) {
  if (c !== now) return;
  c.beats += 1;
  tick();
  const waited = (since) => (Date.now() - since) / 1000;
  if (c.phase === 'ringing' && waited(c.ringAt) > RING) { finish(c, t('call.noAnswer')); endCall(c.id).catch(() => {}); return; }
  if ((c.phase === 'ringing' || (c.phase === 'incoming' && !c.isBusy)) && c.cutAt && waited(c.cutAt) > UNHEARD) { finish(c, t('call.lost')); if (c.isOut) endCall(c.id).catch(() => {}); return; } // cuộc gọi đến thì không báo từ chối: có mạng lại có thể nghe tiếp
  if (c.phase === 'incoming' && !c.isBusy && waited(c.ringAt) > RING + 10) { const { name } = c; clear(c); toast(t('call.missedFrom', { name })); return; } // mất mạng nên không biết bên kia đã thôi gọi
  if (c.phase === 'connecting' && c.joinAt && waited(c.joinAt) > CONNECT) { fail(c); return; }
  if (c.lostAt && waited(c.lostAt) > RECONNECT) { finish(c, t('call.lost')); endCall(c.id).catch(() => {}); return; }
  if (c.beats % (c.phase === 'live' ? 20 : 3) === 0) check(c);
}
function fail(c) { finish(c, t('call.cannotConnect')); endCall(c.id).catch(() => {}); }

/* ---- Bắt đầu và dọn dẹp ---- */
function begin(call) {
  if (now) clear(now);
  now = { beats: 0, owner: getUser()?.id, ...call };
  const c = now;
  c.timer = setInterval(watch, 1000, c);
  draw();
  return c;
}
function release(c) {
  clearInterval(c.timer);
  c.stream?.getTracks().forEach((track) => track.stop());
  if (c.audio) c.audio.srcObject = null;
  c.pc?.close();
  c.awake?.release().catch(() => {});
}
function clear(c) { release(c); if (c === now) { hush(); now = null; draw(); closePush(`chat-${c.conversationId}`); } }
/** Báo lý do trong chốc lát rồi tự đóng. */
function finish(c, note) {
  if (c !== now || c.phase === 'over') return;
  release(c);
  hush();
  if (c.isSmall) { clear(c); toast(note); return; }
  Object.assign(c, { phase: 'over', note });
  draw();
  setTimeout(() => { if (c === now) clear(c); }, 2800);
}
function hangUp(c, canReport = true) {
  c.stream?.getTracks().forEach((track) => track.stop());
  try { if (c.line?.readyState === 'open') c.line.send('bye'); } catch { /* bên kia vẫn biết qua máy chủ */ }
  const told = canReport && (!c.isOut || c.isSent) ? endCall(c.id).catch(() => {}) : null;
  if (c.line?.readyState === 'open') { hush(); setTimeout(() => clear(c), 120); } else clear(c); // cho lời báo kịp đi
  return told;
}
/** Màn hình tắt thì điện thoại có thể ngắt micro, nên giữ sáng trong lúc nói. */
async function keepAwake() { const c = now; try { const lock = await navigator.wakeLock?.request('screen'); if (c === now && lock) c.awake = lock; else lock?.release(); } catch { /* máy không cho, hoặc đang tiết kiệm pin */ } }

let started = false;
export function initCalls() {
  // Dọn dẹp phải luôn có, kể cả khi chưa hỏi được database: người dùng vẫn có thể gọi đi trước đó.
  document.addEventListener('pointerdown', unlock, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && now?.phase === 'live') keepAwake(); });
  window.addEventListener('pagehide', () => { const c = now; if (c && !['incoming', 'over'].includes(c.phase) && (!c.isOut || c.isSent)) hangUp(c); });
  // Sắp đăng xuất: báo khi phiên còn dùng được, nếu không bên kia còn reo tới lúc máy chủ tự đóng. Cuộc gọi đến thì để yên, máy khác của người này vẫn nghe được.
  beforeSignOut(() => (now && !['incoming', 'over'].includes(now.phase) ? hangUp(now) : null));
  onSessionChange((user) => { if (now && now.owner !== user?.id) hangUp(now, false); if (user) start(); });
  // null: chưa đăng nhập, mất mạng, hoặc database chưa có phần này. Mất mạng thì thử lại khi có tín hiệu.
  const start = () => { if (!started) callSetting().then((on) => { if (on !== null) listen(); }); };
  onPing(({ event, callId }) => {
    if (event !== 'call' && event !== 'sync') return;
    if (!started) { start(); return; }
    if (now && now.phase !== 'over') { if (event === 'sync' || callId === now.id) check(now); } else lookForCall();
  });
  window.addEventListener('online', start);
  start();
}
function listen() {
  if (started) return;
  started = true;
  setInterval(() => { if (!isLive() && document.visibilityState === 'visible') lookForCall(); }, 10000); // kênh báo tức thì không nối được thì tự hỏi
  lookForCall();
}
