// Chạy trước khi vẽ khung chờ trong index.html: chọn màu nền theo giờ Macao để buổi tối không chớp nền sáng.
// Là tệp thường (không phải module) để trình duyệt chờ nó; giữ thật ngắn. Kết quả phải giống looks() ở core/theme.js, tests/mo-nhanh.test.mjs so hai bên. Lỗi thì khung chờ có nền sáng.
(() => {
  const root = document.documentElement;
  let choice = null;
  try { choice = localStorage.getItem('ctm17:theme'); } catch { /* máy chặn kho lưu: theo giờ */ }
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Macau', hour: '2-digit', hourCycle: 'h23' }).format());
  let look = hour < 5 || hour >= 21 ? 'night' : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  const isDark = () => look === 'evening' || look === 'night';
  const picked = { '"auto"': 'auto', '"light"': 'light', '"dark"': 'dark' }[choice] ?? 'light';
  if (picked === 'light' && isDark()) look = 'morning';
  if (picked === 'dark' && !isDark()) look = 'night';
  root.dataset.time = look;
  if (isDark()) root.dataset.dark = '';
  // Cỡ chữ người dùng chọn (js/core/text-size.js): đặt trước khi vẽ để trang không nhảy cỡ.
  let size = null;
  try { size = localStorage.getItem('ctm17:textSize'); } catch { /* cỡ thường */ }
  if (size === '"to"') root.dataset.chu = 'to';
  if (size === '"rat-to"') root.dataset.chu = 'rat-to';
  // Ngôn ngữ: đặt <html lang> trước khi vẽ để máy chọn đúng phông và trình đọc màn hình đọc đúng giọng ngay từ đầu.
  // Phải cho cùng kết quả với js/core/i18n.js (lựa chọn đã lưu, máy cũ giữ tiếng Việt, máy mới theo ngôn ngữ của máy); tests/ngon-ngu-may.test.mjs so hai bên.
  let said = null;
  let isOld = false;
  try { said = localStorage.getItem('ctm17:lang'); isOld = Object.keys(localStorage).some((k) => k.startsWith('ctm17:')); } catch { /* theo máy */ }
  const mine = { '"vi"': 'vi', '"zh-CN"': 'zh-CN', '"en"': 'en', '"id"': 'id', '"tl"': 'tl' }[said];
  const byDevice = () => {
    for (const tag of navigator.languages?.length ? navigator.languages : [navigator.language]) {
      const code = String(tag).toLowerCase().split(/[-_]/)[0];
      const to = { vi: 'vi', zh: 'zh-CN', id: 'id', in: 'id', ms: 'id', en: 'en', fil: 'tl', tl: 'tl' }[code];
      if (to) return to;
    }
    return 'en';
  };
  try { root.lang = mine ?? (said !== '"auto"' && isOld ? 'vi' : byDevice()); } catch { /* giữ lang="vi" của index.html */ }
  // Máy chủ dữ liệu ở xa: bắt tay nối sẵn ngay từ đây, trong lúc css và js còn đang tải, để lượt hỏi đầu tiên không phải chờ thêm. Không gửi dữ liệu gì.
  // Mỗi địa chỉ chính thức nối đúng database của nó, địa chỉ khác không nối đâu cả; phải khớp HOSTS và PROJECTS ở js/core/config.js (tests/mo-nhanh.test.mjs so hai bên).
  try {
    const db = { 'd-n-m-i-tau.vercel.app': 'oblkqkabncxrkmldsckv', 'd-n-m-i-git-preview-ui-nguyenmacao.vercel.app': 'orxwmpcytgmdqzpwbwqy' }[location.hostname];
    if (db) document.head.append(Object.assign(document.createElement('link'), { rel: 'preconnect', href: `https://${db}.supabase.co`, crossOrigin: 'anonymous' }));
  } catch { /* không nối sẵn thì chỉ chậm hơn một chút */ }
})();
// Mạng yếu làm rơi chính js/boot.js thì không còn mã nào chạy để báo, khung chờ đứng mãi: phải nghe từ đây (CSP cấm mã viết thẳng trong trang).
// Chữ giống hệt lời báo trong boot.js. "?.": bài thử chạy tệp này ngoài trình duyệt.
globalThis.addEventListener?.('error', (e) => {
  if (!e.target?.src?.endsWith('/js/boot.js')) return;
  const main = document.getElementById('main');
  main.innerHTML = '<section class="state" role="alert"><h2>Không tải được ứng dụng</h2><p>Kiểm tra mạng rồi thử lại.<br><span lang="zh-CN">加载失败，请检查网络后重试。</span><br><span lang="en">Could not load the app. Check your connection and try again.</span><br><span lang="id">Aplikasi gagal dimuat. Periksa koneksi lalu coba lagi.</span></p><button class="btn btn-primary">Tải lại · 重新加载 · Reload · Muat ulang</button></section>';
  main.querySelector('button').addEventListener('click', () => location.reload());
}, true);
