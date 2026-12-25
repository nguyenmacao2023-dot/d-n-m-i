// Trang app-ve.html: đưa mã đăng nhập tạm về app Android. Mã này vô dụng nếu không có khóa PKCE đang nằm trong app, nên ứng dụng khác lấy được cũng không vào được tài khoản.
const APP = 'com.chovietmacao.app';
const TEXT = {
  en: { title: 'Returning to the Chợ Việt app', text: 'If the app does not open by itself, tap the button below.', open: 'Open the Chợ Việt app', web: 'Use the website' },
  zh: { title: '正在返回 Chợ Việt 应用', text: '如果应用没有自动打开，请点下面的按钮。', open: '打开 Chợ Việt 应用', web: '使用网页版' },
};
const words = TEXT[navigator.language.slice(0, 2)];
if (words) {
  document.documentElement.lang = navigator.language.startsWith('zh') ? 'zh-CN' : 'en';
  document.querySelectorAll('[data-t]').forEach((x) => { x.textContent = words[x.dataset.t]; });
}
// Lỗi của Supabase có khi nằm sau dấu #.
const got = [new URLSearchParams(location.search), new URLSearchParams(location.hash.slice(1))];
const back = new URLSearchParams();
for (const name of ['code', 'error', 'error_code', 'error_description']) { const value = got.map((p) => p.get(name)).find(Boolean); if (value) back.set(name, value); }
const url = `intent://dang-nhap?${back}#Intent;scheme=${APP};package=${APP};end`;
document.querySelector('[data-open]').href = url;
history.replaceState(null, '', location.pathname); // không để mã trong lịch sử trình duyệt
if (back.size) location.replace(url);
