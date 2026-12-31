// Tìm số điện thoại, số tài khoản trong chữ, để không gửi cho AI. Giá tiền và ngày tháng thì chừa. Dùng chung cho web và các hàm van-phong, viet-giup, sen, dich.
const SPACE = '[^\\S\\n]*';
const GAP = `${SPACE}[.()\\-–]?${SPACE}`; // giữa hai chữ số: khoảng trắng mấy dấu cũng được, chấm, gạch, ngoặc
const MONEY = '(?:[1-9]\\d{0,2}(?:[.,]\\d{3})+|[1-9]\\d*00)';
const DAY = '\\d{1,2}[./]\\d{1,2}';
// Giá và ngày: khớp trước nên được giữ nguyên.
const KEEP = [
  `${DAY}[./-](?:19|20)\\d\\d(?!\\d)`,
  '(?:19|20)\\d\\d[./-]\\d{1,2}[./-]\\d{1,2}(?!\\d)',
  `${DAY}${SPACE}[-–~]${SPACE}${DAY}(?![./]?\\d)`,
  `(?:1\\d|20)\\d\\d${SPACE}[-–]${SPACE}(?:1\\d|20)\\d\\d(?!\\d)`, // khoảng năm "1622–1638"
  `${MONEY}${SPACE}[-–~]${SPACE}${MONEY}(?![ .-]?\\d)`, // khoảng giá "6000 - 8000"
  '[1-9]\\d{0,2}(?:[.,]\\d{3})*[.,]000(?![ .,]?\\d)', // 1.200.000
  '[1-9]\\d{0,2}0{6}(?!\\d)', // 5000000
  '[1-9]\\d*000(?=[^\\S\\n]?(?:đ|đồng|vnđ|vnd|mop|hkd|patacas?)(?!\\p{L}))', // 6500000 đ
].join('|');
const matcher = (what) => new RegExp(`(?<!\\d[.,]?)(?:((?:${KEEP}))|${what})`, 'giu');

// Số đọc bằng chữ ("sáu sáu năm năm 1407"): một dãy chữ số và cụm ≤4 chữ số liền nhau. "trăm", "triệu", "nghìn", "tầng", "tháng"… cắt đứt dãy nên giá, ngày và địa chỉ còn nguyên.
// Chữ có dấu, đọc từng số: ít nhất ba chữ và đủ 7 số. Chữ không dấu ("sau", "nam", "ba" cũng là chữ thường ngày) hoặc đọc theo chục ("sáu mươi sáu", "mười hai"): ít nhất bốn chữ và đủ 8 số.
const WORDS = { không: 0, một: 1, mốt: 1, hai: 2, ba: 3, bốn: 4, tư: 4, năm: 5, lăm: 5, nhăm: 5, sáu: 6, bảy: 7, bẩy: 7, tám: 8, chín: 9 };
const bare = (w) => w.normalize('NFD').replace(/\p{M}/gu, '');
// Không dấu. Bỏ "tu" (từ, tu, tú… gặp quá nhiều); "lam", "nham" chỉ nhận khi đứng sau một chữ số ("nam lam" là 55), vì "lam" còn là "làm".
const LOOSE = Object.fromEntries(Object.entries(WORDS).filter(([w]) => w !== 'tư' && !(bare(w) in WORDS)).map(([w, n]) => [bare(w), n]));
const TENS = ['mười', 'mươi', 'muoi']; // "mười hai" là 12, "hai mươi" là 20, "hai mươi lăm" là 25
const YEAR = `(?!${SPACE}(?:1[5-9]|20)\\d\\d(?!\\d))`; // "năm 2025", "nam 2019": chữ "năm" ở đây không phải số 5
const ZERO = ['linh', 'lẻ']; // "linh ba", "lẻ ba" là 03; chỉ nhận khi đứng sau một chữ số, vì Linh còn là tên người
const forms = (w) => [...new Set([w, w.normalize('NFD')])]; // bàn phím có nơi gõ dấu rời
const NAMES = [...Object.keys(WORDS), ...Object.keys(LOOSE), ...TENS];
const AFTER_DIGIT = `(?<=(?<![\\p{L}\\p{M}])(?:${NAMES.flatMap(forms).join('|')})(?:${SPACE}[.,\\-–]${SPACE}|[^\\S\\n]+))`;
const WORD = [...NAMES, ...ZERO]
  .flatMap((w) => forms(w).map((form) => `${['lam', 'nham', ...ZERO].includes(w) ? AFTER_DIGIT : ''}${form}${bare(w) === 'nam' ? YEAR : ''}`))
  .sort((a, b) => b.length - a.length).join('|');
