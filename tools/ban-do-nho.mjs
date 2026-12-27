// Vẽ hai hình tĩnh cho trang Chợ, để trang chủ không phải tải thư viện bản đồ:
//   assets/brand/ban-do-nho.svg   bản đồ thu nhỏ: đường bao khu (js/data/khu-vuc.js), quán Việt và chợ có thật (js/data/dia-diem.js)
//   assets/brand/sen-chao.svg     mèo Sen giơ tay chào (js/ui/cat.js)
// Chạy lại khi các tệp dữ liệu trên đổi: node tools/ban-do-nho.mjs
import { writeFileSync } from 'node:fs';
import { ZONES } from '../js/data/khu-vuc.js';
import { ROWS } from '../js/data/dia-diem.js';
import { draw } from '../js/ui/cat.js';

const [W, H] = [724, 340];
const TOP = 22.2182; const SCALE = 13600; const LEFT = 113.5130; // bán đảo lệch phải, bên trái chừa chỗ cho tên ô
const X = (lng) => (lng - LEFT) * SCALE * 0.926; const Y = (lat) => (TOP - lat) * SCALE;
const TONES = ['#f3d9c4', '#cfe0f5', '#cdeadb', '#f4d3e1', '#efe3c2', '#ded3f3', '#cbe7ea'];
const n = (v) => v.toFixed(1);
const zones = ZONES.map((z, i) => `<path d="M${z.ring.map(([a, b]) => `${n(X(b))} ${n(Y(a))}`).join('L')}Z" fill="${TONES[i % TONES.length]}"/>`).join('');
const BOWL = '<path d="M-9-1H9A9 8 0 0 1-9-1ZM-5-5q2-3 0-6M0-5q2-3 0-6M5-5q2-3 0-6"/>';
const BAG = '<path d="M-8-4H8L6.500 8H-6.500ZM-4-4a4 5 0 0 1 8 0"/>';
const placed = [];
const pins = ROWS.filter((r) => r[7] && r[10] !== 'dong' && /^(vietnamese|market)\b/.test(r[4])).sort((a, b) => a[7] < b[7] ? 1 : -1).map((r) => {
  const [x, y] = [X(r[8]), Y(r[7])];
  if (x < 60 || x > W - 30 || y < 50 || y > H - 6 || placed.some(([a, b]) => Math.hypot(a - x, b - y) < 46)) return '';
  placed.push([x, y]);
  const viet = r[4].startsWith('vietnamese');
  return `<g transform="translate(${n(x)} ${n(y)})"><path d="M0 0C-6-12-19-20-19-34a19 19 0 0 1 38 0C19-20 6-12 0 0Z" fill="${viet ? '#d9480f' : '#2b8a3e'}" stroke="#fff" stroke-width="3"/><g transform="translate(0 -34)" fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round">${viet ? BOWL : BAG}</g></g>`;
}).join('');
const root = new URL('../assets/brand/', import.meta.url);
writeFileSync(new URL('ban-do-nho.svg', root), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><path d="M0 0H${W}V${H}H0Z" fill="#e6f1f5"/><g stroke="#8b98a5" stroke-width="1.500" stroke-dasharray="5 4" stroke-linejoin="round">${zones}</g>${pins}</svg>\n`);
writeFileSync(new URL('sen-chao.svg', root), `${draw('wave', 0.3, 's').replace(/\s*\n\s*/g, ' ')}\n`);
console.log(placed.length, 'ghim');
