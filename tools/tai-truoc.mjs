// Cập nhật danh sách <link rel="modulepreload"> trong index.html theo đúng những tệp js được nạp ngay khi mở ứng dụng (không tính trang tải sau).
//   node tools/tai-truoc.mjs     (tests/chia-se.test.mjs báo lỗi nếu quên)
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
export const INDEX = new URL('index.html', root);
export function eager() {
  const seen = new Set(['js/boot.js', 'js/i18n/vi.js', 'js/core/i18n.js']);
  const visit = (path) => {
    if (seen.has(path) && path !== 'js/core/i18n.js') return;
    seen.add(path);
    for (const [, to] of readFileSync(new URL(path, root), 'utf8').matchAll(/^(?:import|export)\s[^'"]*?from '(\.[^']+)'|^import '(\.[^']+)'/gm)) visit(new URL(to, `http://x/${path}`).pathname.slice(1));
  };
  visit('js/main.js');
  for (const path of ['js/services/live/marketplace.js', 'js/services/live/social.js']) visit(path); // hai tệp dữ liệu thật: nạp bằng import() vì chế độ mẫu không cần
  return [...seen].sort();
}
export const withList = (page, list) => page.replace(/(?:  <link rel="modulepreload" href="[^"]+">\n)+/, () => list.map((x) => `  <link rel="modulepreload" href="${x}">\n`).join(''));
if (process.argv[1]?.endsWith('tai-truoc.mjs')) { const list = eager(); writeFileSync(INDEX, withList(readFileSync(INDEX, 'utf8'), list)); console.log(list.length, 'tệp'); }
