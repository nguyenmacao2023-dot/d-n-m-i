// Ngôn ngữ theo máy: lần đầu mở app thì theo ngôn ngữ của điện thoại; người đã tự chọn thì giữ; máy cũ chưa lưu gì thì giữ tiếng Việt.
// Luật này viết ở hai nơi (js/som.js đặt <html lang> trước khi vẽ, js/core/i18n.js chọn từ điển), bài này so hai bên.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const som = readFileSync(new URL('../js/som.js', import.meta.url), 'utf8');

/** Kho lưu giả: khóa là thuộc tính đếm được như localStorage thật, để Object.keys(localStorage) chạy đúng. */
function fakeStore(items = {}) {
  const store = { ...items };
  Object.defineProperties(store, {
    getItem: { value: (k) => (Object.hasOwn(store, k) ? store[k] : null) },
    setItem: { value: (k, v) => { store[k] = String(v); } },
    removeItem: { value: (k) => { delete store[k]; } },
  });
  return store;
}
const blocked = { getItem() { throw new Error('chặn'); }, setItem() { throw new Error('chặn'); } };

let turn = 0;
/** Nạp một bản js/core/i18n.js mới tinh trong "trình duyệt" có kho lưu và ngôn ngữ máy cho trước. */
async function app(items, languages, store = fakeStore(items)) {
  globalThis.localStorage = store;
  globalThis.window = globalThis;
  Object.defineProperty(globalThis, 'navigator', { value: { languages, language: languages[0] }, configurable: true, writable: true });
  const m = await import(`../js/core/i18n.js?lan=${turn += 1}`);
  return { m, store, lang: m.langChoice === m.AUTO ? m.deviceLang : m.langChoice };
}
/** js/som.js đặt <html lang> thành gì với cùng kho lưu và ngôn ngữ máy. */
function early(items, languages, store = fakeStore(items)) {
  const root = { dataset: {}, lang: 'vi' };
  vm.runInNewContext(som, { document: { documentElement: root }, localStorage: store, navigator: { languages, language: languages[0] }, Intl, Object, String });
  return root.lang;
}

test('ngôn ngữ của máy đưa về đúng ngôn ngữ của app', async () => {
  const { fromDevice } = (await app({}, ['vi-VN'])).m;
  const cases = [
    [['vi-VN'], 'vi'], [['vi'], 'vi'],
    [['zh-CN'], 'zh-CN'], [['zh-HK'], 'zh-CN'], [['zh-TW'], 'zh-CN'], [['zh-MO'], 'zh-CN'], [['zh-Hant-HK'], 'zh-CN'], [['zh'], 'zh-CN'],
    [['id-ID'], 'id'], [['id'], 'id'], [['in-ID'], 'id'], [['ms-MY'], 'id'], [['ms'], 'id'],
    [['fil-PH'], 'tl'], [['tl-PH'], 'tl'], [['en-PH'], 'en'], [['en-US'], 'en'],
    [['pt-PT'], 'en'], [['ja-JP'], 'en'], [['th'], 'en'], [[], 'en'], [[''], 'en'],
    [['pt-PT', 'id-ID', 'en'], 'id'], [['ja', 'zh-TW'], 'zh-CN'], [['fil-PH', 'vi-VN'], 'tl'], [['ID_id'], 'id'],
  ];
  for (const [tags, want] of cases) assert.equal(fromDevice(tags), want, tags.join());
});

test('máy mới tinh: theo ngôn ngữ của máy, và lựa chọn "theo máy" được ghi lại', async () => {
  for (const [tags, want] of [[['id-ID'], 'id'], [['zh-HK'], 'zh-CN'], [['fil-PH', 'en-PH'], 'tl'], [['vi-VN'], 'vi'], [['ko-KR'], 'en']]) {
    assert.equal(early({}, tags), want, `som ${tags}`);
    const a = await app({}, tags);
    assert.equal(a.lang, want, `i18n ${tags}`);
    assert.equal(a.m.langChoice, a.m.AUTO);
    assert.equal(a.store['ctm17:lang'], '"auto"');
    assert.equal(a.m.deviceTag, tags[0]);
  }
});

test('người đã tự chọn thì giữ lựa chọn, dù máy để tiếng khác', async () => {
  for (const mine of ['vi', 'zh-CN', 'en', 'id', 'tl']) {
    const items = { 'ctm17:lang': JSON.stringify(mine), 'ctm17:theme': '"auto"' };
    assert.equal(early(items, ['id-ID']), mine);
    assert.equal(early(items, ['zh-TW']), mine);
    const a = await app(items, ['id-ID']);
    assert.equal(a.lang, mine);
    assert.equal(a.m.langChoice, mine);
  }
});

test('máy cũ chưa từng lưu ngôn ngữ (tiếng Việt mặc định ngày trước): giữ tiếng Việt và ghi lại', async () => {
  const items = { 'ctm17:theme': '"dark"' };
  assert.equal(early(items, ['id-ID']), 'vi');
  const a = await app(items, ['id-ID']);
  assert.equal(a.lang, 'vi');
  assert.equal(a.store['ctm17:lang'], '"vi"', 'ghi lại để lần sau không phải đoán');
  assert.equal(early({ ...a.store }, ['en-US']), 'vi');
});

test('chọn "Theo ngôn ngữ của máy": mỗi lần mở đều theo máy, kể cả khi máy đổi ngôn ngữ', async () => {
  const items = { 'ctm17:lang': '"auto"', 'ctm17:theme': '"dark"' };
  for (const [tags, want] of [[['id-ID'], 'id'], [['zh-MO'], 'zh-CN'], [['vi-VN'], 'vi'], [['tl'], 'tl']]) {
    assert.equal(early(items, tags), want);
    assert.equal((await app(items, tags)).lang, want);
  }
});

test('giá trị lạ trong kho lưu và kho lưu bị chặn: hai nơi vẫn cho cùng kết quả', async () => {
  for (const [items, tags] of [[{ 'ctm17:lang': '"fr"' }, ['id-ID']], [{ 'ctm17:lang': 'hỏng{' }, ['zh-CN']], [{ 'khac:lang': '"en"' }, ['id-ID']]]) {
    assert.equal(early(items, tags), (await app(items, tags)).lang, JSON.stringify(items));
  }
  assert.equal(early(null, ['id-ID'], blocked), 'id');
  assert.equal((await app(null, ['id-ID'], blocked)).lang, 'id');
});

test('ngoài trình duyệt (bài thử, công cụ dựng trang) luôn là tiếng Việt', async () => {
  delete globalThis.window;
  globalThis.localStorage = fakeStore();
  const m = await import(`../js/core/i18n.js?lan=${turn += 1}`);
  assert.equal(m.deviceLang, 'vi');
  assert.equal(m.deviceTag, '');
});
