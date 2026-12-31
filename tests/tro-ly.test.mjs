// Trợ lý Sen không được chỉ vào chỗ không còn: trang đích phải có trong js/main.js, chữ và tên nút phải có đủ ba ngôn ngữ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TOPICS, LABELS } from '../js/data/guide.js';
import { TOURS } from '../js/data/tours.js';
import { file, OUT, index } from '../tools/sen-kien-thuc.mjs';
import { HOW_TO } from '../js/data/cach-dung.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const routes = [...read('js/main.js').matchAll(/^route\('([^']+)'/gm)].map((m) => new RegExp(`^${m[1].replace(/:\w+/g, '[^/]+')}$`));

test('mỗi việc Sen chỉ đều mở một trang có thật', () => {
  for (const { id, href } of TOPICS) if (href && href !== 'login') assert.ok(routes.some((r) => r.test(href.slice(1).split('?')[0])), `${id}: ${href}`);
});

test('các bước và tên nút có đủ trong ba ngôn ngữ', () => {
  for (const lang of ['vi', 'en', 'zh-CN']) {
    const text = read(`js/i18n/${lang}.js`);
    const has = (key) => text.includes(`'${key}':`);
    for (const key of Object.values(LABELS)) assert.ok(has(key), `${lang}: ${key}`);
    for (const { id, steps, href } of TOPICS) {
      const keys = [`guide.${id}.q`, ...Array.from({ length: steps }, (_, i) => `guide.${id}.${i + 1}`), ...(href ? [`guide.${id}.go`] : [])];
      for (const key of keys) assert.ok(has(key), `${lang}: ${key}`);
    }
  }
});

test('kiến thức trên máy chủ khớp với hướng dẫn trong ứng dụng', () => {
  assert.equal(readFileSync(OUT, 'utf8'), file(), 'chạy: node tools/sen-kien-thuc.mjs');
});

test('mục lục cách dùng cho AI: có đủ mọi mục, mỗi mã một lần, và ngắn', () => {
  const codes = index().split('\n').map((line) => line.match(/^([\w-]+): \S/)?.[1]);
  assert.deepEqual([...codes].sort(), [...new Set(HOW_TO.map((d) => d.id.replace(/^chua-/, '')))].sort());
  // Trần nâng từ 9000 lên 10500 khi thêm các trang đợt 2, đợt 3; mỗi mục vẫn chỉ một dòng.
  assert.ok(index().length < 10500, `${index().length} chữ`);
  // Mục trả lời "có … không": AI phải thấy sự thật, chỉ có tựa thì nó đoán "được nha".
  const line = (code) => index().split('\n').find((x) => x.startsWith(`${code}: `));
  assert.match(line('dang-nhap-nhanh'), /gắn với đúng máy này/);
  assert.match(line('thu-hoi'), /chưa thu hồi/);
  assert.doesNotMatch(line('sua-tin'), /Quản lý tin đăng/, 'Các bước bấm thì ứng dụng hiện, khỏi gửi');
});

test('mỗi bước dẫn đường có câu hướng dẫn tương ứng', () => {
  for (const [id, tour] of Object.entries(TOURS)) {
    const topic = TOPICS.find((x) => x.id === id);
    assert.ok(topic, `không có việc ${id}`);
    for (const [n] of tour.steps) assert.ok(n >= 1 && n <= topic.steps, `${id}: bước ${n}`);
  }
});
