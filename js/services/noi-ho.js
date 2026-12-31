// "Câu của tôi" trong trang Nói hộ: câu người dùng tự dán chữ Trung, chỉ lưu trên máy này (ctm17:noiHo), không gửi đi đâu.
import { readStore, writeStore } from '../core/storage.js';

export const MINE_LIMITS = { han: 120, mean: 120, count: 40 };
const KEY = 'noiHo';
const clean = (text, max) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
/** Các câu đã lưu, mới nhất trước: [{ id, han, mean }]. Dữ liệu hỏng trong máy thì bỏ qua từng dòng. */
export const myPhrases = () => (Array.isArray(readStore(KEY, [])) ? readStore(KEY, []) : []).filter((p) => p && typeof p.han === 'string' && p.han).map((p) => ({ id: String(p.id), han: p.han, mean: typeof p.mean === 'string' ? p.mean : '' }));
/** Lưu một câu. Trả về danh sách mới, hoặc null khi chữ trống hay máy không cho ghi. */
export function addMyPhrase({ han, mean }) {
  const row = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, han: clean(han, MINE_LIMITS.han), mean: clean(mean, MINE_LIMITS.mean) };
  if (!row.han) return null;
  const list = [row, ...myPhrases().filter((p) => p.han !== row.han)].slice(0, MINE_LIMITS.count);
  return writeStore(KEY, list) ? list : null;
}
export function dropMyPhrase(id) {
  const list = myPhrases().filter((p) => p.id !== id);
  writeStore(KEY, list);
  return list;
}
/* CHỖ NỐI DỊCH SAU NÀY: khi có hàm dịch đã được duyệt (người dùng gõ tiếng mình, máy chủ trả chữ Trung phồn thể), đổi canTranslate thành kiểm cờ
   và viết translateMine(text) gọi hàm đó; trang js/pages/noi-ho.js đã chừa sẵn nút "Sen dịch giúp" theo canTranslate(). Đợt này chưa nối: câu AI dịch chưa có người bản xứ duyệt. */
export const canTranslate = () => false;
export const translateMine = async () => { throw new Error('chưa nối dịch'); };
