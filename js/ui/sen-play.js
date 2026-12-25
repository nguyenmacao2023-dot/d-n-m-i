// Chơi với Sen: cho ăn, vuốt ve, ném cuộn len, đố vui tiếng Quảng. Chạy hẳn trên máy, không điểm thưởng, không xếp hạng.
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { PHRASES } from '../data/phrases.js';
import { openSheet } from './overlay.js';
import { speakText, canSpeak } from './speak.js';
import { live } from './cat.js';

let mood = 'idle', until = 0;
const act = (name, ms) => { mood = name; until = performance.now() + ms; };
const pose = () => (performance.now() < until ? mood : 'idle');

function sheet(title, body, back = true) {
  const el = openSheet(title, html`${body}${back && html`<button type="button" class="btn btn-quiet btn-block" data-back>${t('sen.play.other')}</button>`}`, 'is-buddy is-play');
  el.querySelector('[data-back]')?.addEventListener('click', openPlay);
  const cat = el.querySelector('.sen-actor, .sen-stage');
  if (cat) live(cat, pose);
  return el;
}
const room = (inner = '') => html`<div class="sen-room"><button type="button" class="sen-actor" aria-label="Sen"></button>${inner}</div><p class="sen-hint" role="status"></p>`;

function feed() {
  const el = sheet(t('sen.play.feed'), html`${room()}<div class="sen-plate"></div>`);
  const [cat, hint, plate] = ['.sen-actor', '.sen-hint', '.sen-plate'].map((s) => el.querySelector(s));
  let eaten = 0;
  const serve = () => {
    eaten = 0;
    hint.textContent = t('sen.play.feedHint');
    plate.innerHTML = String(html`${[1, 2, 3].map(() => html`<button type="button" class="sen-fish" aria-label="${t('sen.play.fish')}">🐟</button>`)}`);
  };
  const eat = (fish) => {
    fish.remove();
    eaten += 1;
    if (eaten < 3) { act('talk', 1300); hint.textContent = t('sen.play.yum'); return; }
    act('sleep', 60000);
    hint.textContent = t('sen.play.full');
    plate.innerHTML = String(html`<button type="button" class="btn btn-quiet" data-more>${t('sen.play.more')}</button>`);
    plate.firstElementChild.addEventListener('click', () => { act('wave', 1800); serve(); });
  };
  // Chạm là cho ăn luôn; kéo thì cá đi theo ngón tay, thả trúng mèo mới ăn.
  let drag = null;
  plate.addEventListener('pointerdown', (e) => {
    const fish = e.target.closest('.sen-fish');
    if (!fish) return;
    drag = { fish, x: e.clientX, y: e.clientY, moved: false };
    try { fish.setPointerCapture(e.pointerId); } catch { /* con trỏ đã nhả */ }
  });
  plate.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 8) drag.moved = true;
    if (drag.moved) drag.fish.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  const drop = (e) => {
    if (!drag) return;
    const { fish, moved } = drag;
    drag = null;
    const r = cat.getBoundingClientRect();
    if (!moved) return;
    fish.dataset.dragged = '1';
    if (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) eat(fish);
    else fish.style.transform = '';
  };
  plate.addEventListener('pointerup', drop);
  plate.addEventListener('pointercancel', drop);
  plate.addEventListener('click', (e) => {
    const fish = e.target.closest('.sen-fish');
    if (fish?.dataset.dragged) delete fish.dataset.dragged;
    else if (fish) eat(fish);
  });
  act('wave', 1800);
  serve();
}

function stroke() {
  const el = sheet(t('sen.play.pet'), room());
  const [cat, hint] = ['.sen-actor', '.sen-hint'].map((s) => el.querySelector(s));
  hint.textContent = t('sen.play.petHint');
  const purr = () => { act('purr', 1400); hint.textContent = t('sen.play.purr'); };
  cat.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'mouse') purr(); });
  cat.addEventListener('click', purr);
}

