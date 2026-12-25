// Gọi thoại: các lệnh gửi tới database. Ai được gọi ai, giới hạn và việc đóng cuộc gọi bị bỏ dở đều do database quyết định (supabase/migrations/20261224040000_v17_calls.sql).
import { t } from '../core/i18n.js';
import { isDemo, ICE_SERVERS } from '../core/config.js';
import { ApiError, rpc, select, relayKeys } from './supabase.js';
import { getUser, onSessionChange, requireUser } from './session.js';
import { getConversation } from './chat.js';
import { photosOfPeople } from './live/files.js';

const ERRORS = { CB001: 'call.error.blocked', CB006: 'call.error.off', CB007: 'call.error.already', PT429: 'call.error.many' };
const ask = (name, args = {}, options) => rpc(name, args, options).catch((error) => { throw ERRORS[error.code] ? new ApiError(t(ERRORS[error.code]), error) : error; });

let setting = null;
let relay = { until: 0, servers: null };
onSessionChange(() => { setting = null; relay = { until: 0, servers: null }; });
/** true, false: người này có nhận cuộc gọi không. null: khách, đang xem thử, máy không gọi được, hoặc database chưa có phần gọi thoại. */
export function callSetting() {
  if (isDemo || !getUser() || !window.RTCPeerConnection || !navigator.mediaDevices?.getUserMedia) return Promise.resolve(null);
  return setting ??= rpc('accepts_calls', {}).catch((error) => { if (error.code !== 'PGRST202') setting = null; return null; }); // mất mạng thì lần sau hỏi lại
}
export async function setCallSetting(on) { requireUser(); await ask('set_accepts_calls', { p_on: on }); setting = null; }

/** Các máy chủ giúp hai máy nối được với nhau. Hai mạng không cho nối thẳng thì phải có máy chủ trung chuyển; không xin được mã thì vẫn gọi, chỉ nối thẳng. */
export function iceServers() {
  if (Date.now() > relay.until) {
    const mine = { until: Date.now() + 600000 }; // hỏng thì 10 phút sau mới hỏi lại, để cuộc gọi nào cũng không phải chờ
    mine.servers = relayKeys().then((data) => {
      if (!data?.iceServers?.length) return ICE_SERVERS;
      mine.until = Date.now() + (data.ttl * 1000) / 2; // còn ít nhất nửa hạn cho cuộc gọi bắt đầu sau cùng
      return [...ICE_SERVERS, ...data.iceServers];
    }).catch(() => ICE_SERVERS);
    relay = mine;
  }
  return relay.servers;
}
/** Trả về 'ringing' hoặc 'busy'. */
export const startCall = (id, conversationId, offer) => ask('start_call', { p_id: id, p_conversation: conversationId, p_offer: offer });
export async function incomingCall() { const [row] = await ask('incoming_call'); return row ? { id: row.id, conversationId: row.conversation_id, offer: row.offer } : null; }
/** Đồng thời báo cho database biết máy này còn đang gọi. */
export async function callState(id) { const [row] = await ask('call_state', { p_id: id }, { timeout: 8000 }); return row ?? { status: 'ended', answer: null }; }
/** Cuộc gọi đến đã kết thúc: có phải bị nhỡ không. Từ chối ở tab hay máy khác thì database đánh dấu dòng cuộc gọi là đã đọc. */
export const wasMissed = (id) => select('messages', [['select', 'read_at'], ['client_id', `eq.${id}`]]).then(([row]) => !row?.read_at, () => true);
export const answerCall = (id, answer) => ask('answer_call', { p_id: id, p_answer: answer });
/** keepalive: lệnh vẫn đi tiếp khi trang đang đóng. */
export const endCall = (id) => ask('end_call', { p_id: id }, { keepalive: true });

export async function whoIs(conversationId) {
  const c = await getConversation(conversationId);
  return { name: c?.otherName ?? t('member'), photo: c ? (await photosOfPeople([c.otherId]).catch(() => () => null))(c.otherId) : null };
}
