// Khung "Khám phá Macao" ở trang Chợ: ba buổi của Macao, buổi đang diễn ra đứng giữa, kéo sang trái hay phải để xem buổi khác.
// Chạm thì vuốt, dùng chuột thì kéo, hoặc bấm tên buổi. Không tự chạy, không khóa. Mỗi buổi dẫn đến một trang có nội dung thật.
// Nút mở trang và ba tên buổi nằm chung một hàng (.db-bar) nên không bao giờ đè lên nhau, dù chữ dài hay máy hẹp.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { periodAt, PERIODS } from '../core/theme.js';
import { photosOf } from '../data/place-photos.js'; // không gọi data/places.js: danh sách đó nặng, trang chủ chỉ cần một ảnh
import { civicPhoto } from '../data/civic-photos.js';
import { wish } from './today-line.js';

const START = Object.fromEntries(PERIODS);
/* Ba buổi để đi chơi. "Đêm" gồm cả buổi tối và khuya của giao diện (js/core/theme.js). */
const TIMES = {
  morning: { href: '#/macao-theo-gio/sang', hours: [START.morning, START.afternoon], photo: () => photosOf('quang-truong-senado')[0], at: '50% 62%' },
  afternoon: { href: '#/macao-theo-gio/chieu', hours: [START.afternoon, START.evening], photo: () => civicPhoto('dd-londoner'), at: '50% 60%' },
  night: { href: '#/macao-ve-dem', hours: [START.evening, START.morning], photo: () => civicPhoto('dd-studio-city'), at: '50% 40%' },
};
const ORDER = Object.keys(TIMES);
export const timeOf = (now = new Date()) => { const p = periodAt(now); return p === 'evening' ? 'night' : p; };
/** Ba buổi theo thứ tự hiện: buổi trước, buổi này, buổi sau. */
export function slidesFor(now = new Date()) {
  const at = ORDER.indexOf(timeOf(now));
  return [-1, 0, 1].map((step) => { const key = ORDER[(at + step + 3) % 3]; return { key, ...TIMES[key], isNow: step === 0 }; });
}
/** Ảnh nền đầu trang Chợ: đúng buổi đang diễn ra. */
export const heroPhoto = () => TIMES[timeOf()].photo();
export const hello = () => [t(`hr.hello.${periodAt()}`), wish()].filter(Boolean).join(' · ');
const slide = ({ key, hours, photo, at, isNow }) => html`<article class="db-slide is-${key}" data-time-slide="${key}"><img src="${photo().src}" alt="" style="object-position:${at}" decoding="async" loading="${isNow ? 'eager' : 'lazy'}" fetchpriority="${isNow ? 'high' : 'low'}" draggable="false">
  <div class="db-text"><p class="db-hello">${isNow ? hello() : t('hr.hours', { from: `${hours[0]}:00`, to: `${hours[1]}:00` })}</p><h2>${t(`hr.${key}.title`)}</h2><p class="db-note">${t(`hr.${key}.text`)}</p></div></article>`;
const inner = () => { const list = slidesFor(); return html`<div class="db-track" tabindex="0" role="group" aria-label="${t('hr.label')}">${list.map(slide)}</div>
  <div class="db-bar"><a class="db-go" href="#/"><span></span>${icon('arrow-right')}</a>
    <div class="db-tabs" role="group" aria-label="${t('hr.pick')}">${ORDER.map((key) => html`<button type="button" data-db="${key}" aria-label="${t(`hr.${key}.title`)}">${t(`hr.${key}.tab`)}</button>`)}</div></div>`; };
export const dayBanner = () => html`<section class="db" data-day-banner aria-roledescription="carousel" aria-label="${t('hr.label')}">${inner()}</section>`;
/** Tác giả và giấy phép ảnh của banner, ghi ở chân trang. */
export const bannerCredits = () => ORDER.map((k) => TIMES[k].photo());

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Dải vuốt ngang: đếm vị trí, kéo bằng chuột, bấm để đi. onMove(i) gọi khi thẻ đứng giữa đổi.
 * signal: báo sang trang khác (js/main.js). Người nghe trên window giữ cả trang cũ trong bộ nhớ, nên phải gỡ ngay, không đợi tới lần sự kiện sau. */
