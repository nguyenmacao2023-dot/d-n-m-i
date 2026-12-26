// Thu nhỏ ảnh trước khi lưu. Vẽ lại qua canvas cũng xóa thông tin vị trí (EXIF) trong ảnh gốc.
import { t } from '../core/i18n.js';
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 10 * 1024 * 1024;

/** square: cắt lấy phần vuông ở giữa, dùng cho ảnh đại diện. */
export async function shrinkImage(file, maxSide = 1000, { square = false } = {}) {
  if (!TYPES.includes(file.type)) throw new Error(t('image.type'));
  if (file.size > MAX_BYTES) throw new Error(t('image.size'));
  let bitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Error(t('image.read')); }
  const side = Math.min(bitmap.width, bitmap.height);
  const [w, h] = square ? [side, side] : [bitmap.width, bitmap.height];
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, (bitmap.width - w) / 2, (bitmap.height - h) / 2, w, h, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const out = canvas.toDataURL('image/jpeg', 0.78);
  // Database nhận tối đa khoảng 700 nghìn ký tự một ảnh chụp: ảnh nét mà nặng quá thì lùi về cỡ cũ.
  return maxSide > 1560 && out.length > 680000 ? shrinkImage(file, 1560, { square }) : out;
}
