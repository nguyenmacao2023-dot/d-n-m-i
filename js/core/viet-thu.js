// "Viết giúp thư": loại thư, cất số trước khi gửi AI và kiểm câu trả lời. Không đọc ghi gì, không có chữ hiển thị.
// Dùng chung cho web và hàm supabase/functions/viet-thu.
import { hideNumbers } from './che-so.js';

export const LETTER_KINDS = ['nghi-phep', 'bao-om', 'doi-coc', 'bao-hong', 'hoi-luong', 'tu-do'];
/** hant: phồn thể (người nhận ở Macao, mặc định). hans: giản thể. */
export const SCRIPTS = ['hant', 'hans'];
export const MIN_STORY = 10;
export const MAX_STORY = 1500;

/** Cất số điện thoại, số tài khoản: thế bằng [#1], [#2]… AI không thấy các số đó. */
export function tuck(text) {
  const kept = [];
  const masked = hideNumbers(text, (part) => { kept.push(part.trim()); return `[#${kept.length}]`; });
  return { masked, kept };
}
const MARK = /\[\s*#\s*(\d+)\s*\]/g;
/** Đặt số về chỗ cũ. AI bịa ký hiệu không có thì trả null. missing: các số người viết có ghi mà đoạn này không nhắc tới. */
export function untuck(text, kept) {
  if (!kept.length) return { text, missing: [] }; // không cất số nào: ký hiệu trong thư là chữ của người viết
  const seen = new Set();
  let wrong = false;
  const out = text.replace(MARK, (_all, n) => {
    const value = kept[Number(n) - 1];
    if (value === undefined) { wrong = true; return ''; }
    seen.add(Number(n));
    return value;
  });
  return wrong ? null : { text: out, missing: kept.filter((_, i) => !seen.has(i + 1)) };
}

const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const words = (v, max) => v.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u2028\u2029]/g, ' ').replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
const han = (text) => text.match(/\p{Script=Han}/gu)?.length ?? 0;

/**
 * Kiểm câu trả lời của AI. kept: các số đã cất (tuck). Trả về null khi sai dạng;
 * { tu_choi: 'phap_ly' | 'khac' } khi AI không viết; còn lại { thu, dich_lai, luu_y, thieu_so }.
 */
export function readLetter(raw, kept = []) {
  let o = raw;
  if (typeof raw === 'string') { try { o = JSON.parse(raw); } catch { return null; } }
  if (!isObject(o) || typeof o.tu_choi !== 'string') return null;
  if (o.tu_choi) return { tu_choi: o.tu_choi === 'phap_ly' ? 'phap_ly' : 'khac' };
  if (typeof o.thu !== 'string' || typeof o.dich_lai !== 'string' || !Array.isArray(o.luu_y) || o.luu_y.some((x) => typeof x !== 'string')) return null;
  const letter = untuck(words(o.thu, 3000), kept);
  const back = untuck(words(o.dich_lai, 4000), kept);
  if (!letter || !back || han(letter.text) < 8 || !back.text) return null;
  const luu_y = o.luu_y.map((x) => untuck(words(x, 300), kept)?.text ?? '').filter(Boolean).slice(0, 5);
  return { tu_choi: '', thu: letter.text, dich_lai: back.text, luu_y, thieu_so: letter.missing };
}
