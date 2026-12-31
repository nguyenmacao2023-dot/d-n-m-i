// Ô số tiền và số đo: đang sửa thì hiện số trơn, rời ô mới thêm dấu ngăn hàng nghìn.
// Để nguyên dấu thì xóa một chữ số của "12,000" sẽ ra "12,00", tức là 12.
/** readerOf(input): hàm đọc của ô đó (readPrice, readAmount; localPrice, localAmount thì viết lại theo ngôn ngữ đang dùng), hoặc null nếu không phải ô số. */
export function mountAmounts(form, readerOf) {
  const rewrite = (el, isPlain) => { const { value, text, bare } = readerOf(el)?.(el.value) ?? {}; if (Number.isFinite(value)) el.value = isPlain ? bare : text; };
  form.addEventListener('focusin', ({ target }) => { if (readerOf(target)) { rewrite(target, true); target.select(); } }); // chọn hết như ô quy đổi tỷ giá, để gõ là thay số cũ
  form.addEventListener('focusout', ({ target }) => rewrite(target, false));
}
