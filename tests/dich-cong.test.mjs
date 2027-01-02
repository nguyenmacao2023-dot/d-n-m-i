// Tự dịch nội dung công khai: khi nào thì dịch, và hàm máy chủ chỉ đọc thứ khách xem được.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { wantsTranslation, KINDS } = await import('../js/services/dich-cong.js');
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('giao diện tiếng Việt: bài của bà con để nguyên (kể cả không dấu); chỉ dịch khi chắc là tiếng khác', () => {
  for (const q of ['Cho thuê phòng ở Taipa, bao điện nước', 'can ban tu lanh cu gia re', 'iPhone 12', '600 MOP', 'ok']) assert.equal(wantsTranslation(q, 'vi'), false, q);
  for (const q of ['出租房间，氹仔，包水电', 'May kwarto ba sa Taipa? Magkano ang upa?', 'Saya mau cari kamar di Taipa, berapa harganya?', 'Looking for a room near Taipa, how much is the rent?']) assert.equal(wantsTranslation(q, 'vi'), true, q);
});

test('giao diện tiếng khác: dịch mọi thứ trừ khi chắc là đúng tiếng mình, hoặc quá ngắn', () => {
  for (const lang of ['en', 'zh-CN', 'id', 'tl']) assert.equal(wantsTranslation('Cho thuê phòng ở Taipa, bao điện nước', lang), true, lang);
  assert.equal(wantsTranslation('Looking for a room near Taipa, how much is the rent?', 'en'), false);
  assert.equal(wantsTranslation('出租房间，氹仔，包水电', 'zh-CN'), false);
  assert.equal(wantsTranslation('Saya mau cari kamar di Taipa, berapa harganya?', 'id'), false);
  assert.equal(wantsTranslation('May kwarto ba sa Taipa? Magkano ang upa?', 'tl'), false);
  for (const q of ['', 'ok', '12345678', '👍👍👍👍👍👍']) assert.equal(wantsTranslation(q, 'en'), false, q);
});

test('hàm dich-cong: chỉ nhận loại và mã, đọc bằng quyền của khách, chỉ nội dung đang công khai; không đụng tin nhắn riêng', () => {
  const fn = read('supabase/functions/dich-cong/index.ts');
  assert.deepEqual(KINDS, ['listing', 'post', 'comment', 'store']);
  for (const kind of KINDS) assert.match(fn, new RegExp(`\\b${kind}: \\{ path: "[a-z_]+\\?select=[a-z,]+&(status=eq\\.published|is_hidden=eq\\.false)`), kind);
  assert.match(fn, /stores\?select=description&is_hidden=eq\.false/); // tên cửa hàng không dịch
  assert.match(fn, /posts\?select=content&status=eq\.published&visibility=eq\.public/);
  assert.match(fn, /listings\?select=title,description&status=eq\.published&is_hidden=eq\.false/);
  assert.doesNotMatch(fn, /rest\/v1\/messages|conversations|profiles/);
  assert.match(fn, /k === "kind" \|\| k === "id" \|\| k === "to"/); // không có đường nào nhận chữ từ người gọi
  const guest = fn.slice(fn.indexOf('async function asGuest'), fn.indexOf('/* ---- Kho bản dịch'));
  assert.match(guest, /apikey: PUBLIC/);
  assert.doesNotMatch(guest, /SECRET/);
  assert.match(fn, /await limit\(`dich-cong:\$\{ip\}`/);
  assert.match(fn, /await limit\("dich-cong-ca-web", DAILY/);
  assert.match(fn, /cf-connecting-ip/);
  assert.match(fn, /split\(","\)\.at\(-1\)/);
  assert.doesNotMatch(fn, /split\(","\)\[0\]/);
});

test('công tắc dichCong đã bật trên web chính; chữ của nút có đủ năm ngôn ngữ', async () => {
  assert.match(read('js/core/config.js'), /const LIVE_READY = \{ dichCong: true,/);
  for (const l of ['vi', 'zh-CN', 'en', 'id', 'tl']) { const d = (await import(`../js/i18n/${l}.js`)).default; for (const k of ['tr.auto.note', 'tr.auto.isOriginal', 'tr.auto.original', 'tr.auto.translated']) assert.ok(d[k], `${l} ${k}`); }
});
