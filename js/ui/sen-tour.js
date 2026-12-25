// Sen dẫn từng bước: khoanh sáng đúng nút cần bấm trên trang thật, kèm câu hướng dẫn (đọc thành tiếng nếu máy có giọng).
// Người dùng bấm đúng nút thì tự sang bước sau; lúc nào cũng có "Tiếp" và "Thôi". Vòng khoanh không chắn ngón tay.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { LABELS } from '../data/guide.js';
import { TOURS } from '../data/tours.js';
import { closeSheet } from './overlay.js';
import { speakText, stopSpeaking } from './speak.js';
import { play, muted } from './sound.js';
import { live } from './cat.js';

let tour = null; // { id, step, ring, card, timer, shown }

// Nút đang giấu (visibility: hidden, ví dụ nút Đăng nổi ở đầu trang chủ) thì không khoanh.
const seen = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
const targetOf = () => {
  const step = tour && TOURS[tour.id].steps[tour.step];
  if (!step) return null;
  // Nhiều nút cùng khớp thì lấy theo thứ tự ghi trong tours.js (thanh dưới trước), không theo thứ tự trên trang.
  for (const selector of step[1].split(', ')) {
    const el = [...document.querySelectorAll(selector)].find(seen);
    if (el) return el;
  }
  return null;
};
const textOf = () => t(`guide.${tour.id}.${TOURS[tour.id].steps[tour.step][0]}`, Object.fromEntries(Object.entries(LABELS).map(([n, k]) => [n, t(k)])));

export function stopTour() {
  if (!tour) return;
  clearInterval(tour.timer);
  tour.ring.remove();
  tour.card.remove();
  tour = null;
  stopSpeaking();
  document.body.classList.remove('is-touring');
  document.removeEventListener('click', onClick, true);
  document.removeEventListener('change', onChange, true);
}

// Bám theo nút: trang vẽ lại, cuộn hay đổi trang đều được. Đang có bảng trượt (đăng nhập, hỏi lại) thì tạm lánh.
function follow() {
  const busy = Boolean(document.querySelector('dialog[open]'));
  const target = !busy && tour.step < TOURS[tour.id].steps.length && targetOf();
  tour.card.hidden = busy;
  tour.ring.hidden = !target;
  const missing = tour.card.querySelector('.sen-tour-missing');
  if (missing) missing.hidden = Boolean(target);
  if (!target) return;
  if (tour.shown !== tour.step) { tour.shown = tour.step; target.scrollIntoView({ block: 'center' }); }
  const r = target.getBoundingClientRect();
  Object.assign(tour.ring.style, { left: `${r.left - 6}px`, top: `${r.top - 6}px`, width: `${r.width + 12}px`, height: `${r.height + 12}px` });
  // Thẻ lời dặn nằm ở nửa màn hình bên kia nút.
  tour.card.classList.toggle('is-top', r.top + r.height / 2 > innerHeight / 2);
}

function draw() {
  const total = TOURS[tour.id].steps.length;
  const done = tour.step >= total;
  const text = done ? t('sen.tour.done') : textOf();
  tour.card.innerHTML = String(html`<div class="sen-tour-row"><span class="sen-face" aria-hidden="true"></span><div><p class="muted">${done ? '' : t('sen.tour.step', { n: tour.step + 1, total })}</p><p class="sen-tour-text" role="status">${text}</p></div></div>
    ${!done && html`<p class="sen-tour-missing muted" hidden>${t('sen.tour.missing')}</p>`}
    <div class="sen-tour-buttons">${done
    ? html`<button type="button" class="btn btn-primary" data-t="stop">${t('action.close')}</button>`
    : html`<button type="button" class="btn btn-quiet" data-t="stop">${t('sen.tour.stop')}</button><button type="button" class="btn btn-quiet" data-t="say" aria-label="${t('sen.listen')}">🔊</button><button type="button" class="btn btn-primary" data-t="next">${t('sen.tour.next')}</button>`}</div>`);
  live(tour.card.querySelector('.sen-face'), () => (done ? 'jump' : speechSynthesis?.speaking ? 'talk' : 'idle'));
  if (!muted()) speakText(text, { quiet: true });
  if (done) play('right');
  follow();
}

function next() {
  if (!tour || tour.step >= TOURS[tour.id].steps.length) return;
  tour.step += 1;
  play('pop');
  draw();
}
// Ô nhập và ô chọn: xong khi đã đổi giá trị. Nút và liên kết: xong khi bấm.
const FIELD = 'input, select, textarea, [data-chat-form]';
function onClick(e) {
  const target = targetOf();
  if (target && target.contains(e.target) && !target.matches(FIELD)) setTimeout(next, 60);
}
function onChange(e) { if (targetOf() === e.target) setTimeout(next, 60); }

export function startTour(id) {
  stopTour();
  if (!TOURS[id]) return;
  closeSheet();
  document.body.insertAdjacentHTML('beforeend', String(html`<div class="sen-ring" hidden></div><div class="sen-tour" role="dialog" aria-label="${t('sen.tour.start')}"></div>`));
  const card = document.body.lastElementChild;
  tour = { id, step: 0, ring: card.previousElementSibling, card, shown: -1, timer: 0 };
  document.body.classList.add('is-touring');
  card.addEventListener('click', (e) => {
    const what = e.target.closest('[data-t]')?.dataset.t;
    if (what === 'stop') stopTour();
    else if (what === 'next') next();
    else if (what === 'say') speakText(textOf());
  });
  document.addEventListener('click', onClick, true);
  document.addEventListener('change', onChange, true);
  if (location.hash !== TOURS[id].start && !(TOURS[id].start === '#/' && location.hash === '')) location.hash = TOURS[id].start;
  draw();
  tour.timer = setInterval(follow, 200);
}
