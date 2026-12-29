import { guessQuick } from '../js/services/quick-rules.js';
// Hàm viet-tin chạy thật bằng Node, với database và AI giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NOT_CHECKED } from '../supabase/functions/viet-tin/soat.js';
import { registerHooks } from 'node:module';
import { arrange, pickLessons, dropStray } from '../supabase/functions/viet-tin/tach.js';
import { readPosts, missed, noteMissed } from '../supabase/functions/viet-tin/chuan.js';

const ai = { posts: [], calls: 0 };
globalThis.fakeAi = ai;
registerHooks({ resolve: (spec, context, next) => (spec === 'npm:@anthropic-ai/sdk'
  ? { shortCircuit: true, url: 'data:text/javascript,export default class A { static APIError = class extends Error {}; beta = { messages: { create: async () => { globalThis.fakeAi.calls++; return { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ posts: globalThis.fakeAi.posts }) }] }; } } }; }' }
  : next(spec, context)) });

let handler; let waiting = [];
const env = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service', ANTHROPIC_API_KEY: 'k', VIET_TIN_DAILY: '2' };
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (f) => { handler = f; } };
globalThis.EdgeRuntime = { waitUntil: (p) => waiting.push(p) };
await import('../supabase/functions/viet-tin/index.ts');

const shot = 'data:image/png;base64,AAAA';
let db; let split; const reseller = [];
let hits = {}; // bộ đếm account_throttle trong database
let admins = [];
globalThis.fetch = async (url, { method = 'GET', headers, body } = {}) => {
  const u = new URL(url);
  if (u.pathname === '/rest/v1/quick_lessons') return new Response('[]');
  if (u.pathname === '/rest/v1/rpc/use_ai_help') return new Response(null, { status: 204 });
  if (u.pathname === '/rest/v1/rpc/account_throttle') {
    assert.equal(headers.authorization, 'Bearer service'); // chỉ khóa máy chủ được gọi (v17_accounts.sql)
    const { p_key, p_max, p_seconds } = JSON.parse(body);
    assert.equal(p_seconds, 86400);
    hits[p_key] = (hits[p_key] ?? 0) + 1;
    return new Response(JSON.stringify(hits[p_key] <= p_max));
  }
  if (u.hostname === 'xai247.xyz') { reseller.push(JSON.parse(body)); return new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: '```json\n' + JSON.stringify({ posts: ai.posts }) + '\n```' } }] })); }
  const json = (x, status = 200) => new Response(JSON.stringify(x), { status });
  if (u.pathname === '/rest/v1/user_roles') return json(admins.includes(u.searchParams.get('user_id').slice(3)) ? [{ user_id: 'x' }] : []);
  if (u.pathname === '/auth/v1/user') return headers.authorization === 'Bearer u1' ? json({ id: 'u1' }) : json({}, 401);
  if (u.pathname === '/rest/v1/rpc/split_quick_post') { assert.equal(headers.authorization, 'Bearer service'); split = JSON.parse(body); return json(split.p_parts.length); }
  if (u.pathname === '/rest/v1/quick_posts') {
    const q = u.searchParams;
    const rows = db.filter((r) => (!q.get('user_id') || q.get('user_id') === `eq.${r.user_id}`) && (!q.get('id') || q.get('id') === `eq.${r.id}`)
      && (q.get('draft') !== 'is.null' || !r.draft) && (q.get('ai_tried_at') !== 'is.null' || !r.ai_tried_at) && (!q.get('ai_tried_at')?.startsWith('gt.') || r.ai_tried_at));
    if (method === 'PATCH') rows.forEach((r) => Object.assign(r, JSON.parse(body)));
    return json(rows.slice(0, Number(q.get('limit') ?? rows.length)));
  }
  throw new Error(`Lệnh lạ ${u.pathname}`);
};
const call = async (input, token = 'u1') => {
  const res = await handler(new Request('http://fn', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ categories: [{ slug: 'thanh-ly' }], ...input }) }));
  await Promise.all(waiting); waiting = [];
  return res.status;
};
const row = (id, over) => ({ id, user_id: 'u1', body: '', images: [], shots: [shot, shot], created_at: new Date().toISOString(), draft: null, ai_tried_at: null, ...over });

