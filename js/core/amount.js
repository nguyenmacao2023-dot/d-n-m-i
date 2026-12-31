// Đọc số tiền người dùng gõ hoặc dán. Một quy tắc duy nhất cho mọi loại tiền, dấu chấm và dấu phẩy có vai trò như nhau:
//   - đúng 3 chữ số sau dấu ngăn là hàng nghìn:      1.500 = 1,500 = 1500
//   - 1 hoặc 2 chữ số sau dấu ngăn cuối là phần lẻ:  1,5 = 1.5     1.234,56 = 1,234.56
//   - số nhỏ hơn 1 được có tới 4 chữ số lẻ:          0.0774
// Cách viết nào không khớp thì báo lỗi, không đoán và không tự bỏ bớt ký tự.

import { t } from './i18n.js';
import { NUMBER_LOCALE } from './format.js';

/** Số tiền lớn nhất ứng dụng nhận, dùng chung cho quy đổi, giá tin và bộ lọc. */
export const MAX_AMOUNT = 999999999999;

const DECIMAL = /^(?:\d{1,2})$/;
const DECIMAL_BELOW_ONE = /^\d{1,4}$/;
const WHOLE = /^\d+$/;
const MARKS = NUMBER_LOCALE !== 'en-US' ? ['.', ','] : [',', '.']; // dấu ngăn hàng nghìn và dấu phần lẻ của ngôn ngữ đang dùng
const group = (digits, mark) => digits.replace(/\B(?=(\d{3})+$)/g, mark);
const isGrouped = (text, mark) => text.split(mark).every((part, i) => (i ? /^\d{3}$/ : /^[1-9]\d{0,2}$/).test(part));

function split(text) {
  const marks = [...new Set(text.replace(/\d/g, ''))];
  if (!marks.length) return { whole: text };
  const last = Math.max(...marks.map((m) => text.lastIndexOf(m)));
  const mark = text[last];
  const head = text.slice(0, last);
  const tail = text.slice(last + 1);
  if (marks.length === 1) {
    if (isGrouped(text, mark)) return { whole: text.replaceAll(mark, '') };
    if (mark === ' ' || head.includes(mark)) return null;
    if (/^0+$/.test(head) && DECIMAL_BELOW_ONE.test(tail)) return { whole: '0', fraction: tail };
    return (head === '' || WHOLE.test(head)) && DECIMAL.test(tail) ? { whole: head || '0', fraction: tail } : null;
  }
  // Hai loại dấu: dấu cuối là phần lẻ, dấu còn lại ngăn hàng nghìn.
  if (marks.length > 2 || mark === ' ' || head.includes(mark) || !DECIMAL.test(tail)) return null;
  const thousands = marks.find((m) => m !== mark);
  return isGrouped(head, thousands) ? { whole: head.replaceAll(thousands, ''), fraction: tail } : null;
}

/**
 * @returns {{value: number|null, text: string, plain: string, error: ''|'negative'|'invalid'|'unclear'}}
 * value null khi để trống hoặc có lỗi. text: viết lại theo kiểu của ứng dụng (1,500.50).
 * bare: như text nhưng không có dấu ngăn hàng nghìn (1500.50), để hiện trong ô đang sửa.
 * plain: ngăn hàng nghìn bằng khoảng trắng (1 500.50) để nhắc lại cho người dùng mà không gây hiểu nhầm dấu.
 * local: text và plain viết theo ngôn ngữ đang dùng (tiếng Việt 1.500,50 và 1 500,50). Cách viết nào cũng đọc lại được bằng chính hàm này.
 */
export function readAmount(input, local = false) {
  // NFKC đổi chữ số và dấu toàn khổ của bàn phím tiếng Trung, cùng khoảng trắng đặc biệt, về dạng thường.
  const raw = String(input).normalize('NFKC').replace(/。/g, '.').trim();
  const fail = (error) => ({ value: null, text: raw, bare: raw, plain: '', error });
  if (!raw) return fail('');
  if (/^[-−–]\s*[\d.,]*$/.test(raw)) return fail('negative');
  if (/[^\d., ]/.test(raw)) return fail('invalid');
  const parts = split(raw.replace(/(\d)[.,]$/, '$1')); // "1500." là đang gõ dở, chưa phải lỗi
  if (!parts) return fail('unclear');
  const whole = parts.whole.replace(/^0+(?=\d)/, '');
  const fraction = parts.fraction ? `.${parts.fraction}` : '';
  const [mark, point] = local ? MARKS : [',', '.'];
  const shown = fraction.replace('.', point);
  return { value: Number(whole + fraction), text: group(whole, mark) + shown, bare: whole + shown, plain: group(whole, '\u00a0') + shown, error: '' };
}

/** Giá tin và giá trong bộ lọc: đọc bằng readAmount, thêm mức tối đa và chỉ nhận tới hai số lẻ vì giá được lưu tới hai số lẻ. */
export function readPrice(input, local = false) {
  const amount = readAmount(input ?? '', local);
  const error = amount.value > MAX_AMOUNT ? 'tooLarge' : amount.value !== null && Number(amount.value.toFixed(2)) !== amount.value ? 'unclear' : amount.error;
  return error ? { ...amount, value: null, error } : amount;
}

/** Tỷ giá một nơi báo. Peso cho một đơn vị ngoại tệ luôn dưới một nghìn và hay viết ba, bốn số lẻ, nên 7.135 là bảy phẩy một ba lăm chứ không phải bảy nghìn. */
export function readRate(input, home, local = false) {
  const [, whole, fraction] = (home === 'PHP' && /^(\d{1,3})[.,](\d{3,4})$/.exec(String(input ?? '').normalize('NFKC').trim())) || [];
  if (!whole) return readPrice(input, local);
  const text = `${Number(whole)}${local ? MARKS[1] : '.'}${fraction}`;
  return { value: Number(`${whole}.${fraction}`), text, bare: text, plain: text, error: '' };
}

/** Hai hàm đọc cho ô số của các trang công cụ: chữ viết lại theo ngôn ngữ đang dùng. */
export const localAmount = (input) => readAmount(input ?? '', true);
export const localPrice = (input) => readPrice(input, true);
/** Số đã lưu trên máy (có thể theo kiểu 9,000 của bản cũ) viết lại theo ngôn ngữ đang dùng; chữ không đọc được thì giữ nguyên. */
export const localText = (saved) => localAmount(saved).text;

export const amountError = (error, unit = '', local = false) => (error ? t(`rates.error.${error}`, { max: `${writeAmount(MAX_AMOUNT, 0, local)}${unit && ` ${unit}`}` }) : '');

/** VND làm tròn tới đồng; ngoại tệ hai số lẻ, số nhỏ hơn 1 giữ bốn số lẻ để không thành 0.00. local: viết theo ngôn ngữ đang dùng, như readAmount. */
export function writeAmount(value, decimals, local = false) {
  if (value === null) return '';
  if (decimals > 0 && value > 0 && value < 0.00005) return `< 0${local ? MARKS[1] : '.'}0001`;
  const places = decimals === 0 ? 0 : value !== 0 && value < 1 ? 4 : 2;
  return new Intl.NumberFormat(local ? NUMBER_LOCALE : 'en-US', { minimumFractionDigits: decimals === 0 ? 0 : 2, maximumFractionDigits: places }).format(value);
}
