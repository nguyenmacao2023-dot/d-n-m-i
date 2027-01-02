// Edge Function "video": chạy thẳng tệp thật với database và kho giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const env = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'may-chu', R2_ACCOUNT_ID: 'acc', R2_ACCESS_KEY_ID: 'k', R2_SECRET_ACCESS_KEY: 'bi-mat', R2_BUCKET: 'kho' };
let handler, calls, state;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
registerHooks({ load: (url, context, next) => (url.endsWith('/functions/video/index.ts') ? { ...next(url, context), format: 'module-typescript' } : next(url, context)) });
const ID = '11111111-1111-4111-8111-111111111111';
globalThis.fetch = async (input, init = {}) => {
  const url = String(input);
  calls.push({ url, method: init.method ?? 'GET', auth: init.headers?.Authorization, body: init.body ? JSON.parse(init.body) : null });
  if (url.startsWith('http://db/auth/v1/user')) return init.headers.Authorization === 'Bearer nguoi' ? Response.json({ id: 'me' }) : new Response('', { status: 401 });
  if (url.includes('/rpc/account_throttle')) return Response.json(state.room);
  if (url.includes('/rpc/video_reserve')) return state.refuse ? Response.json({ code: state.refuse }, { status: 400 }) : Response.json([{ id: ID, key: `${ID}.mp4`, ...(state.oldKey && { old_key: state.oldKey }) }]);
  if (url.includes('/rpc/video_sweep')) return Response.json(state.old);
  if (url.includes('/rpc/video_ready')) return Response.json(state.readyOk ?? true);
  if (url.includes('/rpc/video_')) return new Response(null, { status: 204 });
  if (url.includes('/rest/v1/videos')) {
    if (url.includes('owner_id=')) return Response.json(state.mine);
    if (url.includes('key')) return Response.json([{ key: `${ID}.mp4`, store: state.store }]);
    return Response.json(state.visible ? [{ id: ID }] : []);
  }
  if (url.startsWith('http://db/storage/v1/object/upload/sign/')) return Response.json({ url: `/object/upload/sign/videos/${ID}.mp4?token=t1` });
  if (url.startsWith('http://db/storage/v1/object/sign/')) return Response.json({ signedURL: `/object/sign/videos/${ID}.mp4?token=t2` });
  if (url.startsWith('http://db/storage/v1/object/info/')) return state.head === 200 ? Response.json({ size: state.stored }) : Response.json({ statusCode: '404' }, { status: 400 });
  if (url === 'http://db/storage/v1/object/videos' && init.method === 'DELETE') return Response.json([]);
  if (url.includes('r2.cloudflarestorage.com')) return init.method === 'HEAD' ? new Response(null, { status: state.head, headers: { 'content-length': String(state.stored) } }) : new Response(null, { status: 204 });
  throw new Error(`gọi lạ ${url}`);
};
await import('../supabase/functions/video/index.ts');
const reset = () => { state = { room: true, refuse: '', old: [], oldKey: '', readyOk: true, mine: [{ key: `${ID}.mp4`, size: 100, store: 'r2', ready: false }], visible: true, head: 200, stored: 100, store: 'r2' }; };
const ask = async (body, token = 'nguoi') => {
  calls = [];
  const res = await handler(new Request('http://x', { method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body) }));
  return { status: res.status, body: await res.json() };
};
const UPLOAD = { action: 'upload', type: 'video/mp4', size: 100, seconds: 12 };

test('xin tải lên: giữ chỗ cho đúng người rồi trả đường dẫn ký sẵn, không lộ khóa', async () => {
  reset();
  const r = await ask(UPLOAD);
  assert.equal(r.status, 200);
  assert.equal(r.body.id, ID);
  const url = new URL(r.body.url);
  assert.equal(url.host, 'acc.r2.cloudflarestorage.com');
  assert.equal(url.pathname, `/kho/${ID}.mp4`);
  assert.equal(url.searchParams.get('X-Amz-SignedHeaders'), 'content-length;content-type;host');
  assert.ok(!JSON.stringify(r.body).includes('bi-mat'));
  const reserve = calls.find((c) => c.url.includes('video_reserve'));
  assert.deepEqual(reserve.body, { p_owner: 'me', p_mime: 'video/mp4', p_size: 100, p_seconds: 12, p_store: 'r2' });
  assert.equal(reserve.auth, 'Bearer may-chu');
});
test('chưa đăng nhập, hết lượt, hết chỗ thì không cấp đường dẫn', async () => {
  reset();
  assert.deepEqual(await ask(UPLOAD, null), { status: 401, body: { error_code: 'sign_in' } });
  for (const [code, want] of [['VD001', [507, 'store_full']], ['VD002', [413, 'your_space']], ['PT429', [429, 'too_many']], ['22023', [400, 'bad_video']]]) {
    reset(); state.refuse = code;
    const r = await ask(UPLOAD);
    assert.deepEqual([r.status, r.body.error_code, r.body.url], [...want, undefined]);
  }
  reset(); state.room = false;
  assert.equal((await ask(UPLOAD)).status, 429);
});
test('tải xong: chỉ đánh dấu khi tệp có thật trong kho và đúng dung lượng', async () => {
  reset();
  assert.deepEqual(await ask({ action: 'done', id: ID }), { status: 200, body: { ok: true } });
  assert.ok(calls.some((c) => c.url.includes('video_ready')));
  for (const broken of [{ head: 404 }, { stored: 99 }]) {
    reset(); Object.assign(state, broken);
    assert.equal((await ask({ action: 'done', id: ID })).status, 409);
    assert.ok(!calls.some((c) => c.url.includes('video_ready')));
  }
  reset(); state.mine = [];
  assert.equal((await ask({ action: 'done', id: ID })).status, 404);
});
test('xem: hỏi database bằng quyền của người xem, thấy được mới ký đường dẫn', async () => {
  reset();
  const r = await ask({ action: 'view', id: ID }, null);
  assert.equal(r.status, 200);
  assert.equal(new URL(r.body.url).pathname, `/kho/${ID}.mp4`);
  assert.equal(calls.find((c) => c.url.includes('/rest/v1/videos') && !c.url.includes('key')).auth, undefined);
  await ask({ action: 'view', id: ID });
  assert.equal(calls.find((c) => c.url.includes('/rest/v1/videos') && !c.url.includes('key')).auth, 'Bearer nguoi');
  reset(); state.visible = false;
  assert.equal((await ask({ action: 'view', id: ID })).status, 404);
  reset();
  assert.equal((await ask({ action: 'view', id: 'x&select=key' })).status, 400);
});
test('dọn: xóa tệp trong kho rồi mới xóa dòng', async () => {
  reset(); state.old = [{ id: ID, key: `${ID}.mp4`, store: 'r2' }];
  assert.deepEqual(await ask({ action: 'sweep' }), { status: 200, body: { ok: true } });
  const at = (part, method) => calls.findIndex((c) => c.url.includes(part) && (!method || c.method === method));
  assert.ok(at('r2.cloudflarestorage.com', 'DELETE') >= 0 && at('r2.cloudflarestorage.com', 'DELETE') < at('video_forget'));
});