test('gửi xong: viết và lưu vào đúng tin của người gửi, gọi lại không tốn thêm', async () => {
  db = [row('a'), row('b', { user_id: 'u2' })]; ai.calls = 0; ai.posts = [{ title: 'Một', shots: [0], crops: [] }];
  assert.equal(await call({ mine: true }), 202);
  assert.deepEqual([db[0].draft.title, db[1].draft, ai.calls], ['Một', null, 1]);
  assert.equal(await call({ mine: true }), 202);
  assert.equal(ai.calls, 1);
});

test('nhiều bài thì tách, khung cắt đánh số lại theo ảnh của từng bài', async () => {
  db = [row('a')]; ai.posts = [{ title: 'A', shots: [0], crops: [] }, { title: 'B', shots: [1], crops: [{ shot: 1 }] }];
  await call({ mine: true });
  assert.deepEqual(split.p_parts.map((p) => [p.draft.title, p.shots, p.draft.crops.map((c) => c.shot)]), [['A', [0], []], ['B', [1], [0]]]);
});

test('người lạ bị từ chối, hết lượt trong ngày thì không gọi AI', async () => {
  db = [row('c')]; ai.calls = 0; hits = { 'viet-tin:mine': 2 };
  assert.equal(await call({ mine: true }, 'khac'), 403);
  assert.equal(await call({ mine: true }), 429);
  assert.deepEqual([ai.calls, db[0].ai_tried_at], [0, null]); // chưa viết thì không đánh dấu là đã thử
});

test('xóa tin chờ hay gọi cùng lúc cũng không mở lại được lượt trong ngày', async () => {
  hits = {}; ai.calls = 0; ai.posts = [{ title: 'Một', shots: [0], crops: [] }];
  db = [row('a'), row('b')];
  await Promise.all([call({ mine: true }), call({ mine: true })]);
  assert.deepEqual([ai.calls, hits['viet-tin:mine'], hits['viet-tin:mine:u1']], [2, 2, 2]);
  db = [row('c')]; // tin cũ đã bị đăng hoặc xóa
  assert.equal(await call({ mine: true }), 429);
  assert.equal(ai.calls, 2);
});

test('chỉ đánh dấu đã thử những tin thật sự được viết', async () => {
  hits = {}; ai.calls = 0; db = [row('a'), row('b'), row('c')];
  await call({ mine: true });
  assert.deepEqual([db.map((r) => Boolean(r.ai_tried_at)), ai.calls], [[true, true, false], 2]);
});

test('bài không chỉ ra ảnh thì không tách, nhắc người duyệt', () => {
  const out = arrange([{ title: 'A', shots: [] }, { title: 'B', shots: [] }], 0);
  assert.equal(out.parts, undefined);
  assert.match(out.one.warnings[0], /2 bài/);
});

test('chỉ có chữ mà nhiều bài: tách khi chép đúng đoạn chữ, bịa đoạn chữ thì không', () => {
  const body = '1. Pass xe đẩy 200.\n\n2. Cần tìm phòng tầm 3k.';
  const good = arrange([{ title: 'A', goc: '1. Pass xe đẩy 200.' }, { title: 'B', goc: '2. Cần tìm   phòng tầm 3k.' }], 0, body);
  assert.deepEqual(good.parts.map((p) => [p.body, p.shots, p.draft.title, 'goc' in p.draft]), [['1. Pass xe đẩy 200.', [], 'A', false], ['2. Cần tìm   phòng tầm 3k.', [], 'B', false]]);
  assert.equal(arrange([{ title: 'A', goc: '1. Pass xe đẩy 200.' }, { title: 'B', goc: 'Bán nhà giá rẻ lắm' }], 0, body).parts, undefined);
});

test('chưa có khóa Claude thì gọi qua nơi bán lại, chỉ giữ trường đúng kiểu', async () => {
  delete env.ANTHROPIC_API_KEY; env.DEEPSEEK_API_KEY = 'd'; env.VIET_TIN_DAILY = '50';
  await import('../supabase/functions/viet-tin/index.ts?ban-lai'); // đọc lại secret
  db = [row('a')]; ai.calls = 0;
  ai.posts = [{ title: 'Ghế', verdict: 'lạ', category: 'bịa', area: 'Khu Đỏ', price: 80, items: 'x', warnings: ['xem lại', null], shots: [0, 9], crops: [{ shot: 0, x1: 1.4, y1: 2, x2: 30, y2: 40 }, { shot: 0, x: 1, w: 2 }] }];
  await call({ mine: true });
  const d = db[0].draft;
  assert.deepEqual([d.title, d.verdict, d.category, d.area, d.price, d.items, d.warnings, d.crops, ai.calls], ['Ghế', 'ask', '', '', '80', [], [NOT_CHECKED, 'xem lại'], [{ shot: 0, x1: 1, y1: 2, x2: 30, y2: 40 }], 0]);
  assert.equal(reseller[0].model, 'minimax-m4');
  assert.equal(reseller[0].messages[1].content.filter((c) => c.type === 'image_url').length, 2);
});

