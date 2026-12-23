// Chat giữa người mua và người bán. Người gửi, quyền và giới hạn đều do database quyết định; ở đây không truyền mã người gửi.
import { t } from '../core/i18n.js';
import { isDemo } from '../core/config.js';
import { readStore, writeStore } from '../core/storage.js';
import * as api from './supabase.js';
import { getUser, requireUser, onSessionChange } from './session.js';
import { onPing } from './realtime.js';
import { listingPhoto, photosOfPeople } from './live/files.js';

export const MESSAGE_LIMIT = 2000;
const PAGE = 40;

const toConversation = (r) => ({ id: r.id, listingId: r.listing_id, title: r.listing_title, image: r.listing_image ? listingPhoto(r.listing_image) : null, otherId: r.other_id, otherName: r.other_name, isSeller: r.is_seller,
  lastBody: r.last_body ?? '', lastMine: Boolean(r.last_mine), lastAt: r.last_message_at, unread: r.unread, isBlocked: r.is_blocked });

/** Mở lại cuộc trò chuyện đã có về tin này, chưa có thì tạo. */
export async function startConversation(listingId) {
  requireUser();
  try { return await api.rpc('start_conversation', { p_listing: listingId }); } catch (error) { throw error.code === '22023' ? new Error(t('chat.error.own')) : error; } // khách đăng nhập xong mới biết là tin của mình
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
  const rows = await api.select('messages', [['select', 'id,sender_id,body,read_at,created_at,client_id'], ['conversation_id', `eq.${id}`], ['created_at', before && `lt.${before}`], ['order', 'created_at.desc,id.desc'], ['limit', PAGE]]);
  return { items: rows.reverse().map((r) => ({ id: r.id, clientId: r.client_id, body: r.body, isMine: r.sender_id === me.id, isRead: Boolean(r.read_at), createdAt: r.created_at })), hasMore: rows.length === PAGE };
}
export async function sendMessage(id, { clientId, body }) {
  requireUser();
  const [row] = await api.rpc('send_message', { p_conversation: id, p_body: body, p_client_id: clientId });
  return { id: row.id, clientId, body, isMine: true, isRead: false, createdAt: row.created_at };
}
export async function markConversationRead(id) { await api.rpc('mark_conversation_read', { p_conversation: id }); unread = null; }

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
  writeStore('outbox', { userId: me.id, items });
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

/** Quản trị viên: đoạn chat đi kèm một báo cáo đang mở. Mỗi lần mở đều được ghi nhật ký. */
export const readReportedChat = async (report) => (await api.rpc('admin_report_chat', { p_report: report })).map((m) => ({ name: m.sender_name ?? t('member'), body: m.body, createdAt: m.created_at }));
