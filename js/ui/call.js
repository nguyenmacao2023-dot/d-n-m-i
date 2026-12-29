// Màn hình gọi thoại và kết nối giữa hai máy. Tiếng nói đi thẳng từ máy này sang máy kia (WebRTC, luôn mã hóa), hoặc qua máy chủ trung chuyển khi hai mạng không cho nối thẳng; không đi qua và không được lưu ở máy chủ của chợ.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isApple } from '../core/device.js';
import { pathsOf, hasRelay, isReadyToSend, speakerRoutes } from '../core/call.js';
import { icon } from './icons.js';
import { avatar } from './components.js';
import { toast } from './overlay.js';
import { clock } from './chat-tools.js';
import { getUser, onSessionChange, beforeSignOut } from '../services/session.js';
import { onPing, isLive } from '../services/realtime.js';
import { closePush } from '../services/push.js';
import { callSetting, startCall, incomingCall, callState, answerCall, endCall, whoIs, wasMissed, iceServers } from '../services/calls.js';

const RING = 45; // giây chờ người kia nghe; database tự đóng sau 50 giây
const CONNECT = 20; // giây chờ hai máy nối được với nhau sau khi đã nghe
const STUCK = 10; // trình duyệt báo hết đường nối thì chỉ chờ tới đây: bên kia có thể nhận câu trả lời chậm mấy giây
const RECONNECT = 15; // giây chờ nối lại khi rớt giữa chừng
const UNHEARD = 15; // đang đổ chuông mà không hỏi được máy chủ quá chừng này giây thì thôi reo; có mạng lại mà bên kia còn gọi thì reo tiếp

