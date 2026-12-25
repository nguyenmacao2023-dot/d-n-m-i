// Hàm viet-tin chạy thật bằng Node, với database và AI giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { arrange } from '../supabase/functions/viet-tin/tach.js';

const ai = { posts: [], calls: 0 };
globalThis.fakeAi = ai;
registerHooks({ resolve: (spec, context, next) => (spec === 'npm:@anthropic-ai/sdk'
  ? { shortCircuit: true, url: 'data:text/javascript,export default class A { static APIError = class extends Error {}; constructor(o) { globalThis.fakeAi.client = o; } messages = { create: async (req) => { globalThis.fakeAi.calls++; globalThis.fakeAi.request = req; return { stop_reason: "tool_use", content: [{ type: "tool_use", name: "luu_tin", input: { posts: globalThis.fakeAi.posts } }] }; } }; }' }
  : next(spec, context)) });

let handler; let waiting = [];
const env = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service', DEEPSEEK_API_KEY: 'k', VIET_TIN_DAILY: '2' };
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (f) => { handler = f; } };
globalThis.EdgeRuntime = { waitUntil: (p) => waiting.push(p) };
await import('../supabase/functions/viet-tin/index.ts');

const shot = 'data:image/png;base64,AAAA';
let db; let split;
globalThis.fetch = async (url, { method = 'GET', headers, body } = {}) => {
  const u = new URL(url);
  const json = (x, status = 200) => new Response(JSON.stringify(x), { status });
  if (u.pathname === '/auth/v1/user') return headers.authorization === 'Bearer u1' ? json({ id: 'u1' }) : json({}, 401);
  if (u.pathname === '/rest/v1/rpc/split_quick_post') { assert.equal(headers.authorization, 'Bearer service'); split = JSON.parse(body); return json(split.p_parts.length); }
  if (u.pathname === '/rest/v1/quick_posts') {
    const q = u.searchParams;
    const rows = db.filter((r) => (!q.get('user_id') || q.get('user_id') === `eq.${r.user_id}`) && (!q.get('id') || q.get('id') === `eq.${r.id}`)
      && (q.get('draft') !== 'is.null' || !r.draft) && (q.get('ai_tried_at') !== 'is.null' || !r.ai_tried_at) && (!q.get('ai_tried_at')?.startsWith('gt.') || r.ai_tried_at));
    if (method === 'PATCH') rows.forEach((r) => Object.assign(r, JSON.parse(body)));
    return json(rows);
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
  db = [row('a'), row('b', { user_id: 'u2' })]; ai.calls = 0; ai.posts = [{ title: 'Một', category: 'thanh-ly', shots: [0], crops: [] }];
  assert.equal(await call({ mine: true }), 202);
  assert.deepEqual([db[0].draft.title, db[1].draft, ai.calls], ['Một', null, 1]);
  assert.equal(await call({ mine: true }), 202);
  assert.equal(ai.calls, 1);
});

test('nhiều bài thì tách, khung cắt đánh số lại theo ảnh của từng bài', async () => {
  db = [row('a')]; ai.posts = [{ title: 'A', category: 'thanh-ly', shots: [0], crops: [] }, { title: 'B', category: 'thanh-ly', shots: [1], crops: [{ shot: 1 }] }];
  await call({ mine: true });
  assert.deepEqual(split.p_parts.map((p) => [p.draft.title, p.shots, p.draft.crops.map((c) => c.shot)]), [['A', [0], []], ['B', [1], [0]]]);
});

test('người lạ bị từ chối, hết lượt trong ngày thì không gọi AI', async () => {
  db = [row('a', { ai_tried_at: 'x' }), row('b', { ai_tried_at: 'x' }), row('c')]; ai.calls = 0;
  assert.equal(await call({ mine: true }, 'khac'), 403);
  assert.equal(await call({ mine: true }), 429);
  assert.equal(ai.calls, 0);
});

test('bài không chỉ ra ảnh thì không tách, nhắc người duyệt', () => {
  const out = arrange([{ title: 'A', shots: [] }, { title: 'B', shots: [] }], 0);
  assert.equal(out.parts, undefined);
  assert.match(out.one.warnings[0], /2 bài/);
});

test('gọi DeepSeek đúng cổng, ép công cụ, và chuẩn lại câu trả lời lệch mẫu', async () => {
  db = [row('a')]; ai.posts = [{ title: 'Một', category: 'thanh-ly', price: 1800, verdict: 'chắc ổn', warnings: 'x' }];
  await call({ mine: true });
  assert.equal(ai.client.baseURL, 'https://api.deepseek.com/anthropic');
  assert.deepEqual([ai.request.model, ai.request.thinking.type, ai.request.tool_choice.name], ['deepseek-flash', 'disabled', 'luu_tin']);
  assert.deepEqual([db[0].draft.price, db[0].draft.verdict, db[0].draft.warnings, db[0].draft.description], ['1800', 'ask', [], '']);
});

test('AI trả sai danh mục thì không lưu', async () => {
  db = [row('a')]; ai.posts = [{ title: 'Một', category: 'bịa' }];
  await call({ mine: true });
  assert.equal(db[0].draft, null);
});
