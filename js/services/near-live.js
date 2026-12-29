// "Đi theo mình": trong lúc ứng dụng đang mở trên màn hình, máy gửi điểm mới lên máy chủ để hình của người chia sẻ chạy trên bản đồ.
// Đóng ứng dụng hay khóa máy thì trình duyệt ngừng cho lấy vị trí, hình đứng lại. Máy chủ chỉ giữ điểm mới nhất, không giữ đường đã đi.
// Nhà ở đâu chỉ ghi trên máy này: tới gần nhà thì máy báo "tạm ẩn" chứ không gửi điểm.
import { readStore, writeStore } from '../core/storage.js';
import { getUser } from './session.js';
import { metres, inMacao } from './bus.js';
import { trackNear, pauseNear, stopNear } from './near.js';

const KEY = 'near-live';
const HOME = 'near-home';
const HOME_M = 300;
const STEP_M = 12; // nhích chưa tới chừng này thì chưa gửi
const QUICK = 7000; // hai lần gửi cách nhau ít nhất
const BEAT = 60000; // đứng yên cũng báo một lần, để người khác biết ứng dụng vẫn đang mở
const BLUR_M = 500; // sai số hơn chừng này thì không dùng làm điểm chia sẻ
export const isRough = (at) => Boolean(at && at.accuracy > BLUR_M);
let run = null;
const listeners = new Set();

export const myHome = () => readStore(HOME, null);
export const setHome = (at) => writeStore(HOME, at && { lat: at.lat, lng: at.lng });
export const isNearHome = (at) => { const home = myHome(); return Boolean(home && at && metres(home, at) < HOME_M); };
/** null khi không chia sẻ. state: 'wait' đang tìm vị trí, 'ok', 'home' tạm ẩn vì gần nhà, 'denied' máy không cho lấy vị trí, 'outside' ngoài Macao, 'offline' chưa gửi được. */
export const liveNow = () => run && { id: run.id, endsAt: run.endsAt, state: run.state, asks: run.asks };
export function onLive(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const tell = () => listeners.forEach((fn) => fn(liveNow()));
const setState = (state) => { if (run && run.state !== state) { run.state = state; tell(); } };

/** Hỏi vị trí của máy một lần. */
export const locate = () => new Promise((done, fail) => {
  if (!navigator.geolocation) { fail(new Error('no-gps')); return; }
  navigator.geolocation.getCurrentPosition(({ coords }) => done({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }), fail, { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 });
});

async function send() {
  const mine = run;
  if (mine && Date.parse(mine.endsAt) <= Date.now()) { drop(); return; } // hết giờ thì dừng, kể cả khi đang không có vị trí
  if (!mine?.at || mine.busy || document.hidden) return; // chỉ gửi khi ứng dụng đang hiện trên màn hình
  if (Date.now() - mine.sentAt < QUICK) return; // nhịp kiểm tra bên dưới sẽ gửi sau
  const moved = !mine.sent || metres(mine.sent, mine.at) >= STEP_M;
  if (!moved && Date.now() - mine.sentAt < BEAT) return;
  if (!inMacao(mine.at)) { setState('outside'); return; }
  mine.busy = true;
  mine.sentAt = Date.now();
  try {
    if (isNearHome(mine.at)) {
      if (mine.state !== 'home') await pauseNear(mine.id);
      if (run === mine) setState('home');
      return;
    }
    const at = mine.at;
    const back = await trackNear(mine.id, at);
    if (run !== mine) return;
    if (!back) { drop(); return; } // đã tắt ở máy khác, hết giờ, hoặc chủ chợ bỏ
    mine.sent = at;
    const isNew = back.asks !== mine.asks || back.ends_at !== mine.endsAt;
    Object.assign(mine, { asks: back.asks, endsAt: back.ends_at });
    if (isNew) { save(); tell(); }
    setState('ok');
  } catch (error) { console.warn('Chưa gửi được vị trí', error.message); if (run === mine) setState('offline'); } finally { mine.busy = false; }
}
const save = () => writeStore(KEY, run && { id: run.id, endsAt: run.endsAt, user: run.user, isAwake: run.isAwake });
function watch() {
  if (!run) return;
  if (run.watching != null) navigator.geolocation.clearWatch(run.watching);
  if (!navigator.geolocation) { setState('denied'); return; }
  run.watching = navigator.geolocation.watchPosition(({ coords }) => {
    if (!run) return;
    const at = { lat: coords.latitude, lng: coords.longitude };
    // Quá lệch thì đợi lần sau. Lệch mà vẫn thấy đã rời xa điểm cũ thì thôi báo lại điểm cũ như thể còn đứng đó.
    if (coords.accuracy > BLUR_M) { if (run.at && metres(run.at, at) > coords.accuracy) run.at = null; return; }
    run.at = at;
    send();
  }, (error) => {
    if (error.code !== 1 || !run) return; // mất sóng định vị một lúc thì đợi, chỉ xử lý khi bị tắt quyền
    run.at = null;
    run.sent = null;
    setState('denied');
    pauseNear(run.id).catch((e) => console.warn('Chưa ẩn được điểm', e.message));
  }, { enableHighAccuracy: true, maximumAge: 5000 });
  if (run.isAwake) navigator.wakeLock?.request('screen').then((lock) => { if (run) run.lock = lock; else lock.release(); }, () => {}); // máy tiết kiệm pin có thể từ chối
}
const onShow = () => { if (!document.hidden && run) { run.at = null; watch(); } }; // vừa mở lại: hệ điều hành đã ngắt việc theo dõi vị trí
function drop() {
  if (!run) return;
  if (run.watching != null) navigator.geolocation?.clearWatch(run.watching);
  run.lock?.release().catch(() => {});
  clearInterval(run.timer);
  document.removeEventListener('visibilitychange', onShow);
  run = null;
  save();
  tell();
}
/** at: điểm vừa gửi lúc bấm "Lên bản đồ". isAwake: giữ màn hình sáng để hình chạy liền. */
export function startLive({ id, endsAt, at = null, isAwake = false }) {
  drop();
  run = { id, endsAt, user: getUser()?.id, isAwake, at, sent: at, sentAt: at ? Date.now() : 0, state: at ? 'ok' : 'wait', asks: 0, busy: false };
  save();
  run.timer = setInterval(send, 5000);
  document.addEventListener('visibilitychange', onShow);
  watch();
  tell();
}
/** Bấm thêm giờ thì máy đang gửi phải biết giờ mới, không thì tự dừng theo giờ cũ. */
export function extendLive(endsAt) { if (!run) return; run.endsAt = endsAt; save(); tell(); }
/** Mở lại ứng dụng khi lượt chia sẻ còn giờ thì chạy tiếp. */
export function resumeLive() {
  const kept = readStore(KEY, null);
  if (run || !kept) return;
  if (kept.user !== getUser()?.id || !(Date.parse(kept.endsAt) > Date.now())) { writeStore(KEY, null); return; }
  startLive(kept);
}
/** Ngừng gửi rồi xóa trên máy chủ. Ngừng gửi trước: mất mạng thì điểm mới cũng không lọt ra. */
export async function endLive() { drop(); await stopNear(); }
export const quietLive = drop;