const declined = new Set(); // cuộc gọi đến mà máy này đã từ chối hoặc gác máy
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
const status = (c) => (c.phase === 'over' ? c.note : c.phase === 'live' ? (c.lostAt ? t('call.reconnecting') : clock((Date.now() - c.since) / 1000).padStart(5, '0')) : t(c.phase === 'asking' && c.stream ? 'call.connecting' : LABEL[c.phase]));
const round = (name, label, text, cls = '', attrs = '') => html`<div class="call-key"><button type="button" class="${cls}" data-call="${name}" aria-label="${label}" ${attrs}>${icon(text)}</button><span aria-hidden="true">${label}</span></div>`;
/** Điện thoại luôn có nút này. Trình duyệt không cho đổi loa thì bấm vào nói rõ lý do; máy tính thì ẩn vì chọn loa ở hệ điều hành. */
const isPhone = matchMedia('(pointer: coarse)');
const speakerKey = (c) => (c.routes ? round('speaker', t('call.speaker'), 'm-spk', c.isLoud ? 'is-on' : '', html`aria-pressed="${String(Boolean(c.isLoud))}"`) : isPhone.matches && round('speaker', t('call.speaker'), 'm-spk', '', c.stream ? '' : html`disabled`));
function draw() {
  if (!box) {
    box = document.createElement('dialog');
    box.className = 'call';
    box.tabIndex = -1;
    box.autofocus = true; // mở ra không chọn sẵn nút nào
    box.setAttribute('aria-labelledby', 'callName');
    box.addEventListener('cancel', (e) => { e.preventDefault(); if (now?.phase === 'over') clear(now); else if (now && now.phase !== 'incoming') shrink(); }); // phím Esc không được làm mất cuộc gọi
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
  const keys = c.phase === 'over' ? (c.canRetry ? html`${round('close', t('action.close'), 'x')}${round('again', t('call.again'), 'm-phone', 'is-accept')}` : '') : c.phase === 'incoming'
    ? html`${round('decline', t('call.decline'), 'm-end', 'is-end')}${round('accept', t('call.accept'), 'm-phone', 'is-accept', c.isBusy ? html`disabled` : '')}`
    : html`${c.noMic ? round('mic', t('call.micRetry'), 'mic-off', 'is-on') : round('mute', t(c.muted ? 'call.unmute' : 'call.mute'), c.muted ? 'm-mic' : 'm-micoff', c.muted ? 'is-on' : '', html`aria-pressed="${String(Boolean(c.muted))}"`)}${speakerKey(c)}${round('end', t('call.end'), 'm-end', 'is-end')}`;
  const focus = box.contains(document.activeElement) && document.activeElement.dataset?.call;
  box.dataset.phase = c.phase;
  box.innerHTML = String(html`<div class="call-inner"><div class="call-top">${c.phase !== 'over' && html`<button type="button" data-call="shrink">${icon('chevron-down')}${t('call.shrink')}</button>`}${c.phase !== 'over' && html`<p>${t('call.keepOpen')}</p>`}</div>
    <div class="call-who"><span class="call-face">${avatar(c.name, 'is-large', c.photo)}</span><h2 id="callName">${c.name}</h2><p data-status role="status">${status(c)}</p><p class="call-kind">${t('call.voice')}</p>${c.phase === 'live' && html`<i class="call-wave" aria-hidden="true"></i>`}
    ${c.phase === 'live' && c.isSilent && html`<button type="button" class="btn btn-small btn-quiet" data-call="listen">${t('call.listen')}</button>`}
    ${c.noMic && c.phase !== 'over' && html`<p role="alert">${t('call.micLost')}</p>`}
    ${c.phase === 'over' && c.code && html`<p class="call-tip">${t('call.code', { code: c.code })}</p>`}</div><div class="call-keys">${keys}</div></div>`);
  mini.hidden = !c.isSmall;
  if (c.isSmall) { if (box.open) box.close(); tick(); } else if (!box.open) { box.showModal(); box.focus({ preventScroll: true }); } // nằm trên bảng đang mở chứ không đóng bảng đó: người dùng có thể đang viết dở hoặc đang xem mã khôi phục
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
  if (key === 'speaker') { if (c.routes) setLoud(c, !c.isLoud); else toast(t(isApple() ? 'call.speakerIphone' : 'call.speakerNone')); }
  if (key === 'close') clear(c);
  if (key === 'again') placeCall(c.conversationId);
  if (key === 'mute') { c.muted = !c.muted; c.stream?.getAudioTracks().forEach((track) => { track.enabled = !c.muted; }); draw(); }
}
const move = (c, phase) => { if (c === now) { c.phase = phase; draw(); } };

/* ---- Kết nối ---- */
async function openMic(deviceId) {
  try { return await navigator.mediaDevices.getUserMedia({ audio: { ...(deviceId && { deviceId: { exact: deviceId } }), echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (error) {
    throw new Error(t({ NotAllowedError: 'chat.micDenied', SecurityError: 'chat.micDenied', NotFoundError: 'chat.micNone' }[error.name] ?? 'call.micBusy'));
  }
}
/** Micro dừng giữa cuộc gọi (rút tai nghe, thu lại quyền, ứng dụng khác chiếm): mở lại, không được thì nói rõ và để nút thử lại. Tự gọi track.stop() thì không có sự kiện này. */
const watchMic = (c) => c.stream.getAudioTracks().forEach((track) => track.addEventListener('ended', () => renewMic(c)));
async function renewMic(c, route = '') {
  if (c !== now || c.phase === 'over' || c.isRenewing) return;
  c.isRenewing = true;
  const stop = () => c.stream.getTracks().forEach((track) => track.stop());
  try {
    // Mở đường mới trước rồi mới tắt đường cũ để không mất tiếng. Có máy chỉ mở được một micro mỗi lúc: tắt cái cũ rồi thử lại, vẫn không được thì về đường máy tự chọn.
    let used = route;
    const stream = await openMic(route).catch((error) => { if (!route) throw error; stop(); return openMic(route).catch(() => { used = ''; return openMic(); }); });
    const isOver = () => c !== now || c.phase === 'over';
    if (isOver()) { stream.getTracks().forEach((track) => track.stop()); return; }
    stop();
    c.route = used;
    if (c.routes) c.isLoud = used ? used === c.routes.loud : c.routes.isLoud;
    if (used !== route) toast(t('call.speakerFail'), 'error');
    c.stream = stream;
    watchMic(c);
    const [track] = stream.getAudioTracks();
    track.enabled = !c.muted;
    await c.pc?.getSenders()[0]?.replaceTrack(track);
    c.noMic = false;
  } catch (error) { if (c === now && c.phase !== 'over') { c.noMic = true; toast(error.message, 'error'); } } finally { c.isRenewing = false; if (c === now) draw(); }
}
/** Đổi giữa loa ngoài và loa trong hoặc tai nghe. */
const setLoud = (c, isLoud) => renewMic(c, isLoud ? c.routes.loud : c.routes.quiet);
/** Xem máy này đổi được loa không. Nối tai nghe giữa chừng thì chuyển sang tai nghe, rút ra thì về loa ngoài, như gọi điện thường. */
async function findSpeaker(c) {
  const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
  if (c !== now || c.phase === 'over') return;
  const before = c.routes;
  c.routes = speakerRoutes(devices);
  if (c.routes && before?.hasHeadset !== c.routes.hasHeadset) {
    if (c.route && c.routes.hasHeadset) { setLoud(c, false); return; } // đã tự chọn loa thì trình duyệt không tự chuyển
    c.isLoud = c.routes.isLoud;
  }
  draw();
}
function connect(c, servers) {
  const pc = new RTCPeerConnection({ iceServers: servers });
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
    if (pc.connectionState === 'failed' && !c.since) c.isStuck = true; // chưa dừng ngay: bên kia nối tới thì vẫn được
  };
  // Đường báo riêng giữa hai máy: bên kia gác máy thì biết ngay, không phải chờ máy chủ.
  const line = pc.createDataChannel('ctm', { negotiated: true, id: 0 });
  line.onmessage = ({ data }) => { if (data === 'bye') { finish(c, t('call.over')); endCall(c.id).catch(() => {}); } }; // bên kia có thể vừa đăng xuất nên không tự báo máy chủ được
  c.line = line;
  return pc;
}
/** Chờ tìm đường kết nối rồi gửi một lần; khi nào thì đủ: isReadyToSend. */
const gathered = (pc) => new Promise((done) => {
  const from = Date.now();
  const wantsRelay = hasRelay(pc.getConfiguration().iceServers ?? []);
  const look = () => {
    if (pc.signalingState !== 'closed' && !isReadyToSend({ isComplete: pc.iceGatheringState === 'complete', waited: Date.now() - from, paths: pathsOf(pc.localDescription?.sdp), wantsRelay })) return;
    clearInterval(timer);
    done();
  };
  const timer = setInterval(look, 100);
  pc.addEventListener('icegatheringstatechange', look);
  look();
});
async function describe(pc, description) { await pc.setLocalDescription(description); await gathered(pc); return pc.localDescription.sdp; }

/** Gọi cho người trong một cuộc trò chuyện. */
export async function placeCall(conversationId) {
  if (now && now.phase !== 'over') { now.isSmall = false; draw(); return; }
  unlock();
  const c = begin({ id: crypto.randomUUID(), conversationId, isOut: true, phase: 'asking', name: '…', photo: null });
  whoIs(conversationId).then((who) => { Object.assign(c, who); if (c === now) draw(); }, () => {});
  const ready = iceServers(); // xin cùng lúc với micro để không phải chờ hai lần
  try {
    c.stream = await openMic();
    if (c !== now) { release(c); return; }
    watchMic(c);
    findSpeaker(c);
    const servers = await ready;
    if (c !== now) return;
    const pc = connect(c, servers);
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
    c.joinAt = Date.now();
    move(c, 'connecting');
    findSpeaker(c);
    const servers = await iceServers();
    if (c !== now) return;
    const pc = connect(c, servers);
    await pc.setRemoteDescription({ type: 'offer', sdp: c.offer });
    c.stream.getTracks().forEach((track) => pc.addTrack(track, c.stream));
    const answer = await describe(pc, await pc.createAnswer());
    if (c !== now) return;
    if (!await answerCall(c.id, answer)) finish(c, t('call.over'));
    else if (c === now) c.joinAt = Date.now(); // tính giờ từ lúc bên kia nhận được câu trả lời
    else endCall(c.id).catch(() => {}); // vừa bấm gác máy trong lúc gửi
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
    if (declined.has(found.id)) { endCall(found.id).catch(() => {}); return; } // lời từ chối lúc mất mạng chưa tới máy chủ: gửi lại, không reo nữa
    const who = await whoIs(found.conversationId).catch(() => ({ name: t('member'), photo: null }));
    if (now && now.phase !== 'over') return;
    begin({ ...found, ...who, isOut: false, phase: 'incoming', ringAt: Date.now() });
    iceServers(); // xin sẵn trong lúc reo, bấm Nghe là nối ngay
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
      if (c.phase === 'incoming') { const { name } = c; clear(c); if (await wasMissed(c.id)) toast(t('call.missedFrom', { name })); } else if (c.phase === 'connecting' && (c.isStuck || Date.now() - c.joinAt > 5000)) fail(c); // bên kia bỏ cuộc trước vì chờ mãi không nối được: máy này cũng phải thấy lý do
      else finish(c, t(c.phase === 'ringing' ? 'call.noAnswer' : 'call.over'));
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
  if (c.phase === 'connecting' && c.joinAt && waited(c.joinAt) > (c.isStuck ? STUCK : CONNECT)) { fail(c); return; }
  if (c.lostAt && waited(c.lostAt) > RECONNECT) { c.canRetry = true; finish(c, t('call.lost')); endCall(c.id).catch(() => {}); return; }
  if (c.beats % (c.phase === 'live' ? 20 : 3) === 0) check(c);
}
function fail(c) {
  c.canRetry = true;
  c.code = [c.pc?.localDescription, c.pc?.remoteDescription].map((d) => pathsOf(d?.sdp).toUpperCase() || '0').join('-'); // để hỏi người dùng khi cần tìm nguyên nhân, không chứa địa chỉ nào
  finish(c, t('call.cannotConnect')); endCall(c.id).catch(() => {});
}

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
/** Báo lý do trong chốc lát rồi tự đóng. Có nút Gọi lại thì để lâu hơn cho kịp đọc. */
function finish(c, note) {
  if (c !== now || c.phase === 'over') return;
  release(c);
  hush();
  if (c.isSmall) { clear(c); toast(note); return; }
  Object.assign(c, { phase: 'over', note });
  draw();
  setTimeout(() => { if (c === now) clear(c); }, c.canRetry ? 30000 : 2800);
}
function hangUp(c, canReport = true) {
  c.stream?.getTracks().forEach((track) => track.stop());
  try { if (c.line?.readyState === 'open') c.line.send('bye'); } catch { /* bên kia vẫn biết qua máy chủ */ }
  if (canReport && !c.isOut) declined.add(c.id);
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
  navigator.mediaDevices?.addEventListener?.('devicechange', () => { if (now?.stream && now.phase !== 'over') findSpeaker(now); });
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
