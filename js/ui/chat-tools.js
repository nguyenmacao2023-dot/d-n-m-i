// Công cụ của khung chat: nội dung tin (ảnh, video, tin thoại, vị trí), emoji, ghi âm, kiểm tra video, chọn vị trí.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { openSheet, closeSheet, toast } from './overlay.js';
import { chatPhoto } from './components.js';
import { findRef, splitLinks } from '../services/links.js';
import { linkCard } from './link-card.js';
import { getCategory } from '../data/categories.js';
import { VIDEO_TYPES } from '../services/chat.js';

export const VIDEO_MB = 20;
export const VIDEO_SECONDS = 60;
export const VOICE_SECONDS = 120;
export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* ---- Nội dung một tin ---- */
const video = (m) => (m.url ? html`<div class="bubble-video"><video src="${m.url}" controls preload="none" playsinline aria-label="${t('chat.video')}"></video><span class="media-time">${icon('video')}${clock(m.seconds)}</span></div>` : html`<p class="media-off">${t('chat.mediaFail')}</p>`);
const voice = (m) => (m.url ? html`<div class="voice" data-voice="${m.url}" data-seconds="${m.seconds}"><button type="button" class="voice-play" data-voice-play aria-label="${t('chat.playVoice', { time: clock(m.seconds) })}">${icon('m-play')}</button><progress max="100" value="0" aria-hidden="true"></progress><time>${clock(m.seconds)}</time></div>` : html`<p class="media-off">${t('chat.mediaFail')}</p>`);
const point = (p) => (Number.isFinite(p.lat) ? `${p.lat},${p.lng}` : [p.name, p.address].filter(Boolean).join(', '));
export const mapUrl = (p) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(point(p))}`;
const routeTo = (p) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(point(p))}`;
const place = (p) => html`<div class="bubble-place"><span class="place-pin">${icon('map-pin')}</span><span><b>${p.name}</b><small>${p.address || (Number.isFinite(p.lat) && `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`)}</small></span>
  <span class="place-go"><a href="${mapUrl(p)}" target="_blank" rel="noopener noreferrer">${icon('map-pin')}${t('chat.openMap')}</a><a href="${routeTo(p)}" target="_blank" rel="noopener noreferrer">${icon('navigation')}${t('contact.directions')}</a></span></div>`;
const lasted = (s) => (s < 60 ? t('call.lastedS', { s }) : t('call.lasted', { m: Math.floor(s / 60), s: s % 60 }));
const call = (m) => html`<div class="bubble-call ${!m.call.seconds && !m.isMine ? 'is-missed' : ''}">${icon('m-phone')}<span><b>${t(m.call.seconds ? 'call.voice' : m.isMine ? 'call.sentNoAnswer' : 'call.missed')}</b>${m.call.seconds > 0 && html`<small>${lasted(m.call.seconds)}</small>`}</span></div>`;
/* Link của chính web trong tin thì thành thẻ, phần chữ còn lại giữ nguyên. */
// Link về chính web (ví dụ trợ lý hỗ trợ chỉ tới một mục) thành nút mang tên của mục đó; địa chỉ dài không hiện ra.
const PAGE_NAMES = { '/xe-buyt': 'open.bus', '/ty-gia': 'rates.title', '/phap-luat': 'dc.law.title', '/co-quan': 'dc.offices.title', '/cua-hang': 'stores.title', '/dang-tin': 'nav.post', '/tuan-dau': 'td.title', '/ho-tro': 'support.title', '/': 'nav.home' };
const pageName = (hash) => {
  const path = hash.slice(1).split('?')[0].replace(/(.)\/$/, '$1');
  if (path.startsWith('/phap-luat/')) return t('dc.law.title');
  const category = path.startsWith('/danh-muc/') && getCategory(path.slice(10));
  return category ? category.name : t(Object.hasOwn(PAGE_NAMES, path) ? PAGE_NAMES[path] : 'chat.openPage');
};
// Nút nằm riêng một dòng, nên dấu chấm dính sau link không còn chỗ đứng.
const linked = (body) => splitLinks(body).map((part, i, all) => (all[i - 1]?.hash ? { text: part.text?.replace(/^[\s.,;:–—-]+/, ''), hash: part.hash } : part)).map((part) => (part.hash ? html`<a class="bubble-link" href="${part.hash}">${pageName(part.hash)}${icon('chevron-right')}</a>` : part.text));
// Câu có nhiều link mà một link là bài luật (trợ lý trả lời hai chuyện): giữ cả hai thành nút đúng chỗ, tách ra thẻ thì câu bị đứt.
const cardOf = (body) => { const ref = findRef(body); return ref?.kind === 'phap-luat' && splitLinks(body).filter((p) => p.hash).length > 1 ? null : ref; };
const words = (body) => { const ref = cardOf(body); return ref ? html`${ref.rest && html`<p>${linked(ref.rest)}</p>`}${linkCard(ref)}` : html`<p>${linked(body)}</p>`; };
export const messageBody = (m) => html`${m.call && call(m)}${typeof m.photo === 'string' && chatPhoto(m.photo)}${m.media && (m.media.kind === 'video' ? video(m.media) : voice(m.media))}${m.place && place(m.place)}${m.body && words(m.body)}`;

