// Đọc và viết số tiền trong ô nhập. Dấu phẩy ngăn hàng nghìn, dấu chấm ngăn phần lẻ, giống giá ở mọi nơi trong ứng dụng.
export const MAX_DIGITS = 13;
const group = (digits) => digits.replace(/\B(?=(\d{3})+$)/g, ',');

/**
 * Chuẩn hóa chữ người dùng gõ hoặc dán. decimals = 0 (VND): mọi dấu chấm, phẩy đều là dấu ngăn hàng nghìn.
 * @returns {{text: string, value: number|null, error: ''|'invalid'|'tooLong'}} value null khi để trống
 */
export function readAmount(input, decimals) {
  const raw = String(input).normalize('NFKC').replace(/。/g, '.').replace(/[\s_']/g, '');
  const error = /[^\d.,]/.test(raw) ? 'invalid' : '';
  let clean = raw.replace(/[^\d.,]/g, '');
  let fraction = null;
  if (decimals > 0) {
    const dot = clean.lastIndexOf('.');
    const comma = clean.lastIndexOf(',');
    // Dạng dán "1.234,56": dấu phẩy đứng sau dấu chấm và không giống nhóm ba chữ số.
    const at = comma > dot && dot >= 0 ? comma : comma > dot && !/,\d{3}$/.test(clean) && clean.indexOf(',') === comma ? comma : dot;
    if (at >= 0 && !(at === dot && clean.indexOf('.') !== dot && comma < 0)) { fraction = clean.slice(at + 1).replace(/\D/g, '').slice(0, decimals); clean = clean.slice(0, at); }
  }
  let whole = clean.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  const tooLong = whole.length > MAX_DIGITS;
  whole = whole.slice(0, MAX_DIGITS);
  if (!whole && fraction === null) return { text: '', value: null, error };
  const text = `${group(whole || '0')}${fraction === null ? '' : `.${fraction}`}`;
  return { text, value: Number(`${whole || '0'}.${fraction || '0'}`), error: error || (tooLong ? 'tooLong' : '') };
}

/** VND làm tròn tới đồng; ngoại tệ hai số lẻ, số nhỏ hơn 1 giữ bốn số lẻ để không thành 0.00. */
export function writeAmount(value, decimals) {
  if (value === null) return '';
  const places = decimals === 0 ? 0 : value !== 0 && value < 1 ? 4 : 2;
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: decimals === 0 ? 0 : 2, maximumFractionDigits: places }).format(value);
}
