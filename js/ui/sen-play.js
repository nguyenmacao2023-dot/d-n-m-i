// Chơi với Sen: cho ăn, vuốt ve, ném cuộn len, đố vui tiếng Quảng. Chạy hẳn trên máy, không điểm thưởng, không xếp hạng.
import { t, dataLang as lang } from '../core/i18n.js'; // dataLang: dữ liệu chưa có bản tiếng Indonesia, người đọc tiếng Indonesia xem bản tiếng Anh
import { html } from '../core/html.js';
import { PHRASES } from '../data/phrases.js';
import { openSheet } from './overlay.js';
import { speakText, canPhoneSpeak } from './speak.js';
import { live } from './cat.js';
import { play, muted, setMuted } from './sound.js';

let mood = 'idle', until = 0;
const act = (name, ms) => { mood = name; until = performance.now() + ms; };
const pose = () => (performance.now() < until ? mood : 'idle');

const soundLabel = () => (muted() ? `🔇 ${t('sen.play.soundOff')}` : `🔊 ${t('sen.play.soundOn')}`);
function sheet(title, body, back = true) {
  const el = openSheet(title, html`<button type="button" class="btn btn-quiet sen-sound" data-sound aria-pressed="${!muted()}">${soundLabel()}</button>${body}${back && html`<button type="button" class="btn btn-quiet btn-block" data-back>${t('sen.play.other')}</button>`}`, 'is-buddy is-play');
  el.querySelector('[data-back]')?.addEventListener('click', openPlay);
  el.querySelector('[data-sound]').addEventListener('click', (e) => {
    setMuted(!muted());
    e.currentTarget.textContent = soundLabel();
    e.currentTarget.setAttribute('aria-pressed', String(!muted()));
    play('meow');
  });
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
    play('chomp');
    if (eaten < 3) { act('talk', 1300); hint.textContent = t('sen.play.yum'); return; }
    act('sleep', 60000);
    hint.textContent = t('sen.play.full');
    plate.innerHTML = String(html`<button type="button" class="btn btn-quiet" data-more>${t('sen.play.more')}</button>`);
    plate.firstElementChild.addEventListener('click', () => { act('wave', 1800); play('meow'); serve(); });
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
  let purred = 0;
  const purr = () => {
    act('purr', 1400);
    hint.textContent = t('sen.play.purr');
    if (performance.now() - purred > 1200) { purred = performance.now(); play('purr'); }
  };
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
    play('jingle');
    later(400, () => { act('walk', 900); cat.style.transform = `translateX(${to * 0.75}px)`; });
    later(1300, () => { act('walk', 900); cat.style.transform = ''; ball.style.transform = ''; });
    later(2200, () => { busy = false; count += 1; act('jump', 900); play('meow'); hint.textContent = t('sen.play.fetched', { n: count }); });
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
    <div class="sen-card"><b lang="zh-HK">${right[0]}</b><span>${right[1]}</span>${canPhoneSpeak() && html`<button type="button" class="btn btn-quiet" data-say>🔊 ${t('sen.listen')}</button>`}</div>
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
    play(ok ? 'right' : 'wrong');
    if (!ok) { b.disabled = true; return; }
    el.querySelectorAll('.sen-option').forEach((x) => { x.disabled = true; });
    el.querySelector('[data-next]').hidden = false;
  }));
}

