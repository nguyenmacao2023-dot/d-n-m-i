// Thứ tự tin nhắn khi mất mạng, số chưa đọc, tin đã lưu, đăng xuất, bấm thông báo đẩy. Chạy: node --test tests/luong-du-lieu.test.mjs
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
for (const name of ['setInterval', 'setTimeout']) { const real = globalThis[name]; globalThis[name] = (...args) => { const timer = real(...args); if (args[1] > 1000) timer.unref(); return timer; }; }

let answer = ({ name }) => (name === 'my_account' ? [{ role: 'user', has_recovery: true }] : name === 'profiles' ? [{ display_name: 'An' }] : []);
const sent = [];
globalThis.fetch = async (url, { method = 'GET', body } = {}) => {
  const at = new URL(url);
  const call = { name: at.pathname.split('/').pop(), method, body: typeof body === 'string' ? JSON.parse(body) : null, query: at.searchParams };
  sent.push(call);
  const reply = await answer(call);
  return reply instanceof Response ? reply : new Response(JSON.stringify(reply ?? null), { status: 200 });
};
const chat = await import('../js/services/chat.js');
const market = await import('../js/services/live/marketplace.js');
const session = await import('../js/services/session.js');
await new Promise((done) => setTimeout(done, 30));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const settled = (clientId) => new Promise((done) => { const off = chat.onDelivery((e) => { if (e.clientId === clientId && (e.saved || e.error)) { off(); done(e); } }); });

test('tin đầu gặp lỗi mạng thì tin viết sau không được tới trước; gửi lại đúng thứ tự', async () => {
  sent.length = 0;
  let n = 0;
  answer = async (c) => { if (c.name !== 'send_message') return []; n += 1; await wait(5); if (n === 1) throw new Error('mất mạng'); return [{ id: `m${n}`, created_at: '2026-01-01T00:00:01Z' }]; };
  const list = ['a', 'b', 'c'].map((clientId) => ({ clientId, body: clientId }));
  list.forEach((m) => chat.addToOutbox(CHAT, m));
  const first = Promise.all(list.map((m) => settled(m.clientId)));
  chat.resendAll();
  assert.deepEqual((await first).map((e) => e.error?.code), ['network', 'network', 'network']);
  assert.equal(sent.filter((c) => c.name === 'send_message').length, 1);
  sent.length = 0;
  const second = Promise.all(list.map((m) => settled(m.clientId)));
  chat.resendAll();
  assert.ok((await second).every((e) => e.saved));
  assert.deepEqual(sent.filter((c) => c.name === 'send_message').map((c) => c.body.p_client_id), ['a', 'b', 'c']);
});

test('số chưa đọc: câu trả lời cũ về muộn không đè lên số mới', async () => {
  let n = 0;
  answer = async (c) => { if (c.name !== 'unread_messages') return []; n += 1; if (n === 1) { await wait(40); return 1; } return 2; };
  const slow = chat.countMessages();
  await wait(5);
  await chat.markConversationRead(CHAT); // làm số đang giữ hết giá trị, giống khi có tin mới
  assert.equal(await chat.countMessages(), 2);
  assert.equal(await slow, 2);
});

test('tin đã lưu: đếm tin không còn xem được trong toàn bộ danh sách, không chỉ phần đã tải', async () => {
  const ids = Array.from({ length: 40 }, (_, i) => `${String(i).padStart(8, '0')}-1111-4111-8111-111111111111`);
  answer = (c) => (c.name === 'favorites' && c.query.get('select').includes('listing:') ? ids.map((id, i) => ({ listing_id: id, listing: i >= 35 ? null : { id } })) : []);
  const { gone, hasMore } = await market.listFavorites(1);
  assert.deepEqual(gone, ids.slice(35));
  assert.equal(hasMore, true);
  const asked = sent.findLast((c) => c.name === 'favorites' && c.query.get('select').includes('listing:'));
  assert.equal(asked.query.get('listing.status'), 'eq.published');
  assert.equal(asked.query.get('listing.is_hidden'), 'eq.false');
});