function yarn() {
  const el = sheet(t('sen.play.yarn'), room(html`<span class="sen-yarn" aria-hidden="true">🧶</span>`));
  const [box, cat, ball, hint] = ['.sen-room', '.sen-actor', '.sen-yarn', '.sen-hint'].map((s) => el.querySelector(s));
  hint.textContent = t('sen.play.yarnHint');
  let busy = false, count = 0;
  const later = (ms, run) => setTimeout(() => { if (box.isConnected) run(); }, ms);
  box.addEventListener('click', (e) => {
    if (busy) return;
    busy = true;
    const r = box.getBoundingClientRect();
    const half = r.width / 2;
    const to = Math.min(Math.max((e.detail ? e.clientX - r.left : Math.random() * r.width) - half, 40 - half), half - 40);
    ball.style.transform = `translate(${to}px, 0) rotate(${to * 3}deg)`;
    later(400, () => { act('walk', 900); cat.style.transform = `translateX(${to * 0.75}px)`; });
    later(1300, () => { act('walk', 900); cat.style.transform = ''; ball.style.transform = ''; });
    later(2200, () => { busy = false; count += 1; act('jump', 900); hint.textContent = t('sen.play.fetched', { n: count }); });
  });
}

const all = PHRASES.flatMap((g) => g.list);
const meaning = (p) => p[lang === 'zh-CN' ? 3 : lang === 'en' ? 4 : 2];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
function quiz() {
  const right = pick(all);
  const wrong = new Set();
  while (wrong.size < 2) { const p = pick(all); if (meaning(p) !== meaning(right)) wrong.add(meaning(p)); }
  const options = [meaning(right), ...wrong].sort(() => Math.random() - 0.5);
  const el = sheet(t('sen.play.quiz'), html`<div class="sen-stage" aria-hidden="true"></div>
    <div class="sen-card"><b lang="zh-HK">${right[0]}</b><span>${right[1]}</span>${canSpeak() && html`<button type="button" class="btn btn-quiet" data-say>🔊 ${t('sen.listen')}</button>`}</div>
    <p class="sen-hint" role="status">${t('sen.play.question')}</p>
    ${options.map((o) => html`<button type="button" class="btn btn-quiet btn-block sen-option" data-ok="${o === meaning(right) ? '1' : '0'}">${o}</button>`)}
    <button type="button" class="btn btn-primary btn-block" data-next hidden>${t('sen.play.next')}</button>`);
  el.querySelector('[data-say]')?.addEventListener('click', () => { act('talk', 2000); speakText(right[0], { code: 'zh-HK' }); });
  el.querySelector('[data-next]').addEventListener('click', quiz);
  el.querySelectorAll('.sen-option').forEach((b) => b.addEventListener('click', () => {
    const ok = b.dataset.ok === '1';
    b.classList.add(ok ? 'is-right' : 'is-wrong');
    el.querySelector('.sen-hint').textContent = t(ok ? 'sen.play.right' : 'sen.play.wrong');
    act(ok ? 'jump' : 'think', 2000);
    if (!ok) { b.disabled = true; return; }
    el.querySelectorAll('.sen-option').forEach((x) => { x.disabled = true; });
    el.querySelector('[data-next]').hidden = false;
  }));
}

const GAMES = [['feed', '🐟', feed], ['pet', '✋', stroke], ['yarn', '🧶', yarn], ['quiz', '🗣️', quiz]];
export function openPlay() {
  act('jump', 1500);
  const el = sheet(t('sen.menu.play'), html`<div class="sen-stage" aria-hidden="true"></div>
    ${GAMES.map(([id, emoji]) => html`<button type="button" class="sen-game" data-game="${id}"><i aria-hidden="true">${emoji}</i><span><b>${t(`sen.play.${id}`)}</b><small>${t(`sen.play.${id}Note`)}</small></span></button>`)}`, false);
  el.querySelectorAll('[data-game]').forEach((b) => b.addEventListener('click', () => { until = 0; GAMES.find(([id]) => id === b.dataset.game)[2](); }));
}
