// "Tiếng nói được ở đây" của cửa hàng và nơi bà con mách (supabase/proposals/noi_tieng.sql, cờ noiTieng).
// Cửa vào của dữ liệu: giao diện chỉ gọi qua đây; tự chọn live/ (database) hoặc demo/ (Xem thử, chỉ lưu trên máy).
// Cờ tắt, hoặc máy chủ chưa chạy noi_tieng.sql, thì mọi hàm đọc trả về rỗng và hàm ghi không làm gì: trang vẫn chạy bằng phần suy luận tiếng Việt và sổ lãnh sự.
import { isDemo, hasFeature } from '../core/config.js';
import { cleanTongues } from '../core/noi-tieng.js';

export const hasSaid = () => hasFeature('noiTieng');
const source = () => import(isDemo ? './demo/noi-tieng.js' : './live/noi-tieng.js');
const quiet = (fallback) => (error) => { console.warn('Tiếng nói được ở đây:', error.message); return fallback; };

/** { [mã cửa hàng hoặc mã nơi]: ['id', 'en'] } của những nơi đang hiện công khai. pending: mã các nơi còn chờ duyệt (chỉ quản trị viên nhận được). */
export async function listSpoken() {
  if (!hasSaid()) return { spoken: {}, pending: {} };
  const rows = await (await source()).list().catch(quiet(null));
  const spoken = {}; const pending = {};
  for (const r of [...(rows?.stores ?? []), ...(rows?.places ?? [])]) { const list = cleanTongues(r.tongues); if (list.length) (r.pending ? pending : spoken)[r.id] = list; }
  return { spoken, pending };
}
/** Các tiếng đã tick của một cửa hàng ('store') hoặc một nơi ('place'), để điền sẵn biểu mẫu. */
export const tonguesOf = async (kind, id) => (hasSaid() && id ? cleanTongues(await (await source()).at(kind, id).catch(quiet([]))) : []);
/** Ghi các tiếng đã tick. Hỏng (máy chủ chưa có, hết lượt) thì bỏ qua, không làm hỏng việc lưu cửa hàng hay gửi nơi mới. @returns {boolean} đã ghi được */
export async function saveTongues(kind, id, list) {
  if (!hasSaid() || !id) return false;
  return (await source()).put(kind, id, cleanTongues(list)).then(() => true, quiet(false));
}
