// Ô chọn ảnh dùng chung cho tin đăng và bài viết.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { toast } from './overlay.js';
import { shrinkImage } from './image.js';

export const photoPicker = (label = t('post.addPhoto'), iconName = 'image-plus') => html`<div class="compose-media" data-previews></div>
  <label class="btn btn-quiet pick">${icon(iconName)}${label}<input type="file" accept="image/jpeg,image/png,image/webp" multiple></label>`;

/** Gắn vào form. Trả về mảng ảnh hiện tại; mảng được sửa tại chỗ khi người dùng thêm, bỏ hoặc đổi thứ tự ảnh.
    cover: ảnh đầu là ảnh bìa (ảnh hiện ở danh sách), các ảnh sau có nút đưa lên một chỗ và nút làm bìa. */
export function mountPhotos(form, initial, { max, maxSide, button, cover = false, onAdd = () => {} }) {
  const media = [...initial];
  const box = form.querySelector('[data-previews]');
  const picker = form.querySelector('.pick input');
  const draw = () => {
    box.innerHTML = String(html`${media.map((src, i) => html`<div><img src="${src}" alt="${t('post.photoN', { n: i + 1 })}"><button type="button" class="icon-btn" data-remove="${i}" aria-label="${t('post.removePhoto', { n: i + 1 })}">${icon('x')}</button>${cover && i > 0 && html`<button type="button" class="icon-btn to-front" data-earlier="${i}" aria-label="${t('form.photoEarlier', { n: i + 1 })}" title="${t('form.photoEarlier', { n: i + 1 })}">${icon('chevron-left')}</button>`}${cover && media.length > 1 && (i ? html`<button type="button" class="to-cover" data-cover="${i}" aria-label="${t('form.makeCoverN', { n: i + 1 })}">${t('form.makeCover')}</button>` : html`<span class="is-cover">${t('form.cover')}</span>`)}</div>`)}`);
    form.querySelector('.pick').hidden = media.length >= max;
  };
  // Vẽ lại làm mất nút vừa bấm: trả tiêu điểm về ảnh cùng chỗ để người dùng bàn phím không phải đi lại từ đầu.
  const focusAt = (i) => (box.querySelector(`[data-remove="${Math.min(i, media.length - 1)}"]`) ?? picker).focus({ preventScroll: true });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-remove], [data-cover], [data-earlier]');
    if (!b) return;
    const i = Number(b.dataset.remove ?? b.dataset.cover ?? b.dataset.earlier);
    const [photo] = media.splice(i, 1);
    if (b.dataset.cover) media.unshift(photo);
    if (b.dataset.earlier) media.splice(i - 1, 0, photo);
    draw();
    const again = b.dataset.earlier && box.querySelector(`[data-earlier="${i - 1}"]`); // bấm liền tay để đưa ảnh lên nhiều chỗ
    if (again) again.focus({ preventScroll: true }); else focusAt(b.dataset.remove ? i : 0);
  });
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
  media.redraw = draw; // trang tự bỏ ảnh đã gửi xong thì gọi để vẽ lại
  draw();
  return media;
}
