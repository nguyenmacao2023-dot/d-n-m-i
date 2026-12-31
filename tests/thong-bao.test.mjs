// Màn hình khóa không được lộ nội dung tin nhắn khi người dùng chưa tự bật. Chạy đúng tệp sw.js trong một môi trường giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
async function show(data, { on = false, broken = false } = {}) {
  const heard = {};
  const shown = [];
  const self = { registration: { scope: 'https://a.test/', showNotification: async (title, options) => shown.push({ title, ...options }) }, clients: { matchAll: async () => [] }, addEventListener: (name, fn) => { heard[name] = fn; } };
  const caches = { open: async () => { if (broken) throw new Error('hỏng'); return { match: async () => (on ? {} : undefined) }; } };
  vm.runInNewContext(read('sw.js'), { self, caches, navigator: { userAgent: 'Chrome AppleWebKit' }, URL, MessageChannel, setTimeout });
  let work;
  heard.push({ data: { json: () => data }, waitUntil: (p) => { work = p; } });
  await work;
  return shown[0];
}
const chat = (body, lang = 'vi') => ({ title: 'Lan', body, url: '#/tro-chuyen/1', tag: 'chat-1', lang });

test('tin nhắn: mặc định chỉ báo có tin mới, đúng ngôn ngữ; bật thì hiện nội dung', async () => {
  for (const [lang, text] of [['vi', 'Bạn có tin nhắn mới'], ['zh-CN', '你有新消息'], ['en', 'You have a new message'], ['id', 'Ada pesan baru untukmu'], ['tl', 'May bago kang message']]) assert.equal((await show(chat('mật khẩu là 1234', lang))).body, text);
  assert.equal((await show(chat('mật khẩu là 1234'), { on: true })).body, 'mật khẩu là 1234');
  assert.equal((await show(chat('mật khẩu là 1234'), { broken: true })).body, 'Bạn có tin nhắn mới', 'không đọc được lựa chọn thì giữ kín');
});
test('cuộc gọi, cuộc gọi nhỡ và thông báo khác giữ nguyên câu chữ', async () => {
  assert.equal((await show(chat('Cuộc gọi nhỡ'))).body, 'Cuộc gọi nhỡ');
  assert.equal((await show({ ...chat('Đang gọi cho bạn. Mở để nghe.'), isCall: true })).body, 'Đang gọi cho bạn. Mở để nghe.');
  assert.equal((await show({ ...chat('Bàn gỗ'), tag: 'notif-1' })).body, 'Bàn gỗ');
});
test('các câu chung trong sw.js khớp với hàm máy chủ push', () => {
  const server = read('supabase/functions/push/index.ts');
  const lists = [...read('sw.js').matchAll(/(?:vi|'zh-CN'|en|id): \[([^\]]+)\]/g)].map((m) => [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]));
  assert.equal(lists.length, 4);
  for (const list of lists) for (const text of list.slice(1)) assert.ok(server.includes(`"${text}"`), text);
});

test('bộ chữ tiếng Indonesia của hàm push đủ mọi mục như tiếng Việt và khớp từ điển của ứng dụng', async () => {
  const server = read('supabase/functions/push/index.ts');
  const words = (code) => Object.fromEntries([...server.split('\n').find((l) => l.startsWith(`  ${code}: {`)).matchAll(/(\w+): "([^"]*)"/g)].map((m) => [m[1], m[2]]));
  const [vi, id] = [words('vi'), words('id')];
  assert.deepEqual(Object.keys(id), Object.keys(vi));
  const holes = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
  for (const key of Object.keys(vi)) assert.equal(holes(id[key]), holes(vi[key]), key);
  // Mục nào bản tiếng Việt dùng chung một câu với ứng dụng thì bản tiếng Indonesia cũng phải chung.
  const [{ default: viDict }, { default: idDict }] = await Promise.all([import('../js/i18n/vi.js'), import('../js/i18n/id.js')]);
  const shared = Object.keys(vi).filter((k) => viDict[`notif.${k}`] === vi[k]);
  assert.ok(shared.length > 10);
  for (const key of shared) assert.equal(id[key], idDict[`notif.${key}`], key);
});

test('bộ chữ tiếng Filipino của hàm push đủ mọi mục như tiếng Việt và khớp từ điển của ứng dụng', async () => {
  const server = read('supabase/functions/push/index.ts');
  const words = (code) => Object.fromEntries([...server.split('\n').find((l) => l.startsWith(`  ${code}: {`)).matchAll(/(\w+): "([^"]*)"/g)].map((m) => [m[1], m[2]]));
  const [vi, id] = [words('vi'), words('tl')];
  assert.deepEqual(Object.keys(id), Object.keys(vi));
  const holes = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
  for (const key of Object.keys(vi)) assert.equal(holes(id[key]), holes(vi[key]), key);
  // Mục nào bản tiếng Việt dùng chung một câu với ứng dụng thì bản tiếng Filipino cũng phải chung.
  const [{ default: viDict }, { default: idDict }] = await Promise.all([import('../js/i18n/vi.js'), import('../js/i18n/tl.js')]);
  const shared = Object.keys(vi).filter((k) => viDict[`notif.${k}`] === vi[k]);
  assert.ok(shared.length > 10);
  for (const key of shared) assert.equal(id[key], idDict[`notif.${key}`], key);
});
