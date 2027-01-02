// Giao diện theo giờ Macao. Khung giờ cấu hình ở PERIODS. Sáng và chiều dùng nền sáng gốc; tối và đêm nạp thêm css/night.css qua thuộc tính data-dark.
// JavaScript lỗi hoặc không chạy thì không có thuộc tính nào: trang giữ giao diện sáng.
import { readStore, writeStore } from './storage.js';

/** [tên, giờ bắt đầu theo Asia/Macau]. Sửa ở đây để đổi khung giờ; giữ thứ tự tăng dần. */
export const PERIODS = [['morning', 5], ['afternoon', 12], ['evening', 17], ['night', 21]];
export const CHOICES = ['auto', 'light', 'dark'];
const BAR = { morning: '#0e56d0', afternoon: '#0e56d0', evening: '#0b1020', night: '#0b1020' };

const hourIn = (date) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Macau', hour: '2-digit', hourCycle: 'h23' }).format(date));
/** Buổi theo giờ Macao. Trước giờ bắt đầu buổi sáng vẫn là đêm hôm trước. */
export const periodAt = (date = new Date()) => PERIODS.findLast(([, from]) => hourIn(date) >= from)?.[0] ?? 'night';
export const themeChoice = () => { const c = readStore('theme', 'light'); return CHOICES.includes(c) ? c : 'light'; };
const isDarkPeriod = (p) => p === 'evening' || p === 'night';
/** Buổi đang dùng để tô màu: người dùng chọn Sáng hoặc Tối thì giữ tông đó, không theo giờ. */
export function looks(now = new Date()) {
  const period = periodAt(now);
  const choice = themeChoice();
  if (choice === 'light') return isDarkPeriod(period) ? 'morning' : period;
  if (choice === 'dark') return isDarkPeriod(period) ? period : 'night';
  return period;
}

let shownPeriod = null;
let fadeTimer;
export function applyTheme(now = new Date()) {
  const look = looks(now);
  const root = document.documentElement;
  const before = root.dataset.time;
  if (before && before !== look) { // chuyển dần, chỉ trong lúc đổi để không làm chậm thao tác thường ngày
    root.classList.add('theme-fade');
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => root.classList.remove('theme-fade'), 1400);
  }
  root.dataset.time = look;
  root.toggleAttribute('data-dark', isDarkPeriod(look));
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', BAR[look]);
  // Banner và gợi ý đổi theo giờ thật, kể cả khi người dùng khóa tông sáng hay tối.
  const period = periodAt(now);
  if (shownPeriod && shownPeriod !== period) window.dispatchEvent(new CustomEvent('ctm17:period', { detail: period }));
  shownPeriod = period;
}
export function setThemeChoice(choice) { writeStore('theme', choice); applyTheme(); }
/** Trang đang mở tự đổi theo giờ, không cần tải lại; máy vừa thức dậy thì kiểm lại ngay. */
export function watchTheme(every = 30000) {
  applyTheme();
  setInterval(applyTheme, every);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') applyTheme(); });
}
