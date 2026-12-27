// Địa điểm do cộng đồng đề xuất. Database quyết định ai gửi, ai duyệt, ai xem (supabase/migrations/20261224030000_v17_places.sql).
// Máy chủ chưa có bảng places thì các hàm đọc trả về null và ứng dụng tự ẩn chức năng này.
import { t } from '../core/i18n.js';
import { isDemo, hasFeature } from '../core/config.js';
import * as api from './supabase.js';
import { requireUser } from './session.js';
import { assertValid } from './rules.js';
import { inMacao } from './bus.js';
import { listingPhoto, storeWithPhotos } from './live/files.js';
import { writeStore } from '../core/storage.js';
import { version } from '../core/fresh.js';

/** Không có nhà trọ: không ai được ghim chỗ ở của người khác lên bản đồ. */
const isWide = () => hasFeature('banDoViet'); // ban_do_viet.sql: thêm loại, ảnh, hỏi thêm, lời mách
export const SUGGEST_KINDS = isWide() ? ['quan-an', 'cho-viet', 'rau-thit', 'do-san', 'lam-dep', 'sua-chua', 'gui-do', 'cong-dong'] : ['quan-an', 'cho-viet', 'cua-hang', 'dich-vu', 'cong-dong'];
export const PLACE_LIMITS = { name: 80, address: 200, about: 500, reply: 300 };
const COLUMNS = `id,name,kind,about,area,address,latitude,longitude,checked_at${isWide() ? ',photo' : ''}`;
const isId = (id) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
const missing = (error) => ['PGRST205', 'PGRST202', '42P01'].includes(error.code); // chưa có bảng hoặc hàm
const orNull = (error) => { if (missing(error)) return null; throw error; };

const withPhoto = (rows) => rows?.map((p) => (p.photo ? { ...p, photo: listingPhoto(p.photo) } : p)) ?? null;
let kept = null; // dùng lại trong một phút; máy này vừa ghi gì (duyệt, ẩn, đề xuất) thì đọc lại ngay
export async function listPlaces({ isFresh = false } = {}) {
  if (isDemo) return null;
  if (!isFresh && kept?.version === version() && kept.until > Date.now()) return kept.rows;
  const mine = { version: version(), until: Date.now() + 60000 };
  mine.rows = api.select('places', [['select', COLUMNS], ['order', 'name'], ['limit', 500]]).catch(orNull).then(withPhoto).catch((error) => { if (kept === mine) kept = null; throw error; });
  kept = mine;
  return mine.rows;
}
export async function getPlace(id) {
  if (isDemo || !isId(id)) return null;
  return withPhoto(await api.select('places', [['select', COLUMNS], ['id', `eq.${id}`]]).catch(orNull))?.[0] ?? null;
}
export function validatePlace(input) {
  const errors = {};
  const size = (s) => [...(s ?? '').trim()].length;
  if (size(input.name) < 2) errors.name = t('sug.error.name');
  if (!SUGGEST_KINDS.includes(input.kind)) errors.kind = t('sug.error.kind');
  if (!input.area) errors.area = t('error.chooseArea');
  if (!isWide() && size(input.address) < 3) errors.address = t('sug.error.address');
  if (!input.at) errors.pin = t('sug.error.pin'); else if (!inMacao(input.at)) errors.pin = t('sug.error.outside');
  return errors;
}
/** input.draftId do form giữ, để gửi lại sau khi mất mạng không sinh hai đề xuất. */
export async function suggestPlace(input) {
  requireUser();
  assertValid(validatePlace(input));
  const p_data = { name: input.name.trim(), kind: input.kind, area: input.area, address: input.address.trim(), about: (input.about ?? '').trim(), latitude: input.at.lat, longitude: input.at.lng };
  try {
    if (isWide()) await storeWithPhotos('listing-images', (input.photos ?? []).slice(0, 1), ([photo = '']) => api.rpc('suggest_spot', { p_id: input.draftId, p_data: { ...p_data, photo } }));
    if (isWide()) writeStore('da-them-cho', true); // trang Chợ hiện lời hỏi thêm của Thổ địa
    else await api.rpc('suggest_place', { p_id: input.draftId, p_data });
  } catch (error) {
    throw error.code === 'PT429' ? new Error(t('sug.error.many')) : error.code === 'CB005' ? new Error(t('sug.error.waiting')) : error;
  }
}
const spot = (p) => ({ id: p.id, name: p.name, kind: p.kind, about: p.about, area: p.area, address: p.address, lat: p.latitude, lng: p.longitude, photo: p.photo ? listingPhoto(p.photo) : null, ask: p.ask, status: p.status, reply: p.reply, createdAt: p.created_at });
/** Lời hỏi thêm: quản trị viên tự gõ, hoặc mã do Thổ địa đặt. */
export const askText = (ask) => (['photo', 'address'].includes(ask) ? t(`sug.ask.${ask}`) : ask);
export const myPlaces = async () => (isWide() ? (await api.rpc('my_spots', {}).catch(orNull))?.map(spot) ?? null : (await api.rpc('my_places', {}).catch(orNull))?.map((p) => ({ id: p.id, name: p.name, kind: p.kind, status: p.status, reply: p.reply, createdAt: p.created_at })) ?? null);

