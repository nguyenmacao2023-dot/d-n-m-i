// Nút "Xem video" trên tin, bài: bấm mới tải video. Ô chọn video khi đăng ở video-field.js.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { toast } from './overlay.js';
import { hasVideo, videosOf, videoUrl } from '../services/video.js';

const length = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Chỗ để nút "Xem video" của một tin hay bài; trang nào in ra thì watchVideos tự điền. */
export const videoSlot = (kind, id) => hasVideo() && html`<div class="video-slot" data-video-of="${kind}:${id}"></div>`;

async function fill(slots) {
  const ids = (kind) => [...new Set(slots.map((s) => s.dataset.videoOf).filter((v) => v.startsWith(`${kind}:`)).map((v) => v.slice(kind.length + 1)))];
  const found = await videosOf({ listings: ids('listing'), posts: ids('post') });
  for (const slot of slots) {
    const [kind, id] = slot.dataset.videoOf.split(':');
    const video = found.find((v) => v[`${kind}_id`] === id);
    if (video) slot.innerHTML = String(html`<button type="button" class="btn btn-quiet btn-block" data-play="${video.id}">${icon('video')}${t('video.watch')} · ${length(video.seconds)}</button>`);
  }
}

export function watchVideos(root) {
  if (!hasVideo()) return;
  let waiting = false;
  const look = () => {
    waiting = false;
    // Đánh dấu bằng thuộc tính của phần tử, không phải của HTML: trang dựng lại từ bản chụp thì điền lại.
    const slots = [...root.querySelectorAll('[data-video-of]')].filter((s) => !s.asked);
    slots.forEach((s) => { s.asked = true; });
    if (slots.length) fill(slots).catch((failed) => console.warn(failed));
  };
  new MutationObserver(() => { if (!waiting) { waiting = true; queueMicrotask(look); } }).observe(root, { childList: true, subtree: true });
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-play]');
    if (!b || b.disabled) return;
    b.disabled = true;
    try {
      const url = await videoUrl(b.dataset.play);
      b.parentElement.innerHTML = String(html`<video src="${url}" controls autoplay playsinline aria-label="${t('video.watch')}"></video>`);
    } catch (failed) { b.disabled = false; toast(failed.code === 'not_found' ? t('video.gone') : failed.message, 'error'); }
  });
  look();
}
