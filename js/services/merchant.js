// Đơn xin làm thương gia của chính mình. Chế độ xem thử mở được cửa hàng sẵn nên không cần đơn.
import { t } from '../core/i18n.js';
import * as api from './supabase.js';
import { requireUser } from './session.js';
import { validateMerchant, assertValid } from './rules.js';

export async function getMyRequest() {
  const [r] = await api.select('merchant_requests', [['select', 'id,shop_name,about,status,reply,created_at'], ['user_id', `eq.${requireUser().id}`]]);
  return r ? { id: r.id, shopName: r.shop_name, about: r.about, status: r.status, reply: r.reply, createdAt: r.created_at } : null;
}
/** false: không có gì để gửi, vì đã là thương gia hoặc đang có đơn khác chờ duyệt. */
export async function sendRequest(input) {
  assertValid(validateMerchant(input));
  try { return await api.rpc('request_merchant', { p_shop: input.shopName.trim(), p_about: input.about.trim() }); } catch (error) { throw error.code === 'PT429' ? new Error(t('merchant.error.many')) : error; }
}
/** false: đơn vừa được trả lời nên không rút được nữa. */
export const withdrawRequest = async () => await api.remove('merchant_requests', [['user_id', `eq.${requireUser().id}`], ['status', 'eq.pending']], 'user_id') > 0;