/* Quản trị viên. Người khác gọi sẽ bị database từ chối. */
export const listSuggestions = async () => (isDemo ? null : (await api.rpc('admin_places', {}).catch(orNull))?.map((p) => ({ id: p.id, name: p.name, kind: p.kind, about: p.about, area: p.area, address: p.address, lat: p.latitude, lng: p.longitude, createdAt: p.created_at, userId: p.user_id, displayName: p.display_name ?? '' })) ?? null);
/** result: 'approved' | 'checked' | 'rejected'. false: đề xuất đã được xử lý ở nơi khác. */
export async function reviewPlace(id, result, reply = '') {
  try { await api.rpc('review_place', { p_id: id, p_result: result, p_reply: reply }); return true; } catch (error) { if (error.code === 'P0002') return false; throw error; }
}

/** Bảng địa điểm của quản trị viên: { places, tips }. null: máy chủ chưa có. */
export async function listSpots() {
  const all = await api.rpc('admin_spots', {}).catch(orNull);
  return all && { places: all.places.map((p) => ({ ...spot(p), isHidden: p.is_hidden, isChecked: Boolean(p.checked_at), isOld: p.is_old, reports: p.reports, reportText: p.report_text ?? '', userId: p.user_id, displayName: p.display_name ?? '' })), tips: all.tips.map((x) => ({ id: x.id, placeId: x.place_id, placeName: x.place_name, body: x.body, createdAt: x.created_at, displayName: x.display_name })) };
}
/** result: 'approved' | 'checked' | 'rejected' | 'ask' | 'seen' | 'hide' | 'show'. false: đã được xử lý ở nơi khác. */
export async function reviewSpot(id, result, reply = '', edit = null) {
  const p_data = edit && { name: edit.name.trim(), kind: edit.kind, area: edit.area, address: edit.address.trim(), about: edit.about.trim() };
  try { await api.rpc('review_spot', { p_id: id, p_result: result, p_reply: reply, p_data }); return true; } catch (error) { if (error.code === 'P0002') return false; throw error; }
}
/* Lời mách của bà con ở từng nơi. Duyệt rồi mới hiện. */
export const listTips = async (placeId) => (await api.rpc('tips_of', { p_place: placeId }).catch(orNull))?.map((x) => ({ id: x.id, body: x.body, displayName: x.display_name, createdAt: x.created_at, isMine: x.is_mine })) ?? null;
export async function addTip({ id, placeId, placeName, body }) {
  requireUser();
  if ([...body.trim()].length < 3) throw new Error(t('tip.short'));
  try { await api.rpc('add_tip', { p_id: id, p_place: placeId, p_name: placeName, p_body: body.trim() }); } catch (error) { throw error.code === 'PT429' ? new Error(t('tip.many')) : error; }
}
export const showTip = (id) => api.rpc('show_tip', { p_id: id });
export const dropTip = (id) => api.rpc('drop_tip', { p_id: id });
