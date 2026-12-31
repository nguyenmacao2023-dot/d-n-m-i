// Trang để mở qua nửa đêm (giờ Macao) thì mọi chữ "còn 3 ngày", "hôm nay", "tháng này" phải sang ngày mới, không đợi người ta mở lại trang.
import { macaoToday } from '../core/format.js';

/** Gọi `paint` một lần mỗi khi ngày ở Macao đổi, cho tới khi rời trang (`signal` của mount). box đang giữ con trỏ thì đợi, để không giật mất ô đang gõ. */
export function onNewDay(box, signal, paint) {
  let shown = macaoToday();
  const look = () => {
    if (document.hidden || macaoToday() === shown || box.contains(document.activeElement)) return;
    shown = macaoToday();
    paint();
  };
  const timer = setInterval(look, 30000);
  document.addEventListener('visibilitychange', look, { signal });
  signal.addEventListener('abort', () => clearInterval(timer), { once: true });
}
