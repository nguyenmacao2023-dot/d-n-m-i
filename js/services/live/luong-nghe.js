// Lương thật của nghề mình trên database thật. Quyền, ngưỡng 5 người, làm tròn và giới hạn lượt do các hàm trong supabase/proposals/luong_nghe.sql giữ; ở đây chỉ gọi và đổi mã lỗi thành lời.
import { t } from '../../core/i18n.js';
import * as api from '../supabase.js';

const SAY = { PT429: 'lg.err.limit', 22023: 'lg.err.invalid', P0002: 'lg.err.gone' };
const missing = (error) => ['PGRST202', '42883'].includes(error.code); // máy chủ chưa chạy luong_nghe.sql
async function call(name, args) {
  try { return await api.rpc(name, args); } catch (error) {
    if (missing(error)) throw new api.ApiError(t('lg.err.off'), error);
    if (SAY[error.code]) throw new api.ApiError(t(SAY[error.code]), error);
    throw error;
  }
}
export const view = (job, area) => call('luong_xem', { p_job: job, p_area: area });
export const mine = async () => (await call('luong_cua_toi', {})) ?? [];
export const put = (d) => call('luong_bao', { p_job: d.job, p_area: d.area, p_pay: d.pay, p_meals: d.meals, p_housing: d.housing, p_overtime: d.overtime, p_fee: d.fee, p_nation: d.nation });
export const drop = (job) => call('luong_xoa', { p_job: job });
