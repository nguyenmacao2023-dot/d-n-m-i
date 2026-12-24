// Báo tức thì qua Supabase Realtime. Mỗi người chỉ nghe kênh "user:<mã của mình>", database kiểm tra quyền lúc vào kênh.
// Kênh chỉ báo "cuộc trò chuyện này có thay đổi"; nội dung luôn được đọc lại qua API nên không thể lộ ở đây.
import { SUPABASE_URL, SUPABASE_KEY, isDemo } from '../core/config.js';
import { accessToken } from './supabase.js';
import { getUser, onSessionChange } from './session.js';

const WAIT = [1000, 2000, 5000, 10000, 30000];
const listeners = new Set();
let socket = null;
let live = false;
let probe = null; // thử xem kết nối đang có còn sống không
let tries = 0;
let retry;

/** fn({ event: 'message' | 'read' | 'call' | 'sync', conversationId, callId }). sync: vừa nối lại, có thể đã lỡ tin. Trả về hàm hủy. */
export function onPing(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export const isLive = () => live;
const emit = (ping) => [...listeners].forEach((fn) => fn(ping));

async function connect() {
  clearTimeout(retry);
  const me = getUser();
  if (!me || socket || !SUPABASE_URL) return;
  let token;
  try { token = await accessToken(); } catch { again(); return; } // mất mạng
  if (!token || socket || getUser()?.id !== me.id) return;
  const ws = new WebSocket(`${SUPABASE_URL.replace('http', 'ws')}/realtime/v1/websocket?apikey=${SUPABASE_KEY}&vsn=1.0.0`);
  socket = ws;
  const topic = `realtime:user:${me.id}`;
  let ref = 0;
  let waiting = null; // nhịp tim chưa được trả lời
  let beat;
  const push = (to, event, payload) => { ref += 1; ws.send(JSON.stringify({ topic: to, event, payload, ref: String(ref), join_ref: '1' })); return String(ref); };
  const drop = () => {
    clearInterval(beat);
    if (socket !== ws) return;
    socket = null;
    live = false;
    probe = null;
    if (getUser()) again();
  };
  ws.onopen = () => {
    push(topic, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [], private: true }, access_token: token });
    beat = setInterval(async () => {
      if (waiting) { ws.close(); drop(); return; } // đường truyền đã chết mà trình duyệt chưa biết
      waiting = push('phoenix', 'heartbeat', {});
      const now = await accessToken().catch(() => token);
      if (now && now !== token && ws.readyState === WebSocket.OPEN) { token = now; push(topic, 'access_token', { access_token: now }); }
    }, 25000);
  };
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.ref && m.ref === waiting) waiting = null;
    if (m.topic !== topic) return;
    if (m.event === 'phx_reply' && m.ref === '1') {
      if (m.payload.status !== 'ok') { ws.close(); return; }
      live = true;
      tries = 0;
      emit({ event: 'sync' });
    } else if (m.event === 'broadcast') emit({ event: m.payload.event, conversationId: m.payload.payload?.conversation_id, callId: m.payload.payload?.call_id });
    else if (m.event === 'phx_close' || m.event === 'phx_error') ws.close();
  };
  ws.onclose = drop;
  probe = () => {
    if (ws.readyState !== WebSocket.OPEN) return;
    waiting = push('phoenix', 'heartbeat', {});
    const asked = waiting;
    setTimeout(() => { if (waiting === asked) { ws.close(); drop(); } }, 4000);
  };
}
function again() { clearTimeout(retry); retry = setTimeout(connect, WAIT[Math.min(tries, WAIT.length - 1)]); tries += 1; }

export function initRealtime() {
  if (isDemo) return;
  let id = getUser()?.id;
  onSessionChange((user) => {
    if (user?.id === id) return;
    id = user?.id;
    const old = socket;
    socket = null;
    live = false;
    probe = null;
    tries = 0;
    old?.close();
    connect();
  });
  const wake = () => { if (document.visibilityState === 'visible') { tries = 0; if (socket) probe?.(); else connect(); emit({ event: 'sync' }); } };
  document.addEventListener('visibilitychange', wake); // điện thoại ngắt kết nối khi tắt màn hình
  window.addEventListener('online', wake);
  connect();
}
