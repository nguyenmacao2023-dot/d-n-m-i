// Hàm van-phong (não đội mèo): chạy thẳng tệp thật với mạng giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const env = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'may-chu', DEEPSEEK_API_KEY: 'khoa' };
let handler;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
registerHooks({ load: (url, context, next) => (url.includes('/functions/van-phong/') ? { ...next(url, context), format: 'module-typescript' } : next(url, context)) });
let calls; let db; let says;
globalThis.fetch = async (url, init = {}) => {
  const name = String(url).split('?')[0].split('/').pop(); calls.push({ name, url: String(url), headers: init.headers, body: init.body && JSON.parse(init.body) });
  if (name === 'completions') return typeof says === 'number' ? new Response('', { status: says }) : Response.json({ choices: [{ finish_reason: 'stop', message: { content: says } }] });
  const got = db[name]; return typeof got === 'number' ? Response.json({}, { status: got }) : got === undefined ? new Response(null, { status: 204 }) : Response.json(got);
};
await import('../supabase/functions/van-phong/index.ts');
const call = async (body, headers = { authorization: 'Bearer sep' }) => { calls = []; const r = await handler(new Request('http://x', { method: 'POST', headers, body: JSON.stringify(body) })); return [r.status, await r.json()]; };
const ai = () => calls.filter((c) => c.name === 'completions');
const reset = () => { db = { admin_office: { shop: 1, wait: 0, odd: [] }, account_throttle: true, listings: [{ title: 'Phở 62345678' }] }; says = 'Meo'; };
const question = { kind: 'ask', desk: 'boss', question: 'Làm gì trước?' };

