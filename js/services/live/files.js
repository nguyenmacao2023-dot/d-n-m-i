// Ảnh của người dùng: tải lên khi lưu, dọn khi bỏ. Ảnh mới là data URL, ảnh đã có là đường dẫn đang hiển thị.
import { t } from '../../core/i18n.js';
import * as api from '../supabase.js';
import { requireUser, onSessionChange } from '../session.js';

const pathOfUrl = new Map(); // đường dẫn đang hiển thị -> vị trí trong kho ảnh
const uploaded = new Map();  // ảnh đã tải lên nhưng chưa lưu xong, để lần thử lại không tải lần nữa

export function listingPhoto(path) {
  const url = api.publicUrl('listing-images', path);
  pathOfUrl.set(url, path);
  return url;
}

/** Ảnh đại diện nằm chung kho với ảnh tin đăng. */
export const personPhoto = (path) => (path ? listingPhoto(path) : null);
// Chat và trang quản trị chỉ trả về tên, nên hỏi thêm ảnh. Nhớ vài phút vì hộp thư tự tải lại liên tục.
const faces = new Map();
onSessionChange(() => faces.clear()); // ảnh của hồ sơ riêng tư chỉ dành cho người vừa rời máy
export async function photosOfPeople(ids) {
  const missing = [...new Set(ids)].filter((id) => !(faces.get(id)?.until > Date.now()));
  if (missing.length) {
    try {
      const rows = await api.select('public_authors', [['select', 'id,avatar_url'], ['id', `in.(${missing.join(',')})`]]);
      for (const id of missing) faces.set(id, { url: personPhoto(rows.find((r) => r.id === id)?.avatar_url), until: Date.now() + 300000 });
    } catch { /* thiếu ảnh thì hiện chữ cái đầu */ }
  }
  return (id) => faces.get(id)?.url ?? null;
}

// Ảnh bài viết là riêng tư nên cần đường dẫn có hạn. Xin gộp một lần và dùng lại tới gần lúc hết hạn.
const HOURS = 6;
const signed = new Map();
export async function signPostPhotos(paths) {
  const missing = [...new Set(paths)].filter((p) => !(signed.get(p)?.until > Date.now()));
  if (missing.length) {
    try {
      for (const [path, url] of await api.signFiles('post-images', missing, HOURS * 3600)) {
        signed.set(path, { url, until: Date.now() + (HOURS - 1) * 3600000 });
        pathOfUrl.set(url, path);
      }
    } catch { /* bài vẫn đọc được khi không lấy được ảnh */ }
  }
  return (path) => signed.get(path)?.url ?? '';
}
export const forgetSigned = () => signed.clear();

function toBlob(dataUrl) {
  const [head, data] = dataUrl.split(',');
  return new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: head.slice(5, head.indexOf(';')) });
}

/** Tải các ảnh mới lên rồi gọi store(paths). Lưu thất bại hẳn thì xóa ảnh vừa tải; mất mạng thì giữ để thử lại. */
export async function storeWithPhotos(bucket, images, store) {
  const me = requireUser();
  const fresh = images.filter((src) => src.startsWith('data:'));
  try {
    for (const src of fresh) {
      if (uploaded.has(src)) continue;
      const path = `${me.id}/${crypto.randomUUID()}.jpg`;
      await api.uploadFile(bucket, path, toBlob(src)).catch((error) => { throw error.code === '403' ? new api.ApiError(t('image.quota'), error) : error; });
      uploaded.set(src, path);
    }
    await store(images.map((src) => pathOfUrl.get(src) ?? uploaded.get(src)));
  } catch (error) {
    if (error.status >= 400 && error.status < 500) { await dropFiles(bucket, fresh.map((src) => uploaded.get(src))); fresh.forEach((src) => uploaded.delete(src)); }
    throw error;
  }
  fresh.forEach((src) => uploaded.delete(src));
}
/** Dọn tệp không còn dùng. Lỗi ở đây không ảnh hưởng tin hay bài đã lưu. */
export const dropFiles = async (bucket, paths) => { const list = paths.filter(Boolean); if (list.length) await api.removeFiles(bucket, list).catch(() => {}); };