/* ----- trò tính giờ: bắt chuột, chọc bong bóng ----- */
const ROUND = 20; // giây
const inRoom = (box, el) => { el.style.left = `${Math.random() * (box.clientWidth - 70)}px`; el.style.top = `${Math.random() * (box.clientHeight - 80)}px`; };
function timed(id, { sound, start }) {
  const el = sheet(t(`sen.play.${id}`), html`<div class="sen-stage is-small" aria-hidden="true"></div><div class="sen-room"></div><p class="sen-hint" role="status"></p><button type="button" class="btn btn-primary btn-block" data-again hidden>${t('sen.play.again')}</button>`);
  const [box, hint, again] = ['.sen-room', '.sen-hint', '[data-again]'].map((s) => el.querySelector(s));
  const run = () => {
    let score = 0, left = ROUND;
    again.hidden = true;
    box.replaceChildren();
    const show = () => { hint.textContent = t('sen.play.score', { n: score, s: left }); };
    const hit = (target) => { target.remove(); score += 1; play(sound); act('jump', 500); show(); };
    const each = start(box, hit);
    show();
    const clock = setInterval(() => {
      if (!box.isConnected) return clearInterval(clock);
      left -= 1;
      if (left > 0) { each(); return show(); }
      clearInterval(clock);
      box.replaceChildren();
      hint.textContent = t('sen.play.done', { n: score });
      again.hidden = false;
      act('wave', 2000);
      play('right');
    }, 1000);
  };
  again.addEventListener('click', run);
  run();
}
const spawn = (box, emoji, label, hit, cls) => {
  box.insertAdjacentHTML('beforeend', String(html`<button type="button" class="sen-target ${cls}" aria-label="${label}">${emoji}</button>`));
  const target = box.lastElementChild;
  inRoom(box, target);
  target.addEventListener('pointerdown', () => hit(target));
  target.addEventListener('click', () => { if (target.isConnected) hit(target); });
  return target;
};
const mouse = () => timed('mouse', {
  sound: 'squeak',
  start(box, hit) {
    const show = () => { box.replaceChildren(); spawn(box, '🐭', t('sen.play.mouse'), hit, 'is-mouse'); };
    show();
    return show; // mỗi giây chuột chạy sang chỗ khác
  },
});
const bubbles = () => timed('bubble', {
  sound: 'pop',
  start(box, hit) {
    const more = () => { if (box.childElementCount < 7) spawn(box, '🫧', t('sen.play.bubble'), hit, 'is-bubble'); };
    for (let i = 0; i < 4; i++) more();
    return () => { more(); more(); };
  },
});

/* ----- đoán bát có cá ----- */
function cups() {
  const el = sheet(t('sen.play.cups'), html`<div class="sen-stage is-small" aria-hidden="true"></div><div class="sen-cups">${[0, 1, 2].map((i) => html`<button type="button" class="sen-cup" data-cup="${i}" aria-label="${t('sen.play.bowl', { n: i + 1 })}"><i>🐟</i><b>🥣</b></button>`)}</div><p class="sen-hint" role="status"></p><button type="button" class="btn btn-primary btn-block" data-again hidden>${t('sen.play.again')}</button>`);
  const list = [...el.querySelectorAll('.sen-cup')];
  const [hint, again] = ['.sen-hint', '[data-again]'].map((s) => el.querySelector(s));
  const round = () => {
    again.hidden = true;
    const fish = Math.floor(Math.random() * 3);
    const place = [0, 1, 2]; // bát thứ i đang đứng ở ô nào
    let ready = false;
    list.forEach((c, i) => { c.style.transform = ''; c.classList.toggle('is-open', i === fish); c.dataset.fish = i === fish ? '1' : '0'; c.onclick = () => guess(c); });
    hint.textContent = t('sen.play.cupsWatch');
    const guess = (cup) => {
      if (!ready) return;
      ready = false;
      list.forEach((c) => c.classList.toggle('is-open', c === cup || c.dataset.fish === '1'));
      const ok = cup.dataset.fish === '1';
      play(ok ? 'right' : 'wrong');
      act(ok ? 'jump' : 'think', 2000);
      hint.textContent = t(ok ? 'sen.play.cupsRight' : 'sen.play.cupsWrong');
      again.hidden = false;
    };
    let swaps = 0;
    const swap = () => {
      if (!hint.isConnected) return;
      if (swaps++ === 6) { ready = true; hint.textContent = t('sen.play.cupsPick'); return; }
      const a = Math.floor(Math.random() * 3), b = (a + 1 + Math.floor(Math.random() * 2)) % 3;
      [place[a], place[b]] = [place[b], place[a]];
      list.forEach((c, i) => { c.style.transform = `translateX(${(place[i] - i) * (c.offsetWidth + 10)}px)`; });
      play('pop');
      setTimeout(swap, 450);
    };
    setTimeout(() => { if (!hint.isConnected) return; list.forEach((c) => c.classList.remove('is-open')); setTimeout(swap, 300); }, 1100);
  };
  again.addEventListener('click', round);
  round();
}

