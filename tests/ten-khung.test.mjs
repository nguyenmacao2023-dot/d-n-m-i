import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// Trình chặn quảng cáo (Cốc Cốc, EasyList) giấu mọi khung tên ad-…, is-ad, ads, advert…: tin rao từng biến mất vì vậy (28/12/2026).
test('không khung nào mang tên giống quảng cáo', () => {
  const css = readdirSync('css').map((f) => readFileSync(`css/${f}`, 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  const names = new Set([...css.matchAll(/[.#]([A-Za-z][\w-]*)/g)].map((m) => m[1]));
  assert.deepEqual([...names].filter((n) => /^(?:is-?)?(?:ads?|advert\w*|sponsor\w*)(?:$|[-_])/i.test(n)), []);
});
