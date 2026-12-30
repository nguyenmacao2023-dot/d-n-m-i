// Báo cáo tuần và nhận quán trên database thật. Quyền do database giữ: store_stats chỉ chủ và quản trị viên đọc (merchant_pages.sql),
// yêu cầu nhận quán chỉ đi qua các hàm của supabase/proposals/nhan_quan.sql. Ở đây chỉ gọi và đổi mã lỗi thành lời.
import { t } from '../../core/i18n.js';
import { hasFeature } from '../../core/config.js';
import { macaoToday } from '../../core/format.js';
import { dayBefore } from '../../core/bao-cao-quan.js';
import * as api from '../supabase.js';
import { listMyStores } from './marketplace.js';

export const myShops = async () => ({ stores: await listMyStores(), sample: null });

/* Cột langs (bao_cao_quan.sql) chưa có trên database nào: hỏi mà bị báo "không có cột" thì cả phiên thôi hỏi, báo cáo vẫn đủ ba con số. */
let hasLangs = hasFeature('ngonNguKhach');
export async function statRows(storeId) {
  const read = (columns) => api.select('store_stats', [['select', columns], ['store_id', `eq.${storeId}`], ['day', `gte.${dayBefore(macaoToday(), 13)}`], ['order', 'day']]);
  const BASE = 'day,views,contacts,directions';
  if (!hasLangs) return read(BASE);
  return read(`${BASE},langs`).catch((error) => { if (error.code !== '42703') throw error; hasLangs = false; return read(BASE); });
}

const SAY = { PT429: 'claim.err.limit', 23505: 'claim.err.twice', 22023: 'claim.err.phone', P0002: 'claim.err.gone', CB031: 'claim.err.taken' };
const missing = (error) => ['PGRST202', '42883'].includes(error.code); // máy chủ chưa chạy nhan_quan.sql
async function call(name, args) {
  try { return await api.rpc(name, args); } catch (error) {
    if (missing(error)) throw new api.ApiError(t('claim.err.off'), error);
    if (SAY[error.code]) throw new api.ApiError(t(SAY[error.code]), error);
    throw error;
  }
}
const isId = (id) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
export async function state(placeId) {
  if (!isId(placeId)) return null;
  const s = await api.rpc('claim_state', { p_place: placeId }).catch((error) => { if (missing(error)) return null; throw error; });
  return s && { claimed: Boolean(s.claimed), storeId: s.store_id ?? null, mine: s.mine ? { status: s.mine.status, reply: s.mine.reply ?? '' } : null };
}
export const claim = ({ placeId, phone, note, storeId }) => call('claim_place', { p_place: placeId, p_phone: phone, p_note: note, p_store: storeId });
export const drop = (placeId) => call('drop_claim', { p_place: placeId });
export async function adminList() {
  const rows = await api.rpc('admin_claims', {}).catch((error) => { if (missing(error)) return null; throw error; });
  return rows && rows.map((c) => ({ id: c.id, placeId: c.place_id, placeName: c.place_name, kind: c.kind, area: c.area, address: c.address ?? '', userId: c.user_id, displayName: c.display_name ?? '', phone: c.phone, note: c.note ?? '',
    createdAt: c.created_at, storeId: c.store_id ?? null, storeName: c.store_name ?? '', same: c.same ?? 1 }));
}
export async function review(id, approve, reply) {
  try { await api.rpc('review_claim', { p_id: id, p_approve: approve, p_reply: reply }); return true; } catch (error) {
    if (error.code === 'P0002') return false;
    if (SAY[error.code]) throw new api.ApiError(t(SAY[error.code]), error);
    throw error;
  }
}
