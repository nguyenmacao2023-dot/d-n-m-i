// Hàm "account" (máy chủ): chạy thẳng tệp thật với mạng giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const env = { SUPABASE_URL: 'http://db', SUPABASE_SERVICE_ROLE_KEY: 'sb_thu' };
let handler;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
// Node tự bóc kiểu tệp .ts, chạy được cả Node 22 lẫn Node 26, không cần cờ riêng.
registerHooks({ load: (url, context, next) => (url.endsWith('/functions/account/index.ts') ? { ...next(url, context), format: 'module-typescript' } : next(url, context)) });
let grant = 200;
let keys = [];
let who = 200;
let change = () => Response.json({ email: 'u@account.invalid' });
let saved = [];
let videos = () => Response.json([]);
let pinBucket = () => Response.json([]);
let roomRecords = () => Response.json([]);
let roomBucket = () => Response.json([]);
let dropped = [];
let droppedPins = [];
let droppedRooms = [];
globalThis.fetch = async (url, o) => {
  const path = String(url).slice('http://db'.length);
  if (path === '/auth/v1/user') return Response.json(who === 200 ? { id: 'toi', email: 'u@account.invalid', app_metadata: { username: 'toi' } } : {}, { status: who });
  if (path.includes('/rpc/account_use_recovery')) return Response.json('toi');
  if (path.includes('/rpc/account_set_recovery')) { saved.push(JSON.parse(o.body).p_hash); return Response.json(null); }
  if (path === '/auth/v1/admin/users/toi') return change();
  if (path.startsWith('/auth/v1/token')) return Response.json(grant === 200 ? { access_token: 'tam' } : {}, { status: grant });
  if (path.includes('/rpc/account_throttle')) { keys.push(JSON.parse(o.body).p_key); return Response.json(true); }
  if (path.includes('/rpc/room_records_of_owner')) return roomRecords();
  if (path.startsWith('/rest/v1/videos')) return videos();
  if (path === '/storage/v1/object/videos') { dropped.push(...JSON.parse(o.body).prefixes); return Response.json([]); }
  if (path === '/storage/v1/object/list/personal-pins') return pinBucket(JSON.parse(o.body));
  if (path === '/storage/v1/object/personal-pins') { droppedPins.push(...JSON.parse(o.body).prefixes); return Response.json([]); }
  if (path === '/storage/v1/object/list/room-records') return roomBucket(JSON.parse(o.body));
  if (path === '/storage/v1/object/room-records') { droppedRooms.push(...JSON.parse(o.body).prefixes); return Response.json([]); }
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

test('đổi mật khẩu bằng mã mà đứt mạng giữa chừng thì mã khôi phục vẫn còn dùng được', async () => {
  const log = console.error; console.error = () => {};
  try {
    change = () => { throw new TypeError('đứt mạng'); };
    saved = [];
    assert.deepEqual(await call({ action: 'recover', username: 'ai_do', password: 'mot-mat-khau-dai', code: 'ABCDE' }), { status: 500, body: { error_code: 'server' } });
    assert.equal(saved.length, 1, 'mã đã dùng phải được trả lại');
  } finally { console.error = log; change = () => Response.json({ email: 'u@account.invalid' }); }
});

test('máy chủ đăng nhập đang giới hạn thì không báo "hết phiên"', async () => {
  try { who = 429; assert.deepEqual(await call({ action: 'delete', password: 'x' }), { status: 429, body: { error_code: 'too_many' } }); } finally { who = 200; }
});

test('xóa tài khoản xóa luôn tệp video của mình; database chưa có phần video thì vẫn xóa được', async () => {
  try {
    videos = () => Response.json([{ key: 'a.mp4', store: 'sb' }]);
    dropped = [];
    assert.deepEqual(await call({ action: 'delete', password: 'dung' }), { status: 200, body: { deleted: true } });
    assert.ok(dropped.includes('a.mp4'));
    videos = () => Response.json({ code: 'PGRST205' }, { status: 404 });
    assert.equal((await call({ action: 'delete', password: 'dung' })).status, 200);
  } finally { videos = () => Response.json([]); }
});

test('xóa tài khoản dọn kho ảnh personal-pins; chưa tạo bucket (404) thì vẫn xóa được', async () => {
  let listed = 0;
  try {
    droppedPins = [];
    pinBucket = () => Response.json((listed++ % 2 === 0) ? [{ name: 'pin-1.jpg', id: 'f1' }] : []);
    assert.deepEqual(await call({ action: 'delete', password: 'dung' }), { status: 200, body: { deleted: true } });
    assert.ok(droppedPins.includes('toi/pin-1.jpg'));
    pinBucket = () => Response.json({ error: 'Bucket not found' }, { status: 404 });
    assert.equal((await call({ action: 'delete', password: 'dung' })).status, 200);
  } finally { pinBucket = () => Response.json([]); }
});

test('xóa tài khoản dọn kho ảnh room-records qua room_records_of_owner; chưa có hàm (404/PGRST202) thì vẫn xóa được', async () => {
  let listed = 0;
  try {
    droppedRooms = [];
    roomRecords = () => Response.json(['rec-1']);
    roomBucket = () => Response.json((listed++ % 2 === 0) ? [{ name: 'cua-1.jpg', id: 'r1' }] : []);
    assert.deepEqual(await call({ action: 'delete', password: 'dung' }), { status: 200, body: { deleted: true } });
    assert.ok(droppedRooms.includes('rec-1/cua-1.jpg'));
    roomRecords = () => Response.json({ code: 'PGRST202' }, { status: 404 });
    assert.equal((await call({ action: 'delete', password: 'dung' })).status, 200);
  } finally {
    roomRecords = () => Response.json([]);
    roomBucket = () => Response.json([]);
  }
});
