// Trợ lý "Sen": chú mèo nhỏ nổi trên màn hình. Kéo đi đâu cũng được (nhớ chỗ), bấm vào hiện 4 lựa chọn: Hỗ trợ, Nói chuyện, Chơi, Cho nghỉ.
// Không che chỗ đang làm: nép sang bên khi gõ chữ hoặc khi đang đứng đè lên chữ, nút, ảnh; không đè nút Đăng và thanh dưới; ẩn ở trang có thanh hành động, ô soạn tin, bản đồ.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { readStore, writeStore } from '../core/storage.js';
import { openSheet } from './overlay.js';
import { stopSpeaking, isSpeaking } from './speak.js';
import { live } from './cat.js';
import { play } from './sound.js';

const TYPING = 'input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]), textarea, select';
const SLEEP_AFTER = 45000;
let wrap, pet, bubble, menu, shade, mic;
let mood = null, moodUntil = 0, touched = 0, sayTimer, stateMood = null;
let resting = false, dragging = false;

/** Cho mèo làm một cử chỉ trong `ms` mili giây. */
export function act(name, ms = 2000) { mood = name; moodUntil = performance.now() + ms; touched = performance.now(); }
/** Cử chỉ giữ nguyên tới khi đổi (đang nghe, đang nghĩ); null để trở lại bình thường. */
export function hold(name) { stateMood = name; touched = performance.now(); }
function pose() {
  const now = performance.now();
  if (dragging) return 'carry';
  if (resting) return 'sleep';
  if (stateMood) return stateMood;
  if (mood && now < moodUntil) return mood;
  if (isSpeaking()) return 'talk';
  return now - touched > SLEEP_AFTER ? 'sleep' : 'idle';
}

/* ----- chỗ ngồi ----- */
const onLeft = () => pet.getBoundingClientRect().left + pet.offsetWidth / 2 < innerWidth / 2;
function lowest(left) {
  // Mép dưới thấp nhất: trên thanh điều hướng, và trên nút Đăng nếu ngồi bên phải.
  const nav = document.querySelector('.bottom-nav');
  const post = !left && document.querySelector('.has-fab .nav-post > span');
  const top = [nav, post].filter(Boolean).filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect().top);
  return top.length ? innerHeight - Math.min(...top) + 6 : 10;
}
function place() {
  const at = readStore('senSpot', null);
  Object.assign(pet.style, { left: '', right: '', bottom: '', top: '' });
  pet.classList.toggle('is-left', Boolean(at?.left));
  if (!at) return;
  pet.style[at.left ? 'left' : 'right'] = 'max(6px, var(--safe-x))'; // tránh vùng tai thỏ khi xoay ngang
  if (at.left) pet.style.right = 'auto';
  pet.style.bottom = `${Math.min(Math.max(at.bottom, lowest(at.left)), Math.max(lowest(at.left), innerHeight - 160))}px`;
}

