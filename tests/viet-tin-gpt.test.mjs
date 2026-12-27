// Hàm viet-tin đặt model GPT: dùng khóa GPT, không gửi tham số riêng; GPT lỗi thì quay về minimax.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({ resolve: (spec, context, next) => (spec === 'npm:@anthropic-ai/sdk'
  ? { shortCircuit: true, url: 'data:text/javascript,export default class A { static APIError = class extends Error {} }' }
  : next(spec, context)) });

let handler;
const env = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service', DEEPSEEK_API_KEY: 'ds', SEN_GPT_KEY: 'gk' };
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (f) => { handler = f; } };
await import('../supabase/functions/viet-tin/index.ts');

let broken = false; const asked = [];
globalThis.fetch = async (url, { headers, body } = {}) => {
  const u = new URL(url);
  if (u.pathname === '/rest/v1/rpc/admin_quick_posts') return Response.json([{ id: 'a', body: 'Bán ghế 50', images: [], shots: [], created_at: new Date().toISOString() }]);
  if (u.pathname === '/rest/v1/rpc/cat_on') return Response.json(true);
  if (u.pathname === '/rest/v1/quick_lessons') return Response.json([]);
  const sent = JSON.parse(body);
  asked.push({ key: headers.authorization, ...sent });
  if (broken && sent.model.startsWith('gpt-')) return new Response('', { status: 503 });
  return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ posts: [{ title: sent.model, shots: [] }] }) } }] });
};
const call = async () => (await (await handler(new Request('http://fn', { method: 'POST', headers: { authorization: 'Bearer admin' }, body: JSON.stringify({ id: 'a', categories: [{ slug: 'thanh-ly' }] }) }))).json()).title;

test('gọi GPT bằng khóa GPT, không gửi max_tokens và thinking', async () => {
  assert.equal(await call(), 'gpt-6.1-sol');
  const [sent] = asked;
  assert.deepEqual([sent.key, 'max_tokens' in sent, 'thinking' in sent], ['Bearer gk', false, false]);
});

test('GPT lỗi thì minimax viết thay, bằng khóa cũ', async () => {
  broken = true; asked.length = 0;
  assert.equal(await call(), 'minimax-m4');
  assert.deepEqual([asked.at(-1).key, asked.at(-1).max_tokens], ['Bearer ds', 8000]);
});