test('mỗi người chỉ được viết sẵn 10 tin một ngày, người khác vẫn còn phần', async () => {
  hits = { 'viet-tin:mine:u1': 10 }; reseller.length = 0; db = [row('a')];
  assert.equal(await call({ mine: true }), 429);
  assert.deepEqual([reseller.length, hits['viet-tin:mine'], db[0].ai_tried_at], [0, undefined, null]);
  hits = { 'viet-tin:mine:u1': 9 };
  assert.equal(await call({ mine: true }), 202);
  assert.deepEqual([reseller.length > 0, hits['viet-tin:mine']], [true, 1]);
});

test('chủ chợ đăng cả loạt thì không bị trần riêng, chỉ chịu trần chung', async () => {
  admins = ['u1']; hits = { 'viet-tin:mine:u1': 10 }; reseller.length = 0; db = [row('a')];
  assert.equal(await call({ mine: true }), 202);
  assert.deepEqual([reseller.length > 0, hits['viet-tin:mine']], [true, 1]);
  admins = [];
});

test('ngày không ghi năm bị điền năm cũ thì đẩy sang năm sau', () => {
  const read = (key, value) => readPosts(JSON.stringify({ posts: [{ attributes: [{ key, value }] }] }), [], 0, '2026-12-26T08:00:00Z')[0].attributes[0].value;
  assert.deepEqual([read('moveIn', '2026-01-01'), read('moveIn', '2026-12-20'), read('travelDate', '2027-01-03'), read('other', '2026-01-01')], ['2027-01-01', '2026-12-20', '2027-01-03', '2026-01-01']);
});

test('"1k6" bị nhân nghìn hai lần thì sửa lại theo chữ trong bài, giá khác giữ nguyên', () => {
  const read = (title, price) => { const [p] = readPosts(JSON.stringify({ posts: [{ title, price, currency: 'VND', items: [{ name: title, price }] }] }), [], 0); return [p.price, p.items[0].price, p.currency, p.warnings.length]; };
  for (const [title, price, want, currency = 'VND', warned = 0] of [['Ở ghép 1k6/tháng', '1600000', '1600', 'MOP', 1], ['Phòng 9k', 9000000, '9000', 'MOP', 1], ['Phòng 1k6', '1600', '1600'], ['Vé 1600000 VND', '1600000', '1600000'], ['iPhone 12k5', '12500', '12500'], ['Loa 100kg', '100000', '100000']]) assert.deepEqual(read(title, price), [want, want, currency, warned], title);
});

test('bài nhiều món: giá do AI tự cộng thì bỏ trống, giá trọn bộ người bán có ghi thì giữ', () => {
  const read = (description, price, items) => readPosts(JSON.stringify({ posts: [{ title: 'Pass đồ', description, price, items: items.map((p) => ({ name: 'món', price: p })) }] }), [], 0)[0].price;
  assert.deepEqual([read('Xe 2k3, máy 1k8', '4100', ['2300', '1800']), read('Lấy cả hai 4.100', '4100', ['2300', '1800']), read('Trọn bộ 4000', '4000', ['2300', '1800']), read('Quạt 80', '80', ['80'])], ['', '4100', '4000', '80']);
});