/* ----- không che chữ và nút ----- */
// Chỗ mèo đứng mà bên dưới có chữ, nút hay ảnh thì mèo nép nửa người ra mép màn hình (is-aside); cuộn tới chỗ trống thì ra lại.
const BUSY = 'a, button, input, select, textarea, summary, label, [role=button], [role=switch], img, svg, video, canvas';
const PRESS = 'a, button, input, select, textarea, summary, [role=button], [role=switch]';
const covered = (el) => Boolean(el.closest(BUSY)) || [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
/** Chỗ `r` có đè lên nút, liên kết (so khung, nút nhỏ cũng không sót) hoặc chữ, ảnh (dò 9 điểm) của trang không. */
function busyAt(r) {
  for (const e of document.querySelectorAll(`#main :is(${PRESS})`)) {
    const b = e.getBoundingClientRect();
    if (b.width && b.left < r.right - 2 && b.right > r.left + 2 && b.top < r.bottom - 2 && b.bottom > r.top + 2 && e.checkVisibility?.({ visibilityProperty: true }) !== false) return true;
  }
  for (const x of [r.left + 8, r.left + r.width / 2, r.right - 8]) for (const y of [r.top + 8, r.top + r.height / 2, r.bottom - 8]) {
    const under = document.elementsFromPoint(x, y).find((e) => !wrap.contains(e));
    if (under && covered(under)) return true;
  }
  return false;
}
function dodge() {
  if (!pet.getClientRects().length || dragging || wrap.classList.contains('is-stroll')) return;
  // Đo chỗ mèo đứng khi ra hẳn ngoài: tạm bỏ nép, tắt chuyển động để số đo không dính vị trí đang trượt.
  const was = wrap.classList.contains('is-aside');
  pet.style.transition = 'none';
  wrap.classList.remove('is-aside');
  const busy = resting || wrap.classList.contains('is-tucked') ? was : busyAt(pet.getBoundingClientRect());
  wrap.classList.toggle('is-aside', busy);
  pet.getBoundingClientRect(); // chốt vị trí trước khi bật lại chuyển động
  pet.style.transition = '';
  if (busy !== was && !bubble.hidden) besides(bubble);
}
let dodgeTimer;
const dodgeSoon = () => { clearTimeout(dodgeTimer); dodgeTimer = setTimeout(dodge, 160); };

/* ----- lời nói ----- */
function besides(el) {
  // Đặt bong bóng cạnh mèo, lật xuống dưới nếu mèo đang ở cao.
  const r = pet.getBoundingClientRect();
  Object.assign(el.style, { left: '', right: '', top: '', bottom: '' });
  el.style[onLeft() ? 'left' : 'right'] = '10px';
  if (r.top > innerHeight * 0.4) el.style.bottom = `${innerHeight - r.top + 6}px`;
  else el.style.top = `${r.bottom + 6}px`;
}
/** Bong bóng cạnh mèo; `ms` = 0 là giữ tới khi gọi hush(). */
export function say(content, ms = 3500) {
  clearTimeout(sayTimer);
  bubble.innerHTML = String(html`${content}`);
  bubble.hidden = false;
  besides(bubble);
  if (ms) sayTimer = setTimeout(hush, ms);
  return bubble;
}
export function hush() { clearTimeout(sayTimer); bubble.hidden = true; }

/** Chấm micro đỏ trên mèo khi đang nghe liên tục; bấm vào để tắt. */
export function showMic(onStop) {
  mic.hidden = !onStop;
  mic.onclick = onStop || null;
}

/* ----- bốn lựa chọn ----- */
function closeMenu(focus = false) {
  if (menu.hidden) return;
  menu.hidden = shade.hidden = true;
  pet.setAttribute('aria-expanded', 'false');
  if (focus) pet.focus();
}
function openMenu() {
  hush();
  act('wave', 1800);
  play('meow');
  menu.hidden = shade.hidden = false;
  pet.setAttribute('aria-expanded', 'true');
  besides(menu);
  menu.firstElementChild.focus({ preventScroll: true });
}

let last = ''; // việc vừa xem: bấm đi trang khác rồi mở lại vẫn thấy các bước
// Đang đứng ở trang nào thì Hỗ trợ mở sẵn việc của trang đó.
const HERE = [['#/dang-tin', 'post'], ['#/dang-nhanh', 'quick'], ['#/danh-muc/tim-tro', 'rent'], ['#/danh-muc/viec-lam', 'job'], ['#/tin/', 'chat'], ['#/xe-buyt', 'bus'], ['#/ban-do', 'map'], ['#/ty-gia', 'money'], ['#/giay-to', 'papers'], ['#/cau-noi', 'phrase'], ['#/macao-ve-dem', 'night']];
async function help() {
  last = HERE.find(([hash]) => location.hash.startsWith(hash))?.[1] ?? last;
  const { topicList, mountGuide } = await import('../pages/guide.js');
  const el = openSheet(t('buddy.title'), html`<div class="buddy-hello"><span class="sen-face" aria-hidden="true"></span><p>${t('buddy.hello')}</p></div>${topicList(last)}<a class="btn btn-quiet btn-block guide-more" href="#/tai-khoan/tro-giup">${t('guide.more')}</a>`, 'is-buddy');
  el.querySelectorAll('[data-topic]').forEach((d) => d.addEventListener('toggle', () => { if (d.open) last = d.dataset.topic; }));
  el.addEventListener('close', stopSpeaking);
  live(el.querySelector('.sen-face'), () => (isSpeaking() ? 'talk' : 'idle'));
  mountGuide(el);
}
function rest(on) {
  resting = on;
  writeStore('senRest', on);
  wrap.classList.toggle('is-resting', on);
  if (on) say(t('sen.restSay'), 2500);
  else { act('wave', 2200); play('meow'); say(t('sen.woke'), 2500); }
}
const CHOICES = [
  ['help', '❓', help],
  ['talk', '💬', () => import('./sen-talk.js').then((m) => m.openTalk())],
  ['play', '🎾', () => import('./sen-play.js').then((m) => m.openPlay())],
  ['rest', '💤', () => import('./sen-talk.js').then((m) => { m.stopListening(); rest(true); })],
];

/* ----- kéo bằng ngón tay ----- */
function draggable() {
  let start = null, moved = false;
  pet.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault(); // không cho trình duyệt bôi đen rồi kéo chữ, làm đứt cú kéo
    const r = pet.getBoundingClientRect();
    start = { x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top };
    moved = false;
    try { pet.setPointerCapture(e.pointerId); } catch { /* con trỏ đã nhả */ }
  });
  pet.addEventListener('pointermove', (e) => {
    if (!start || (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 8)) return;
    if (!moved) { moved = dragging = true; wrap.classList.add('is-carried'); play('squeak'); closeMenu(); if (resting) rest(false); say(t('sen.carried'), 0); }
    const x = Math.min(Math.max(e.clientX - start.dx, 0), innerWidth - pet.offsetWidth);
    const y = Math.min(Math.max(e.clientY - start.dy, 4), innerHeight - pet.offsetHeight);
    Object.assign(pet.style, { left: `${x}px`, top: `${y}px`, right: 'auto', bottom: 'auto' });
    besides(bubble);
  });
  const drop = () => {
    if (!start) return;
    start = null;
    if (!moved) return;
    dragging = false;
    hush();
    const r = pet.getBoundingClientRect();
    wrap.classList.remove('is-carried');
    writeStore('senSpot', { left: r.left + r.width / 2 < innerWidth / 2, bottom: innerHeight - r.bottom });
    place();
    act('walk', 1200);
    dodgeSoon();
  };
  pet.addEventListener('pointerup', drop);
  pet.addEventListener('pointercancel', drop);
  pet.addEventListener('click', (e) => {
    if (moved) { moved = false; e.preventDefault(); return; }
    if (resting) return rest(false);
    if (menu.hidden) openMenu(); else closeMenu();
  });
}

