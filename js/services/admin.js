// Việc của quản trị viên. Database tự kiểm tra quyền ở từng hàm; người khác gọi sẽ bị từ chối.
import * as api from './supabase.js';
import { photosOfPeople } from './live/files.js';

export const listReports = async (open) => (await api.rpc('admin_reports', { p_open: open })).map((r) => ({
  id: r.id, targetType: r.target_type, targetId: r.target_id, reason: r.reason, details: r.details ?? '', status: r.status, createdAt: r.created_at, reporterName: r.reporter_name ?? '', ownerId: r.owner_id, ownerName: r.owner_name ?? '',
  content: r.content, isHidden: r.is_hidden, link: r.target_type === 'place' && r.content !== null ? `#/ban-do/${r.target_id}` : r.owner_id === null ? null : r.listing_id ? `#/tin/${r.listing_id}` : r.post_id ? `#/bai/${r.post_id}` : r.target_type === 'profile' ? `#/nguoi-dung/${r.target_id}` : r.target_type === 'store' ? `#/cua-hang/${r.target_id}` : null }));
export const reviewReport = (id, status) => api.rpc('review_report', { p_report: id, p_status: status });
export const hideContent = (type, id, hidden) => api.rpc('moderate_content', { p_type: type, p_id: id, p_hidden: hidden });
export const setStoreVerified = (id, verified) => api.rpc('set_store_verified', { p_store: id, p_verified: verified });
export async function listMembers(query) {
  const rows = await api.rpc('admin_members', { p_query: query });
  const photoOf = await photosOfPeople(rows.map((m) => m.id));
  return rows.map((m) => ({ id: m.id, displayName: m.display_name, avatar: photoOf(m.id), username: m.username, role: m.role, createdAt: m.created_at }));
}
export const setRole = (id, role) => api.rpc('set_user_role', { p_user: id, p_role: role });
export const listRequests = async () => (await api.rpc('admin_merchant_requests', {})).map((r) => ({ id: r.id, userId: r.user_id, displayName: r.display_name, username: r.username, joinedAt: r.joined_at, shopName: r.shop_name, about: r.about, createdAt: r.created_at }));
export const reviewRequest = (id, approve, reply = '') => api.rpc('review_merchant_request', { p_id: id, p_approve: approve, p_reply: reply });