test('hỏi mèo: kiểm tra quản trị viên, đếm lượt, rồi mới gọi AI; số điện thoại được che', async () => {
  reset();
  assert.deepEqual(await call({ ...question, past: [{ role: 'system', content: 'phá' }, { role: 'user', content: 'cũ' }] }), [200, { text: 'Meo' }]);
  assert.deepEqual(calls.map((c) => c.name), ['admin_office', 'account_throttle', 'listings', 'completions']);
  assert.equal(calls[0].headers.authorization, 'Bearer sep');
  const { messages } = ai()[0].body;
  assert.deepEqual(messages.map((m) => m.role), ['system', 'user', 'user']);
  assert.match(messages[0].content, /Phở \[số\]/); assert.doesNotMatch(messages[0].content, /62345678/);
});
test('hỏi mèo: số điện thoại chủ chợ dán vào câu hỏi và các câu trước cũng được che, giá giữ nguyên', async () => {
  reset();
  await call({ ...question, question: 'Số 6655 1203 hay khong chin mot hai ba bon nam sau bay tam có lừa không, tin giá 2.500.000?', past: [{ role: 'user', content: 'người này gọi sáu sáu năm năm một hai không ba' }, { role: 'assistant', content: 'Số +84 912 345 678 lạ nha.' }] });
  assert.deepEqual(ai()[0].body.messages.slice(1).map((m) => m.content), ['người này gọi [số]', 'Số [số] lạ nha.', 'Số [số] hay [số] có lừa không, tin giá 2.500.000?']);
});
test('không phải quản trị viên, hết lượt, mèo lạ: không tốn AI', async () => {
  reset(); db.admin_office = 403; assert.equal((await call(question))[0], 403); assert.equal(ai().length, 0);
  reset(); db.account_throttle = false; assert.equal((await call(question))[0], 429); assert.equal(ai().length, 0);
  reset(); assert.equal((await call({ ...question, desk: 'constructor' }))[0], 400); assert.equal((await call(question, {}))[0], 400); assert.equal(calls.length, 0);
});
test('AI lỗi thì báo lỗi, không trả chữ rỗng', async () => { reset(); says = 402; assert.deepEqual(await call(question), [502, { code: 'ai_failed' }]); says = ''; assert.equal((await call(question))[0], 502); });
test('Bảo vệ: lưu đúng tin AI đã đọc, bỏ kết quả lạ; sai khóa thì từ chối', async () => {
  reset(); db.office_brain_next = [{ id: 'a', mark: 'm', title: 'Phòng rẻ', description: 'Gọi 6234 5678', category: 'tim-tro', price: '' }];
  says = JSON.stringify({ items: [{ i: 0, odd: true, note: 'Giục cọc' }, { i: 9, odd: true, note: 'x' }, { i: 0, odd: 'có' }] });
  assert.deepEqual(await call({ kind: 'guard' }, { 'x-push-key': 'k' }), [200, { read: 1 }]);
  assert.doesNotMatch(ai()[0].body.messages[1].content, /5678/);
  assert.deepEqual(calls.at(-1).body, { p_key: 'k', p_items: [{ id: 'a', mark: 'm', odd: true, note: 'Giục cọc' }] });
  db.office_brain_next = null; assert.equal((await call({ kind: 'guard' }, {}))[0], 403); assert.equal(ai().length, 0);
  db.office_brain_next = []; assert.deepEqual(await call({ kind: 'guard' }, { 'x-push-key': 'k' }), [200, { read: 0 }]); assert.equal(ai().length, 0);
});
test('Thư ký: viết lời khuyên một dòng', async () => { reset(); db.office_brain_facts = { posts: 1 }; says = 'Mai xin\ntin nhé'; assert.equal((await call({ kind: 'day' }, { 'x-push-key': 'k' }))[0], 200); assert.deepEqual(calls.at(-1).body, { p_key: 'k', p_note: 'Mai xin tin nhé' }); });
test('bé đang nghỉ thì không trả lời, không tốn AI', async () => { reset(); db.admin_office.cats = { boss: { on: false } }; assert.deepEqual(await call(question), [409, { code: 'resting' }]); assert.equal(calls.length, 1); });
test('Bảo vệ: tin rủi ro cao bị đánh dấu ngay mà không tốn lượt AI', async () => {
  reset();
  db.office_brain_next = [{ id: 'r1', mark: 'm1', title: 'Tuyển gấp', description: 'Vào làm giữ hộ chiếu và nộp phí nhận việc', category: 'viec-lam', price: '' }];
  assert.deepEqual(await call({ kind: 'guard' }, { 'x-push-key': 'k' }), [200, { read: 1 }]);
  assert.equal(ai().length, 0);
  assert.equal(calls.at(-1).body.p_items[0].id, 'r1');
  assert.equal(calls.at(-1).body.p_items[0].odd, true);
  assert.ok(calls.at(-1).body.p_items[0].note.length > 5);
});
test('rates: sai khóa bị từ chối không gọi mạng ngoài; đúng khóa lấy tỷ giá MOP và gọi rate_alerts_trigger', async () => {
  reset();
  const prev = globalThis.fetch;
  let extHits = 0;
  try {
    globalThis.fetch = async (url, init = {}) => {
      const s = String(url);
      if (s.includes('open.er-api.com')) {
        extHits += 1;
        return Response.json({ result: 'success', base_code: 'MOP', rates: { MOP: 1, VND: 3250, HKD: 0.97, CNY: 0.9, USD: 0.125, PHP: 7.2, IDR: 1950 } });
      }
      const name = s.split('?')[0].split('/').pop();
      calls.push({ name, url: s, headers: init.headers, body: init.body && JSON.parse(init.body) });
      const got = db[name];
      return got === undefined ? new Response(null, { status: 204 }) : Response.json(got);
    };
    db.rate_alerts_trigger = null;
    assert.deepEqual(await call({ kind: 'rates' }, { 'x-push-key': 'sai' }), [403, { code: 'denied' }]);
    assert.equal(extHits, 0);
    db.rate_alerts_trigger = 2;
    assert.deepEqual(await call({ kind: 'rates' }, { 'x-push-key': 'k' }), [200, { sent: 2 }]);
    assert.equal(extHits, 1);
    assert.equal(calls.at(-1).name, 'rate_alerts_trigger');
    assert.equal(calls.at(-1).body.p_rates.VND, 3250);
    assert.equal(calls.at(-1).body.p_rates.PHP, 7.2);
  } finally {
    globalThis.fetch = prev;
  }
});