test('bài đã bán không được cho đăng ngay, câu gần giống thì không bị bắt nhầm', () => {
  const read = (description) => readPosts(JSON.stringify({ posts: [{ verdict: 'ready', title: 'Điện thoại', description }] }), [], 0)[0];
  for (const v of ['❌ĐÃ BÁN❌ máy đẹp', 'Phòng đã cho thuê.', 'Hết hàng rồi nhé']) { const p = read(v); assert.equal(p.verdict, 'ask', v); assert.match(p.warnings[0], /đã hết/); assert.ok(p.ask_message); }
  for (const v of ['Máy chưa bán, còn mới', 'Shop đã bán được 200 đơn', 'Đã bán 5 năm ở Macao', 'Máy đã dùng 1 năm', 'Hàng đã qua sử dụng']) assert.equal(read(v).verdict, 'ready', v);
});
test('đồ nhặt được: giấu tên trên giấy tờ, tin khác giữ nguyên', () => {
  const read = (description) => readPosts(JSON.stringify({ posts: [{ verdict: 'ready', title: 'Tin', description }] }), [], 0)[0].description;
  assert.equal(read('Nhặt được ví, trong có thẻ xanh mang tên NGUYEN VAN KHOA. Ai mất gọi mình'), 'Nhặt được ví, trong có thẻ xanh. Ai mất gọi mình');
  assert.equal(read('Quán ăn tên Cô Tám Macao'), 'Quán ăn tên Cô Tám Macao');
});

test('AI quên ghi ảnh của một bài thì vẫn tách, không mất bài', () => {
  const p = (title, shots) => ({ title, shots, crops: [], warnings: [] });
  assert.deepEqual(arrange([p('A', [0]), p('B', [])], 1).parts.map((x) => x.shots), [[0], [0]]);
  assert.deepEqual(arrange([p('A', [0]), p('B', []), p('C', [2])], 3).parts.map((x) => x.shots), [[0], [1], [2]]);
  assert.equal(arrange([p('A', []), p('B', [])], 0, 'hai bài').parts, undefined);
});
test('bỏ dòng chỉ ghi số điện thoại trong mô tả', () => {
  const read = (description) => readPosts(JSON.stringify({ posts: [{ title: 'Tin', description }] }), [], 0)[0].description;
  assert.equal(read('Tuyển phụ bếp.\nLiên hệ: 6655 1203'), 'Tuyển phụ bếp.');
  assert.equal(read('Giao Taipa, đặt trước 1 ngày.\nGiá thuê 7500'), 'Giao Taipa, đặt trước 1 ngày.\nGiá thuê 7500');
});

test('bài học: mỗi danh mục tối đa hai, mới nhất trước', () => {
  const rows = ['thanh-ly', 'thanh-ly', 'thanh-ly', 'tim-tro'].map((category, n) => ({ n, final: { category } }));
  assert.deepEqual(pickLessons(rows).map((r) => r.n), [0, 1, 3]);
  assert.deepEqual(pickLessons([]), []);
});

test('người gửi trả lời bot: mô tả không còn nhãn, đã điền số ở ô riêng thì không kêu thiếu số', () => {
  const reply = JSON.stringify({ posts: [{ verdict: 'ready', title: 'Cho thuê phòng', description: 'Phòng gần chợ Đỏ.\n\nNgười gửi trả lời: Giá 3200, cọc 1 tháng', warnings: ['Thiếu số điện thoại liên hệ', 'Bài đăng không có số điện thoại, cần liên hệ qua inbox', 'Không rõ ngày có thể vào ở'] }] });
  const [p] = readPosts(reply, [], 0, undefined, true);
  assert.equal(p.description, 'Phòng gần chợ Đỏ.\n\nGiá 3200, cọc 1 tháng');
  assert.deepEqual(p.warnings, ['Không rõ ngày có thể vào ở']);
  assert.equal(readPosts(reply, [], 0)[0].warnings.length, 3);
  assert.ok(!guessQuick('Pass ghế gỗ\n\nNgười gửi trả lời: 100 mop').values.description.includes('Người gửi trả lời'));
});

test('số điện thoại viết bằng chữ thì đổi ra số và bỏ khỏi mô tả', () => {
  const read = (description, phone = '') => readPosts(JSON.stringify({ posts: [{ title: 'Tin', description, phone }] }), [], 0)[0];
  const p = read('Pass ghế xoay ở Coloane.\nLiên hệ: số sáu sáu năm năm 1407 (chị Phụng).');
  assert.equal(p.phone, '66551407'); assert.equal(p.description, 'Pass ghế xoay ở Coloane.');
  assert.equal(read('Gọi sáu sáu năm năm 1407', '66551111').phone, '66551111');
  for (const v of ['Cọc một tháng, thuê ba năm, phòng bốn người, hai giường', 'Giá 1200, 1400, 1600', 'Mở 7 8 9 10 11 12 13 giờ']) { assert.equal(read(v).phone, '', v); assert.equal(read(v).description, v); }
});

