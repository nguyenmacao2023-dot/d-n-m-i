// Xem trọn ảnh trên cả màn hình, và dải ảnh vuốt ngang dùng chung cho trang tin.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { openSheet } from './overlay.js';

export const galleryNav = (n) => n > 1 && html`<button class="icon-btn gallery-nav prev" data-step="-1" aria-label="${t('listing.prevPhoto')}">${icon('chevron-left')}</button>
  <button class="icon-btn gallery-nav next" data-step="1" aria-label="${t('listing.nextPhoto')}">${icon('chevron-right')}</button>
  <span class="gallery-count" aria-live="polite">1/${n}</span>`;

/** Gắn số thứ tự, hai nút trước sau và phím mũi tên cho dải ảnh trong box. Một ảnh thì không có gì để gắn. */
export function mountGallery(box, start = 0) {
  const track = box.querySelector('.gallery-track');
  const count = box.querySelector('.gallery-count');
  if (!count) return;
  const n = track.children.length;
  const index = () => Math.round(track.scrollLeft / track.clientWidth);
  const step = (by) => track.scrollTo({ left: ((index() + by + n) % n) * track.clientWidth, behavior: 'smooth' });
  const number = () => { count.textContent = `${index() + 1}/${n}`; };
  if (start) track.scrollTo({ left: start * track.clientWidth, behavior: 'instant' });
  number(); // quay lại trang này thì ảnh về đầu, số cũng phải về đầu
  track.addEventListener('scroll', number, { passive: true });
  box.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); } });
  box.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.step))));
}

/** Một ảnh bấm được để xem trọn. Phần tử bọc ngoài cả nhóm ảnh mang data-photos. */
export const photoButton = (body, label, cls = '') => html`<button type="button" class="photo-btn ${cls}" data-action="view-photo" aria-label="${t('photo.open', { name: label })}">${body}</button>`;

/** Mở ảnh trong nút vừa bấm, vuốt được sang các ảnh cùng nhóm. Trả về false khi ảnh đó không tải được. */
export function viewPhoto(button) {
  const all = [...(button.closest('[data-photos]') ?? button).querySelectorAll('img')];
  const start = all.indexOf(button.querySelector('img'));
  if (start < 0) return false;
  const el = openSheet(t('photo.title'), html`<div class="gallery"><div class="gallery-track" tabindex="0" role="group" aria-label="${t('listing.photos')}">${all.map((x) => html`<div class="gallery-item"><img src="${x.currentSrc || x.src}" alt="${x.alt || t('photo.title')}" decoding="async"></div>`)}</div>${galleryNav(all.length)}</div>`, 'is-viewer');
  const box = el.querySelector('.gallery'); // không gắn vào el: hộp thoại dùng lại mãi nên sự kiện sẽ chồng lên nhau
  mountGallery(box, start);
  box.querySelector('.gallery-track').focus({ preventScroll: true });
  return true;
}
