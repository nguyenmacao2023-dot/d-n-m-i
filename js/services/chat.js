// Chat giữa người mua và người bán, và nhắn thẳng từ trang cá nhân. Người gửi, quyền và giới hạn đều do database quyết định; ở đây không truyền mã người gửi.
import { t } from '../core/i18n.js';
import { isDemo } from '../core/config.js';
import { readStore, writeStore } from '../core/storage.js';
import { closePush } from './push.js';
import * as api from './supabase.js';
import { getUser, requireUser, onSessionChange } from './session.js';
import { onPing } from './realtime.js';
import { listingPhoto, photosOfPeople, signChatPhotos, uploadChatPhoto, showChatPhoto, dropChatPhoto, uploadChatMedia, signChatMedia, dropChatMedia } from './live/files.js';

export const MESSAGE_LIMIT = 2000;
export const PHOTO_LIMIT = 5; // số ảnh hoặc video mỗi lần gửi; mỗi tệp là một tin
export const FIRST_LIMIT = 2; // số tin mở đầu trước khi người nhận chấp nhận; database mới là nơi giữ giới hạn này
const PAGE = 40;

const toConversation = (r) => ({ id: r.id, listingId: r.listing_id, title: r.listing_title, image: r.listing_image ? listingPhoto(r.listing_image) : null, otherId: r.other_id, otherName: r.other_name, isSeller: r.is_seller,
  lastBody: r.last_body ?? '', lastMine: Boolean(r.last_mine), lastAt: r.last_message_at, unread: r.unread, isBlocked: r.is_blocked,
  // state: new, waiting, request, open, declined, closed (nghĩa của từng trạng thái ghi ở migration v17_message_requests).
  // Database chưa có phần yêu cầu trò chuyện thì mọi cuộc đều mở như trước và isFull là false: chưa gửi được video, tin thoại, vị trí.
  state: r.state ?? 'open', left: r.left_count ?? null, lastKind: r.last_kind ?? null, isFull: r.state !== undefined });

/** Mở lại cuộc trò chuyện đã có về tin này, chưa có thì tạo. */
export async function startConversation(listingId) {
  requireUser();
  try { return await api.rpc('start_conversation', { p_listing: listingId }); } catch (error) { throw error.code === '22023' ? new Error(t('chat.error.own')) : error; } // khách đăng nhập xong mới biết là tin của mình
}
/** Nhắn thẳng cho một người, không qua tin đăng. Hai người luôn dùng chung một cuộc. */
export async function startDirectConversation(userId) {
  requireUser();
  try { return await api.rpc('start_direct_conversation', { p_user: userId }); } catch (error) { throw error.code === '22023' ? new Error(t('chat.error.self')) : error; } // khách đăng nhập xong mới biết là mình
}
export async function listConversations() {
  requireUser();
  const items = (await api.rpc('my_conversations', {})).map(toConversation);
  const photoOf = await photosOfPeople(items.map((c) => c.otherId));
  return items.map((c) => ({ ...c, otherAvatar: photoOf(c.otherId) }));
}
export async function getConversation(id) {
  requireUser();
  const [row] = /^[\da-f-]{36}$/i.test(id) ? await api.rpc('my_conversations', { p_id: id }) : [];
  return row ? toConversation(row) : null;
}
const COLUMNS = 'id,sender_id,body,image_path,read_at,created_at,client_id';
const readMessages = (id, before, columns) => api.select('messages', [['select', columns], ['conversation_id', `eq.${id}`], ['created_at', before && `lt.${before}`], ['order', 'created_at.desc,id.desc'], ['limit', PAGE]]);
/** Từ cũ đến mới. before: thời điểm của tin cũ nhất đang có. */
export async function listMessages(id, before = null) {
  const me = requireUser();
  const rows = await readMessages(id, before, `${COLUMNS},media_path,media_kind,media_seconds,place`).catch((error) => { if (error.code !== '42703') throw error; return readMessages(id, before, COLUMNS); });
  const [photoOf, mediaOf] = await Promise.all([signChatPhotos(rows.map((r) => r.image_path).filter(Boolean)), signChatMedia(rows.map((r) => r.media_path).filter(Boolean))]);
  return { items: rows.reverse().map((r) => ({ id: r.id, clientId: r.client_id, body: r.body, photo: r.image_path && photoOf(r.image_path), media: r.media_path ? { kind: r.media_kind, seconds: r.media_seconds, url: mediaOf(r.media_path) } : null, place: r.place ?? null, call: r.media_kind === 'call' ? { seconds: r.media_seconds } : null,
    isMine: r.sender_id === me.id, isRead: Boolean(r.read_at), createdAt: r.created_at })), hasMore: rows.length === PAGE };
}
/** Trả lời yêu cầu trò chuyện. Chỉ người nhận gọi được; database kiểm tra. */
export async function respondRequest(id, accept) { requireUser(); await api.rpc('respond_chat_request', { p_conversation: id, p_accept: accept }); unread = null; }

