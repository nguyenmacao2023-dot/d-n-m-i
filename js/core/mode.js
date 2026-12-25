// Hai kiểu hiển thị: "basic" (mặc định, gọn) và "advanced" (đầy đủ, nhiều hình). Cùng chức năng, cùng dữ liệu.
import { readStore, writeStore } from './storage.js';

export const getMode = () => (readStore('mode', 'basic') === 'advanced' ? 'advanced' : 'basic');
export const applyMode = () => { document.documentElement.dataset.mode = getMode(); };
export function setMode(mode) { writeStore('mode', mode); applyMode(); }
