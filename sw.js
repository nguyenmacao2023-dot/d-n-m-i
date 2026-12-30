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

// Nội dung tin nhắn chỉ hiện trên màn hình khóa khi người dùng tự bật trong Cài đặt (js/services/push.js). Các câu chung của máy chủ (cuộc gọi nhỡ, đã gửi ảnh…) không lộ gì nên giữ nguyên.
const PLAIN = { vi: ['Bạn có tin nhắn mới', 'Cuộc gọi nhỡ', 'Đã gửi một ảnh', 'Đã gửi một video', 'Đã gửi tin nhắn thoại', 'Đã gửi một vị trí', 'Muốn trò chuyện với bạn. Mở để xem và chấp nhận.'],
  'zh-CN': ['你有新消息', '未接来电', '发送了一张图片', '发送了一段视频', '发送了一条语音', '发送了一个位置', '想和你聊天，打开查看并决定是否接受。'],
  en: ['You have a new message', 'Missed call', 'Sent a photo', 'Sent a video', 'Sent a voice message', 'Sent a location', 'Wants to chat with you. Open to view and accept.'],
  id: ['Ada pesan baru untukmu', 'Panggilan tak terjawab', 'Mengirim foto', 'Mengirim video', 'Mengirim pesan suara', 'Mengirim lokasi', 'Ingin mengobrol denganmu. Buka untuk melihat dan menerima.'],
  tl: ['May bago kang message', 'Missed call', 'Nagpadala ng photo', 'Nagpadala ng video', 'Nagpadala ng voice message', 'Nagpadala ng location', 'Gustong makipag-chat sa iyo. Buksan para tingnan at tanggapin.'] };
const showsText = async () => { try { return Boolean(await (await caches.open('ctm-thong-bao')).match('hien-noi-dung')); } catch { return false; } };
async function safeBody({ tag, body, lang, isCall }) {
  const plain = PLAIN[lang] ?? PLAIN.vi;
  return !tag.startsWith('chat-') || isCall || plain.includes(body) || await showsText() ? body : plain[0];
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => e.waitUntil((async () => {
  const { title = 'Chợ Việt Macao', body = '', url = '#/', tag = 'ctm', quiet = false, isCall = false, lang = 'vi' } = e.data?.json() ?? {};
  // Đang mở đúng cuộc trò chuyện đó thì tin đã hiện trên màn hình.
  if (!mustShow && (await Promise.all((await pages()).filter((p) => p.visibilityState === 'visible').map(placeOf))).includes(url)) return;
  // Có người gọi: trang nào đang mở trên màn hình cũng tự hiện cuộc gọi rồi.
  if (isCall && !mustShow && (await pages()).some((p) => p.visibilityState === 'visible')) return;
  await self.registration.showNotification(title, { body: await safeBody({ tag, body, lang, isCall }), tag, lang, renotify: !quiet, ...(isCall && { requireInteraction: true, vibrate: [400, 200, 400, 200, 400] }), icon: new URL('assets/brand/icon-192.png', home).href, badge: new URL('assets/brand/badge-96.png', home).href, data: { url } });
})()));

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = e.notification.data?.url ?? '#/';
  const { tag } = e.notification;
  e.waitUntil((async () => {
    const open = await pages();
    const page = open.find((p) => p.visibilityState === 'visible') ?? open[0];
    if (!page) { (await self.clients.openWindow(home + url))?.postMessage({ tag }); return; }
    page.postMessage({ open: url, tag });
    await page.focus();
  })());
});
