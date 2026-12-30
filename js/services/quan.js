// Trang quán làm sẵn: báo cáo tuần của chủ cửa hàng và "Nhận quán" cho nơi trên bản đồ chưa có chủ.
// Cửa vào của dữ liệu: giao diện chỉ gọi qua đây; tự chọn live/ (database) hoặc demo/ (Xem thử, số mẫu, chỉ lưu trên máy).
import { isDemo, hasFeature } from '../core/config.js';
import { macaoToday } from '../core/format.js';
import { weekReport } from '../core/bao-cao-quan.js';
import { requireUser } from './session.js';

/** Trang "Quán của bạn tuần này". Chạy bằng store_stats sẵn có (merchant_pages.sql), nên đi cùng cờ quanHang. */
export const hasWeekReport = () => hasFeature('baoCaoQuan') && (isDemo || hasFeature('quanHang'));
/** "Nhận quán" và tờ mời quán: cần nhan_quan.sql. */
export const hasClaims = () => hasFeature('nhanQuan');
/* Bản đồ có cả công viên, nhà thờ, bệnh viện, hội nhóm: mấy nơi đó không có "chủ quán" để nhận. */
const NO_OWNER = ['cong-vien', 'the-thao', 'tam-linh', 'y-te', 'cong-dong', 'co-quan'];
/** Nơi trên bản đồ (bà con mách, hoặc nơi mẫu ở chế độ Xem thử) mà chủ quán nhận được: chưa có người làm nghề đứng tên, và đúng là một chỗ làm ăn. */
export const canClaim = (p) => hasClaims() && ['place', 'demo'].includes(p.source) && !p.owner && !NO_OWNER.includes(p.kind);
export const CLAIM_LIMITS = { note: 300, reply: 300 };
const source = () => import(isDemo ? './demo/quan.js' : './live/quan.js');

/** Cửa hàng của người đang đăng nhập: { stores, sample }. sample: quán mẫu của chế độ Xem thử khi tài khoản mẫu chưa mở quán nào. */
export async function myShops() { requireUser(); return (await source()).myShops(); }
/** Báo cáo 7 ngày của một cửa hàng của mình, xem weekReport trong core/bao-cao-quan.js. Database chỉ trả số liệu cho chủ và quản trị viên. */
export async function weekOf(storeId) { requireUser(); return weekReport(await (await source()).statRows(storeId), macaoToday()); }

/** Số điện thoại của quán: bỏ dấu cách, chấm, gạch, ngoặc; còn lại 8 tới 15 chữ số, có thể có dấu + ở đầu. Sai thì trả về ''. */
export const claimPhone = (text) => { const v = String(text ?? '').replace(/[\s.()-]/g, ''); return /^\+?\d{8,15}$/.test(v) ? v : ''; };
/** Nơi này đã có chủ chưa: { claimed, storeId, mine: { status, reply } | null }. null: máy chủ chưa có phần nhận quán. */
export const claimState = async (placeId) => (hasClaims() ? (await source()).state(placeId) : null);
/** Gửi yêu cầu nhận quán: phải đăng nhập. Yêu cầu vào hàng chờ, quản trị viên duyệt mới gắn. */
export async function sendClaim({ placeId, phone, note = '', storeId = null }) { requireUser(); return (await source()).claim({ placeId, phone: claimPhone(phone), note: note.trim(), storeId }); }
export async function dropClaim(placeId) { requireUser(); return (await source()).drop(placeId); }
/** Quản trị viên: yêu cầu đang chờ. null khi chưa bật, máy chủ chưa có, hoặc đang Xem thử. */
export const listClaims = async () => (isDemo || !hasClaims() ? null : (await source()).adminList());
/** false: yêu cầu vừa được xử lý ở nơi khác. */
export const reviewClaim = async (id, approve, reply = '') => (await source()).review(id, approve, reply.trim());
