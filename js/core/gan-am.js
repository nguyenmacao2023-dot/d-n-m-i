// So hai tên theo âm đọc tiếng Việt: nói lơ lớ, giọng vùng miền, máy nghe nhầm ("cam lùn", "hắc sau bản") vẫn nhận ra "Cam Lùng", "Hắc Sao Bản".
// Không dùng AI: mỗi âm đổi thành một ký hiệu, âm hay lẫn nhau thì tính lệch ít, khác hẳn thì tính lệch nhiều.

/* Chữ → âm. Thứ tự quan trọng: cụm dài trước. Dấu thanh bỏ hết vì nói lơ lớ hay sai dấu nhất; riêng "đ" khác "d" nên giữ. */
const SOUNDS = [[/(?<=n)[dt]$/, ''], [/ngh|ng/g, 'ŋ'], [/nh/g, 'ñ'], [/ch|tr/g, 'č'], [/ph/g, 'f'], [/th/g, 'θ'], [/kh/g, 'χ'], [/gh/g, 'g'], [/sh/g, 's'], [/tian/g, 'sian'], [/c(?=[eiy])/g, 's'], [/qu/g, 'ku'], [/gi(?=[aeou])/g, 'z'], [/[ckq]/g, 'k'], [/x/g, 's'], [/[dj]/g, 'z'], [/y/g, 'i'], [/w/g, 'u'], [/(.)\1+/g, '$1']];
const letters = (text) => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const wordSound = (word) => SOUNDS.reduce((s, [from, to]) => s.replace(from, to), word);
export const soundOf = (text) => letters(text).map(wordSound).join('');

/* Cặp âm hay lẫn → mức lệch (0 là giống hẳn, 1 là khác hẳn). */
const CLOSE = new Map(Object.entries({
  nŋ: 0.2, nñ: 0.3, ñŋ: 0.3, mn: 0.45, mŋ: 0.5, kt: 0.35, kp: 0.5, pt: 0.5, ln: 0.25, sč: 0.35, rz: 0.2, vz: 0.35, rg: 0.4, gz: 0.5, bp: 0.35, fp: 0.4, bv: 0.4, tθ: 0.35, st: 0.45, kχ: 0.35, hχ: 0.35, gk: 0.4, tđ: 0.5, zđ: 0.5, tč: 0.45, zč: 0.45, sz: 0.5, lr: 0.4,
  ou: 0.2, ei: 0.3, ao: 0.4, ae: 0.45, iu: 0.5, eo: 0.6, au: 0.6, ai: 0.7,
}).map(([pair, cost]) => [[...pair].sort().join(''), cost]));
const isVowel = (c) => 'aeiou'.includes(c);
const swap = (a, b) => (a === b ? 0 : CLOSE.get([a, b].sort().join('')) ?? (isVowel(a) && isVowel(b) ? 0.7 : 1));
const drop = (c) => (isVowel(c) ? 0.55 : c === 'h' ? 0.6 : 1);

/* Bảng tính sẵn: một câu phải so với cả nghìn tên, trên máy yếu cũng phải kịp. */
const CODES = [...'abcdefghijklmnopqrstuvwxyzđŋñčθχ0123456789'];
const SIZE = CODES.length + 1; // ô cuối cho chữ lạ
const codeOf = new Map(CODES.map((c, i) => [c, i]));
const SWAP = Float64Array.from({ length: SIZE * SIZE }, (_, i) => { const [a, b] = [Math.floor(i / SIZE), i % SIZE]; return a === SIZE - 1 || b === SIZE - 1 ? 1 : swap(CODES[a], CODES[b]); });
const DROP = Float64Array.from({ length: SIZE }, (_, i) => drop(CODES[i] ?? ''));
const encode = (sound) => Uint8Array.from([...sound], (c) => codeOf.get(c) ?? SIZE - 1);
const ROOM = [new Float64Array(256), new Float64Array(256)]; // dùng lại hai hàng, khỏi xin bộ nhớ hàng nghìn lần mỗi câu
/** Mức lệch giữa hai chuỗi âm; vượt `most` thì thôi tính, trả Infinity. */
function gap(a, b, most = Infinity) {
  if (b.length > 255) return Infinity;
  let [row, next] = ROOM;
  row[0] = 0;
  for (let j = 1; j <= b.length; j++) row[j] = row[j - 1] + DROP[b[j - 1]];
  for (let i = 0; i < a.length; i++) {
    next[0] = row[0] + DROP[a[i]];
    let least = next[0];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j - 1] + SWAP[a[i] * SIZE + b[j - 1]], row[j] + DROP[a[i]], next[j - 1] + DROP[b[j - 1]]);
      if (next[j] < least) least = next[j];
    }
    if (least > most) return Infinity;
    [row, next] = [next, row];
  }
  return row[b.length];
}
const alike = (a, b, floor = 0) => { const long = Math.max(a.length, b.length); return a.length && b.length ? 1 - gap(a, b, (1 - floor) * long + 1e-9) / long : 0; };
/** Hai tên đọc giống nhau tới đâu: 1 là y hệt, dưới 0,8 coi như khác. */
export const near = (a, b) => alike(encode(soundOf(a)), encode(soundOf(b)));

