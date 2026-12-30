// Bản nháp của form đang viết, giữ trên máy này theo từng người dùng để rời trang hay mất mạng không mất chữ.
import { readStore, writeStore } from './storage.js';
import { getUser } from '../services/session.js';

export function readDraft(key, userId) {
  const draft = readStore(`draft:${key}`, null);
  return draft?.userId === userId ? draft.values : null;
}
const LEFT = 'drafts-off'; // người dùng tự đăng xuất hoặc xóa tài khoản trên máy này
/** Đã đăng xuất hoặc đổi người ở tab khác thì form còn mở ở đây không được ghi lại nháp. Phiên chỉ hết hạn thì vẫn ghi, để đăng nhập lại không mất chữ. */
export function writeDraft(key, userId, values) {
  const me = getUser();
  if (me ? me.id !== userId : readStore(LEFT, false)) return;
  if (me && readStore(LEFT, false)) writeStore(LEFT, false);
  writeStore(`draft:${key}`, { userId, values });
}
export const clearDraft = (key) => writeStore(`draft:${key}`, null);
export function clearDrafts() { ['listing', 'listing-edit', 'post', 'store'].forEach(clearDraft); clearGuestDraft('quick'); writeStore(LEFT, true); }
/* Sửa tin: nháp không chứa ảnh (ảnh nặng, bộ nhớ của trình duyệt chỉ vài MB và nháp nằm lại trên máy). Nó chỉ ghi các ảnh ĐÃ ĐĂNG đang được giữ và thứ tự của chúng,
   bằng số thứ tự trong tin đã đăng, kèm dấu của bộ ảnh lúc đó. Ảnh mới thêm chỉ được đếm, để lúc mở lại nói rõ là cần chọn lại. */
const photoMark = (list) => { let h = 0; for (const ch of list.join('\n')) h = (h * 31 + ch.codePointAt(0)) | 0; return `${list.length}:${h}`; };
export function photoDraft(posted, now) {
  const order = now.map((src) => posted.indexOf(src));
  return { photoOrder: order.filter((i) => i >= 0), newPhotos: order.filter((i) => i < 0).length, photoMark: photoMark(posted) };
}
/** Ảnh để mở lại form sửa, từ nháp và bộ ảnh tin đang có. note: '' ảnh như tin đã đăng; 'kept' đã mở lại thứ tự và ảnh đã bỏ; 'new' như 'kept' nhưng có ảnh mới thêm bị mất;
    'posted' nháp cũ chưa ghi ảnh, nháp hỏng, hoặc ảnh của tin đã đổi ở nơi khác: dùng ảnh của tin đã đăng. */
export function photosFromDraft(posted, draft) {
  const order = draft?.photoOrder;
  const fits = Array.isArray(order) && draft.photoMark === photoMark(posted) && order.every((i, n) => Number.isInteger(i) && i >= 0 && i < posted.length && order.indexOf(i) === n);
  if (!fits) return { photos: null, note: 'posted' };
  const photos = order.map((i) => posted[i]);
  return { photos, note: draft.newPhotos > 0 ? 'new' : photos.length === posted.length && order.every((i, n) => i === n) ? '' : 'kept' };
}
/* Mã tin đã đăng xong: hai tab có thể cùng giữ một nháp, tab gửi sau phải dùng mã mới để không ghi đè tin vừa đăng.
   Tin duyệt hộ (keep = false) chỉ nhớ trong tab: hai tab cùng duyệt một tin chờ thì vẫn chỉ ra một tin. */
const posted = new Set();
export const wasPosted = (id) => posted.has(id) || readStore('posted', []).includes(id);
export function markPosted(id, keep = true) {
  posted.add(id);
  if (keep) writeStore('posted', [...readStore('posted', []), id].slice(-20));
}
/* Khách viết trước, đăng nhập sau: giữ trong phiên của thẻ này (sessionStorage), đóng thẻ là hết, nên máy dùng chung không để lại số điện thoại. */
const GUEST = 'ctm17:guest-draft:';
export function writeGuestDraft(key, values) {
  const { images, ...rest } = values;
  // Ảnh có thể quá chỗ chứa: khi đó giữ phần chữ.
  for (const x of images?.length ? [values, rest] : [rest]) { try { sessionStorage.setItem(GUEST + key, JSON.stringify(x)); return; } catch { /* thử bản không ảnh */ } }
}
export function readGuestDraft(key) { try { return JSON.parse(sessionStorage.getItem(GUEST + key)); } catch { return null; } }
export function clearGuestDraft(key) { try { sessionStorage.removeItem(GUEST + key); } catch { /* không có gì để xóa */ } }
/** Nháp đã bấm gửi (isSent) mà chưa rõ kết quả thì hỏi xem đã tới nơi chưa. Tới rồi thì bỏ nháp: gửi lại dưới mã cũ sẽ đè lên bài đã đăng và làm mất ảnh của nó.
    find(mã) trả về bài đã lưu hoặc null; isSame(bài, nháp): vẫn là nội dung đó. Khác nội dung thì giữ chữ và dùng mã mới. */
export async function recallDraft(key, userId, find, isSame) {
  const draft = readDraft(key, userId);
  const sent = draft?.isSent ? await Promise.resolve(find(draft.draftId)).catch(() => null) : null;
  if (!sent) return { draft, wasSent: false };
  return isSame(sent, draft) ? { draft: null, wasSent: true } : { draft: { ...draft, draftId: undefined, isSent: false }, wasSent: false };
}
