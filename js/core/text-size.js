// Cỡ chữ người dùng tự chọn trong Cài đặt: phóng cả nội dung (chữ, nút, biểu tượng, khoảng cách) bằng zoom ở css/modes.css.
// "thuong" thì không có thuộc tính nào, trang y như trước. js/som.js đặt thuộc tính này trước khi vẽ; tests/mo-nhanh.test.mjs so hai bên.
import { readStore, writeStore } from './storage.js';

export const SIZES = ['thuong', 'to', 'rat-to'];
export const textSize = () => { const c = readStore('textSize', 'thuong'); return SIZES.includes(c) ? c : 'thuong'; };
export function applyTextSize() {
  const size = textSize();
  if (size === 'thuong') delete document.documentElement.dataset.chu; else document.documentElement.dataset.chu = size;
}
export function setTextSize(size) { writeStore('textSize', size); applyTextSize(); }