/** Nghe tin thoại trong một vùng. Mỗi lúc chỉ phát một tin. Trả về hàm dừng. */
export function mountVoice(root) {
  const audio = new Audio();
  let box = null;
  const paint = () => {
    if (!box) return;
    const total = Number(box.dataset.seconds) || 1;
    const on = !audio.paused && !audio.ended;
    const b = box.querySelector('[data-voice-play]');
    b.innerHTML = String(icon(on ? 'pause' : 'm-play'));
    b.setAttribute('aria-label', on ? t('chat.pauseVoice') : t('chat.playVoice', { time: clock(total) }));
    box.querySelector('progress').value = Math.min(100, (audio.currentTime / total) * 100);
    box.querySelector('time').textContent = clock(audio.currentTime > 0 && !audio.ended ? audio.currentTime : total);
  };
  ['play', 'pause', 'timeupdate'].forEach((name) => audio.addEventListener(name, paint));
  audio.addEventListener('ended', () => { audio.currentTime = 0; paint(); });
  root.addEventListener('click', (e) => {
    const next = e.target.closest('[data-voice-play]')?.closest('[data-voice]');
    if (!next) return;
    if (next === box && !audio.paused) { audio.pause(); return; }
    if (next !== box) { audio.pause(); audio.currentTime = 0; paint(); box = next; audio.src = next.dataset.voice; }
    audio.play().catch((error) => { if (error.name !== 'AbortError') toast(t('chat.voiceFail'), 'error'); });
  });
  // Máy không giải mã được video (ví dụ HEVC): nói rõ và cho mở bằng ứng dụng khác.
  root.addEventListener('error', (e) => {
    if (e.target instanceof HTMLVideoElement && e.target.getAttribute('src')) e.target.closest('.bubble-video')?.replaceChildren(document.createRange().createContextualFragment(String(html`<p class="media-off">${t('chat.videoFail')} <a href="${e.target.src}" target="_blank" rel="noopener">${t('chat.openFile')}</a></p>`)));
  }, true);
  return () => { audio.pause(); audio.removeAttribute('src'); };
}

/* ---- Emoji ---- */
const EMOJI = '😀 😁 😂 🤣 😊 😍 🥰 😘 😎 🤩 🥳 😉 🙂 🤔 😅 😇 😋 😴 😢 😭 😡 😱 🥺 😳 🙄 😷 👍 👎 👌 🙏 👏 💪 🤝 ✌️ 👋 🤞 ❤️ 🧡 💚 💙 💔 💯 🔥 ✨ 🎉 🎁 🌹 🌸 🍀 ⭐ ☀️ 🌧️ 🍜 🍲 🍚 🥖 ☕ 🧋 🍺 🎂 🏠 🏢 🛏️ 🔑 💼 🛒 📦 🚚 🚌 🚗 ✈️ 📍 📞 📱 💻 📷 💰 💵 🏷️ ⏰ 📅 ✅ ❌ ❓ ❗ 🇻🇳 🇲🇴'.split(' ');
export const emojiPanel = () => html`${EMOJI.map((e) => html`<button type="button" data-emoji="${e}">${e}</button>`)}`;

