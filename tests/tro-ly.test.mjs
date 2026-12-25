// Trợ lý Sen không được chỉ vào chỗ không còn: trang đích phải có trong js/main.js, chữ và tên nút phải có đủ ba ngôn ngữ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TOPICS, LABELS } from '../js/data/guide.js';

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
