// Tìm số điện thoại, số tài khoản trong chữ, để không gửi cho AI. Giá tiền và ngày tháng thì chừa. Dùng chung cho web và hàm van-phong.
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

// Số đọc bằng chữ ("sáu sáu năm năm 1407"): một dãy chữ số và cụm ≤4 chữ số liền nhau, ít nhất ba chữ và đủ 7 số.
// Chỉ nhận chữ có dấu: "sau", "nam", "ba" không dấu là chữ thường ngày. "trăm", "triệu", "tầng"… cắt đứt dãy nên giá và địa chỉ còn nguyên.
const WORDS = { không: 0, một: 1, mốt: 1, hai: 2, ba: 3, bốn: 4, tư: 4, năm: 5, lăm: 5, nhăm: 5, sáu: 6, bảy: 7, bẩy: 7, tám: 8, chín: 9 };
const WORD = Object.keys(WORDS).flatMap((w) => [w, w.normalize('NFD')]).join('|'); // bàn phím có nơi gõ dấu rời
const TOKEN = `(?:(?:${WORD})(?![\\p{L}\\p{M}])|(?<!\\d[.,]?)\\d{1,4}(?![.,]?\\d))`;
const SPELLED = new RegExp(`(?<![\\p{L}\\p{M}])(?:(?:\\+|cộng)${SPACE})?${TOKEN}(?:(?:${SPACE}[.,()\\-–]${SPACE}|[^\\S\\n]+|(?<=\\d)(?=\\p{L})|(?<=\\p{L})(?=\\d))${TOKEN})+`, 'giu');
/** Các chữ số của một dãy đọc bằng chữ, '' nếu không đủ để coi là một con số. */
function spelled(run) {
  const tokens = run.toLowerCase().normalize('NFC').match(/\p{L}+|\d+/gu).filter((x) => x !== 'cộng');
  const out = tokens.map((x) => WORDS[x] ?? x).join('');
  return tokens.filter((x) => x in WORDS).length >= 3 && out.length >= 7 ? out : '';
}
// Macao 6xxx xxxx, Việt Nam 0… hay 84…
const SPOKEN_PHONE = /(?:853)?6\d{7}|0\d{9}|84\d{9}/;

const NUMBER = matcher(`\\+?\\d(?:${GAP}\\d){6,}`);
/** Che mọi dãy từ 7 chữ số (số điện thoại, số tài khoản), kể cả đọc bằng chữ. */
export const hideNumbers = (text, mark = '[số]') => String(text ?? '')
  .replace(SPELLED, (run) => (spelled(run) ? mark : run))
  .replace(NUMBER, (all, keep) => keep ?? mark);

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
