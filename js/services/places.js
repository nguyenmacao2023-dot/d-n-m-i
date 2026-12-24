// Địa điểm do cộng đồng đề xuất. Database quyết định ai gửi, ai duyệt, ai xem (supabase/migrations/20261224030000_v17_places.sql).
// Máy chủ chưa có bảng places thì các hàm đọc trả về null và ứng dụng tự ẩn chức năng này.
import { t } from '../core/i18n.js';
import { isDemo } from '../core/config.js';
import * as api from './supabase.js';
import { requireUser } from './session.js';
import { assertValid } from './rules.js';
import { inMacao } from './bus.js';
import { version } from '../core/fresh.js';

/** Không có nhà trọ: không ai được ghim chỗ ở của người khác lên bản đồ. */
export const SUGGEST_KINDS = ['quan-an', 'cho-viet', 'cua-hang', 'dich-vu', 'cong-dong'];
export const PLACE_LIMITS = { name: 80, address: 200, about: 500, reply: 300 };
const COLUMNS = 'id,name,kind,about,area,address,latitude,longitude,checked_at';
const isId = (id) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
const missing = (error) => ['PGRST205', 'PGRST202', '42P01'].includes(error.code); // chưa có bảng hoặc hàm
const orNull = (error) => { if (missing(error)) return null; throw error; };

let kept = null; // dùng lại trong một phút; máy này vừa ghi gì (duyệt, ẩn, đề xuất) thì đọc lại ngay
export async function listPlaces({ isFresh = false } = {}) {
  if (isDemo) return null;
  if (!isFresh && kept?.version === version() && kept.until > Date.now()) return kept.rows;
  const mine = { version: version(), until: Date.now() + 60000 };
  mine.rows = api.select('places', [['select', COLUMNS], ['order', 'name'], ['limit', 500]]).catch(orNull).catch((error) => { if (kept === mine) kept = null; throw error; });
  kept = mine;
  return mine.rows;
}
export async function getPlace(id) {
  if (isDemo || !isId(id)) return null;
  return (await api.select('places', [['select', COLUMNS], ['id', `eq.${id}`]]).catch(orNull))?.[0] ?? null;
}
export function validatePlace(input) {
  const errors = {};
  const size = (s) => [...(s ?? '').trim()].length;
  if (size(input.name) < 2) errors.name = t('sug.error.name');
  if (!SUGGEST_KINDS.includes(input.kind)) errors.kind = t('sug.error.kind');
  if (!input.area) errors.area = t('error.chooseArea');
  if (size(input.address) < 3) errors.address = t('sug.error.address');
  if (!input.at) errors.pin = t('sug.error.pin'); else if (!inMacao(input.at)) errors.pin = t('sug.error.outside');
  return errors;
}
/** input.draftId do form giữ, để gửi lại sau khi mất mạng không sinh hai đề xuất. */
export async function suggestPlace(input) {
  requireUser();
  assertValid(validatePlace(input));
  const p_data = { name: input.name.trim(), kind: input.kind, area: input.area, address: input.address.trim(), about: (input.about ?? '').trim(), latitude: input.at.lat, longitude: input.at.lng };
  try { await api.rpc('suggest_place', { p_id: input.draftId, p_data }); } catch (error) {
    throw error.code === 'PT429' ? new Error(t('sug.error.many')) : error.code === 'CB005' ? new Error(t('sug.error.waiting')) : error;
  }
}
export const myPlaces = async () => (await api.rpc('my_places', {}).catch(orNull))?.map((p) => ({ id: p.id, name: p.name, kind: p.kind, status: p.status, reply: p.reply, createdAt: p.created_at })) ?? null;

/* Quản trị viên. Người khác gọi sẽ bị database từ chối. */
export const listSuggestions = async () => (isDemo ? null : (await api.rpc('admin_places', {}).catch(orNull))?.map((p) => ({ id: p.id, name: p.name, kind: p.kind, about: p.about, area: p.area, address: p.address, lat: p.latitude, lng: p.longitude, createdAt: p.created_at, userId: p.user_id, displayName: p.display_name ?? '' })) ?? null);
/** result: 'approved' | 'checked' | 'rejected'. false: đề xuất đã được xử lý ở nơi khác. */
export async function reviewPlace(id, result, reply = '') {
  try { await api.rpc('review_place', { p_id: id, p_result: result, p_reply: reply }); return true; } catch (error) { if (error.code === 'P0002') return false; throw error; }
}
