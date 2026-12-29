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

const NUMBER = matcher(`\\+?\\d(?:${GAP}\\d){6,}`);
/** Che mọi dãy từ 7 chữ số (số điện thoại, số tài khoản). */
export const hideNumbers = (text, mark = '[số]') => String(text ?? '').replace(NUMBER, (all, keep) => keep ?? mark);

// Riêng số điện thoại: Macao (6xxx xxxx, có hay không 853), Việt Nam (0…, +84…), số nước ngoài ghi dấu +.
const digits = (n) => `(?:${GAP}\\d){${n}}`;
const PHONE = matcher(`\\(?(?:(?:\\+?${SPACE}853${GAP})?6\\d${digits(6)}|(?:\\+${SPACE}84|0)${digits(9)}|\\+(?!${SPACE}84)\\d${digits('7,13')})(?!\\d)`);
export const hidePhones = (text, mark = ' ') => String(text ?? '').replace(PHONE, (all, keep) => keep ?? mark);
/** Số điện thoại đầu tiên trong chữ, không có thì ''. */
export function findPhone(text) {
  for (const [all, keep] of String(text ?? '').matchAll(PHONE)) if (!keep) return all.replace(/[()–]/g, '').replace(/\s+/g, ' ').trim();
  return '';
}
