// Ô chọn ảnh dùng chung cho tin đăng và bài viết.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { toast } from './overlay.js';
import { shrinkImage } from './image.js';

export const photoPicker = (label = t('post.addPhoto')) => html`<div class="compose-media" data-previews></div>
  <label class="btn btn-quiet pick">${icon('image-plus')}${label}<input type="file" accept="image/jpeg,image/png,image/webp" multiple></label>`;

/** Gắn vào form. Trả về mảng ảnh hiện tại; mảng được sửa tại chỗ khi người dùng thêm hoặc bỏ ảnh. */
export function mountPhotos(form, initial, { max, maxSide, button, onAdd = () => {} }) {
  const media = [...initial];
  const box = form.querySelector('[data-previews]');
  const picker = form.querySelector('.pick input');
  const draw = () => {
    box.innerHTML = String(html`${media.map((src, i) => html`<div><img src="${src}" alt="${t('post.photoN', { n: i + 1 })}"><button type="button" class="icon-btn" data-remove="${i}" aria-label="${t('post.removePhoto', { n: i + 1 })}">${icon('x')}</button></div>`)}`);
    form.querySelector('.pick').hidden = media.length >= max;
  };
  box.addEventListener('click', (e) => { const b = e.target.closest('[data-remove]'); if (b) { media.splice(Number(b.dataset.remove), 1); draw(); } });
  picker.addEventListener('change', async () => {
    const files = [...picker.files];
    picker.value = '';
    if (button.disabled) return; // đang lưu
    button.disabled = true;
    for (const file of files) {
      if (media.length >= max) { toast(t('post.maxPhotos', { n: max }), 'error'); break; }
      try { const src = await shrinkImage(file, maxSide); if (!media.includes(src)) media.push(src); onAdd(); } catch (error) { toast(`${file.name}: ${error.message}`, 'error'); }
    }
    button.disabled = false;
    draw();
  });
  form.addEventListener('reset', () => { media.length = 0; draw(); }); // viết lại từ đầu thì bỏ cả ảnh
  draw();
  return media;
}
