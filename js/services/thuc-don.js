// "Thực đơn nhiều thứ tiếng": cửa vào cho giao diện. Tự chọn live/ (database theo supabase/proposals/thuc_don.sql và hàm thuc-don) hoặc demo/ (danh sách món mẫu, lưu trên máy).
import { isDemo, hasFeature } from '../core/config.js';
import { cleanMenu, readMenu, readScanned, readStored, goodMenuPhoto, MAX_MENU_PHOTOS } from '../core/thuc-don.js';
import { requireUser } from './session.js';

/** Trên web chính bật bằng LIVE_READY.thucDon (js/core/config.js). Chế độ xem thử luôn có, vì chỉ là mẫu. */
export const menuOn = () => isDemo || hasFeature('thucDon');
const impl = () => import(isDemo ? './demo/thuc-don.js' : './live/thuc-don.js');
const fail = (code, extra = {}) => Object.assign(new Error(code), { code, ...extra });

/** Thực đơn của một cửa hàng: { currency, items, checkedAt } hoặc null khi chưa có. Ai xem được cửa hàng thì xem được thực đơn. */
export async function getMenu(storeId) {
  if (!menuOn()) return null;
  return readStored(await (await impl()).get(storeId));
}

/**
 * Nhờ Sen đọc ảnh thực đơn. photos: 1–2 ảnh đã thu nhỏ (data URL). Chỉ chủ cửa hàng gọi được.
 * Trả về { doc_duoc, currency, rows, khong_ro, isSample }. Lỗi mang code: bad_photo, not_owner, too_many, not_ready, sign_in, server.
 */
export async function scanMenu(store, photos, { signal } = {}) {
  if (!menuOn()) throw fail('not_ready');
  if (store?.ownerId !== requireUser().id) throw fail('not_owner');
  if (!Array.isArray(photos) || !photos.length || photos.length > MAX_MENU_PHOTOS || !photos.every(goodMenuPhoto)) throw fail('bad_photo');
  // demo trả câu trả lời thô của AI mẫu (answer); live trả kết quả hàm thuc-don đã kiểm ở máy chủ (scanned). Cả hai đều được kiểm lại ở máy trước khi vẽ.
  const { answer, scanned, isSample = false } = await (await impl()).scan(store.id, photos, signal);
  const out = scanned === undefined ? readMenu(answer) : readScanned(scanned);
  if (!out) throw fail('server');
  return { ...out, isSample };
}

/**
 * Lưu thực đơn. checked: chủ quán đã bấm "Tôi đã kiểm"; chưa bấm thì không lưu (database cũng đòi như vậy).
 * Lỗi mang code: unchecked, not_owner, empty, too_many, no_name, bad_price (kèm at: dòng sai), too_fast.
 */
export async function saveMenu(store, { currency, rows, checked }) {
  if (store?.ownerId !== requireUser().id) throw fail('not_owner');
  if (checked !== true) throw fail('unchecked');
  const { menu, error, at } = cleanMenu({ currency, rows });
  if (error) throw fail(error, { at });
  await (await impl()).save(store.id, menu);
  return menu;
}

export async function dropMenu(store) {
  if (store?.ownerId !== requireUser().id) throw fail('not_owner');
  await (await impl()).drop(store.id);
}
