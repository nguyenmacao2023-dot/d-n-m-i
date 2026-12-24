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
  for (const [lang, text] of [['vi', 'Bạn có tin nhắn mới'], ['zh-CN', '你有新消息'], ['en', 'You have a new message']]) assert.equal((await show(chat('mật khẩu là 1234', lang))).body, text);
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
  const lists = [...read('sw.js').matchAll(/(?:vi|'zh-CN'|en): \[([^\]]+)\]/g)].map((m) => [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]));
  assert.equal(lists.length, 3);
  for (const list of lists) for (const text of list.slice(1)) assert.ok(server.includes(`"${text}"`), text);
});
