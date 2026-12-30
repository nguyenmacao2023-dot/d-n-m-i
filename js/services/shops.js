// Việc riêng của cửa hàng: trang theo nghề, hẹn xác minh. Chỉ gọi khi hasShops (database thật đã chạy merchant_pages.sql).
import { t, lang } from '../core/i18n.js';
import { hasFeature } from '../core/config.js';
import * as api from './supabase.js';
import { requireUser } from './session.js';
import { storeWithPhotos, dropFiles } from './live/files.js';

const one = (id) => [['id', `eq.${id}`]];

export async function saveShopPage(store, { today, prices, photos }) {
  requireUser();
  const note = today.trim();
  // Bấm lưu lại đúng câu cũ, còn hạn hay đã hết, đều là tin mới của hôm nay.
  if (note && note === store.todayNote) await api.update('stores', one(store.id), { today_note: null });
  const [before] = await api.select('stores', [['select', 'gallery'], ...one(store.id)]);
  await storeWithPhotos('listing-images', photos, async (paths) => {
    const changed = await api.update('stores', one(store.id), { today_note: note || null, price_list: prices, gallery: paths });
    if (!changed) throw new api.ApiError(t('error.ownStoreOnly'), { status: 403 });
    await dropFiles('listing-images', (before?.gallery ?? []).filter((p) => !paths.includes(p)));
  });
}

export const cancelVisit = (id) => api.update('stores', one(id), { verify_asked_at: null });
/** Xin quản trị viên đến tận nơi. Giờ xin do database ghi. */
export const askVisit = (id) => api.update('stores', one(id), { verify_asked_at: new Date().toISOString() });
export const listVisitAsks = () => api.select('stores', [['select', 'id,name,area,address,verify_asked_at'], ['verify_asked_at', 'not.is.null'], ['is_hidden', 'eq.false'], ['order', 'verify_asked_at']]);

/* Số liệu cho chủ quán. Database không đếm chủ xem quán mình, và mỗi người một lần mỗi ngày. Đếm hỏng thì thôi, không làm phiền khách. */
export const logHit = (id, kind) => { api.rpc('log_store_hit', { p_store: id, p_kind: kind }).catch(() => {}); if (kind === 'view') logLang(id); };
/* "Khách đọc bằng tiếng gì" của báo cáo tuần: gửi kèm ngôn ngữ giao diện đang dùng, không kèm gì về người xem (bao_cao_quan.sql). Máy chủ chưa có hàm thì cả phiên thôi gọi. */
let canLang = hasFeature('ngonNguKhach');
function logLang(id) {
  if (canLang) api.rpc('log_store_lang', { p_store: id, p_lang: lang }).catch((error) => { if (['PGRST202', '42883'].includes(error?.code)) canLang = false; });
}
export async function weekStats(id) {
  const from = new Date(Date.now() - 6 * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Macau' });
  const rows = await api.select('store_stats', [['select', 'views,contacts,directions'], ['store_id', `eq.${id}`], ['day', `gte.${from}`]]);
  return rows.reduce((sum, r) => ({ views: sum.views + r.views, contacts: sum.contacts + r.contacts, directions: sum.directions + r.directions }), { views: 0, contacts: 0, directions: 0 });
}

/** Cho nổi 4 giờ; database giới hạn mỗi ngày một lượt, tắt sớm không trả lại lượt. */
export const boostStore = (id) => api.rpc('boost_store', { p_store: id });
export const unboostStore = (id) => api.rpc('unboost_store', { p_store: id });