const TOKEN = `(?:(?:${WORD})(?![\\p{L}\\p{M}])|(?<!\\d[.,]?)\\d{1,4}(?![.,]?\\d))`;
const SPELLED = new RegExp(`(?<![\\p{L}\\p{M}])(?:(?:\\+|cộng|cong)${SPACE})?${TOKEN}(?:(?:${SPACE}[.,()\\-–]${SPACE}|[^\\S\\n]+|(?<=\\d)(?=\\p{L})|(?<=\\p{L})(?=\\d))${TOKEN})+`, 'giu');
// Macao 6xxx xxxx, Việt Nam 0… hay 84…
const SPOKEN_PHONE = /(?:853)?6\d{7}|0\d{9}|84\d{9}/;
/** Các chữ số của một dãy đọc bằng chữ, '' nếu không đủ để coi là một con số. */
function spelled(run) {
  const tokens = run.toLowerCase().normalize('NFC').match(/\p{L}+|\d+/gu).filter((x) => x !== 'cộng' && x !== 'cong');
  const value = (x) => WORDS[x] ?? LOOSE[x] ?? (ZERO.includes(x) ? 0 : undefined);
  const tail = (x) => x === 'mươi' || x === 'muoi'; // đứng sau một chữ số thì là hàng chục
  // Chữ số hàng đơn vị, trừ khi nó mở đầu chục kế tiếp ("sáu mươi, sáu mươi hai"). "muoi" không dấu thì không biết là mười hay mươi: coi là mười.
  const unit = (i) => value(tokens[i]) > 0 && (tokens[i + 1] !== 'mươi' || ['mốt', 'tư', 'lăm', 'nhăm'].includes(tokens[i]));
  let out = '', words = 0, weak = false, tens = false;
  for (let i = 0; i < tokens.length; i++) {
    const x = tokens[i];
    if (/\d/.test(x)) { out += x; continue; }
    words++;
    if (x in LOOSE || TENS.includes(x)) weak = true;
    const ten = TENS.includes(x) ? 1 : value(x) > 0 && tail(tokens[i + 1]) ? value(x) : 0;
    if (!ten) { out += value(x); continue; }
    tens = true;
    weak = true;
    if (!TENS.includes(x)) { i++; words++; }
    if (unit(i + 1)) { out += `${ten}${value(tokens[i + 1])}`; i++; words++; } else out += `${ten}0`;
  }
  // Đọc theo chục mà không ra dáng số điện thoại thì là dãy số phòng, ngày tháng ("hai mươi lăm, hai mươi sáu…"): để nguyên.
  if (tens && !SPOKEN_PHONE.test(out)) return '';
  return words >= (weak ? 4 : 3) && out.length >= (weak ? 8 : 7) ? out : '';
}

const NUMBER = matcher(`\\+?\\d(?:${GAP}\\d){6,}`);
/** Che mọi dãy từ 7 chữ số (số điện thoại, số tài khoản), kể cả đọc bằng chữ. mark là chữ thế vào, hoặc hàm nhận (đoạn bị che, các chữ số nếu là số đọc bằng chữ). */
export const hideNumbers = (text, mark = '[số]') => {
  const put = typeof mark === 'function' ? mark : () => mark;
  return String(text ?? '')
    .replace(SPELLED, (run) => (spelled(run) ? put(run, spelled(run)) : run))
    .replace(NUMBER, (all, keep) => keep ?? put(all, ''));
};

// Riêng số điện thoại: Macao (6xxx xxxx, có hay không 853), Việt Nam (0…, +84…), số nước ngoài ghi dấu +.
const digits = (n) => `(?:${GAP}\\d){${n}}`;
const PHONE = matcher(`\\(?(?:(?:\\+?${SPACE}853${GAP})?6\\d${digits(6)}|(?:\\+${SPACE}84|0)${digits(9)}|\\+(?!${SPACE}84)\\d${digits('7,13')})(?!\\d)`);
export const hidePhones = (text, mark = ' ') => String(text ?? '')
  .replace(SPELLED, (run) => (SPOKEN_PHONE.test(spelled(run)) ? mark : run))
  .replace(PHONE, (all, keep) => keep ?? mark);
/** Số điện thoại đầu tiên trong chữ, không có thì ''. */
export function findPhone(text) {
  for (const [all, keep] of String(text ?? '').matchAll(PHONE)) if (!keep) return all.replace(/[()–]/g, '').replace(/\s+/g, ' ').trim();
  for (const [run] of String(text ?? '').matchAll(SPELLED)) {
    const number = SPOKEN_PHONE.exec(spelled(run))?.[0];
    if (number) return number.startsWith('84') ? `+${number}` : number;
  }
  return '';
}
