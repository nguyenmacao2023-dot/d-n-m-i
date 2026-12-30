// "Thực đơn nhiều thứ tiếng" trên dữ liệu thật: bảng thuc_don (đọc theo RLS), hàm save_thuc_don, delete_thuc_don (supabase/proposals/thuc_don.sql) và Edge Function thuc-don.
import * as api from '../supabase.js';

const coded = (error) => { throw Object.assign(error, { code: error.status === 429 || error.code === 'PT429' ? 'too_many' : error.status === 401 ? 'sign_in' : error.status === 403 || error.code === '42501' ? 'not_owner' : [404, 503].includes(error.status) ? 'not_ready' : error.code || 'server' }); };

export async function get(storeId) {
  const [row] = await api.select('thuc_don', [['select', 'currency,items,checked_at'], ['store_id', `eq.${storeId}`]]);
  return row ? { currency: row.currency, items: row.items, checkedAt: row.checked_at } : null;
}

export async function scan(storeId, photos, signal) {
  // Người dùng bấm Dừng, hoặc quá 95 giây (hàm tự bỏ cuộc sau 75 giây): đằng nào cũng thôi chờ.
  const late = AbortSignal.timeout(95000);
  return { scanned: await api.readMenu({ store: storeId, photos }, { signal: signal ? AbortSignal.any([signal, late]) : late }).catch(coded) };
}

/** p_checked: chủ quán đã bấm "Tôi đã kiểm". Database từ chối khi thiếu, khi không phải chủ, hoặc khi thực đơn sai khuôn. */
export const save = (storeId, menu) => api.rpc('save_thuc_don', { p_store: storeId, p_currency: menu.currency, p_items: menu.items, p_checked: true }).catch(coded);
export const drop = (storeId) => api.rpc('delete_thuc_don', { p_store: storeId }).catch(coded);
