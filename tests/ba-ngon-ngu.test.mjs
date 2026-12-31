// Các từ điển phải khớp nhau: thiếu khóa, thiếu tham số hay thiếu từ thì người đọc tiếng Trung, tiếng Anh, tiếng Indonesia thấy chữ trống hoặc tiếng Việt.
// (Tên tệp có từ lúc app mới có ba ngôn ngữ; nay là bốn.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vi from '../js/i18n/vi.js';
import zh, { terms as zhTerms } from '../js/i18n/zh-CN.js';
import en, { terms as enTerms } from '../js/i18n/en.js';
import id, { terms as idTerms } from '../js/i18n/id.js';
import tl, { terms as tlTerms } from '../js/i18n/tl.js';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { CATEGORIES } = await import('../js/data/categories.js');
const { STORE_TYPES } = await import('../js/services/rules.js');

const root = new URL('../js/', import.meta.url);
const sources = readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.js') && !f.startsWith('i18n'));

test('khóa viết thẳng trong mã đều có trong từ điển', () => {
  const missing = [];
  let seen = 0;
  for (const file of sources) {
    // Chỉ lấy khóa viết trọn; khóa ghép (t('auth.' + x), t(`news.${x}`)) không kiểm được ở đây.
    for (const [, key] of readFileSync(new URL(file, root), 'utf8').matchAll(/(?<![\w.$])t\(\s*'([^']+)'\s*[,)]/g)) {
      seen += 1;
      if (!(key in vi)) missing.push(`${file}: ${key}`);
    }
  }
  assert.ok(seen > 1000, `chỉ đọc được ${seen} chỗ gọi t()`);
  assert.deepEqual(missing, []);
});

test('bản dịch giữ đủ tham số của bản tiếng Việt', () => {
  const params = (text) => [...new Set([...text.matchAll(/\{(\w+)/g)].map((m) => m[1]))].sort().join();
  const skip = new Set(['en lunar.yearName', 'id lunar.yearName', 'tl lunar.yearName']); // tiếng Anh, tiếng Indonesia chỉ gọi năm theo con giáp, không đọc can
  for (const [name, dict] of [['zh-CN', zh], ['en', en], ['id', id], ['tl', tl]]) {
    assert.deepEqual(Object.keys(vi).filter((k) => !(k in dict)), [], `${name} thiếu khóa`);
    assert.deepEqual(Object.keys(dict).filter((k) => !(k in vi)), [], `${name} thừa khóa`);
    assert.deepEqual(Object.keys(dict).filter((k) => typeof dict[k] !== 'string' || !dict[k].trim()), [], `${name} có khóa trống`);
    assert.deepEqual(Object.keys(vi).filter((k) => !skip.has(`${name} ${k}`) && params(vi[k]) !== params(dict[k])), [], `${name} lệch tham số`);
  }
});

test('nhãn và lựa chọn của mọi danh mục, loại cửa hàng đều có bản tiếng Trung, tiếng Anh và tiếng Indonesia', () => {
  const words = [...STORE_TYPES, ...CATEGORIES.flatMap((c) => [c.name, c.notice, c.priceLabel, ...(c.availability ?? []), ...(c.gift ?? []),
    ...(c.variant ? [c.variant.priceLabel, ...c.variant.availability] : []),
    ...c.fields.flatMap((f) => [f.label, f.filterLabel, f.placeholder, f.hint, ...(f.options ?? [])])])].filter(Boolean);
  assert.ok(words.length > 200);
  // Tên riêng giữ nguyên ở mọi ngôn ngữ thì có mặt trong terms với chính nó, không bỏ trống.
  for (const [name, terms] of [['zh-CN', zhTerms], ['en', enTerms], ['id', idTerms], ['tl', tlTerms]]) assert.deepEqual([...new Set(words)].filter((w) => !Object.hasOwn(terms, w)), [], name);
});

test('danh sách tách bằng dấu cách hoặc dấu | giữ đủ số mục ở mọi ngôn ngữ', () => {
  for (const [name, dict] of [['zh-CN', zh], ['en', en], ['id', id], ['tl', tl]]) {
    for (const key of ['lunar.stems', 'lunar.branches']) assert.equal(dict[key].split(' ').length, vi[key].split(' ').length, `${name} ${key}`);
    for (const key of Object.keys(vi).filter((k) => !vi[k].includes('{') && vi[k].split('|').length > 2)) assert.equal(dict[key].split('|').length, vi[key].split('|').length, `${name} ${key}`);
  }
});

test('ngôn ngữ nào trong danh sách chọn cũng có tệp từ điển', async () => {
  const { LANGS } = await import('../js/core/i18n.js');
  assert.deepEqual(LANGS.map((l) => l.id), ['vi', 'zh-CN', 'en', 'id', 'tl']);
  for (const l of LANGS) assert.ok((await import(`../js/i18n/${l.id}.js`)).default['nav.home'], l.id);
});
