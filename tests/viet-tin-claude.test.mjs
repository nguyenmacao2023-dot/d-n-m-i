// Gọi thẳng Claude (ANTHROPIC_API_KEY): người duyệt chỉ chờ 145 giây nên hàm phải bỏ cuộc trước đó, kể cả khi SDK đang gọi lại.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// SDK giả: không bao giờ trả lời và không nghe signal, như lúc đang nghỉ chờ gọi lại.
registerHooks({ resolve: (spec, context, next) => (spec === 'npm:@anthropic-ai/sdk'
  ? { shortCircuit: true, url: 'data:text/javascript,export default class A { static APIError = class extends Error {}; beta = { messages: { create: (body, options) => { globalThis.claudeSignal = options?.signal; return new Promise(() => {}); } } } }' }
  : next(spec, context)) });

let handler;
const env = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service', ANTHROPIC_API_KEY: 'ak' };
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (f) => { handler = f; } };
await import('../supabase/functions/viet-tin/index.ts');

globalThis.fetch = async (url) => {
  const u = new URL(url);
  if (u.pathname === '/rest/v1/rpc/admin_quick_posts') return Response.json([{ id: 'a', body: 'Bán ghế 50', images: [], shots: [], created_at: new Date().toISOString() }]);
  if (u.pathname === '/rest/v1/rpc/cat_on') return Response.json(true);
  return Response.json([]);
};

test('Claude không trả lời thì hàm báo lỗi trước khi trang quản trị hết chờ', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  t.mock.method(console, 'error', () => {});
  let done;
  handler(new Request('http://fn', { method: 'POST', headers: { authorization: 'Bearer admin' }, body: JSON.stringify({ id: 'a', categories: [{ slug: 'thanh-ly' }] }) })).then((res) => { done = res; });
  let waited = 0;
  while (!done && waited < 300000) {
    for (let i = 0; i < 20; i += 1) await new Promise((next) => setImmediate(next));
    t.mock.timers.tick(1000);
    waited += 1000;
  }
  assert.ok(waited <= 135000, `đợi ${waited} ms`);
  assert.equal(done.status, 502);
  assert.equal(globalThis.claudeSignal.aborted, true);
});
