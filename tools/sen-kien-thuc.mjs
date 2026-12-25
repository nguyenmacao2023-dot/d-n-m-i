// Sinh kiến thức cho trợ lý Sen (supabase/functions/sen/kien-thuc.ts) từ chính chữ hướng dẫn trong ứng dụng.
//   node tools/sen-kien-thuc.mjs     (tests/tro-ly.test.mjs báo lỗi nếu quên)
// Sửa xong phải cài lại hàm sen thì Sen trên web mới biết.
import { readFileSync, writeFileSync } from 'node:fs';
import { TOPICS, LABELS } from '../js/data/guide.js';

const root = new URL('../', import.meta.url);
export const OUT = new URL('supabase/functions/sen/kien-thuc.ts', root);
const source = readFileSync(new URL('js/i18n/vi.js', root), 'utf8');
const text = (key) => {
  const found = source.match(new RegExp(`^\\s*'${key.replaceAll('.', '\\.')}': '((?:[^'\\\\]|\\\\.)*)'`, 'm'));
  if (!found) throw new Error(`Thiếu chữ ${key}`);
  return found[1].replace(/\\(.)/g, '$1');
};

export function knowledge() {
  const names = Object.fromEntries(Object.entries(LABELS).map(([name, key]) => [name, text(key)]));
  const fill = (s) => s.replace(/\{(\w+)\}/g, (all, name) => names[name] ?? all);
  const topics = TOPICS.map((x) => `## ${x.id}: ${text(`guide.${x.id}.q`)}${x.feature ? ' (có thể chưa mở; không thấy nút thì dùng cách đăng tin thường)' : ''}\n${Array.from({ length: x.steps }, (_, i) => `${i + 1}. ${fill(text(`guide.${x.id}.${i + 1}`))}`).join('\n')}`);
  const faq = [1, 2, 3, 4, 5].map((n) => `- ${text(`faq.q${n}`)} ${text(`faq.a${n}`)}`);
  return [`Thanh dưới cùng có: ${[names.market, names.living, text('nav.explore'), text('account.messages'), names.me].join(', ')}. Nút "${names.post}" nổi ở góc dưới bên phải để đăng tin.`, ...topics, '## Câu hỏi thường gặp', ...faq].join('\n\n');
}
export const file = () => `// Tệp do tools/sen-kien-thuc.mjs sinh ra, đừng sửa tay.\nexport const TOPIC_IDS = ${JSON.stringify(TOPICS.map((x) => x.id))};\nexport const KNOWLEDGE = ${JSON.stringify(knowledge())};\n`;

if (process.argv[1]?.endsWith('sen-kien-thuc.mjs')) writeFileSync(OUT, file());
