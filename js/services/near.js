// Quanh đây (supabase/proposals/quanh_day.sql): thành viên tự chia sẻ đang ở đâu, trong 1 tới 4 giờ. Ai thấy ai, khi nào ẩn, khi nào xóa đều do database quyết.
// Vị trí chỉ rời máy khi người dùng bấm Gửi; riêng "Đi theo mình" thì máy gửi tiếp trong lúc mở ứng dụng (near-live.js). Máy chủ tự làm tròn về ô khoảng 250 m; ở đây làm tròn trước để điểm thật không ra khỏi máy.
import { t } from '../core/i18n.js';
import * as api from './supabase.js';
import { requireUser } from './session.js';
import { inMacao, blur } from './bus.js';
import { personPhoto, listingPhoto, storeWithPhotos } from './live/files.js';
import { readStore, writeStore } from '../core/storage.js';

export const MOODS = [['nhau', '🍻'], ['cafe', '☕'], ['an', '🍜'], ['hat', '🎤'], ['thethao', '⚽'], ['dao', '🚶'], ['chan', '🥱'], ['khac', '✨']];
export const moodIcon = (id) => MOODS.find(([m]) => m === id)?.[1] ?? '✨';
export const HOURS = [0.5, 1, 2, 4];
const ADULT = 'near-18';
export const isAdult = () => readStore(ADULT, false) === true;
export const setAdult = (yes) => writeStore(ADULT, yes);

const KNOWN = { CB020: 'near.error.off', CB021: 'near.error.home', CB022: 'near.error.words', CB023: 'near.error.adult', CB024: 'near.error.pick', PT429: 'near.error.many', P0002: 'near.error.gone' };
const say = (error) => { throw KNOWN[error.code] ? Object.assign(new Error(t(KNOWN[error.code])), { code: error.code }) : error; };
const call = (name, args = {}) => api.rpc(name, args).catch(say);

const item = (n) => ({ id: n.id, userId: n.user_id, name: n.display_name, avatar: personPhoto(n.avatar_url), mood: n.mood, body: n.body, lat: n.lat, lng: n.lng, spot: n.spot, isAll: n.is_all, isFriends: Boolean(n.is_friends), isFriend: Boolean(n.is_friend), createdAt: n.created_at, endsAt: n.ends_at, isMine: n.is_mine, held: n.held, joins: n.joins, likes: n.likes, talks: n.talks,
  isLive: Boolean(n.is_live), isOpen: Boolean(n.is_open), isPick: Boolean(n.is_pick), isPaused: Boolean(n.is_paused), isExact: Boolean(n.is_exact), movedAt: n.moved_at ?? null, asked: n.asked ?? '', follows: Boolean(n.follows), pals: (n.pals ?? []).map((p) => ({ id: p.user_id, state: p.state, name: p.display_name, avatar: personPhoto(p.avatar_url) })) });
/** { off: chủ chợ đang tắt phần này, items }. Lượt của mình đứng đầu. */
export async function listNear() { const all = await call('near_list'); return { off: all.off, items: all.items.map(item).filter((n) => Date.parse(n.endsAt) > Date.now()) }; }
export const readStory = async (id) => (await call('near_story', { p_id: id })).map((x) => ({ id: x.id, kind: x.kind, body: x.body, image: x.image ? listingPhoto(x.image) : null, zone: x.zone, createdAt: x.created_at, userId: x.user_id, name: x.display_name, avatar: personPhoto(x.avatar_url), isMine: x.is_mine }));
export function validateNear(input) {
  const errors = {};
  if (!input.mood) errors.mood = t('near.error.mood');
  if (!input.body?.trim()) errors.body = t('near.error.body');
  if (input.who === 'pick' && !input.pals?.length) errors.who = t('near.error.pick');
  if (!input.at) errors.pin = t(input.where === 'live' ? 'near.error.gps' : 'sug.error.pin'); else if (!inMacao(input.at)) errors.pin = t('sug.error.outside');
  if (input.where === 'spot' && !input.spot?.trim()) errors.spot = t('near.error.spot');
  if (!input.adult) errors.adult = t('near.error.adult');
  return errors;
}
export function putNear(input) {
  requireUser();
  const isSpot = input.where === 'spot';
  const isLive = input.where === 'live';
  const at = isSpot || isLive ? input.at : blur(input.at);
  return call('near_put', { p: { mood: input.mood, body: input.body.trim(), lat: at.lat, lng: at.lng, spot: isSpot ? input.spot.trim() : '', all: input.who === 'all', ...(input.who === 'friends' && { friends: true }), hours: Number(input.hours), adult: true, ...(isLive && { live: true, open: Boolean(input.open) && input.who === 'all' }), ...(input.who === 'pick' && { pick: true, pals: input.pals }) } });
}
export const tellStory = ({ id, body, photos, zone }) => storeWithPhotos('listing-images', photos.slice(0, 1), ([image = '']) => call('near_say', { p_id: id, p_kind: 'note', p_body: body, p_image: image, p_zone: zone }));
export const moveNear = (id, at) => call('near_move', { p_id: id, p_lat: at.lat, p_lng: at.lng });
export const sayNear = (id, kind, body = '') => call('near_say', { p_id: id, p_kind: kind, p_body: body });
/** null: lượt đã tắt, máy phải thôi gửi. */
export const trackNear = (id, at) => call('near_track', { p_id: id, p_lat: at.lat, p_lng: at.lng });
export const pauseNear = (id) => call('near_pause', { p_id: id });
export const askNear = (id) => call('near_ask', { p_id: id });
export const answerNear = (userId, isOk) => call('near_answer', { p_user: userId, p_ok: isOk });
export const moreNear = () => call('near_more');
export const stopNear = () => call('near_off');
export const reportNear = (id, reason) => call('near_report', { p_id: id, p_reason: reason });
/* Quản trị viên: chỉ có chữ, không có vị trí. */
export const listHeld = () => call('near_admin');
export const reviewNear = (id, isFine) => call('near_review', { p_id: id, p_ok: isFine });
