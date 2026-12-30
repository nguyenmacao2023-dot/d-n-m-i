// Lớp chặn thứ hai, độc lập với core/config.js: ở mọi địa chỉ khác website chính thức, chính trình duyệt không cho gửi gì tới database thật (oblkqkabncxrkmldsckv).
if (location.hostname !== 'd-n-m-i-tau.vercel.app') {
  const rule = document.createElement('meta');
  rule.httpEquiv = 'Content-Security-Policy';
  const staging = 'orxwmpcytgmdqzpwbwqy.supabase.co';
  rule.content = `connect-src 'self' https://open.er-api.com https://tiles.openfreemap.org https://${staging} wss://${staging} https://*.r2.cloudflarestorage.com; img-src 'self' data: blob: https://${staging} https://tile.openstreetmap.org https://www.dsat.gov.mo; media-src 'self' blob: https://${staging} https://*.r2.cloudflarestorage.com`;
  document.head.append(rule);
}

// Lời mời cài của Chrome có thể tới trước khi ứng dụng tải xong: giữ lại cho services/install.js.
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); globalThis.installOffer = e; }, { once: true });

// Tô đúng buổi ngay từ đầu để không chớp nền sáng lúc đêm. Lỗi ở đây thì giữ giao diện sáng.
let period;
try { const theme = await import('./core/theme.js'); theme.applyTheme(); period = theme.periodAt(); } catch (error) { console.error(error); }

// Nạp ngôn ngữ trước, rồi mới nạp ứng dụng: mọi module phía sau gọi t() được ngay từ lúc khởi tạo.
// Mở từ liên kết chia sẻ hoặc từ Google (/tin/<mã>, /ty-gia, xem api/page.mjs): đổi về địa chỉ trong ứng dụng trước khi mọi thứ khác chạy.
const shared = !location.hash && (/^\/(tin|cua-hang|bai|dia-diem|co-quan|su-kien|danh-muc|phap-luat)\/([a-z0-9-]+)\/?$/i.exec(location.pathname) ?? /^\/(phap-luat|co-quan|dia-diem|su-kien|cua-hang|ban-do|xe-buyt|ty-gia|tinh-luong|chia-tien|giay-to|so-gui-tien|cau-noi|lich|thoi-tiet)\/?$/i.exec(location.pathname));
if (shared) { history.replaceState(null, '', `/#/${shared.slice(1).join('/')}`); document.documentElement.dataset.shared = '1'; }

// Ảnh lớn nhất của trang chủ (banner của buổi này, ui/day-banner.js): gọi ngay, không chờ mã chạy xong mới biết là cần.
const BANNER = { morning: 'quang-truong-senado', afternoon: 'dd-londoner', evening: 'dd-studio-city', night: 'dd-studio-city' };
if (/^(#\/(\?|$)|$)/.test(location.hash) && period) new Image().src = `assets/photos/macao/${BANNER[period]}.webp`;

// Mạng yếu làm rơi một tệp thì cả ứng dụng không chạy: phải nói ra và cho tải lại, không để trang trắng.
try {
  await (await import('./core/i18n.js')).loadLanguage();
  await import('./main.js');
} catch (error) {
  console.error(error);
  const main = document.getElementById('main');
  if (!main.querySelector(':scope > :not(noscript, [data-cho])')) {
    main.innerHTML = '<section class="state" role="alert"><h2>Không tải được ứng dụng</h2><p>Kiểm tra mạng rồi thử lại.<br><span lang="zh-CN">加载失败，请检查网络后重试。</span><br><span lang="en">Could not load the app. Check your connection and try again.</span><br><span lang="id">Aplikasi gagal dimuat. Periksa koneksi lalu coba lagi.</span></p><button class="btn btn-primary">Tải lại · 重新加载 · Reload · Muat ulang</button></section>';
    main.querySelector('button').addEventListener('click', () => location.reload());
  }
}
