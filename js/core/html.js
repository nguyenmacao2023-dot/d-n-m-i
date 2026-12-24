// Template HTML tự động escape. Mọi giá trị chèn vào đều được mã hóa,
// trừ kết quả của html`...` hoặc raw(...). Không dùng raw() với dữ liệu người dùng.
class SafeHtml {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ENTITIES[c]);

function render(value) {
  if (value === null || value === undefined || value === false || value === true) return '';
  if (Array.isArray(value)) return value.map(render).join('');
  if (value instanceof SafeHtml) return value.value;
  return escapeHtml(value);
}

export const raw = (value) => new SafeHtml(value);

export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((value, i) => { out += render(value) + strings[i + 1]; });
  return new SafeHtml(out);
}

// Chỉ chấp nhận liên kết http(s) để chặn javascript: và các giao thức lạ.
export function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

/** Đánh dấu ô nhập sai. aria-invalid để trống (toggleAttribute) thì trình đọc màn hình hiểu là không sai, nên phải ghi "true"; ô đúng thì bỏ hẳn, vì CSS chọn theo tên thuộc tính. */
export const setInvalid = (el, bad) => (bad ? el?.setAttribute('aria-invalid', 'true') : el?.removeAttribute('aria-invalid'));
/** Dấu * của ô bắt buộc, kèm chữ cho trình đọc màn hình. */
export const star = (text) => html` <i aria-hidden="true">*</i><span class="sr-only">(${text})</span>`;