test('bấm thông báo đẩy: trang nhận được mã để đánh dấu đã đọc, kể cả khi ứng dụng đang đóng', async () => {
  const click = async (open) => {
    const on = {};
    const got = [];
    const page = { url: 'https://x.app/#/', visibilityState: 'visible', postMessage: (m) => got.push({ ...m }), focus: async () => {} };
    const self = { registration: { scope: 'https://x.app/' }, clients: { matchAll: async () => (open ? [page] : []), openWindow: async (url) => { got.push(url); return page; } }, addEventListener: (name, fn) => { on[name] = fn; } };
    vm.runInNewContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), { self, navigator: { userAgent: 'Chrome' }, URL, MessageChannel, setTimeout, Promise });
    await new Promise((done, fail) => { on.notificationclick({ notification: { close() {}, tag: 'notif-1', data: { url: '#/tin/1' } }, waitUntil: (p) => p.then(done, fail) }); });
    return got;
  };
  assert.deepEqual(await click(true), [{ open: '#/tin/1', tag: 'notif-1' }]);
  assert.deepEqual(await click(false), ['https://x.app/#/tin/1', { tag: 'notif-1' }]);
});

test('đăng xuất: việc cần báo máy chủ chạy khi phiên còn, và lỗi ở đó không chặn việc thoát', async () => {
  const seen = [];
  session.beforeSignOut(async () => { seen.push(session.getUser()?.id); throw new Error('mất mạng'); });
  answer = () => null;
  await session.signOut();
  assert.deepEqual(seen, [ME]);
  assert.equal(session.getUser(), null);
});

test('liên kết email: của tài khoản khác thì chỉ đổi khi người dùng đồng ý; chưa đăng nhập hoặc cùng tài khoản thì vào thẳng', async () => {
  const api = await import('../js/services/supabase.js');
  const link = (id) => `#access_token=${id}&refresh_token=r&expires_in=3600&type=recovery`;
  let id = 'A';
  answer = (c) => (c.name === 'user' ? { id, email: `${id}@x.test` } : []);
  const asked = [];
  const ask = (reply) => async (...names) => { asked.push(names); return reply; };
  assert.equal(api.currentAuth(), null);
  assert.deepEqual(await api.readEmailLink(link('A')), { kept: true }, 'khách cũng phải được hỏi (8-4)');
  assert.deepEqual(await api.readEmailLink(link('A'), ask(false)), { kept: true });
  assert.equal(api.currentAuth(), null);
  assert.deepEqual(await api.readEmailLink(link('A'), ask(true)), { type: 'recovery' });
  assert.deepEqual(asked.splice(0), [[null, 'A@x.test'], [null, 'A@x.test']]);
  assert.deepEqual(await api.readEmailLink(link('A'), ask(false)), { type: 'recovery' }, 'đúng tài khoản đang dùng thì không hỏi');
  assert.equal(asked.length, 0);
  id = 'B';
  assert.deepEqual(await api.readEmailLink(link('B')), { kept: true }, 'không có cách hỏi thì không đổi');
  assert.deepEqual(await api.readEmailLink(link('B'), ask(false)), { kept: true });
  assert.equal(api.currentAuth().user.id, 'A');
  assert.equal(api.currentAuth().access_token, 'A');
  assert.deepEqual(await api.readEmailLink(link('B'), ask(true)), { type: 'recovery' });
  assert.equal(api.currentAuth().user.id, 'B');
  assert.deepEqual(asked.at(-1), ['A@x.test', 'B@x.test']);
});

test('điểm xếp hạng không thành NaN khi số lượt thích âm', async () => {
  const { score } = await import('../js/services/ranking.js');
  assert.ok(Number.isFinite(score({ author: {}, likeCount: -5, commentCount: 0, createdAt: new Date().toISOString() })));
});
