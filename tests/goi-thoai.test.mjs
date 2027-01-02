// Gọi thoại: đủ đường mới gửi lời mời, nút Loa ngoài, và hàm cấp mã máy chủ trung chuyển. Không gọi mạng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { pathsOf, hasRelay, isReadyToSend, speakerRoutes } from '../js/core/call.js';

const sdp = (...kinds) => ['v=0', ...kinds.map((k, i) => `a=candidate:${i} 1 udp 1 192.0.2.${i} 5000 typ ${k} raddr 0.0.0.0 rport 0`), ''].join('\r\n');

test('các loại đường kết nối trong lời mời: chỉ nói loại, không lộ địa chỉ', () => {
  assert.equal(pathsOf(sdp('host', 'srflx', 'relay', 'host')), 'hsr');
  assert.equal(pathsOf(sdp('prflx')), 's');
  assert.equal(pathsOf(sdp()), '');
  assert.equal(pathsOf(undefined), '');
  assert.ok(!hasRelay([{ urls: ['stun:stun.cloudflare.com:3478'] }, { urls: 'stun:x' }]));
  assert.ok(hasRelay([{ urls: 'turn:x:3478?transport=udp' }]) && hasRelay([{ urls: ['stun:x', 'turns:x:443'] }]));
});

test('chưa có đường cần nhất thì chờ tới 5 giây, có rồi thì 2,5 giây là gửi', () => {
  const ready = (paths, waited, wantsRelay = false, isComplete = false) => isReadyToSend({ isComplete, waited, paths, wantsRelay });
  assert.ok(ready('h', 0, false, true), 'tìm xong thì gửi ngay');
  assert.ok(!ready('hs', 1000) && ready('hs', 2500));
  assert.ok(!ready('h', 2500), 'chỉ có địa chỉ trong nhà: trước đây gửi luôn ở 2,5 giây nên bên ngoài không nối được');
  assert.ok(!ready('hs', 3000, true) && ready('hsr', 3000, true));
  assert.ok(!ready('h', 4900) && ready('h', 5000) && ready('', 5000, true));
});

const input = (label, deviceId = label) => ({ kind: 'audioinput', label, deviceId });
test('nút Loa ngoài: đổi giữa loa ngoài và tai nghe hoặc loa trong', () => {
  const phone = [input('Default', 'default'), input('Speakerphone', 'a'), input('Headset earpiece', 'b'), { kind: 'audiooutput', label: 'Default', deviceId: 'default' }];
  assert.deepEqual(speakerRoutes(phone), { loud: 'a', quiet: 'b', isLoud: true, hasHeadset: false });
  assert.deepEqual(speakerRoutes([...phone, input('Bluetooth headset', 'c')]), { loud: 'a', quiet: 'c', isLoud: false, hasHeadset: true });
  assert.equal(speakerRoutes([...phone, input('Bluetooth headset', 'c'), input('Wired headset', 'd')]).quiet, 'd', 'Chrome ưu tiên tai nghe dây');
});
test('trình duyệt không cho đổi loa thì không giả vờ đổi được', () => {
  assert.equal(speakerRoutes([]), null);
  assert.equal(speakerRoutes([input('', '')]), null, 'chưa cho phép micro');
  assert.equal(speakerRoutes([input('iPhone Microphone', 'x'), { kind: 'audiooutput', label: 'Speaker', deviceId: 'y' }]), null);
  assert.equal(speakerRoutes([input('Speakerphone', 'a')]), null, 'máy tính bảng không có loa trong');
});

