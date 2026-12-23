// Hình thời tiết và mặt trăng vẽ bằng SVG, tự làm nên không phải tải thêm ảnh nào.
import { raw } from '../core/html.js';

const SUN = (x, y, r) => `<g stroke="#f5a300" stroke-width="3" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); return `<path d="M${(x + c * (r + 4)).toFixed(1)} ${(y + s * (r + 4)).toFixed(1)}L${(x + c * (r + 8)).toFixed(1)} ${(y + s * (r + 8)).toFixed(1)}"/>`; }).join('')}</g><circle cx="${x}" cy="${y}" r="${r}" fill="#ffc22e"/>`;
const MOON = (x, y, r) => `<path transform="translate(${x} ${y}) scale(${r / 10})" d="M4 -9.200A10 10 0 1 0 9.200 4 8 8 0 0 1 4 -9.200z" fill="#f2b632"/>`;
const cloud = (fill, dy = 0) => `<path transform="translate(0 ${dy})" d="M18 50a11 11 0 0 1-1-22 16 16 0 0 1 31-3 12.500 12.500 0 0 1 1 25z" fill="${fill}" stroke="#a9c3d6" stroke-width="1.500"/>`;
const drops = '<g stroke="#2a7fd0" stroke-width="3.500" stroke-linecap="round"><path d="M22 49l-3 8M33 49l-3 8M44 49l-3 8"/></g>';
const ART = {
  clear: (night) => (night ? MOON(32, 32, 19) : SUN(32, 32, 14)),
  partly: (night) => (night ? MOON(42, 21, 12) : SUN(42, 20, 10)) + cloud('#f4f9fd', 4),
  cloudy: (night) => (night ? MOON(45, 18, 9) : SUN(45, 17, 8)) + cloud('#e3edf5', 4),
  overcast: () => `<g transform="translate(14 -8) scale(.8)">${cloud('#b7c7d4')}</g>${cloud('#d5e0e9', 5)}`,
  rain: () => cloud('#d5e0e9', -7) + drops,
  storm: () => `${cloud('#bccbd8', -8)}<path d="M34 38 24 51h7l-3 10 12-15h-7l4-8z" fill="#ffb703" stroke="#c98700" stroke-width="1"/>`,
  fog: () => `${cloud('#e3edf5', -9)}<g stroke="#7f97aa" stroke-width="3.500" stroke-linecap="round"><path d="M12 48h38M18 56h34"/></g>`,
  wind: () => `${cloud('#e3edf5', -9)}<g stroke="#5b7f99" stroke-width="3.500" stroke-linecap="round" fill="none"><path d="M10 48h30a5 5 0 1 1-4 8M10 56h14"/></g>`,
  snow: () => `${cloud('#e3edf5', -7)}<g fill="#6aa7dc"><circle cx="21" cy="52" r="3"/><circle cx="33" cy="56" r="3"/><circle cx="45" cy="52" r="3"/></g>`,
};
export const weatherArt = (name, night = false) => raw(`<svg class="wx-art" viewBox="0 0 64 64" aria-hidden="true">${(ART[name] ?? ART.cloudy)(night)}</svg>`);
export const moonArt = () => raw(`<svg class="moon-art" viewBox="0 0 64 64" aria-hidden="true">${MOON(31, 29, 20)}<g fill="#f2b632"><path d="M46 8l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500zM54 24l1 2.700 2.700 1-2.700 1-1 2.700-1-2.700-2.700-1 2.700-1z"/></g><path d="M12 58a6 6 0 0 1 0-12 9 9 0 0 1 17-1 6.500 6.500 0 0 1 1 13z" fill="#cfe9dc" stroke="#8fc3a8" stroke-width="1.200"/></svg>`);
