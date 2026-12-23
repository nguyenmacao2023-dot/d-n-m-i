// Gửi tin nhắn, lưu và thông báo đẩy khi mạng chập chờn. Chạy: node --test tests/gui-tin.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ME = '00000001-1111-4111-8111-111111111111';
const CHAT = '00000010-1111-4111-8111-111111111111';
const store = new Map([['ctm17:auth', JSON.stringify({ access_token: 't', refresh_token: 'r', expiresAt: Date.now() + 3.6e6, user: { id: ME, email: 'a@x.test', username: 'an', hasPassword: true } })]]);
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.window = Object.assign(new EventTarget(), { localStorage: globalThis.localStorage });
globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'hidden', documentElement: { dataset: {} } });
globalThis.location = { origin: 'http://localhost', pathname: '/', hostname: 'localhost', hash: '', search: '' };
globalThis.WebSocket = class { close() {} };

// Đồng hồ hẹn giờ của ứng dụng chạy mãi trong trình duyệt; ở đây không được giữ bài kiểm tra lại.
for (const name of ['setInterval', 'setTimeout']) { const real = globalThis[name]; globalThis[name] = (...args) => { const timer = real(...args); if (args[1] > 1000) timer.unref(); return timer; }; }

let answer = ({ name }) => (name === 'my_account' ? [{ role: 'user', has_recovery: true }] : name === 'profiles' ? [{ display_name: 'An' }] : []);
const sent = [];
globalThis.fetch = async (url, { method = 'GET', body } = {}) => {
  const call = { name: new URL(url).pathname.split('/').pop(), method, body: typeof body === 'string' ? JSON.parse(body) : null, url: String(url) };
  sent.push(call);
  const reply = await answer(call);
  return reply instanceof Response ? reply : new Response(JSON.stringify(reply ?? null), { status: 200 });
};
const chat = await import('../js/services/chat.js');
const { toggleLink, mySet } = await import('../js/services/live/marketplace.js');
await new Promise((done) => setTimeout(done, 30)); // hồ sơ tải xong rồi mới thay câu trả lời giả
const sends = () => sent.filter((c) => c.name === 'send_message');
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const settled = (clientId) => new Promise((done) => { const off = chat.onDelivery((e) => { if (e.clientId === clientId && (e.saved || e.error || e.isGone)) { off(); done(e); } }); });

test('tin kẹt vì mất mạng tự được gửi lại, dù không mở cuộc trò chuyện đó', async () => {
  sent.length = 0;
  answer = (c) => { if (c.name === 'send_message') throw new Error('mất mạng'); return []; };
  chat.addToOutbox(CHAT, { clientId: 'a1', body: 'xin chào', createdAt: '2026-01-01T00:00:00Z' });
  const first = settled('a1');
  chat.resendAll();
  assert.equal((await first).error.code, 'network');
  assert.equal(chat.readOutbox(CHAT).length, 1);
  answer = (c) => (c.name === 'send_message' ? [{ id: 'm1', created_at: '2026-01-01T00:00:01Z' }] : []);
  const second = settled('a1');
  chat.resendAll();
  assert.equal((await second).saved.id, 'm1');
  assert.equal(chat.readOutbox(CHAT).length, 0);
});

test('tin bị máy chủ từ chối thì nhớ lý do và không tự gửi lại', async () => {
  sent.length = 0;
  answer = (c) => (c.name === 'send_message' ? new Response(JSON.stringify({ code: 'CB001' }), { status: 400 }) : []);
  chat.addToOutbox(CHAT, { clientId: 'b1', body: 'chào', createdAt: '2026-01-01T00:00:00Z' });
  const done = settled('b1');
  chat.resendAll();
  await done;
  assert.ok(chat.readOutbox(CHAT)[0].refused);
  const n = sends().length;
  chat.resendAll();
  await wait(20);
  assert.equal(sends().length, n);
  chat.dropFromOutbox(CHAT, ['b1']);
});

test('máy chủ bận tạm thời thì lần sau vẫn tự gửi lại', async () => {
  answer = (c) => (c.name === 'send_message' ? new Response('{}', { status: 503 }) : []);
  chat.addToOutbox(CHAT, { clientId: 'e1', body: 'chào', createdAt: '2026-01-01T00:00:00Z' });
  const done = settled('e1');
  chat.resendAll();
  await done;
  assert.equal(chat.readOutbox(CHAT)[0].refused, undefined);
  chat.dropFromOutbox(CHAT, ['e1']);
});

test('một tin đang gửi không bị gửi hai lần, và được báo là đang gửi khi quay lại', async () => {
  sent.length = 0;
  answer = async (c) => { if (c.name === 'send_message') { await wait(30); return [{ id: 'm2', created_at: '2026-01-01T00:00:01Z' }]; } return []; };
  chat.addToOutbox(CHAT, { clientId: 'c1', body: 'chào', createdAt: '2026-01-01T00:00:00Z' });
  const done = settled('c1');
  chat.resendAll();
  chat.resendAll();
  assert.equal(chat.isSending('c1'), true);
  assert.deepEqual(chat.pendingOf(CHAT).map((m) => m.clientId), ['c1']);
  await done;
  assert.equal(sends().length, 1);
});

test('câu trả lời rỗng được coi là mất mạng, không hiện lỗi kỹ thuật', async () => {
  answer = (c) => (c.name === 'send_message' ? new Response('', { status: 200 }) : []);
  await assert.rejects(chat.sendMessage(CHAT, { clientId: 'd1', body: 'chào' }), { code: 'network' });
});

test('lưu hai tin liền nhau thì cả hai đều còn trong danh sách', async () => {
  answer = async (c) => { if (c.method === 'POST') await wait(20); return []; };
  await mySet('favorites', 'listing_id');
  await Promise.all([toggleLink('favorites', 'listing_id', 'x', 'true'), wait(5).then(() => toggleLink('favorites', 'listing_id', 'y', 'true'))]);
  assert.deepEqual([...await mySet('favorites', 'listing_id')].sort(), ['x', 'y']);
});

test('đang mở trang Quyền riêng tư vẫn nhận được thông báo cuộc gọi', async () => {
  const on = {};
  const shown = [];
  let pages = [];
  const self = { registration: { scope: 'https://x.app/', showNotification: async (title) => shown.push(title) }, clients: { matchAll: async () => pages, claim() {} }, skipWaiting() {}, addEventListener: (name, fn) => { on[name] = fn; } };
  vm.runInNewContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), { self, navigator: { userAgent: 'Chrome AppleWebKit' }, URL, MessageChannel, setTimeout, Promise });
  const push = () => new Promise((done, fail) => { on.push({ data: { json: () => ({ title: 'An', url: '#/tro-chuyen/1', isCall: true }) }, waitUntil: (p) => p.then(done, fail) }); });
  pages = [{ url: 'https://x.app/quyen-rieng-tu.html#vi', visibilityState: 'visible' }];
  await push();
  assert.deepEqual(shown, ['An']);
  pages = [{ url: 'https://x.app/#/', visibilityState: 'visible', postMessage: (_, [port]) => { port.postMessage('#/khac'); setTimeout(() => port.close(), 50); } }];
  await push();
  assert.equal(shown.length, 1); // ứng dụng đang mở thì tự hiện cuộc gọi
});
