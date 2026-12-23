// Nạp ngôn ngữ trước, rồi mới nạp ứng dụng: mọi module phía sau gọi t() được ngay từ lúc khởi tạo.
// Mở từ liên kết chia sẻ (/tin/<mã>, xem api/page.mjs): đổi về địa chỉ trong ứng dụng trước khi mọi thứ khác chạy.
const shared = !location.hash && /^\/(tin|cua-hang|bai|dia-diem|co-quan|su-kien)\/([a-z0-9-]+)\/?$/i.exec(location.pathname);
if (shared) history.replaceState(null, '', `/#/${shared[1]}/${shared[2]}`);

// Ảnh lớn nhất của trang chủ: gọi ngay, không chờ mã chạy xong mới biết là cần.
if (/^(#\/(\?|$)|$)/.test(location.hash)) new Image().src = 'assets/brand/sky-macao.svg';

// Mạng yếu làm rơi một tệp thì cả ứng dụng không chạy: phải nói ra và cho tải lại, không để trang trắng.
try {
  await (await import('./core/i18n.js')).loadLanguage();
  await import('./main.js');
} catch (error) {
  console.error(error);
  const main = document.getElementById('main');
  if (!main.querySelector(':scope > :not(noscript)')) {
    main.innerHTML = '<section class="state" role="alert"><h2>Không tải được ứng dụng</h2><p>Kiểm tra mạng rồi thử lại.<br><span lang="zh-CN">加载失败，请检查网络后重试。</span><br><span lang="en">Could not load the app. Check your connection and try again.</span></p><button class="btn btn-primary">Tải lại · 重新加载 · Reload</button></section>';
    main.querySelector('button').addEventListener('click', () => location.reload());
  }
}
