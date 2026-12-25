// Ba gợi ý ở trang chủ, đổi theo giờ Macao. Kéo ngang được mọi lúc, không tự chạy. Mỗi thẻ dẫn đến một trang có nội dung thật.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { periodAt } from '../core/theme.js';
import { macauNow } from '../core/hours.js';
import { getPlace } from '../data/places.js';

const photoOf = (id) => getPlace(id)?.photo ?? null;
const FOOD = { src: 'assets/photos/banner-am-thuc.webp' };
/** @returns {{key, href, photo}[]} đúng ba thẻ, thẻ hợp giờ nhất đứng đầu. */
export function slidesFor(now = new Date()) {
  const period = periodAt(now);
  const weekend = [0, 6].includes(macauNow(now).day);
  const day = period === 'morning' || period === 'afternoon';
  const food = { key: `food-${period}`, href: period === 'night' ? '#/macao-ve-dem?nhom=an&khuya=1' : '#/macao-ve-dem?nhom=an', photo: FOOD };
  const tour = day && weekend ? { key: 'family', href: '#/macao-ve-dem?nhom=gia-dinh', photo: photoOf('nha-gau-truc') }
    : { key: day ? 'tour-day' : 'tour-night', href: '#/macao-ve-dem?nhom=du-lich', photo: photoOf(day ? 'tan-tich-thanh-phaolo' : 'thap-macao') };
  const fun = period === 'night' ? { key: 'bar', href: '#/macao-ve-dem?nhom=bar', photo: photoOf('venetian') }
    : period === 'evening' ? { key: 'show', href: '#/macao-ve-dem?nhom=vui', photo: photoOf('wynn-palace') }
      : { key: 'events', href: '#/su-kien', photo: photoOf('quang-truong-senado') };
  return period === 'night' ? [fun, food, tour] : period === 'afternoon' ? [tour, food, fun] : [food, tour, fun];
}

const slide = ({ key, href, photo }, i) => html`<article class="sg-slide">${photo ? html`<img src="${photo.src}" alt="" loading="${i ? 'lazy' : 'eager'}" decoding="async">` : ''}
  <a class="sg-link" href="${href}"><b>${t(`sg.${key}.title`)}</b><span>${t(`sg.${key}.text`)}</span><em>${t('sg.cta')}${icon('arrow-right')}</em></a>
  ${photo?.by && html`<small class="sg-credit">${photo.by} · <a href="${photo.page}" target="_blank" rel="noopener">${photo.license}</a></small>`}</article>`;
const inner = () => { const list = slidesFor(); return html`<div class="sg-track" tabindex="0" role="group" aria-label="${t('sg.label')}">${list.map(slide)}</div>
  <div class="sg-nav"><button class="icon-btn" data-sg="-1" aria-label="${t('banner.prev')}">${icon('chevron-left')}</button><span class="sg-dots">${list.map((_, i) => html`<button data-sg-go="${i}" aria-label="${t('sg.go', { n: i + 1 })}" aria-current="${String(i === 0)}"></button>`)}</span><button class="icon-btn" data-sg="1" aria-label="${t('banner.next')}">${icon('chevron-right')}</button></div>`; };
export const suggestions = () => html`<section class="sg" aria-label="${t('sg.label')}">${inner()}</section>`;

export function mountSuggestions(root) {
  const box = root.querySelector('.sg');
  if (!box) return;
  const track = () => box.querySelector('.sg-track');
  const index = () => Math.round(track().scrollLeft / (track().clientWidth || 1));
  const go = (i) => track().scrollTo({ left: ((i + 3) % 3) * track().clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  const mark = () => box.querySelectorAll('[data-sg-go]').forEach((d, i) => d.setAttribute('aria-current', String(i === index())));
  const listen = () => track().addEventListener('scroll', mark, { passive: true });
  listen();
  box.addEventListener('click', (e) => {
    const step = e.target.closest('[data-sg]');
    if (step) go(index() + Number(step.dataset.sg));
    const dot = e.target.closest('[data-sg-go]');
    if (dot) go(Number(dot.dataset.sgGo));
  });
  // Qua mốc giờ thì đổi nội dung tại chỗ, không tải lại trang.
  const again = () => { if (!box.isConnected) { window.removeEventListener('ctm17:period', again); return; } box.innerHTML = String(inner()); listen(); };
  window.addEventListener('ctm17:period', again);
}
