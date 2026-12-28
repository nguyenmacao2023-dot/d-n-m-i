// Ô chọn video trong form đăng tin và viết bài. Tải tệp lên trước, lưu tin xong mới gắn vào.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { toast } from './overlay.js';
import { checkVideo, clock, VIDEO_MB, VIDEO_SECONDS } from './chat-tools.js';
import { videosOf, uploadVideo, attachVideo, detachVideo, sweepVideos } from '../services/video.js';
import { VIDEO_TYPES } from '../services/chat.js';

export const videoField = () => html`<div class="field video-field" data-video-field><span>${t('video.label', { mb: VIDEO_MB, s: VIDEO_SECONDS })}</span>
  <div data-video-state></div>
  <label class="btn btn-quiet video-pick">${icon('video')}${t('video.add')}<input type="file" accept="${VIDEO_TYPES.join()}"></label>
  <em class="error" role="alert"></em></div>`;

/** Gắn vào ô videoField trong form. target: { listing } hoặc { post } khi đang sửa, để hiện video đang có. */
export function mountVideoField(form, button, target = null) {
  const box = form.querySelector('[data-video-field]');
  if (!box) return null;
  const state = box.querySelector('[data-video-state]');
  const error = box.querySelector('.error');
  const picker = box.querySelector('input[type=file]');
  let picked = null; // { file, seconds, url, id }
  let current = null; // video tin đang có
  let removed = false;
  const draw = () => {
    const kept = !picked && current && !removed;
    state.innerHTML = String(html`${picked && html`<video src="${picked.url}" controls muted playsinline preload="metadata"></video>`}
      ${kept && html`<p class="video-kept">${icon('video')}${t('video.current', { time: clock(current.seconds) })}</p>`}
      ${(picked || kept) && html`<button type="button" class="text-btn" data-video-remove>${t('video.remove')}</button>`}`);
    picker.parentElement.hidden = Boolean(picked || kept); // mỗi tin một video: muốn đổi thì bỏ cái đang chọn
  };
  const drop = () => { if (picked) URL.revokeObjectURL(picked.url); picked = null; };
  state.addEventListener('click', (e) => {
    if (!e.target.closest('[data-video-remove]')) return;
    if (picked) drop(); else removed = true;
    error.textContent = '';
    draw();
  });
  picker.addEventListener('change', async () => {
    const [file] = picker.files;
    picker.value = '';
    if (!file || button.disabled) return;
    error.textContent = '';
    button.disabled = true;
    try {
      const seconds = await checkVideo(file);
      drop();
      picked = { file, seconds, url: URL.createObjectURL(file) };
    } catch (failed) { error.textContent = failed.message; }
    button.disabled = false;
    draw();
  });
  if (target) videosOf({ listings: target.listing ? [target.listing] : [], posts: target.post ? [target.post] : [] }).then(([found]) => { current = found ?? null; draw(); }).catch((failed) => console.warn(failed));
  const hidden = () => box.closest('[hidden]') !== null; // ẩn danh thì không có video
  return {
    /** Tải tệp đang chọn lên trước khi lưu tin: hỏng thì chưa lưu gì. Đã tải rồi thì không tải lại. */
    async upload() {
      if (!picked || picked.id || hidden()) return;
      const label = button.textContent;
      const show = (n) => { button.textContent = t('video.uploading', { n }); };
      show(0);
      try { picked.id = await uploadVideo(picked.file, picked.seconds, show); } finally { button.textContent = label; }
    },
    /** Sau khi tin hay bài đã lưu. Gắn hỏng thì tin vẫn còn, chỉ báo cho người đăng. */
    async save(to) {
      if (hidden() || (!picked?.id && !removed)) return;
      try {
        if (picked?.id) await attachVideo(picked.id, to); else await detachVideo(to);
        if (current) sweepVideos();
      } catch (failed) { console.warn(failed); toast(t('video.notAttached'), 'error'); }
    },
  };
}
