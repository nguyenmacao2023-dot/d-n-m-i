// Bàn phím ảo: ẩn thanh điều hướng, chừa chỗ cho bảng trượt và giữ ô đang nhập trong tầm nhìn.
// Android (interactive-widget=resizes-content) thu nhỏ cả trang; iOS chỉ thu nhỏ visualViewport.
const TYPING = 'input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]), textarea';
const MIN_KEYBOARD = 150; // px; nhỏ hơn mức này thường chỉ là thanh địa chỉ ẩn/hiện

export function initKeyboard() {
  const vv = window.visualViewport;
  if (!vv) return;
  const root = document.documentElement;
  const touch = window.matchMedia('(pointer: coarse)');
  let width = window.innerWidth;
  let tallest = 0;
  let open = false;

  const update = () => {
    const height = vv.height * vv.scale; // bù thao tác phóng to bằng hai ngón
    if (window.innerWidth !== width) { width = window.innerWidth; tallest = 0; } // xoay máy
    tallest = Math.max(tallest, height);
    const field = document.activeElement?.matches(TYPING) ? document.activeElement : null;
    const next = Boolean(field) && touch.matches && tallest - height > MIN_KEYBOARD;
    root.style.setProperty('--keyboard', next ? `${Math.max(0, Math.round(window.innerHeight - vv.offsetTop - height))}px` : '0px');
    if (next === open) return;
    open = next;
    document.body.classList.toggle('keyboard-open', open);
    if (open) reveal(field);
  };
  const reveal = (field) => requestAnimationFrame(() => field.scrollIntoView({ block: 'nearest' }));

  vv.addEventListener('resize', update);
  document.addEventListener('focusin', (e) => { update(); if (open && e.target.matches(TYPING)) reveal(e.target); });
  document.addEventListener('focusout', () => setTimeout(update, 60)); // chờ tiêu điểm sang ô kế tiếp
  update();
}