const EXT = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'audio/mp4': 'm4a', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3' };
export const VIDEO_TYPES = Object.keys(EXT).filter((type) => type.startsWith('video/'));
const photoPath = (clientId) => `${requireUser().id}/${clientId}.jpg`;
const mediaPath = (clientId, type) => `${requireUser().id}/${clientId}.${EXT[type]}`;
/* Video và tin thoại đang chờ gửi: tệp nằm trong bộ nhớ, rời trang chat quay lại vẫn còn, đóng ứng dụng thì mất. */
const held = new Map();
onSessionChange(() => held.clear()); // máy dùng chung: người đăng nhập sau không thấy tệp của người trước
export const holdFile = (clientId, blob) => held.set(clientId, { blob, url: URL.createObjectURL(blob) }).get(clientId).url;

/** message: { clientId, body, photo | media: { kind, seconds, type } | place }. options: { onProgress(0..1), signal } cho tệp. */
export async function sendMessage(id, { clientId, body, photo = null, media = null, place = null }, options) {
  requireUser();
  const path = photo && photoPath(clientId);
  const file = media && held.get(clientId);
  const mediaAt = media && mediaPath(clientId, media.type);
  if (media && !file) throw new Error(t('chat.fileLost'));
  if (path) await uploadChatPhoto(path, photo, options);
  if (mediaAt) await uploadChatMedia(mediaAt, file.blob, options);
  const [row] = await api.rpc('send_message', { p_conversation: id, p_body: body, p_client_id: clientId, ...(path && { p_image: path }), ...(mediaAt && { p_media: mediaAt, p_kind: media.kind, p_seconds: media.seconds }), ...(place && { p_place: place }) });
  if (path) showChatPhoto(path, photo);
  if (mediaAt) showChatPhoto(mediaAt, file.url);
  held.delete(clientId);
  return { id: row.id, clientId, body, photo, media: media && { ...media, url: file.url }, place, isMine: true, isRead: false, createdAt: row.created_at };
}
/** Bỏ một tin chưa gửi được, kèm tệp đã lỡ tải lên. */
export function discardMessage(id, { clientId, photo, media }) {
  dropFromOutbox(id, [clientId]);
  held.delete(clientId);
  if (photo && getUser()) dropChatPhoto(photoPath(clientId));
  if (media && getUser()) dropChatMedia(mediaPath(clientId, media.type));
}
export async function markConversationRead(id) { closePush(`chat-${id}`); await api.rpc('mark_conversation_read', { p_conversation: id }); unread = null; }

export async function blockUser(id) { await api.insert('user_blocks', { blocker_id: requireUser().id, blocked_id: id }, { ignoreDuplicates: true }); }
export async function unblockUser(id) { await api.remove('user_blocks', [['blocker_id', `eq.${requireUser().id}`], ['blocked_id', `eq.${id}`]], 'blocked_id'); }

/* Tin chưa gửi được: giữ trên máy theo từng người để tải lại trang không mất chữ. Gửi lại dùng đúng mã cũ nên không bị lặp. */
export function readOutbox(id) { const box = readStore('outbox', null); return (box?.userId === getUser()?.id ? box.items[id] ?? [] : []).filter((m) => !m.media || held.has(m.clientId)).map((m) => (m.media ? { ...m, media: { ...m.media, url: held.get(m.clientId).url } } : m)); }
function changeOutbox(id, change) {
  const me = getUser();
  if (!me) return;
  const box = readStore('outbox', null);
  const items = { ...(box?.userId === me.id ? box.items : {}) };
  items[id] = change(items[id] ?? []);
  if (!items[id].length) delete items[id];
  // Ảnh có thể làm đầy bộ nhớ trình duyệt: khi đó chỉ giữ lại tin chữ, ảnh vẫn gửi được nếu chưa rời trang.
  if (!writeStore('outbox', { userId: me.id, items })) writeStore('outbox', { userId: me.id, items: Object.fromEntries(Object.entries(items).map(([k, list]) => [k, list.filter((m) => !m.photo)])) });
}
export const addToOutbox = (id, message) => changeOutbox(id, (list) => [...list, message]);
export const dropFromOutbox = (id, clientIds) => changeOutbox(id, (list) => list.filter((m) => !clientIds.includes(m.clientId)));
export const clearOutbox = () => writeStore('outbox', null);

let unread = null; // đếm lại tối đa mỗi nửa phút, hoặc ngay khi có tin
onSessionChange(() => { unread = null; });
onPing(() => { unread = null; });
export async function countMessages() {
  if (isDemo || !getUser()) return 0;
  if (!(unread?.at > Date.now() - 30000)) unread = { at: Date.now(), n: await api.rpc('unread_messages', {}).catch(() => unread?.n ?? 0) };
  return unread?.n ?? 0;
}

/** Quản trị viên: đoạn chat hoặc tin nhắn đi kèm một báo cáo đang mở. Mỗi lần mở đều được ghi nhật ký; ghi rồi kho mới cho xem ảnh. */
export async function readReportedChat(report) {
  const rows = await api.rpc('admin_report_chat', { p_report: report });
  const [photoOf, mediaOf] = await Promise.all([signChatPhotos(rows.map((m) => m.image_path).filter(Boolean)), signChatMedia(rows.map((m) => m.media_path).filter(Boolean))]);
  return rows.map((m) => ({ name: m.sender_name ?? t('member'), body: m.body, photo: m.image_path && photoOf(m.image_path), media: m.media_path ? { kind: m.media_kind, seconds: m.media_seconds, url: mediaOf(m.media_path) } : null, place: m.place ?? null, call: m.media_kind === 'call' ? { seconds: m.media_seconds } : null, createdAt: m.created_at }));
}