/* Tên càng ngắn càng dễ trùng ngẫu nhiên nên phải khớp chặt hơn. */
const enough = (length) => (length <= 5 ? 0.95 : length <= 6 ? 0.92 : length <= 8 ? 0.89 : 0.87);
/** Chuẩn bị sẵn một tên để so nhiều lần. */
const plainWords = (text) => letters(text).map((w) => w.replaceAll('đ', 'd'));
const typed = (text) => String(text ?? '').normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
export const readyName = (name) => { const sound = soundOf(name); return { name: typed(name).join(' '), plain: plainWords(name).join(' '), sound, code: encode(sound), size: letters(name).length }; };

/**
 * Tìm trong câu nói tên giống nhất. names: [{ ready: readyName(...), ... }], đứng trước thì được ưu tiên khi bằng điểm.
 * Trả { hit, score, sure, from, to, rival }: from, to là vị trí các từ trong câu; sure là gọi đúng tên; rival là tên khác giống gần bằng.
 */
export function bestName(text, names, same = (a, b) => a === b) {
  const sounds = letters(text).map(wordSound);
  const words = plainWords(text);
  const exact = typed(text);
  const windows = new Map(); // "từ:số tiếng" → âm của đoạn đó, dùng chung cho mọi tên
  const heardAt = (from, n) => { const key = from * 100 + n; if (!windows.has(key)) windows.set(key, encode(sounds.slice(from, from + n).join(''))); return windows.get(key); };
  const found = [];
  for (const hit of names) {
    const { name, plain, sound, code, size } = hit.ready;
    const floor = enough(sound.length);
    let best = null;
    // Tên nước ngoài máy hay tách thành nhiều tiếng ("gran lít boa"), nên cho lệch số tiếng.
    for (let n = Math.max(1, size - 1); n <= Math.max(size + (sound.length > 6 ? 1 : 0), Math.round(sound.length / 2)); n++) for (let from = 0; from + n <= words.length; from++) {
      const heard = heardAt(from, n);
      if (Math.abs(heard.length - sound.length) > 2) continue;
      // Tên quá ngắn ("Chợ Đỏ") thì phải đúng cả dấu, kẻo "chỗ đó" cũng thành Chợ Đỏ.
      if (sound.length <= 4) { if (n === size && exact.slice(from, from + n).join(' ') === name) best = { hit, score: 1, sure: true, from, to: from + n }; continue; }
      const sure = n === size && words.slice(from, from + n).join(' ') === plain;
      const score = sure ? 1 : Math.min(0.99, alike(heard, code, floor));
      if (score >= floor && (!best || score > best.score)) best = { hit, score, sure, from, to: from + n };
    }
    if (best) found.push(best);
  }
  // Giống hơn thì thắng; bằng nhau thì tên dài hơn ("Phố cổ Taipa" trước "Phố cổ"), rồi tới thứ tự trong danh sách.
  found.sort((a, b) => b.score - a.score || (b.to - b.from) - (a.to - a.from));
  const [first] = found;
  return first ? { ...first, rival: first.sure ? null : found.find((x) => !same(x.hit, first.hit) && x.score > first.score - 0.03)?.hit ?? null } : null;
}