/* ----- lật thẻ tìm cặp ----- */
function memory() {
  const faces = ['🐟', '🧶', '🐭', '🥛', '🎀', '🦋'];
  const deck = [...faces, ...faces].sort(() => Math.random() - 0.5);
  const el = sheet(t('sen.play.memory'), html`<div class="sen-stage is-small" aria-hidden="true"></div><div class="sen-deck">${deck.map((f, i) => html`<button type="button" class="sen-tile" data-face="${f}" aria-label="${t('sen.play.card', { n: i + 1 })}"></button>`)}</div><p class="sen-hint" role="status">${t('sen.play.memoryHint')}</p><button type="button" class="btn btn-primary btn-block" data-again hidden>${t('sen.play.again')}</button>`);
  const hint = el.querySelector('.sen-hint');
  let open = [], found = 0, turns = 0;
  const flip = (card, on) => { card.textContent = on ? card.dataset.face : ''; card.classList.toggle('is-open', on); };
  el.querySelector('.sen-deck').addEventListener('click', (e) => {
    const card = e.target.closest('.sen-tile');
    if (!card || card.classList.contains('is-open') || open.length === 2) return;
    flip(card, true);
    play('pop');
    open.push(card);
    if (open.length < 2) return;
    turns += 1;
    const [a, b] = open;
    if (a.dataset.face !== b.dataset.face) { setTimeout(() => { flip(a, false); flip(b, false); open = []; }, 800); return; }
    open = [];
    found += 1;
    act('jump', 900);
    play('jingle');
    if (found < faces.length) return;
    hint.textContent = t('sen.play.memoryDone', { n: turns });
    el.querySelector('[data-again]').hidden = false;
    play('right');
  });
  el.querySelector('[data-again]').addEventListener('click', memory);
}

/* ----- tắm cho Sen ----- */
function bath() {
  const el = sheet(t('sen.play.bath'), html`${room(html`<div class="sen-foam"></div>`)}<button type="button" class="btn btn-primary btn-block" data-again hidden>${t('sen.play.again')}</button>`);
  const [box, foam, hint] = ['.sen-room', '.sen-foam', '.sen-hint'].map((s) => el.querySelector(s));
  hint.textContent = t('sen.play.bathHint');
  for (let i = 0; i < 12; i++) {
    foam.insertAdjacentHTML('beforeend', String(html`<button type="button" class="sen-suds" aria-label="${t('sen.play.bubble')}">🫧</button>`));
    Object.assign(foam.lastElementChild.style, { left: `${22 + ((i % 4) * 15) + Math.random() * 6}%`, top: `${30 + Math.floor(i / 4) * 17 + Math.random() * 6}%` });
  }
  const wipe = (node) => {
    if (!node?.classList.contains('sen-suds')) return;
    node.remove();
    play('pop');
    act('purr', 900);
    if (foam.childElementCount) return;
    hint.textContent = t('sen.play.clean');
    el.querySelector('[data-again]').hidden = false;
    act('jump', 2000);
    play('meow');
  };
  // Xoa: ngón tay đi qua bọt nào thì bọt đó tan.
  box.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'mouse') wipe(document.elementFromPoint(e.clientX, e.clientY)); });
  foam.addEventListener('click', (e) => wipe(e.target));
  el.querySelector('[data-again]').addEventListener('click', bath);
}

/* ----- đàn mèo ----- */
const NOTES = [['Đồ', 'Do', 1], ['Rê', 'Re', 1.122], ['Mi', 'Mi', 1.26], ['Fa', 'Fa', 1.335], ['Sol', 'So', 1.498], ['La', 'La', 1.682], ['Si', 'Ti', 1.888], ['Đố', 'Do', 2]];
function piano() {
  const el = sheet(t('sen.play.piano'), html`<div class="sen-stage" aria-hidden="true"></div><div class="sen-keys">${NOTES.map(([vi, en], i) => html`<button type="button" class="sen-key" data-note="${i}">${lang === 'vi' ? vi : en}</button>`)}</div><p class="sen-hint">${t('sen.play.pianoHint')}</p>`);
  el.querySelector('.sen-keys').addEventListener('click', (e) => {
    const key = e.target.closest('[data-note]');
    if (!key) return;
    play('meow', NOTES[key.dataset.note][2] * 0.75);
    act('talk', 600);
  });
}

const GAMES = [['feed', '🐟', feed], ['pet', '✋', stroke], ['bath', '🛁', bath], ['yarn', '🧶', yarn], ['mouse', '🐭', mouse], ['bubble', '🫧', bubbles], ['cups', '🥣', cups], ['memory', '🃏', memory], ['piano', '🎹', piano], ['quiz', '🗣️', quiz]];
export function openPlay() {
  act('jump', 1500);
  play('meow');
  const el = sheet(t('sen.menu.play'), html`<div class="sen-stage" aria-hidden="true"></div>
    <div class="sen-games">${GAMES.map(([id, emoji]) => html`<button type="button" class="sen-game" data-game="${id}"><i aria-hidden="true">${emoji}</i><b>${t(`sen.play.${id}`)}</b><small>${t(`sen.play.${id}Note`)}</small></button>`)}</div>`, false);
  el.querySelectorAll('[data-game]').forEach((b) => b.addEventListener('click', () => { until = 0; play('pop'); GAMES.find(([id]) => id === b.dataset.game)[2](); }));
}
