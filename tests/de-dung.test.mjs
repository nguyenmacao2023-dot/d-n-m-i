// Chữ dễ hiểu cho người lớn tuổi: không dùng từ kỹ thuật, một thứ chỉ có một tên, hướng dẫn gọi nút đúng tên. Không gọi mạng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const files = Object.fromEntries(await Promise.all(['vi', 'zh-CN', 'en'].map(async (lang) => [lang, await import(`../js/i18n/${lang}.js`)])));
const words = Object.fromEntries(Object.entries(files).map(([lang, file]) => [lang, file.default]));

test('không còn "dữ liệu trình duyệt" trong chữ giao diện và trang quyền riêng tư', () => {
  const HARD = { vi: /dữ liệu (của )?trình duyệt/i, 'zh-CN': /浏览器数据/, en: /browser data/i };
  for (const [lang, rule] of Object.entries(HARD)) {
    const found = Object.entries(words[lang]).filter(([, text]) => typeof text === 'string' && rule.test(text)).map(([key]) => key);
    assert.deepEqual(found, [], `${lang}: còn từ khó hiểu`);
    assert.ok(!rule.test(read('quyen-rieng-tu.html')), `quyen-rieng-tu.html (${lang})`);
  }
  // Câu thay thế phải nói rõ việc gì làm mất tài khoản.
  for (const key of ['fast.note', 'guide.pass.2']) assert.match(words.vi[key], /cookie/i, key);
});

test('phòng trọ chỉ có một tên: danh mục, ô trang Chợ, bước đăng tin', async () => {
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  const { CATEGORIES } = await import('../js/data/categories.js');
  const room = CATEGORIES.find((c) => c.slug === 'tim-tro');
  for (const key of ['tile.rooms', 'qp.phong', 'feed.st.rooms', 'compose.kind.rooms']) assert.equal(words.vi[key], room.nameVi, key);
  // Tên danh mục lưu bằng tiếng Việt, hai ngôn ngữ kia dịch qua bảng terms: phải ra đúng chữ của ô trang Chợ.
  for (const lang of ['zh-CN', 'en']) assert.equal(files[lang].terms[room.nameVi], words[lang]['tile.rooms'], lang);
});

test('hai hàng lọc của một danh mục không cùng gọi nút đầu là "Tất cả"', () => {
  for (const lang of ['vi', 'zh-CN', 'en']) {
    const [all, type, both] = ['filter.all', 'filter.anyType', 'need.both'].map((key) => words[lang][key]);
    assert.ok(type && both, `${lang}: thiếu chữ`);
    assert.equal(new Set([all, type, both]).size, 3, `${lang}: trùng tên`);
  }
  const page = read('js/pages/browse.js');
  assert.match(page, /chipLink\(t\('filter\.anyType'\)/);
  assert.match(page, /\[\[\{ \[v\.key\]: '' \}, t\('need\.both'\)\]/);
});

test('hướng dẫn gọi nút nhắn tin bằng đúng chữ trên nút ở trang tin', async () => {
  const { LABELS } = await import('../js/data/guide.js');
  assert.match(read('js/pages/listing.js'), new RegExp(`chatText = [^;]*t\\('${LABELS.chat.replace('.', '\\.')}'\\)`));
  // Tên đọc cho máy đọc màn hình cũng dùng cùng động từ với chữ trên nút.
  assert.ok(words.vi['chat.start'].startsWith(words.vi[LABELS.chat]) && words.vi['chat.startPoster'].startsWith(words.vi[LABELS.chat]));
  assert.ok(!/Chat với/.test(words.vi['chat.noneText']));
});