test('bài tố cáo người khác không bao giờ được đăng ngay', () => {
  const read = (description, category) => readPosts(JSON.stringify({ posts: [{ verdict: 'ready', title: 'Tin', description, category, phone: '66551409' }] }), ['tin-tuc-luat', 'tim-tro'], 0)[0];
  const p = read('Cẩn thận Trần Văn Bảy lừa em 5000 tiền cọc', 'tin-tuc-luat');
  assert.equal(p.verdict, 'reject'); assert.equal(p.phone, ''); assert.match(p.warnings[0], /tố cáo/);
  assert.equal(read('Cho thuê phòng. Dạo này nhiều người bị lừa cọc, xem phòng rồi hãy cọc', 'tim-tro').verdict, 'ask');
  for (const v of ['Bán hàng uy tín, không lừa đảo', 'Cho thuê phòng, tránh lừa đảo xin gặp trực tiếp']) assert.equal(read(v, 'tim-tro').verdict, 'ready', v);
});

test('AI chép số bằng chữ vào ô số thì web tự đổi; tên gọi ở bài nhặt đồ cũng giấu', () => {
  const read = (p) => readPosts(JSON.stringify({ posts: [{ title: 'Tin', ...p }] }), [], 0)[0];
  assert.equal(read({ phone: 'sáu sáu năm năm 1407' }).phone, '66551407');
  assert.equal(read({ phone: '+852 9123 4567' }).phone, '+852 9123 4567');
  assert.equal(read({ phone: '6655 1407 (chị Phụng)' }).phone, '6655 1407');
  assert.equal(read({ description: 'Nhặt được ví. Ai quen biết anh Khoa xin báo giúp.' }).description, 'Nhặt được ví. Ai quen biết chủ đồ xin báo giúp.');
});

test('AI thấy bốn bài mà chỉ viết một thì phải báo, không im lặng mất tin', () => {
  const read = (thay, n) => readPosts(JSON.stringify({ thay, posts: Array.from({ length: n }, () => ({ title: 'A' })) }), [], 1);
  const four = ['a', 'b', 'c', 'd'];
  assert.equal(missed(read(four, 1)), 3); assert.equal(missed(read(four, 4)), 0); assert.equal(missed(read(undefined, 1)), 0);
  const { one } = arrange(noteMissed(read(four, 1)), 1);
  assert.match(one.warnings[0], /4 bài/); assert.equal(one.alone, false);
  assert.equal(arrange(read(['a'], 1), 1).one.alone, true);
});

test('ảnh chụp bảng tin dính meme và quảng cáo: chỉ giữ bài rao, nói rõ đã bỏ gì', () => {
  const job = { title: 'Tuyển người có căn cước Macao', verdict: 'ask', shots: [0], crops: [], warnings: [] };
  const meme = { title: 'Ảnh meme', verdict: 'not_listing', shots: [0], crops: [] };
  const ad = { title: 'MacGrill', verdict: 'ask', lot_vao: true, shots: [0], crops: [] };
  const { one, parts } = arrange(dropStray([meme, job, ad]), 1);
  assert.deepEqual([one.title, one.alone, parts, 'stray' in one], [job.title, false, undefined, false]);
  assert.match(one.warnings[0], /bỏ 2 bài.*Ảnh meme.*MacGrill/);
  assert.equal(dropStray([meme]).length, 1, 'không có bài rao nào thì giữ nguyên');
  assert.equal(dropStray([{ ...ad }]).length, 1);
  assert.equal(dropStray([job, { ...meme, shots: [1] }]).length, 2, 'bài ở ảnh khác thì giữ');
});

test('bản người đăng đã xem và chỉnh thì không tách thành nhiều tin, dù ảnh chụp có nhiều món', () => {
  const body = '[Bản người đăng đã xem]\nTiêu đề: Thanh lý đồ\n\nNội dung:\nBàn và ghế còn tốt.';
  const out = arrange([{ title: 'Bàn', shots: [0] }, { title: 'Ghế', shots: [0] }], 1, body);
  assert.deepEqual([out.parts, out.one.title], [undefined, 'Bàn']);
});