/* ---- Video ---- */
/** Kiểm tra trước khi gửi; trả về số giây, hoặc ném lỗi nói rõ lý do. */
export async function checkVideo(file) {
  if (!VIDEO_TYPES.includes(file.type)) throw new Error(t('chat.videoType'));
  if (file.size > VIDEO_MB * 1024 * 1024) throw new Error(t('chat.videoSize', { n: VIDEO_MB }));
  const el = document.createElement('video');
  const url = URL.createObjectURL(file);
  const once = (name) => new Promise((done, fail) => { el.addEventListener(name, done, { once: true }); el.addEventListener('error', fail, { once: true }); setTimeout(fail, 8000); });
  try {
    el.preload = 'metadata';
    el.muted = true;
    const loaded = once('loadedmetadata');
    el.src = url;
    await loaded;
    if (el.duration === Infinity) { const known = once('durationchange'); el.currentTime = 1e7; await known; } // tệp webm quay trên trình duyệt không ghi sẵn thời lượng
  } catch { throw new Error(t('chat.videoRead')); } finally { URL.revokeObjectURL(url); }
  if (!(el.duration > 0)) throw new Error(t('chat.videoRead'));
  if (el.duration > VIDEO_SECONDS + 0.9) throw new Error(t('chat.videoLong', { n: VIDEO_SECONDS }));
  return Math.min(VIDEO_SECONDS, Math.max(1, Math.round(el.duration)));
}

/* ---- Ghi âm ---- */
const AUDIO = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'];
/** Xin micro rồi ghi. onTick(giây); onDone({ blob, seconds }) khi dừng. Trả về { stop, cancel }. Không bao giờ ghi khi màn hình đã tắt hoặc chuyển ứng dụng. */
export async function record({ onTick, onDone }) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error(t('chat.micUnsupported'));
  const type = AUDIO.find((x) => MediaRecorder.isTypeSupported(x));
  if (!type) throw new Error(t('chat.micUnsupported'));
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (error) {
    throw new Error(t(error.name === 'NotAllowedError' || error.name === 'SecurityError' ? 'chat.micDenied' : error.name === 'NotFoundError' ? 'chat.micNone' : 'chat.micFailed'));
  }
  const free = () => stream.getTracks().forEach((track) => track.stop());
  const chunks = [];
  let rec;
  try { rec = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 32000 }); rec.start(1000); } catch { free(); throw new Error(t('chat.micFailed')); }
  const began = performance.now();
  const passed = () => (performance.now() - began) / 1000;
  let isCancelled = false;
  let length = 0;
  const stop = () => { if (rec.state === 'inactive') return; length = passed(); rec.stop(); };
  const onHide = () => { if (document.visibilityState === 'hidden') stop(); };
  const timer = setInterval(() => { if (passed() >= VOICE_SECONDS) stop(); else onTick(passed()); }, 250);
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  rec.onstop = () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onHide);
    free();
    if (!isCancelled) onDone({ blob: new Blob(chunks, { type: type.split(';')[0] }), seconds: Math.min(VOICE_SECONDS, Math.max(1, Math.round(length || passed()))) });
  };
  document.addEventListener('visibilitychange', onHide);
  return { stop, cancel() { isCancelled = true; if (rec.state !== 'inactive') rec.stop(); } };
}

