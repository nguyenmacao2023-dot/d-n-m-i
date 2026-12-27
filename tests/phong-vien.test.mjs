// Bé Phóng viên và Thổ địa trong hàm van-phong: chỉ kể chuyện có thật, không bịa số, bé nghỉ thì không tốn AI.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { file, OUT, stories } from '../tools/phong-vien.mjs';

const env = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'may-chu', DEEPSEEK_API_KEY: 'khoa' };
let handler; let calls; let db; let says;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
registerHooks({ load: (url, context, next) => (url.includes('/functions/van-phong/') ? { ...next(url, context), format: 'module-typescript' } : next(url, context)) });
globalThis.fetch = async (url, init = {}) => {
  const name = String(url).split('?')[0].split('/').pop(); calls.push({ name, method: init.method, body: init.body && JSON.parse(init.body) });
  if (name === 'completions') return Response.json({ choices: [{ finish_reason: 'stop', message: { content: says.length > 1 ? says.shift() : says[0] } }] });
  return db[name] === undefined ? new Response(null, { status: 204 }) : Response.json(db[name]);
};
const { pickStories, faultOf } = await import('../supabase/functions/van-phong/index.ts');
const call = async (kind) => { calls = []; const r = await handler(new Request('http://x', { method: 'POST', headers: { 'x-push-key': 'k' }, body: JSON.stringify({ kind }) })); return [r.status, await r.json()]; };
const ai = () => calls.filter((c) => c.name === 'completions');
const next = (more) => ({ today: '2026-12-28', hour: 9, used: [], recent: [], listings: [], places: [], ...more });
const quat = { id: 'q1', title: 'Quạt đứng', description: 'Còn tốt, gọi 6234 5678', price: 80, currency: 'MOP' };
const HAY = 'Mèo vừa thấy một chiếc quạt đứng còn tốt, giá 80 MOP, đang tìm chủ mới. Ai nóng thì ghé xem nha!';

test('kho chuyện đúng với dữ liệu trong ứng dụng', () => {
  assert.equal(readFileSync(OUT, 'utf8'), file(), 'chạy: node tools/phong-vien.mjs');
  const all = stories(); assert.equal(new Set(all.map((s) => s[0])).size, all.length);
  for (const s of all) { assert.doesNotMatch(s[2], /undefined|\{\w+\}/); assert.ok(s[2].length < 1300, s[0]); }
  assert.ok(all.filter((s) => !s[3]).length >= 288, 'đủ cho 9 ngày, 32 bài một ngày');
});
test('chọn chuyện: tin mới trước, không hai tin rao liền nhau, không kể lại, ngày lễ đúng ngày', () => {
  assert.equal(pickStories(next({ listings: [quat] }))[0].ref, 'tin:q1');
  assert.notEqual(pickStories(next({ listings: [quat], used: [{ ref: 'tin:q0', kind: 'tin' }] }))[0].kind, 'tin');
  assert.ok(pickStories(next({ today: '2027-02-05' })).every((s) => s.kind !== 'le' || s.ref.endsWith('2027-02-05') || s.ref.endsWith('2027-02-06') || s.ref.endsWith('2027-02-07')));
  assert.equal(pickStories(next({ today: '2026-12-31' }))[0].kind, 'le');
  const used = stories().map(([ref, kind]) => ({ ref, kind })); assert.deepEqual(pickStories(next({ used })), []);
  const order = pickStories(next({ used: [{ ref: 'x', kind: 'meo' }, { ref: 'y', kind: 'dep' }] })).map((s) => s.kind); assert.equal(order.at(-1), 'meo'); assert.equal(order.at(-2), 'dep');
});
test('tên người bán, vị trí, liên hệ trong tin không tới tay AI', () => {
  const [s] = pickStories(next({ listings: [{ ...quat, details: { condition: 'Như mới', seller: 'Lan Rung', proxy: true, place: { lat: 22.19, lng: 113.54 }, zalo: 'abc' } }] }));
  assert.match(s.facts, /Như mới/); assert.doesNotMatch(s.facts, /Lan Rung|22\.19|abc|proxy/);
});
test('soát bài: số bịa, đường dẫn, số điện thoại', () => {
  const dai = 'Chuyện này dài vừa đủ để qua được vòng đếm chữ nhé. ';
  assert.equal(faultOf(`${dai}Giá 1.200 MOP`, 'giá 1200'), ''); assert.match(faultOf(`${dai}Giá 90 MOP`, 'giá 80'), /90/);
  for (const xau of ['https://a.b', '6234 5678', '**đậm**']) assert.notEqual(faultOf(dai + xau, '62345678'), '');
});
test('Phóng viên: viết, soát, lưu kèm đường tới tin; sai số thì viết lại rồi thôi', async () => {
  db = { press_next: next({ listings: [quat] }), press_save: 'bai1' }; says = [HAY];
  assert.deepEqual(await call('press'), [200, { wrote: 'bai1' }]);
  assert.doesNotMatch(JSON.stringify(ai()[0].body), /5678/);
  assert.deepEqual(calls.at(-1).body, { p_key: 'k', p_ref: 'tin:q1', p_kind: 'tin', p_topic: 'share', p_text: `${HAY}\n→ #/tin/q1` });
  says = [HAY.replace('80', '50'), HAY]; assert.deepEqual(await call('press'), [200, { wrote: 'bai1' }]); assert.equal(ai().length, 2);
  says = [HAY.replace('80', '50')]; db.press_next = next({ listings: [quat], used: stories().map(([ref, kind]) => ({ ref, kind })) }); assert.deepEqual(await call('press'), [200, { wrote: null }]); assert.ok(!calls.some((c) => c.name === 'press_save'));
  says = ['BỎ']; assert.deepEqual(await call('press'), [200, { wrote: null }]); assert.equal(ai().length, 1);
});
test('bé nghỉ hoặc sai khóa: không tốn AI', async () => {
  db = { press_next: {}, near_brain_next: [] }; says = [HAY]; assert.deepEqual(await call('press'), [200, { wrote: null }]); assert.deepEqual(await call('near'), [200, { read: 0 }]); assert.equal(ai().length, 0);
  db = { press_next: null, near_brain_next: null, near_trash: null }; for (const k of ['press', 'near', 'sweep']) { assert.equal((await call(k))[0], 403); assert.equal(ai().length, 0); }
});
test('Thổ địa: chỉ giữ lời nhắn AI chắc là xấu, che số điện thoại', async () => {
  db = { near_brain_next: [{ id: 'a', text: 'Nhậu đi' }, { id: 'b', text: 'vay gọi 6234 5678' }] }; says = ['{"items":[{"i":0,"bad":false},{"i":1,"bad":true},{"i":7,"bad":true}]}'];
  assert.deepEqual(await call('near'), [200, { read: 2 }]); assert.doesNotMatch(JSON.stringify(ai()[0].body), /5678/); assert.deepEqual(calls.at(-1).body, { p_key: 'k', p_bad: ['b'] });
});
test('dọn ảnh Quanh đây đã tắt', async () => { db = { near_trash: ['u/a.jpg'], 'listing-images': [] }; assert.deepEqual(await call('sweep'), [200, { gone: 1 }]); assert.deepEqual(calls.map((c) => [c.name, c.method]), [['near_trash', 'POST'], ['listing-images', 'DELETE'], ['near_trash', 'POST']]); assert.deepEqual(calls[1].body, { prefixes: ['u/a.jpg'] }); });
