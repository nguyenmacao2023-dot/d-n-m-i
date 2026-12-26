// Hàm sen (máy chủ) gọi DeepSeek: chạy thẳng tệp thật với mạng giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const env = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', DEEPSEEK_API_KEY: 'khoa' };
let handler;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
registerHooks({ load: (url, context, next) => (url.endsWith('/functions/sen/index.ts') ? { ...next(url, context), format: 'module-typescript' } : next(url, context)) });

let calls, allowed, model;
globalThis.fetch = async (url, init) => {
  calls.push({ url: String(url), init });
  return String(url).includes('/rpc/use_sen') ? allowed() : model();
};
const says = (content, finish = 'stop') => () => Response.json({ choices: [{ finish_reason: finish, message: { content } }] });
await import('../supabase/functions/sen/index.ts');

const ask = async (messages = [{ role: 'user', content: 'xem xe buyt' }]) => {
  calls = [];
  const res = await handler(new Request('http://sen', { method: 'POST', headers: { authorization: 'Bearer nguoi-dung' }, body: JSON.stringify({ messages, lang: 'vi' }) }));
  return { status: res.status, ...(await res.json()) };
};
const reset = () => { allowed = () => new Response(null, { status: 204 }); model = says('{"reply":"Bấm Đời sống","topic":"bus"}'); };

test('hỏi được: kiểm lượt trước, rồi gọi DeepSeek với khóa máy chủ', async () => {
  reset();
  assert.deepEqual(await ask(), { status: 200, reply: 'Bấm Đời sống', topic: 'bus' });
  assert.equal(calls[1].url, 'https://api.deepseek.com/chat/completions');
  assert.equal(calls[1].init.headers.authorization, 'Bearer khoa');
  const body = JSON.parse(calls[1].init.body);
  assert.equal(body.model, 'deepseek-v4-flash');
  assert.match(body.messages[0].content, /JSON/);
  assert.equal(body.messages.at(-1).content, 'xem xe buyt');
});

test('hết lượt hoặc không được phép thì không gọi AI', async () => {
  reset();
  allowed = () => Response.json({ code: 'PT429' }, { status: 429 });
  assert.equal((await ask()).status, 429);
  assert.equal(calls.length, 1);
});

test('AI lỗi, trả sai dạng hoặc bịa mã việc', async () => {
  reset();
  model = () => new Response('{}', { status: 402 });
  assert.equal((await ask()).code, 'ai_failed');
  model = says('không phải JSON');
  assert.equal((await ask()).status, 502);
  model = says('{"reply":""}');
  assert.equal((await ask()).code, 'no_answer');
  model = says('{"reply":"ok","topic":"bia-ra"}');
  assert.equal((await ask()).topic, '');
});
