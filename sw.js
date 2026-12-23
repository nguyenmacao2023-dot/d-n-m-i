// Nhận thông báo đẩy khi ứng dụng đang đóng. Không lưu đệm trang nào, nên không bao giờ giữ lại bản cũ của ứng dụng.
const home = self.registration.scope;
// Safari thu hồi quyền nếu nhận mà không hiện, nên ở đó luôn hiện.
const mustShow = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium/.test(navigator.userAgent);
// Trang Quyền riêng tư chỉ có chữ, không nhận được lệnh mở và không hiện được cuộc gọi, nên không tính là ứng dụng.
const pages = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((p) => !/quyen-rieng-tu(\.html)?$/.test(new URL(p.url).pathname));
// Trình duyệt chỉ cho biết địa chỉ lúc trang được mở, không phải trang đang xem, nên phải hỏi. Trang không trả lời thì coi như không xem.
const placeOf = (page) => new Promise((done) => {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = ({ data }) => done(data);
  setTimeout(done, 500);
  page.postMessage({ ask: 'place' }, [port2]);
});

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => e.waitUntil((async () => {
  const { title = 'Chợ Tốt Macao', body = '', url = '#/', tag = 'ctm', quiet = false, isCall = false, lang = 'vi' } = e.data?.json() ?? {};
  // Đang mở đúng cuộc trò chuyện đó thì tin đã hiện trên màn hình.
  if (!mustShow && (await Promise.all((await pages()).filter((p) => p.visibilityState === 'visible').map(placeOf))).includes(url)) return;
  // Có người gọi: trang nào đang mở trên màn hình cũng tự hiện cuộc gọi rồi.
  if (isCall && !mustShow && (await pages()).some((p) => p.visibilityState === 'visible')) return;
  await self.registration.showNotification(title, { body, tag, lang, renotify: !quiet, ...(isCall && { requireInteraction: true, vibrate: [400, 200, 400, 200, 400] }), icon: new URL('assets/brand/icon-192.png', home).href, badge: new URL('assets/brand/badge-96.png', home).href, data: { url } });
})()));

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = e.notification.data?.url ?? '#/';
  e.waitUntil((async () => {
    const open = await pages();
    const page = open.find((p) => p.visibilityState === 'visible') ?? open[0];
    if (!page) { await self.clients.openWindow(home + url); return; }
    page.postMessage({ open: url });
    await page.focus();
  })());
});