/* Chạy đúng hàm "turn" trong Node, database và Cloudflare giả. */
// Node tự bóc kiểu tệp .ts, chạy được cả Node 22 lẫn Node 26, không cần cờ riêng.
const TS_HOOK = `import { registerHooks } from 'node:module';
registerHooks({ load: (u, c, next) => (/\\.ts(\\?|$)/.test(u) ? { ...next(u, c), format: 'module-typescript' } : next(u, c)) });`;
const EDGE = TS_HOOK + `
const plan = JSON.parse(process.argv[2]); const calls = []; const logs = []; let handle;
console.error = (...x) => logs.push(x.join(' '));
const env = { SUPABASE_URL: 'http://x', SUPABASE_ANON_KEY: 'cong-khai', SUPABASE_SERVICE_ROLE_KEY: 'sb_bi_mat', TURN_KEY_ID: 'ma-khoa', TURN_KEY_API_TOKEN: 'khoa-turn', ...plan.env };
globalThis.Deno = { env: { get: (k) => env[k] ?? undefined }, serve: (fn) => { handle = fn; } };
globalThis.fetch = async (url, o = {}) => {
  calls.push({ url, headers: o.headers, body: o.body });
  const reply = (x, status = 200) => new Response(JSON.stringify(x), { status });
  if (url.startsWith('https://rtc.live.cloudflare.com/')) return plan.cloudflare ? reply({ error: 'khoa-turn' }, plan.cloudflare) : reply(plan.answer ?? { iceServers: [{ urls: ['stun:stun.cloudflare.com:3478'] }, { urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turn:turn.cloudflare.com:3478?transport=tcp', 'turn:turn.cloudflare.com:80?transport=tcp', 'turns:turn.cloudflare.com:443?transport=tcp'], username: 'u', credential: 'c' }] }, 201);
  if (url === 'http://x/auth/v1/user') return o.headers.Authorization === 'Bearer t' ? reply({ id: 'toi' }) : reply({}, 401);
  if (url.includes('/rpc/can_request_turn')) return reply(plan.denied ? false : true);
  if (url.includes('/rpc/account_throttle')) return reply(!plan.full);
  throw new Error('lạ: ' + url);
};
await import(process.argv[1]);
const r = await handle(new Request('http://x', { method: plan.method ?? 'POST', headers: plan.token === null ? {} : { authorization: 'Bearer ' + (plan.token ?? 't') }, ...(!plan.method && { body: '{}' }) }));
console.log(JSON.stringify({ status: r.status, body: await r.json(), calls, logs }));`;
const edge = (plan = {}) => JSON.parse(execFileSync(process.execPath, ['--no-warnings', '--input-type=module', '-e', EDGE, new URL('../supabase/functions/turn/index.ts', import.meta.url).href, JSON.stringify(plan)]).toString().trim().split('\n').at(-1));
const toCloudflare = (r) => r.calls.filter((c) => c.url.includes('cloudflare'));

test('hàm "turn": người đã đăng nhập nhận mã dùng tạm, khóa không ra khỏi máy chủ', () => {
  const r = edge();
  assert.deepEqual([r.status, r.body], [200, { ttl: 7200, iceServers: [{ urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp'], username: 'u', credential: 'c' }] }]);
  const [ask] = toCloudflare(r);
  assert.equal(ask.url, 'https://rtc.live.cloudflare.com/v1/turn/keys/ma-khoa/credentials/generate-ice-servers');
  assert.equal(ask.headers.Authorization, 'Bearer khoa-turn');
  assert.deepEqual(JSON.parse(ask.body), { ttl: 7200 });
  assert.doesNotMatch(JSON.stringify([r.body, r.calls.filter((c) => c !== ask)]), /khoa-turn/);
  const throttle = r.calls.filter((c) => c.url.includes('account_throttle'));
  assert.equal(throttle.length, 3);
  assert.doesNotMatch(JSON.stringify(throttle.map((c) => c.body)), /toi/);
});
test('hàm "turn": khách, phiên giả, chưa có hội thoại/cuộc gọi, gọi quá nhiều đều không tới Cloudflare; chưa đặt khóa thì trả danh sách rỗng', () => {
  const no = (plan, status, code) => { const r = edge(plan); assert.deepEqual([r.status, r.body, toCloudflare(r).length], [status, { error_code: code }, 0], JSON.stringify(plan)); };
  no({ token: null }, 401, 'sign_in');
  no({ token: 'gia' }, 401, 'sign_in');
  no({ denied: true }, 403, 'denied');
  no({ full: true }, 429, 'too_many');
  no({ method: 'GET' }, 405, 'bad_request');
  for (const env of [{ TURN_KEY_ID: '' }, { TURN_KEY_API_TOKEN: ' ' }]) { const r = edge({ env }); assert.deepEqual([r.status, r.body, toCloudflare(r).length], [200, { iceServers: [], ttl: 0 }, 0]); }
});
test('hàm "turn": Cloudflare lỗi thì báo gọn, không ghi khóa vào nhật ký', () => {
  for (const plan of [{ cloudflare: 401 }, { cloudflare: 500 }, { answer: {} }, { answer: { iceServers: [{ urls: 'turn:la.example:3478', username: 'u', credential: 'c' }] } }]) {
    const r = edge(plan);
    assert.deepEqual([r.status, r.body], [502, { error_code: 'relay_failed' }]);
    assert.ok(r.logs.length === 1 && !/khoa-turn/.test(r.logs[0]), r.logs[0]);
  }
});
