// Nạp ngôn ngữ trước, rồi mới nạp ứng dụng: mọi module phía sau gọi t() được ngay từ lúc khởi tạo.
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