export function dragTrack(track, onMove, signal) {
  const items = () => [...track.children];
  const middle = (el) => el.offsetLeft + el.offsetWidth / 2 - track.offsetLeft;
  const index = () => { const at = track.scrollLeft + track.clientWidth / 2; const far = items().map((el) => Math.abs(middle(el) - at)); return far.indexOf(Math.min(...far)); };
  let aim = -1; // thẻ đang trượt tới; -1 là đang đứng yên hoặc người dùng tự vuốt
  const go = (i, smooth = true) => { const el = items()[i]; if (el) aim = i; if (el) track.scrollTo({ left: middle(el) - track.clientWidth / 2, behavior: smooth && !calm() ? 'smooth' : 'instant' }); };
  let last = -1;
  let width = track.clientWidth;
  const tell = () => {
    if (track.clientWidth !== width) { width = track.clientWidth; if (last >= 0) go(aim >= 0 ? aim : last, false); } // xoay máy, đổi cỡ cửa sổ, tin vừa tải xong: giữ đúng thẻ đang xem hoặc vừa bấm
    const i = index();
    if (i === aim) aim = -1;
    if (i !== last) { last = i; onMove(i); }
  };
  track.addEventListener('scroll', tell, { passive: true });
  new ResizeObserver(tell).observe(track);
  // Kéo bằng chuột. Màn hình cảm ứng đã vuốt được sẵn.
  let from = null;
  track.addEventListener('pointerdown', (e) => { aim = -1; if (e.pointerType === 'mouse' && e.button === 0) from = { x: e.clientX, left: track.scrollLeft, moved: false, at: index() }; });
  const move = (e) => {
    if (!from) return;
    const by = e.clientX - from.x;
    if (!from.moved && Math.abs(by) < 6) return;
    if (!from.moved) { from.moved = true; track.classList.add('is-dragging'); }
    track.scrollLeft = from.left - by;
  };
  const drop = (e) => {
    if (!from) return;
    const { moved, x, at } = from;
    from = null;
    if (!moved) return;
    const by = e.clientX - x;
    const next = Math.abs(by) > 50 ? Math.max(0, Math.min(items().length - 1, at - Math.sign(by))) : at;
    go(next);
    setTimeout(() => track.classList.remove('is-dragging'), 350); // giữ cho tới khi trượt xong, rồi mới bắt điểm dừng
    track.addEventListener('click', (c) => { c.preventDefault(); c.stopPropagation(); }, { capture: true, once: true });
    setTimeout(() => track.dispatchEvent(new CustomEvent('dropped')), 0);
  };
  const stop = new AbortController();
  signal?.addEventListener('abort', () => stop.abort(), { once: true });
  window.addEventListener('pointermove', (e) => { if (!track.isConnected) stop.abort(); else move(e); }, { signal: stop.signal });
  window.addEventListener('pointerup', drop, { signal: stop.signal });
  window.addEventListener('pointercancel', () => { from = null; track.classList.remove('is-dragging'); }, { signal: stop.signal });
  return { index, go, tell, count: () => items().length };
}

export function mountDayBanner(root, signal) {
  const box = root.querySelector('[data-day-banner]');
  if (!box) return;
  let view;
  const start = (at = 1) => {
    const list = slidesFor();
    const names = (i) => {
      const { key, href } = list[i];
      const go = box.querySelector('.db-go');
      box.dataset.shown = key;
      go.href = href;
      go.querySelector('span').textContent = t('hr.go');
      box.querySelectorAll('[data-db]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.db === key)));
      box.querySelectorAll('.db-slide').forEach((s, n) => { s.inert = n !== i; });
    };
    view = dragTrack(box.querySelector('.db-track'), names, signal);
    view.go(at, false);
    view.tell();
  };
  start();
  box.addEventListener('click', (e) => { const b = e.target.closest('[data-db]'); if (b) view.go(slidesFor().findIndex((s) => s.key === b.dataset.db)); });
  // Qua mốc giờ thì đổi tại chỗ, không tải lại trang.
  const again = () => { if (!box.isConnected) { window.removeEventListener('ctm17:period', again); return; } box.innerHTML = String(inner()); start(); const top = root.querySelector('.market-photo'); if (top) top.src = heroPhoto().src; };
  window.addEventListener('ctm17:period', again, { signal }); // mốc giờ cách nhau nhiều tiếng: không gỡ theo trang thì mỗi lần vào trang Chợ lại dồn thêm một bản
}
