// Kiểm tra lừa đảo trên database thật. Mọi quyền và giới hạn do các hàm trong supabase/proposals/scam_reports.sql giữ; ở đây chỉ gọi và đổi mã lỗi thành lời.
import { t } from '../../core/i18n.js';
import * as api from '../supabase.js';

const SAY = { PT429: 'scam.err.limit', 23505: 'scam.err.twice', 22023: 'scam.err.invalid', P0002: 'scam.err.gone' };
const missing = (error) => ['PGRST202', '42883'].includes(error.code); // máy chủ chưa chạy scam_reports.sql
async function call(name, args) {
  try { return await api.rpc(name, args); } catch (error) {
    if (missing(error)) throw new api.ApiError(t('scam.err.off'), error);
    if (SAY[error.code]) throw new api.ApiError(t(SAY[error.code]), error);
    throw error;
  }
}
export const check = (phone) => call('scam_check', { p_phone: phone });
export const report = ({ phone, kind, details }) => call('scam_report', { p_phone: phone, p_kind: kind, p_details: details });
export const dispute = ({ phone, note }) => call('scam_dispute', { p_phone: phone, p_note: note });
export async function adminList() {
  const data = await api.rpc('scam_admin_list', {}).catch((error) => { if (missing(error)) return null; throw error; });
  return data && {
    reports: (data.reports ?? []).map((r) => ({ id: r.id, hint: r.phone_hint, kind: r.kind, details: r.details, status: r.status, createdAt: r.created_at, userId: r.user_id, reporterName: r.reporter_name ?? '', same: r.same, approved: r.approved })),
    disputes: (data.disputes ?? []).map((d) => ({ id: d.id, hint: d.phone_hint, note: d.note, createdAt: d.created_at, userId: d.user_id, senderName: d.sender_name ?? '', approved: d.approved, pending: d.pending })),
  };
}
export const review = (id, approve) => call('scam_review', { p_id: id, p_approve: approve });
export const resolve = (id, remove) => call('scam_resolve', { p_dispute: id, p_remove: remove });
