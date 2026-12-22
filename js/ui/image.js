// Thu nhỏ ảnh trước khi lưu. Vẽ lại qua canvas cũng xóa thông tin vị trí (EXIF) trong ảnh gốc.
import { t } from '../core/i18n.js';
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 10 * 1024 * 1024;

export async function shrinkImage(file, maxSide = 1000) {
  if (!TYPES.includes(file.type)) throw new Error(t('image.type'));
  if (file.size > MAX_BYTES) throw new Error(t('image.size'));
  let bitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Error(t('image.read')); }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.78);
}
