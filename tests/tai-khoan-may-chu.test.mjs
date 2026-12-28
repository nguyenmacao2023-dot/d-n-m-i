// Hàm "account" (máy chủ): chạy thẳng tệp thật với mạng giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';

const env = { SUPABASE_URL: 'http://db', SUPABASE_SERVICE_ROLE_KEY: 'sb_thu' };
let handler;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
// Tệp có kiểu TypeScript cần biên dịch hẳn (không chỉ bỏ kiểu).
registerHooks({ load: (url, context, next) => (url.endsWith('/functions/account/index.ts') ? { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(readFileSync(new URL(url), 'utf8'), { mode: 'transform' }) } : next(url, context)) });
let grant = 200;
let keys = [];
globalThis.fetch = async (url, o) => {
  const path = String(url).slice('http://db'.length);
  if (path === '/auth/v1/user') return Response.json({ id: 'toi', email: 'u@account.invalid', app_metadata: { username: 'toi' } });
  if (path.startsWith('/auth/v1/token')) return Response.json(grant === 200 ? { access_token: 'tam' } : {}, { status: grant });
  if (path.includes('/rpc/account_throttle')) { keys.push(JSON.parse(o.body).p_key); return Response.json(true); }
  return Response.json([]);
};
await import('../supabase/functions/account/index.ts');
const call = async (body, headers = {}) => {
  const res = await handler(new Request('http://x', { method: 'POST', headers: { authorization: 'Bearer t', ...headers }, body: JSON.stringify(body) }));
  return { status: res.status, body: await res.json() };
};

test('tạo mã khôi phục lúc máy chủ bận thì không báo "sai mật khẩu"', async () => {
  const log = console.error; console.error = () => {};
  try {
    grant = 503; assert.deepEqual(await call({ action: 'new-code', password: 'dung-mat-khau' }), { status: 500, body: { error_code: 'server' } });
    grant = 429; assert.deepEqual(await call({ action: 'new-code', password: 'dung-mat-khau' }), { status: 429, body: { error_code: 'too_many' } });
    grant = 400; assert.deepEqual(await call({ action: 'new-code', password: 'sai' }), { status: 400, body: { error_code: 'password_wrong' } });
  } finally { console.error = log; grant = 200; }
});

test('đếm số lần thử theo dải IPv6 /64, IPv4 giữ từng địa chỉ', async () => {
  const keyOf = async (ip) => { keys = []; await call({ action: 'recover', username: 'ai_do', password: 'mot-mat-khau-dai', code: 'x' }, { 'cf-connecting-ip': ip }); return keys[0]; };
  assert.equal(await keyOf('2001:db8:1:2:aaaa::1'), await keyOf('2001:0db8:0001:0002:ffff:ffff:ffff:ffff'));
  assert.notEqual(await keyOf('2001:db8:1:2::1'), await keyOf('2001:db8:1:3::1'));
  assert.equal(await keyOf('2001:db8::1'), await keyOf('2001:db8:0:0:9::9'));
  assert.notEqual(await keyOf('203.0.113.5'), await keyOf('203.0.113.6'));
  assert.notEqual(await keyOf('::ffff:203.0.113.5'), await keyOf('::ffff:203.0.113.6'));
});