export function initBuddy() {
  document.body.insertAdjacentHTML('beforeend', String(html`<div class="sen">
    <button type="button" class="sen-pet" aria-label="${t('buddy.title')}" aria-haspopup="menu" aria-expanded="false"><span class="sen-art" aria-hidden="true"></span></button>
    <button type="button" class="sen-mic" aria-label="${t('sen.listenOff')}" hidden>🎤</button>
    <div class="sen-bubble" role="status" hidden></div>
    <div class="sen-shade" hidden></div>
    <div class="sen-menu" role="menu" aria-label="${t('buddy.title')}" hidden>${CHOICES.map(([id, emoji]) => html`<button type="button" role="menuitem" data-sen="${id}"><i aria-hidden="true">${emoji}</i>${t(`sen.menu.${id}`)}</button>`)}</div>
  </div>`));
  wrap = document.body.lastElementChild;
  [pet, mic, bubble, shade, menu] = wrap.children;
  touched = performance.now();
  resting = readStore('senRest', false) === true;
  wrap.classList.toggle('is-resting', resting);
  live(pet.firstElementChild, pose);
  draggable();
  place();

  // Nút "Sen dẫn từng bước" nằm trong bảng Hỗ trợ và trang #/tro-ly.
  document.addEventListener('click', (e) => {
    const id = e.target.closest?.('[data-tour]')?.dataset.tour;
    if (id) import('./sen-tour.js').then((m) => m.startTour(id)).catch(console.error);
  });
  shade.addEventListener('click', () => closeMenu(true));
  menu.addEventListener('click', (e) => {
    const id = e.target.closest('[data-sen]')?.dataset.sen;
    if (!id) return;
    closeMenu();
    Promise.resolve(CHOICES.find(([x]) => x === id)[2]()).catch(console.error);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(true); });
  const sheet = document.getElementById('sheet');
  sheet.addEventListener('close', stopSpeaking);
  window.addEventListener('hashchange', () => { closeMenu(); stopSpeaking(); wrap.classList.remove('is-tucked'); requestAnimationFrame(place); dodgeSoon(); });
  window.addEventListener('resize', () => { closeMenu(); place(); dodgeSoon(); });
  // Trang cuộn hoặc vẽ thêm nội dung: xem lại mèo có đang đè lên chữ, nút không.
  addEventListener('scroll', dodgeSoon, { passive: true, capture: true });
  new MutationObserver(dodgeSoon).observe(document.getElementById('main'), { childList: true, subtree: true });
  dodgeSoon();

  // Đang gõ chữ trên trang thì nép sang mép, xong lại ra.
  document.addEventListener('focusin', (e) => { if (e.target.matches(TYPING) && !e.target.closest('dialog')) { wrap.classList.add('is-tucked'); hush(); } });
  document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches(TYPING)) wrap.classList.remove('is-tucked'); }, 80));
  // Có người chạm máy thì mèo tỉnh.
  const awake = () => { touched = performance.now(); };
  ['pointerdown', 'keydown', 'scroll'].forEach((n) => addEventListener(n, awake, { passive: true, capture: true }));
  // Làm xong một việc (báo thành công) thì mèo mừng.
  const toast = document.getElementById('toast');
  new MutationObserver(() => { if (toast.classList.contains('show') && toast.dataset.kind === 'ok') act('jump', 1800); }).observe(toast, { attributes: true, attributeFilter: ['class'] });
  // Thỉnh thoảng lon ton một chút.
  setInterval(() => { if (!document.hidden && pose() === 'idle' && menu.hidden && !wrap.classList.contains('is-aside')) { wrap.classList.add('is-stroll'); mood = 'walk'; moodUntil = performance.now() + 2400; setTimeout(() => wrap.classList.remove('is-stroll'), 1200); } }, 30000);

  // Chào một lần mỗi lượt mở.
  if (!resting) {
    let greeted = false;
    try { greeted = sessionStorage.getItem('senHi') === '1'; sessionStorage.setItem('senHi', '1'); } catch { /* bộ nhớ bị chặn thì chào lại cũng được */ }
    if (!greeted) { act('wave', 3500); setTimeout(() => { if (menu.hidden && bubble.hidden && mic.hidden && !document.querySelector('dialog[open]')) { besides(bubble); say(t('sen.greet'), 2500); } }, 900); }
  }
}
