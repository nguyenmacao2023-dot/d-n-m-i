// Việc của quản trị viên. Database tự kiểm tra quyền ở từng hàm; người khác gọi sẽ bị từ chối.
import { t } from '../core/i18n.js';
import * as api from './supabase.js';
import { photosOfPeople } from './live/files.js';

export const listReports = async (open) => (await api.rpc('admin_reports', { p_open: open })).map((r) => ({
  id: r.id, targetType: r.target_type, targetId: r.target_id, reason: r.reason, details: r.details ?? '', status: r.status, createdAt: r.created_at, reporterName: r.reporter_name ?? '', ownerId: r.owner_id, ownerName: r.owner_name ?? '',
  content: r.content, isHidden: r.is_hidden, link: r.target_type === 'place' && r.content !== null ? `#/ban-do/${r.target_id}` : r.owner_id === null ? null : r.listing_id ? `#/tin/${r.listing_id}` : r.post_id ? `#/bai/${r.post_id}` : r.target_type === 'profile' ? `#/nguoi-dung/${r.target_id}` : r.target_type === 'store' ? `#/cua-hang/${r.target_id}` : null }));
/** Tên người thật đằng sau một tin hoặc bài ẩn danh. Database chỉ trả lời quản trị viên. */
export const anonAuthor = (kind, id) => api.rpc('admin_anon_author', { p_kind: kind, p_id: id });
/** Điền dòng "Người đăng thật" cho quản trị viên; người khác không có ô này nên không hỏi gì. */
export async function paintAnonAuthor(box, kind, id, label) {
  if (!box) return;
  const name = await anonAuthor(kind, id).catch((error) => { console.warn(error); return null; });
  if (name && box.isConnected) { box.textContent = `${label}: ${name}`; box.hidden = false; }
}
export const reviewReport = (id, status) => api.rpc('review_report', { p_report: id, p_status: status });
export const hideContent = (type, id, hidden) => api.rpc('moderate_content', { p_type: type, p_id: id, p_hidden: hidden });
export const setStoreVerified = (id, verified) => api.rpc('set_store_verified', { p_store: id, p_verified: verified });
/** Quản trị bỏ lời hẹn đến xác minh (chủ quán không còn chờ, hoặc đã hẹn nhầm). */
export const dismissVisit = (id) => api.rpc('dismiss_visit_request', { p_store: id });
export async function listMembers(query) {
  const rows = await api.rpc('admin_members', { p_query: query });
  const photoOf = await photosOfPeople(rows.map((m) => m.id));
  return rows.map((m) => ({ id: m.id, displayName: m.display_name, avatar: photoOf(m.id), username: m.username, role: m.role, createdAt: m.created_at }));
}
export const setRole = (id, role) => api.rpc('set_user_role', { p_user: id, p_role: role });
export const listRequests = async () => (await api.rpc('admin_merchant_requests', {})).map((r) => ({ id: r.id, userId: r.user_id, displayName: r.display_name, username: r.username, joinedAt: r.joined_at, shopName: r.shop_name, about: r.about, createdAt: r.created_at }));
export const reviewRequest = (id, approve, reply = '') => api.rpc('review_merchant_request', { p_id: id, p_approve: approve, p_reply: reply });
/** Mọi con số của Văn phòng mèo trong một lần hỏi (office.sql). */
export const readOffice = () => api.rpc('admin_office', {});
/** Chủ chợ xem rồi, tin này ổn: Bảo vệ thôi nhắc cho tới khi tin bị sửa. */
export const listingOk = (id, mark) => api.rpc('office_listing_ok', { p_listing: id, p_mark: mark });
/** Hỏi mèo. past: các câu trước, để mèo nhớ mạch chuyện. */
export async function askCat(desk, question, past) {
  try { return (await api.askOffice({ desk, question, past })).text; } catch (error) {
    if (error.status === 429) throw new api.ApiError(t('office.ask.limit'), error);
    if (error.status === 409) throw new api.ApiError(t('office.ask.resting'), error);
    if ([404, 502, 503].includes(error.status)) throw new api.ApiError(t('office.ask.failed'), error);
    throw error;
  }
}
/** Bật tắt một bé, hoặc đổi nhịp viết (phút) của Phóng viên. null: giữ nguyên. */
export const setCat = (desk, on, every = null) => api.rpc('admin_cat_set', { p_desk: desk, p_on: on, p_every: every });
export async function writeNow() {
  try { await api.rpc('press_now', {}); } catch (error) { throw error.code === 'CB030' ? new Error(t('office.press.resting')) : error.code === 'PT429' ? new Error(t('office.press.many')) : error; }
}
export const pressPosts = () => api.rpc('press_posts', {});
export const dropPress = (id) => api.rpc('press_drop', { p_id: id });
/** Ẩn hoặc hiện lại một nhóm tương trợ (groups.sql). */
export const hideGroup = (id, hidden) => api.rpc('admin_group_hide', { p_group: id, p_hidden: hidden });
