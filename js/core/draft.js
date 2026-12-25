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
export function clearDrafts() { ['listing', 'listing-edit', 'post', 'store'].forEach(clearDraft); writeStore(LEFT, true); }
/** Nháp đã bấm gửi (isSent) mà chưa rõ kết quả thì hỏi xem đã tới nơi chưa. Tới rồi thì bỏ nháp: gửi lại dưới mã cũ sẽ đè lên bài đã đăng và làm mất ảnh của nó.
    find(mã) trả về bài đã lưu hoặc null; isSame(bài, nháp): vẫn là nội dung đó. Khác nội dung thì giữ chữ và dùng mã mới. */
export async function recallDraft(key, userId, find, isSame) {
  const draft = readDraft(key, userId);
  const sent = draft?.isSent ? await Promise.resolve(find(draft.draftId)).catch(() => null) : null;
  if (!sent) return { draft, wasSent: false };
  return isSame(sent, draft) ? { draft: null, wasSent: true } : { draft: { ...draft, draftId: undefined, isSent: false }, wasSent: false };
}
