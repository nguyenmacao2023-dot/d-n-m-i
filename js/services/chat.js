// Chat giữa người mua và người bán, và nhắn thẳng từ trang cá nhân. Người gửi, quyền và giới hạn đều do database quyết định; ở đây không truyền mã người gửi.
import { t } from '../core/i18n.js';
import { isDemo } from '../core/config.js';
import { readStore, writeStore } from '../core/storage.js';
import { closePush } from './push.js';
import * as api from './supabase.js';
import { getUser, requireUser, onSessionChange } from './session.js';
import { onPing } from './realtime.js';
import { listingPhoto, photosOfPeople, signChatPhotos, uploadChatPhoto, showChatPhoto, dropChatPhoto } from './live/files.js';

export const MESSAGE_LIMIT = 2000;
export const PHOTO_LIMIT = 5; // số ảnh mỗi lần gửi; mỗi ảnh là một tin
const PAGE = 40;

const toConversation = (r) => ({ id: r.id, listingId: r.listing_id, title: r.listing_title, image: r.listing_image ? listingPhoto(r.listing_image) : null, otherId: r.other_id, otherName: r.other_name, isSeller: r.is_seller,
  lastBody: r.last_body ?? '', lastMine: Boolean(r.last_mine), lastAt: r.last_message_at, unread: r.unread, isBlocked: r.is_blocked });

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
/** Từ cũ đến mới. before: thời điểm của tin cũ nhất đang có. */
export async function listMessages(id, before = null) {
  const me = requireUser();
  const rows = await api.select('messages', [['select', 'id,sender_id,body,image_path,read_at,created_at,client_id'], ['conversation_id', `eq.${id}`], ['created_at', before && `lt.${before}`], ['order', 'created_at.desc,id.desc'], ['limit', PAGE]]);
  const photoOf = await signChatPhotos(rows.map((r) => r.image_path).filter(Boolean));
  return { items: rows.reverse().map((r) => ({ id: r.id, clientId: r.client_id, body: r.body, photo: r.image_path && photoOf(r.image_path), isMine: r.sender_id === me.id, isRead: Boolean(r.read_at), createdAt: r.created_at })), hasMore: rows.length === PAGE };
}
const photoPath = (clientId) => `${requireUser().id}/${clientId}.jpg`;
export async function sendMessage(id, { clientId, body, photo = null }) {
  requireUser();
  const path = photo && photoPath(clientId);
  if (path) await uploadChatPhoto(path, photo);
  const [row] = await api.rpc('send_message', { p_conversation: id, p_body: body, p_client_id: clientId, ...(path && { p_image: path }) });
  if (path) showChatPhoto(path, photo);
  return { id: row.id, clientId, body, photo, isMine: true, isRead: false, createdAt: row.created_at };
}
/** Bỏ một tin chưa gửi được, kèm ảnh đã lỡ tải lên. */
export function discardMessage(id, { clientId, photo }) { dropFromOutbox(id, [clientId]); if (photo && getUser()) dropChatPhoto(photoPath(clientId)); }
export async function markConversationRead(id) { closePush(`chat-${id}`); await api.rpc('mark_conversation_read', { p_conversation: id }); unread = null; }

export async function blockUser(id) { await api.insert('user_blocks', { blocker_id: requireUser().id, blocked_id: id }, { ignoreDuplicates: true }); }
export async function unblockUser(id) { await api.remove('user_blocks', [['blocker_id', `eq.${requireUser().id}`], ['blocked_id', `eq.${id}`]], 'blocked_id'); }

/* Tin chưa gửi được: giữ trên máy theo từng người để tải lại trang không mất chữ. Gửi lại dùng đúng mã cũ nên không bị lặp. */
export function readOutbox(id) { const box = readStore('outbox', null); return box?.userId === getUser()?.id ? box.items[id] ?? [] : []; }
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
  const photoOf = await signChatPhotos(rows.map((m) => m.image_path).filter(Boolean));
  return rows.map((m) => ({ name: m.sender_name ?? t('member'), body: m.body, photo: m.image_path && photoOf(m.image_path), createdAt: m.created_at }));
}
