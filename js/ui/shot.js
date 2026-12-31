// "Gửi ảnh cho chỗ này" ở trang một nơi trong danh mục: chụp giúp nơi chưa có ảnh, quản trị viên duyệt rồi mới hiện.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { hasFeature, isDemo } from '../core/config.js';
import { getUser, AuthRequiredError } from '../services/session.js';
import { addShot } from '../services/places.js';
import { openLogin } from './auth.js';
import { openSheet, closeSheet, toast } from './overlay.js';
import { photoPicker, mountPhotos } from './photos.js';
import { icon } from './icons.js';

export const canShoot = !isDemo && hasFeature('anhNoi');
/** Ảnh có giấy phép thì ghi tên người chụp; ảnh bà con gửi thì ghi đúng như thế. */
export const creditOf = (shot) => (shot.page ? html`${t('place.photoBy', { by: shot.by })} · <a href="${shot.page}" target="_blank" rel="noopener">${shot.license}</a>` : t('shot.credit'));
export const shotButton = (p) => canShoot && p.status !== 'dong' && html`<button class="btn btn-quiet btn-block" data-shot>${icon('image-plus')}${t(p.photo ? 'shot.newer' : 'shot.add')}</button>`;

export function mountShot(root, { id, name }) {
  root.querySelector('[data-shot]')?.addEventListener('click', () => {
    if (!getUser()) { openLogin(); return; }
    const draftId = crypto.randomUUID();
    const form = openSheet(t('shot.add'), html`<form class="form" data-shot-form><p class="sheet-text">${t('shot.rules', { name })}</p>${photoPicker(t('shot.pick'))}
      <em class="error" role="alert"></em><button class="btn btn-primary btn-block" type="submit">${t('shot.send')}</button></form>`).querySelector('[data-shot-form]');
    const button = form.querySelector('[type=submit]');
    const problem = form.querySelector('.error');
    const photos = mountPhotos(form, [], { max: 1, maxSide: 1280, button });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (button.disabled) return;
      button.disabled = true;
      problem.textContent = '';
      try { await addShot({ id: draftId, placeId: id, placeName: name, photos }); closeSheet(); toast(t('sug.sent')); } catch (error) { problem.textContent = error.message; button.disabled = false; if (error instanceof AuthRequiredError) openLogin(); }
    });
  });
}
