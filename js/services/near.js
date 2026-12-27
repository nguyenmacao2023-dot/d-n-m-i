// Quanh đây (supabase/proposals/quanh_day.sql): thành viên tự chia sẻ đang ở đâu, trong 1 tới 4 giờ. Ai thấy ai, khi nào ẩn, khi nào xóa đều do database quyết.
// Vị trí chỉ rời máy khi người dùng bấm Gửi. Máy chủ tự làm tròn về ô khoảng 250 m; ở đây làm tròn trước để điểm thật không ra khỏi máy.
import { t } from '../core/i18n.js';
import * as api from './supabase.js';
import { requireUser } from './session.js';
import { inMacao } from './bus.js';
import { personPhoto, listingPhoto, storeWithPhotos } from './live/files.js';
import { readStore, writeStore } from '../core/storage.js';

export const MOODS = [['nhau', '🍻'], ['cafe', '☕'], ['an', '🍜'], ['hat', '🎤'], ['thethao', '⚽'], ['dao', '🚶'], ['chan', '🥱'], ['khac', '✨']];
export const moodIcon = (id) => MOODS.find(([m]) => m === id)?.[1] ?? '✨';
export const HOURS = [1, 2, 4];
const ADULT = 'near-18';
export const isAdult = () => readStore(ADULT, false) === true;
export const setAdult = (yes) => writeStore(ADULT, yes);
/** Tâm của ô khoảng 250 m chứa điểm này. Trùng cách làm tròn trong near_put. */
export const blur = ({ lat, lng }) => ({ lat: Math.round(lat / 0.0023) * 0.0023, lng: Math.round(lng / 0.0025) * 0.0025 });

const KNOWN = { CB020: 'near.error.off', CB021: 'near.error.home', CB022: 'near.error.words', CB023: 'near.error.adult', PT429: 'near.error.many', P0002: 'near.error.gone' };
const say = (error) => { throw KNOWN[error.code] ? Object.assign(new Error(t(KNOWN[error.code])), { code: error.code }) : error; };
const call = (name, args = {}) => api.rpc(name, args).catch(say);

const item = (n) => ({ id: n.id, userId: n.user_id, name: n.display_name, avatar: personPhoto(n.avatar_url), mood: n.mood, body: n.body, lat: n.lat, lng: n.lng, spot: n.spot, isAll: n.is_all, createdAt: n.created_at, endsAt: n.ends_at, isMine: n.is_mine, held: n.held, joins: n.joins, likes: n.likes, talks: n.talks });
/** { off: chủ chợ đang tắt phần này, items }. Lượt của mình đứng đầu. */
export async function listNear() { const all = await call('near_list'); return { off: all.off, items: all.items.map(item).filter((n) => Date.parse(n.endsAt) > Date.now()) }; }
export const readStory = async (id) => (await call('near_story', { p_id: id })).map((x) => ({ id: x.id, kind: x.kind, body: x.body, image: x.image ? listingPhoto(x.image) : null, zone: x.zone, createdAt: x.created_at, userId: x.user_id, name: x.display_name, avatar: personPhoto(x.avatar_url), isMine: x.is_mine }));
export function validateNear(input) {
  const errors = {};
  if (!input.mood) errors.mood = t('near.error.mood');
  if (!input.body?.trim()) errors.body = t('near.error.body');
  if (!input.at) errors.pin = t('sug.error.pin'); else if (!inMacao(input.at)) errors.pin = t('sug.error.outside');
  if (input.where === 'spot' && !input.spot?.trim()) errors.spot = t('near.error.spot');
  if (!input.adult) errors.adult = t('near.error.adult');
  return errors;
}
export function putNear(input) {
  requireUser();
  const isSpot = input.where === 'spot';
  const at = isSpot ? input.at : blur(input.at);
  return call('near_put', { p: { mood: input.mood, body: input.body.trim(), lat: at.lat, lng: at.lng, spot: isSpot ? input.spot.trim() : '', all: input.who === 'all', hours: Number(input.hours), adult: true } });
}
export const tellStory = ({ id, body, photos, zone }) => storeWithPhotos('listing-images', photos.slice(0, 1), ([image = '']) => call('near_say', { p_id: id, p_kind: 'note', p_body: body, p_image: image, p_zone: zone }));
export const moveNear = (id, at) => call('near_move', { p_id: id, p_lat: at.lat, p_lng: at.lng });
export const sayNear = (id, kind, body = '') => call('near_say', { p_id: id, p_kind: kind, p_body: body });
export const moreNear = () => call('near_more');
export const stopNear = () => call('near_off');
export const reportNear = (id, reason) => call('near_report', { p_id: id, p_reason: reason });
/* Quản trị viên: chỉ có chữ, không có vị trí. */
export const listHeld = () => call('near_admin');
export const reviewNear = (id, isFine) => call('near_review', { p_id: id, p_ok: isFine });
