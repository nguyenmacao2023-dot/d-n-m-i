// Đưa ứng dụng ra màn hình chính. Chrome trên Android và máy tính cho trang tự hỏi; iPhone chỉ làm được bằng tay trong nút Chia sẻ của Safari.
import { readStore, writeStore } from '../core/storage.js';
import { isApple, isAndroid, inAppBrowser } from '../core/device.js';

const WEEK = 7 * 86400000;
let offer = null;

/** Đang mở từ biểu tượng ngoài màn hình chính. iPhone báo bằng navigator.standalone, máy khác báo bằng display-mode. */
export const isApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

/** Nhớ là máy này đã cài. Trên Android, Chrome và ứng dụng dùng chung bộ nhớ nên mở bằng Chrome cũng biết; trên iPhone hai bên tách riêng, Safari chỉ biết khi người dùng bấm "đã cài". */
export const markInstalled = () => writeStore('appIn', true);
export const installLater = () => writeStore('appLater', Date.now() + WEEK);

/** Gọi một lần khi mở ứng dụng. onChange: chạy khi lời mời của trình duyệt vừa tới hoặc máy vừa cài xong. */
export function initInstall(onChange) {
  if (isApp()) markInstalled();
  const take = (e) => {
    e.preventDefault(); // đã có dải mời của mình: không để trình duyệt chèn thêm một dải nữa đè lên thanh dưới
    offer = e;
    if (!isApp() && readStore('appIn', false)) writeStore('appIn', false); // còn mời cài nghĩa là đã gỡ ra
    onChange('ready');
  };
  addEventListener('beforeinstallprompt', take);
  if (globalThis.installOffer) take(globalThis.installOffer); // tới sớm, js/boot.js giữ hộ
  addEventListener('appinstalled', () => { offer = null; markInstalled(); onChange('done'); });
}

/** 'done': đang mở từ màn hình chính. 'ready': hỏi được ngay. 'inapp': đang ở trong Facebook, WeChat..., phải mở ra trình duyệt trước. 'ios', 'android': làm bằng tay theo từng bước. 'manual': máy tính, làm trong menu của trình duyệt. */
export function installState() {
  if (isApp()) return 'done';
  if (offer) return 'ready';
  if (inAppBrowser) return 'inapp';
  if (isApple()) return 'ios';
  return isAndroid() ? 'android' : 'manual';
}

/** Có hiện dải mời ở đầu trang Chợ không: chỉ trên điện thoại, máy tính bảng, khi chưa cài và không vừa bấm tắt. */
export const canInviteInstall = () => (isApple() || isAndroid()) && !isApp() && !readStore('appIn', false) && !(readStore('appLater', 0) > Date.now());

/** @returns {Promise<boolean|null>} người dùng có đồng ý không; null khi trình duyệt không chịu hỏi. Mỗi lời mời của trình duyệt chỉ hỏi được một lần. */
export async function install() {
  const e = offer;
  offer = null;
  try { await e.prompt(); } catch (error) { console.warn(error); return null; }
  const yes = (await e.userChoice).outcome === 'accepted';
  if (yes) markInstalled(); else installLater();
  return yes;
}
