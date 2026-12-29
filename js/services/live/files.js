// Ảnh của người dùng: tải lên khi lưu, dọn khi bỏ. Ảnh mới là data URL, ảnh đã có là đường dẫn đang hiển thị.
import { t } from '../../core/i18n.js';
import * as api from '../supabase.js';
import { requireUser, onSessionChange } from '../session.js';

const pathOfUrl = new Map(); // đường dẫn đang hiển thị -> vị trí trong kho ảnh
const uploaded = new Map();  // ảnh đã tải lên nhưng chưa lưu xong, để lần thử lại không tải lần nữa
const planned = new Map();   // ảnh đang tải -> tên đã dành: mất câu trả lời thì gửi lại đúng tên đó, kho không thừa tệp
const isThere = (error) => error.status === 409 || ['409', 'Duplicate', 'KeyAlreadyExists'].includes(error.code);

export function listingPhoto(path) {
  const url = api.publicUrl('listing-images', path);
  pathOfUrl.set(url, path);
  return url;
}

/** Ảnh đại diện nằm chung kho với ảnh tin đăng. */
export const personPhoto = (path) => (path ? listingPhoto(path) : null);
// Chat và trang quản trị chỉ trả về tên, nên hỏi thêm ảnh. Nhớ vài phút vì hộp thư tự tải lại liên tục.
const faces = new Map();
onSessionChange(() => { faces.clear(); signed.clear(); }); // ảnh riêng tư chỉ dành cho người vừa rời máy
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

// Ảnh bài viết và ảnh trong chat là riêng tư nên cần đường dẫn có hạn. Xin gộp một lần và dùng lại tới gần lúc hết hạn.
const HOURS = 6;
const signed = new Map();
export async function signPhotos(bucket, paths) {
  const missing = [...new Set(paths)].filter((p) => !(signed.get(p)?.until > Date.now()));
  if (missing.length) {
    try {
      for (const [path, url] of await api.signFiles(bucket, missing, HOURS * 3600)) {
        signed.set(path, { url, until: Date.now() + (HOURS - 1) * 3600000 });
        pathOfUrl.set(url, path);
      }
    } catch { /* chữ vẫn đọc được khi không lấy được ảnh */ }
  }
  return (path) => signed.get(path)?.url ?? '';
}

/** Ảnh trong chat. Tên tệp theo mã của tin, nên gửi lại sau khi mất mạng không tải lên lần nữa. */
const CHAT = 'chat-images';
/** Tệp đã có trong kho từ lần gửi trước thì coi như xong. */
async function putChatFile(bucket, path, blob, options) {
  try { await api.uploadWithProgress(bucket, path, blob, options); } catch (error) {
    if (error.code === '403') throw new api.ApiError(t(bucket === CHAT ? 'chat.photoQuota' : 'chat.mediaQuota'), error);
    if (!isThere(error)) throw error;
  }
}
export const uploadChatPhoto = (path, dataUrl, options) => putChatFile(CHAT, path, toBlob(dataUrl), options);
/** Video và tin thoại trong chat. */
const MEDIA = 'chat-media';
export const uploadChatMedia = (path, blob, options) => putChatFile(MEDIA, path, blob, options);
export const signChatMedia = (paths) => signPhotos(MEDIA, paths);
export const dropChatMedia = (path) => dropFiles(MEDIA, [path]);
/** Người gửi xem ngay ảnh trên máy mình, không phải tải lại từ kho. */
export const showChatPhoto = (path, dataUrl) => signed.set(path, { url: dataUrl, until: Infinity });
export const signChatPhotos = (paths) => signPhotos(CHAT, paths);
/** Bỏ ảnh của tin chưa gửi. Tin đã tới máy chủ rồi thì database không cho xóa. */
export const dropChatPhoto = (path) => dropFiles(CHAT, [path]);

function toBlob(dataUrl) {
  const [head, data] = dataUrl.split(',');
  return new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: head.slice(5, head.indexOf(';')) });
}

/** Tải các ảnh mới lên rồi gọi store(paths). Lưu thất bại hẳn thì xóa ảnh vừa tải; mất mạng thì giữ để thử lại. */
export async function storeWithPhotos(bucket, images, store, folder = null) {
  const me = requireUser();
  const prefix = `${folder ?? me.id}/`;
  const fresh = images.filter((src) => src.startsWith('data:'));
  const forget = () => fresh.forEach((src) => { uploaded.delete(src); planned.delete(src); });
  try {
    for (const src of fresh) {
      if (uploaded.get(src)?.startsWith(prefix)) continue;
      const path = planned.get(src)?.startsWith(prefix) ? planned.get(src) : `${prefix}${crypto.randomUUID()}.jpg`;
      planned.set(src, path);
      await api.uploadFile(bucket, path, toBlob(src)).catch((error) => { if (isThere(error)) return; throw error.code === '403' ? new api.ApiError(t('image.quota'), error) : error; });
      uploaded.set(src, path);
    }
    await store(images.map((src) => pathOfUrl.get(src) ?? uploaded.get(src)));
  } catch (error) {
    if (error.status >= 400 && error.status < 500) { await dropFiles(bucket, fresh.map((src) => uploaded.get(src) ?? planned.get(src))); forget(); }
    throw error;
  }
  forget();
}
/** Dọn tệp không còn dùng. Lỗi ở đây không ảnh hưởng tin hay bài đã lưu. */
export const dropFiles = async (bucket, paths) => { const list = paths.filter(Boolean); if (list.length) await api.removeFiles(bucket, list).catch(() => {}); };
/* Xóa tin, bài: database bỏ luôn danh sách ảnh cùng dòng đó. Mất câu trả lời rồi bấm xóa lại thì không đọc được nữa,
   nên nhớ đường dẫn từ lần trước tới khi dọn xong. */
const doomed = new Map();
export function toDrop(id, paths) {
  const all = [...new Set([...(doomed.get(id) ?? []), ...paths])];
  doomed.set(id, all);
  return async (bucket) => { await dropFiles(bucket, all); doomed.delete(id); };
}