// Chưa đặt khóa R2: dùng kho "videos" của Supabase.
const supabaseMode = async (run) => {
  const kept = env.R2_BUCKET; env.R2_BUCKET = '';
  reset(); state.store = 'sb'; state.mine = [{ key: `${ID}.mp4`, size: 100, store: 'sb' }];
  try { await run(); } finally { env.R2_BUCKET = kept; }
};
const called = (part) => calls.find((c) => c.url.includes(part));

test('kho Supabase: xin tải lên nhận đường dẫn ký sẵn, không lộ khóa máy chủ', () => supabaseMode(async () => {
  const r = await ask(UPLOAD);
  assert.deepEqual(r, { status: 200, body: { id: ID, url: `http://db/storage/v1/object/upload/sign/videos/${ID}.mp4?token=t1` } });
  assert.equal(called('video_reserve').body.p_store, 'sb');
  assert.equal(called('/object/upload/sign/').auth, 'Bearer may-chu');
}));
test('kho Supabase: tải xong chỉ tính khi tệp có thật và đúng dung lượng', () => supabaseMode(async () => {
  assert.deepEqual(await ask({ action: 'done', id: ID }), { status: 200, body: { ok: true } });
  assert.ok(called('video_ready'));
  for (const broken of [{ head: 404 }, { stored: 99 }]) {
    Object.assign(state, { head: 200, stored: 100 }, broken);
    assert.equal((await ask({ action: 'done', id: ID })).status, 409);
    assert.ok(!called('video_ready'));
  }
}));
test('kho Supabase: thấy được tin mới có đường dẫn xem', () => supabaseMode(async () => {
  assert.deepEqual(await ask({ action: 'view', id: ID }, null), { status: 200, body: { url: `http://db/storage/v1/object/sign/videos/${ID}.mp4?token=t2` } });
  assert.deepEqual(called('/object/sign/').body, { expiresIn: 21600 });
  state.visible = false;
  assert.equal((await ask({ action: 'view', id: ID })).status, 404);
  assert.ok(!called('/object/sign/'));
}));
test('dọn: mỗi video xóa ở đúng kho của nó; thiếu khóa R2 thì để dành dòng R2', () => supabaseMode(async () => {
  const other = '22222222-2222-4222-8222-222222222222';
  state.old = [{ id: other, key: `${other}.mp4`, store: 'r2' }, { id: ID, key: `${ID}.mp4`, store: 'sb' }];
  await ask({ action: 'sweep' });
  assert.deepEqual(called('/storage/v1/object/videos').body, { prefixes: [`${ID}.mp4`] });
  assert.deepEqual(calls.filter((c) => c.url.includes('video_forget')).map((c) => c.body.p_video), [ID]);
}));
test('kho Supabase: gửi lại tệp đã nằm trong kho mà chưa kịp báo xong thì bỏ tệp cũ rồi mới ký đường dẫn', () => supabaseMode(async () => {
  const at = (part, method) => calls.findIndex((c) => c.url.includes(part) && (!method || c.method === method));
  await ask(UPLOAD);
  assert.ok(at('/storage/v1/object/videos', 'DELETE') >= 0 && at('/storage/v1/object/videos', 'DELETE') < at('/object/upload/sign/'));
  state.head = 404; // chưa có tệp: không xóa gì
  assert.equal((await ask(UPLOAD)).status, 200);
  assert.equal(at('/storage/v1/object/videos', 'DELETE'), -1);
}));
test('xoay khóa khi gửi lại: xóa old_key, done gửi p_key và báo 409 nếu video_ready trả false', async () => {
  reset();
  state.oldKey = 'cu.mp4';
  await ask(UPLOAD);
  assert.ok(calls.some((c) => c.url.includes('r2.cloudflarestorage.com/kho/cu.mp4') && c.method === 'DELETE'));
  reset();
  await ask({ action: 'done', id: ID });
  assert.deepEqual(called('video_ready').body, { p_video: ID, p_owner: 'me', p_key: `${ID}.mp4` });
  reset();
  state.readyOk = false;
  assert.deepEqual(await ask({ action: 'done', id: ID }), { status: 409, body: { error_code: 'not_uploaded' } });
});

