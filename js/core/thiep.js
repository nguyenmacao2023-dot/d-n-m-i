// Thiệp của Sen: phần tính toán thuần (chọn dịp, đường dẫn chia sẻ, xếp chữ lên tấm thiệp). Không đụng tới trình duyệt nên thử được bằng node.
import { OCCASIONS, TONGUES, WISHES, SAME_TONGUE } from '../data/thiep.js';
import { wrap } from './ngat-dong.js';

/** Kích thước ảnh xuất ra: 4:5, vừa khung tin nhắn và bảng tin của các ứng dụng chat. */
export const [W, H] = [1080, 1350];
/** Lời nhắn riêng dài nhất, tính theo ký tự người dùng nhìn thấy. */
export const NOTE_MAX = 120;

/** Lời nhắn gọn lại: bỏ xuống dòng và khoảng trắng thừa, cắt đúng giới hạn (không cắt đôi một chữ ghép). */
export const cleanNote = (text) => [...String(text ?? '').replace(/\s+/g, ' ').trim()].slice(0, NOTE_MAX).join('');

/** Dịp hợp với hôm nay để người mở trang thấy ngay tấm thiệp đang cần. Lebaran đổi ngày mỗi năm nên không đoán. */
export function occasionFor(date = new Date()) {
  const [month, day] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Macau', month: 'numeric', day: 'numeric' }).format(date).split('-').map(Number);
  if (month === 12) return day <= 25 ? 'giang-sinh' : 'nam-moi';
  if (month === 1) return day <= 3 ? 'nam-moi' : 'tet';
  return month === 2 ? 'tet' : 'cam-on';
}
/** Tiếng mặc định của người nhận: tiếng người gửi đang dùng. */
export const tongueFor = (uiLang) => (TONGUES.includes(uiLang) ? uiLang : 'vi');

/** Đọc ?dip=&tieng= từ đường dẫn. Trả null khi đường dẫn không chỉ tới một tấm thiệp có thật (thiếu hoặc sai mã dịp). */
export function cardFromQuery(query = {}) {
  if (!OCCASIONS.includes(query.dip)) return null;
  return { dip: query.dip, tieng: TONGUES.includes(query.tieng) ? query.tieng : 'vi' };
}
/** Đường dẫn chia sẻ. Chỉ có mã dịp và mã tiếng: lời nhắn riêng không bao giờ nằm trong đường dẫn. */
export const cardHash = ({ dip, tieng }) => `#/thiep?dip=${dip}&tieng=${tieng}`;

export const wishOf = ({ dip, tieng }) => WISHES[dip][tieng];
/** Cùng câu chúc ở các tiếng còn lại, mỗi tiếng một lần: tiếng Trung chỉ hiện một cách viết (người nhận đọc phồn thể thì không lặp bản giản thể, và ngược lại;
    người nhận nói tiếng khác thì thấy bản giản thể). Bỏ câu trùng chữ (năm mới tiếng Việt và tiếng Filipino giống nhau ở hai dịp). */
const speech = (id) => SAME_TONGUE[id] ?? id;
export const otherWishes = ({ dip, tieng }) => [...new Set(TONGUES.filter((x) => !(x in SAME_TONGUE) && x !== speech(tieng)).map((x) => WISHES[dip][x]))].filter((x) => x !== WISHES[dip][tieng]);

const [TOP, BOTTOM, INNER] = [470, 1222, 900]; // phần chữ nằm dưới hình Sen, trên dòng tên ứng dụng
const NOTE_LINES = 5;
/** Xếp chữ lên thiệp. measure(text, weight, size) trả bề ngang. Trả các dòng { kind, text, weight, size, y } với y là đường chân chữ; không dòng nào rộng quá INNER hay xuống quá BOTTOM. */
export function layout(card, note, measure) {
  const rows = [];
  const split = (text, weight, size, lines) => wrap(text, INNER, lines, (x) => measure(x, weight, size));
  const add = (kind, weight, size, lines, gap) => lines.forEach((text, i) => rows.push({ kind, text, weight, size, step: Math.round(size * (kind === 'wish' ? 1.18 : 1.36)) + (i ? 0 : gap) }));
  const tall = () => rows.reduce((n, r) => n + r.step, 0);
  // Dòng chúc lớn: thu chữ cho tới khi vừa.
  const wish = wishOf(card);
  const fits = (lines) => (size) => split(wish, 700, size, 9).length <= lines;
  const big = [104, 96, 88, 80].find(fits(1)) ?? [96, 88, 80, 72, 64].find(fits(2)) ?? 64; // vừa một dòng thì để một dòng, tránh rớt một chữ xuống dòng dưới
  add('wish', 700, big, split(wish, 700, big, 2), 0);
  add('others', 400, 36, split(otherWishes(card).join(' · '), 400, 36, 3), 22);
  const text = cleanNote(note);
  if (text) {
    const room = BOTTOM - TOP - tall() - 44;
    const size = [52, 46, 40].find((s) => { const n = split(text, 500, s, 99).length; return n <= NOTE_LINES && n * Math.round(s * 1.36) <= room; }) ?? 40;
    add('note', 500, size, split(text, 500, size, Math.max(1, Math.min(NOTE_LINES, Math.floor(room / Math.round(size * 1.36))))), 44);
  }
  let y = TOP + Math.max(0, Math.round((BOTTOM - TOP - tall()) * 0.42)); // hơi lệch lên trên cho gần hình Sen
  return rows.map(({ step, ...row }) => { y += step; return { ...row, y }; });
}