/* ---- Vị trí. Không đọc định vị cho tới khi người dùng bấm, và không gửi gì cho tới khi bấm "Gửi vị trí này". ---- */
export function pickPlace(onSend) {
  const sheet = openSheet(t('chat.sendPlace'), html`<div class="place-pick" data-place>
    <button type="button" class="btn btn-quiet btn-block" data-here>${icon('locate-fixed')}${t('chat.placeHere')}</button>
    <label class="bus-to">${icon('search')}<input type="search" data-q placeholder="${t('chat.placeSearch')}" aria-label="${t('chat.placeSearch')}" autocomplete="off" maxlength="80"></label>
    <div data-found aria-live="polite"></div><div data-out aria-live="polite"></div></div>`);
  const box = sheet.querySelector('[data-place]');
  const [input, found, out] = ['[data-q]', '[data-found]', '[data-out]'].map((s) => box.querySelector(s));
  let search = null;
  // Tên nơi và trạm đã có sẵn trong ứng dụng; chỉ tải khi mở hộp này.
  Promise.all([import('../data/places.js'), import('../data/gov-places.js'), import('../services/bus.js').then((m) => m.loadBus().then((bus) => [m, bus]))]).then(([a, b, [m, bus]]) => {
    search = (q) => [...new Map([...a.findPlaces(q).slice(0, 4), ...b.officesNamed(q).filter((p) => p.lat).slice(0, 4), ...m.findBus(bus, q).stops.slice(0, 4).map((s) => ({ ...s, isStop: true }))].map((p) => [`${p.lat},${p.lng}`, p])).values()].slice(0, 9);
    if (box.isConnected && input.value) suggest();
  }, () => {});
  const note = (text) => { out.innerHTML = String(html`<p class="notice notice-warn">${icon('alert')}<span>${text}</span></p>`); };
  // Bước xác nhận: thấy đúng thứ sẽ gửi, sửa được tên và địa chỉ.
  function confirm(p) {
    found.innerHTML = '';
    out.innerHTML = String(html`<form class="place-form" data-send novalidate>
      ${Number.isFinite(p.lat) && html`<div class="vm-mapbox vm-pinbox" role="group" aria-label="${t('store.mapOf', { name: p.name })}"><div class="vm-map" data-map><p class="vm-wait">${p.lat}, ${p.lng}</p></div></div>`}
      <label class="field"><span>${t('chat.placeName')}</span><input name="name" maxlength="120" value="${p.name}"><em class="error" role="alert"></em></label>
      <label class="field"><span>${t('chat.placeAddress')}</span><input name="address" maxlength="200" value="${p.address ?? ''}"></label>
      ${p.near && html`<p class="muted small">${t('chat.placeNear', { n: p.near })}</p>`}
      <button class="btn btn-primary btn-block">${icon('send')}${t('chat.placeSend')}</button></form>`);
    // Vẽ bằng bản đồ của ứng dụng: chỉ tải các mảnh nền chung quanh, không gửi tọa độ cho ai. Ngoài Macao thì không có nền, để nguyên tọa độ.
    const canvas = out.querySelector('[data-map]');
    if (canvas) Promise.all([import('./map-view.js'), import('../services/bus.js')]).then(([{ createMap }, { inMacao }]) => inMacao(p) && createMap(canvas, { onPick() {}, onTiles() {}, onSpot() {} })).then((view) => {
      if (!view) return;
      canvas.querySelector('.vm-wait')?.remove();
      view.spot({ lat: p.lat, lng: p.lng }, true);
    }).catch((error) => console.warn(error));
    out.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = e.target.elements.name.value.trim();
      const address = e.target.elements.address.value.trim();
      if (!name) { e.target.querySelector('.error').textContent = t('chat.placeNameEmpty'); e.target.elements.name.focus(); return; }
      closeSheet();
      onSend({ name, ...(address && { address }), ...(Number.isFinite(p.lat) && { lat: p.lat, lng: p.lng }) });
    });
    out.scrollIntoView({ block: 'nearest' });
  }
  function suggest() {
    const q = input.value.trim();
    out.innerHTML = '';
    found.innerHTML = !q ? '' : String(html`<div class="dir-list">${(search?.(q) ?? []).map((p) => html`<button type="button" data-lat="${p.lat}" data-lng="${p.lng}" data-name="${p.name || p.zh}">${icon(p.isStop ? 'bus' : 'landmark')}<span><b>${p.name || p.zh}</b> <small lang="zh-Hant">${p.name && (p.names?.zh ?? p.zh)}</small></span></button>`)}
      <button type="button" data-text="${q}">${icon('map-pin')}<span>${t('chat.placeTyped', { q })}</span></button></div>`);
  }
  let timer;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(suggest, 150); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(timer); suggest(); } });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button[type=button]');
    if (!b) return;
    if (b.dataset.text) { confirm({ name: b.dataset.text }); return; }
    if (b.dataset.lat) { confirm({ name: b.dataset.name, lat: Number(b.dataset.lat), lng: Number(b.dataset.lng) }); return; }
    if (!('here' in b.dataset)) return;
    if (!navigator.geolocation) { note(t('chat.placeNoGeo')); return; }
    b.disabled = true;
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (!box.isConnected) return;
      b.disabled = false;
      confirm({ name: t('chat.placeMine'), lat: Number(coords.latitude.toFixed(5)), lng: Number(coords.longitude.toFixed(5)), near: Math.max(1, Math.round(coords.accuracy)) });
    }, (error) => { if (!box.isConnected) return; b.disabled = false; note(t(error.code === 1 ? 'chat.placeDenied' : 'chat.placeFailed')); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
  });
}
