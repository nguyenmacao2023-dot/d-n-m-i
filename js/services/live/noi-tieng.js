// "Tiếng nói được ở đây" trên database thật: chỉ gọi các hàm của supabase/proposals/noi_tieng.sql. Quyền do database giữ.
import * as api from '../supabase.js';

/* Máy chủ chưa chạy noi_tieng.sql: hỏi một lần rồi cả phiên thôi hỏi. */
let isMissing = false;
const missing = (error) => ['PGRST202', '42883'].includes(error.code);
async function call(name, args, fallback) {
  if (isMissing) return fallback;
  try { return await api.rpc(name, args); } catch (error) { if (!missing(error)) throw error; isMissing = true; return fallback; }
}
export const list = () => call('spoken_list', {}, null);
export const at = (kind, id) => call('spoken_at', { p_kind: kind, p_id: id }, []);
export const put = (kind, id, tongues) => call(kind === 'store' ? 'set_store_tongues' : 'set_place_tongues', kind === 'store' ? { p_store: id, p_tongues: tongues } : { p_place: id, p_tongues: tongues }, []);
