// Tạo assets/data/chia-se.json: tên, mô tả, ảnh của địa điểm và cơ quan, để api/page.mjs điền thẻ chia sẻ mà không phải nạp mã của ứng dụng.
// Chạy lại sau khi sửa js/data/places.js hoặc js/data/gov-places.js:  node tools/chia-se.mjs     (tests/chia-se.test.mjs báo lỗi nếu quên)
import { writeFileSync } from 'node:fs';

const saved = new Map();
globalThis.localStorage ??= { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)) };
export async function shareData() {
  const { PLACES } = await import('../js/data/places.js');
  const { OFFICES } = await import('../js/data/gov-places.js');
  const row = (p, text) => [p.name, text, p.photo?.src ?? null];
  return {
    'dia-diem': Object.fromEntries(PLACES.map((p) => [p.id, row(p, p.about ?? '')])),
    'co-quan': Object.fromEntries(OFFICES.filter((p) => !p.reused).map((p) => [p.id, row(p, [p.about, p.does.join('. '), p.addr?.[1] ?? p.addr?.[0]].filter(Boolean).join('. '))])),
  };
}
export const FILE = new URL('../assets/data/chia-se.json', import.meta.url);
export const write = (data) => `${JSON.stringify(data, null, 1)}\n`;
if (process.argv[1]?.endsWith('chia-se.mjs')) writeFileSync(FILE, write(await shareData()));
