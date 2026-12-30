// Lương thật của nghề mình: cửa vào của dữ liệu. Giao diện chỉ gọi qua đây; tự chọn live/ (database, supabase/proposals/luong_nghe.sql) hoặc demo/ (Xem thử, số mẫu).
// Không nơi nào trả về từng bản báo của người khác: chỉ có số gộp của một nghề, và các bản của chính người đang đăng nhập.
import { isDemo, hasFeature } from '../core/config.js';
import { readReport } from '../core/luong-nghe.js';
import { getUser, requireUser } from './session.js';

/** Có trang Lương thật của nghề mình hay không. Web chính chưa chạy luong_nghe.sql thì ẩn trang và mọi lối vào. */
export const hasPayReports = () => hasFeature('luongNghe');
const source = () => import(isDemo ? './demo/luong-nghe.js' : './live/luong-nghe.js');

/** Số gộp của một nghề ở một khu (bỏ trống là cả Macao). { enough: false, need } khi chưa đủ 5 người báo; đủ thì xem summarize() trong core/luong-nghe.js. */
export const viewPay = async (job, area = null) => (await source()).view(job, area || null);
/** Các bản của chính mình: [{ job, area, pay, meals, housing, overtime, fee, nation, counted }]. Khách thì là danh sách trống, không hỏi máy chủ. */
export const myPay = async () => (getUser() ? (await source()).mine() : []);
/** Báo hoặc sửa bản của mình cho một nghề: phải đăng nhập. Chỉ gửi các ô đã đọc qua readReport, không có chữ tự do nào đi theo. */
export async function savePay(values) {
  requireUser();
  const { data, errors } = readReport(values);
  if (Object.keys(errors).length) throw new Error('invalid');
  return (await source()).put(data);
}
/** Xóa bản của mình cho một nghề. */
export async function dropPay(job) { requireUser(); return (await source()).drop(job); }
