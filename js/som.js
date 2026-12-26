// Chạy trước khi vẽ khung chờ trong index.html: chọn màu nền theo giờ Macao để buổi tối không chớp nền sáng.
// Là tệp thường (không phải module) để trình duyệt chờ nó; giữ thật ngắn. Kết quả phải giống looks() ở core/theme.js, tests/mo-nhanh.test.mjs so hai bên. Lỗi thì khung chờ có nền sáng.
(() => {
  const root = document.documentElement;
  let choice = null;
  try { choice = localStorage.getItem('ctm17:theme'); } catch { /* máy chặn kho lưu: theo giờ */ }
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Macau', hour: '2-digit', hourCycle: 'h23' }).format());
  let look = hour < 5 || hour >= 21 ? 'night' : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  const isDark = () => look === 'evening' || look === 'night';
  if (choice === '"light"' && isDark()) look = 'morning';
  if (choice === '"dark"' && !isDark()) look = 'night';
  root.dataset.time = look;
  if (isDark()) root.dataset.dark = '';
})();
