// Thông báo đẩy của trình duyệt này: bật, tắt, và giữ cho máy chủ luôn có địa chỉ đúng. Phần nhận và hiện thông báo nằm ở sw.js.
import { t, lang } from '../core/i18n.js';
import { isDemo } from '../core/config.js';
import { readStore, writeStore } from '../core/storage.js';
import * as api from './supabase.js';
import { getUser, onSessionChange, requireUser } from './session.js';

const WEEK = 7 * 86400000;
const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const registration = async () => (supported ? await navigator.serviceWorker.getRegistration() : null);
const subscription = async () => (await registration())?.pushManager.getSubscription() ?? null;
// Máy này đang báo cho ai: { userId, endpoint, lang, at }
const saved = () => readStore('push', null);

/** 'on', 'off', 'blocked' (người dùng đã chặn), 'install' (iPhone: phải thêm vào Màn hình chính), 'none' (trình duyệt không có). null: khách hoặc đang xem thử. */
export async function pushState() {
  if (isDemo || !getUser()) return null;
  if (!supported) return navigator.standalone === false ? 'install' : 'none'; // chỉ Safari trên iPhone, iPad có thuộc tính này
  if (Notification.permission === 'denied') return 'blocked';
  const sub = Notification.permission === 'granted' && saved()?.userId === getUser().id ? await subscription().catch(() => null) : null;
  return sub && sub.endpoint === saved().endpoint ? 'on' : 'off';
}

async function register() {
  const { id } = requireUser();
  await navigator.serviceWorker.register('sw.js');
  const { pushManager } = await navigator.serviceWorker.ready;
  const options = { userVisibleOnly: true, applicationServerKey: await api.pushKey() };
  // Đăng ký cũ dùng khóa khác thì phải bỏ đi rồi mới đăng ký lại được.
  const sub = await pushManager.subscribe(options).catch(async (error) => { const old = await pushManager.getSubscription(); if (!old) throw error; await old.unsubscribe(); return pushManager.subscribe(options); });
  const { p256dh, auth } = sub.toJSON().keys;
  const save = (p_lang) => api.rpc('save_push_device', { p_endpoint: sub.endpoint, p_p256dh: p256dh, p_auth: auth, p_lang });
  // Database cũ chỉ nhận vi, zh-CN, en (ràng buộc push_lang_known). Chưa chạy supabase/proposals/push_lang_id.sql thì máy tiếng Indonesia nhận thông báo bằng tiếng Anh. Tiếng Filipino chưa có chữ thông báo: luôn dùng tiếng Anh.
  await save(lang).catch((error) => { if (!['id', 'tl'].includes(lang) || error?.code !== '23514') throw error; return save('en'); }); // 23514: ràng buộc từ chối giá trị
  if (getUser()?.id !== id) { await sub.unsubscribe(); return; } // vừa đăng xuất trong lúc chờ
  writeStore('push', { userId: id, endpoint: sub.endpoint, lang, at: Date.now() });
}

/** Chưa hỏi quyền lần nào. Khi đó phải gọi enablePush ngay lúc bấm, không chờ gì trước, vì Safari chỉ cho hỏi trong lúc bấm. */
export const neverAsked = () => supported && Notification.permission === 'default';
export async function enablePush() {
  requireUser();
  const answer = await Notification.requestPermission();
  if (answer !== 'granted') throw new Error(t(answer === 'denied' ? 'push.denied' : 'push.notYet'));
  try { await register(); } catch (error) {
    if (error instanceof api.ApiError || error instanceof api.AuthRequiredError) throw error;
    console.warn('Thông báo đẩy', error);
    throw new Error(t('push.failed')); // trình duyệt không nối được dịch vụ đẩy, ví dụ đang ở chế độ ẩn danh
  }
}

/** Tắt trên máy này. Bỏ đăng ký ở trình duyệt là đủ để không nhận nữa, kể cả khi mất mạng; máy chủ tự dọn sau. */
export async function disablePush() {
  const sub = await subscription().catch(() => null);
  writeStore('push', null);
  await setPushShowsText(false).catch(() => {}); // người dùng sau trên máy này bắt đầu lại từ mức kín nhất
  if (!sub) return;
  await Promise.all([sub.unsubscribe(), getUser() && Promise.race([api.rpc('remove_push_device', { p_endpoint: sub.endpoint }).catch(() => {}), new Promise((done) => { setTimeout(done, 3000); })])]);
}
export const testPush = () => api.rpc('test_push', {});

/* Mặc định màn hình khóa chỉ báo có tin nhắn, không hiện nội dung. sw.js không đọc được localStorage nên lựa chọn nằm trong Cache. */
const TEXT = ['ctm-thong-bao', 'hien-noi-dung'];
export const pushShowsText = async () => { try { return Boolean(await (await caches.open(TEXT[0])).match(TEXT[1])); } catch { return false; } };
export async function setPushShowsText(on) { const box = await caches.open(TEXT[0]); if (on) await box.put(TEXT[1], new Response('1')); else await box.delete(TEXT[1]); }

/** Đóng các thông báo đã xem trong ứng dụng. prefix: 'chat-<mã>' hoặc 'notif-'; bỏ trống là tất cả. */
export async function closePush(prefix = '') {
  try { for (const n of await (await registration())?.getNotifications() ?? []) if (n.tag.startsWith(prefix)) n.close(); } catch { /* trình duyệt không hỗ trợ */ }
}

/** Thẻ mời bật thông báo: chỉ hiện khi bật được, và nghỉ một tháng sau khi bấm "Để sau". */
export const canInvite = async () => ['off', 'install'].includes(await pushState()) && !(readStore('pushLater', 0) > Date.now());
export const inviteLater = () => writeStore('pushLater', Date.now() + 30 * 86400000);

export function initPush(open) {
  if (isDemo || !supported) return;
  navigator.serviceWorker.addEventListener('message', ({ data, ports }) => {
    if (data?.ask === 'place') ports[0]?.postMessage(document.visibilityState === 'visible' ? location.hash : '');
    // Bấm vào thông báo là đã xem: số trên chuông không được đếm nó nữa.
    const [, seen] = /^notif-([\da-f-]{36})$/.exec(data?.tag ?? '') ?? [];
    if (seen && getUser()) import('./marketplace.js').then((m) => m.markNotificationsRead([seen])).catch(() => {});
    if (typeof data?.open === 'string' && data.open.startsWith('#/')) open(data.open);
  });
  const check = async () => {
    const mine = saved();
    // Đăng xuất, hết phiên, đổi người hoặc dữ liệu trên máy bị xóa: người sau không được nhận tin của người trước.
    if (!mine || mine.userId !== getUser()?.id) { if (await subscription()) await Promise.all([disablePush(), closePush()]); return; }
    if (Notification.permission !== 'granted') { writeStore('push', null); return; }
    const sub = await subscription();
    if (sub?.endpoint !== mine.endpoint || mine.lang !== lang || Date.now() - mine.at > WEEK) await register(); // trình duyệt đổi địa chỉ, hoặc người dùng đổi ngôn ngữ
  };
  const run = () => check().catch((error) => console.warn('Thông báo đẩy', error.message)); // mất mạng thì lần mở sau làm lại
  onSessionChange(run);
  run();
}
