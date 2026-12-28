// Video của tin đăng và bài viết: tệp tải thẳng lên kho (Supabase, hoặc Cloudflare R2) bằng đường dẫn ký sẵn (functions/video),
// database giữ thẻ ghi và quyền xem (supabase/proposals/video.sql).
import { t } from '../core/i18n.js';
import { isDemo, hasFeature } from '../core/config.js';
import { withoutPlace } from '../core/video.js';
import * as api from './supabase.js';

export const hasVideo = () => !isDemo && hasFeature('video');

const COLUMNS = 'id,seconds,listing_id,post_id';
/** Video của các tin và bài đang hiện trên màn hình. */
export async function videosOf({ listings = [], posts = [] }) {
  const ask = (column, ids) => (ids.length ? api.select('videos', [['select', COLUMNS], [column, `in.(${ids.join()})`]]) : []);
  return (await Promise.all([ask('listing_id', listings), ask('post_id', posts)])).flat();
}
export const videoUrl = async (id) => (await api.video({ action: 'view', id })).url;

const put = (url, blob, onProgress) => new Promise((done, fail) => {
  const lost = () => fail(new api.ApiError(t('video.failed'), { code: 'network' }));
  const xhr = new XMLHttpRequest();
  xhr.open('PUT', url);
  xhr.setRequestHeader('Content-Type', blob.type);
  xhr.timeout = 300000;
  xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.floor((e.loaded / e.total) * 100)); };
  xhr.onload = () => (xhr.status < 300 ? done() : lost());
  xhr.onerror = xhr.ontimeout = lost;
  xhr.send(blob);
});

/** Trả về mã video đã nằm trong kho, chưa gắn vào đâu. Tọa độ nơi quay được xóa trước khi tải. */
export async function uploadVideo(file, seconds, onProgress = () => {}) {
  const clean = await withoutPlace(file);
  const { id, url } = await api.video({ action: 'upload', type: clean.type, size: clean.size, seconds });
  await put(url, clean, onProgress);
  await api.video({ action: 'done', id });
  return id;
}
const target = ({ listing = null, post = null }) => ({ p_listing: listing, p_post: post });
export const attachVideo = (id, to) => api.rpc('video_attach', { p_video: id, ...target(to) });
export const detachVideo = (from) => api.rpc('video_detach', target(from));
/** Dọn tệp của video đã gỡ hay của tin đã xóa. Hỏng thì lần tải lên sau dọn tiếp. */
export const sweepVideos = () => api.video({ action: 'sweep' }).catch(() => {});
