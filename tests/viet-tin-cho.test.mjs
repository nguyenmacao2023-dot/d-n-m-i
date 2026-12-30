// Người duyệt chờ hàm viet-tin 145 giây. Hàm phải trả lời trước đó dù database chậm, Claude viết lâu hay lượt soát treo;
// và khi máy chủ đang viết ngầm đúng tin đó thì báo "đang viết" chứ không viết lần hai. Mạng và SDK đều giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

// SDK giả: trả lời theo globalThis.claude của từng bài thử.
registerHooks({
  resolve: (spec, context, next) => (spec === 'npm:@anthropic-ai/sdk'
    ? { shortCircuit: true, url: 'data:text/javascript,export default class A { static APIError = class extends Error {}; beta = { messages: { create: (body, options) => globalThis.claude(body, options) } } }' }
    : next(spec, context)),
  load: (url, context, next) => (/\/functions\/.*\.ts(\?|$)/.test(url) ? { ...next(url, context), format: 'module-typescript' } : next(url, context)),
});
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.window = Object.assign(new EventTarget(), { localStorage: globalThis.localStorage });
globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'hidden', documentElement: { dataset: {} } });
globalThis.location = { origin: 'http://localhost', pathname: '/', hostname: 'localhost', hash: '', search: '' };

let handler;
const env = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service', ANTHROPIC_API_KEY: 'ak', DEEPSEEK_API_KEY: 'ds' };
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (f) => { handler = f; } };
await import('../supabase/functions/viet-tin/index.ts');
const post = (body) => handler(new Request('http://fn', { method: 'POST', headers: { authorization: 'Bearer admin' }, body: JSON.stringify({ id: 'a', categories: [{ slug: 'thanh-ly' }], ...body }) }));

/** Đồng hồ nhanh: 1 mili giây thật bằng K mili giây của hàm. */
const K = 50;
function fastClock() {
  const now = Date.now, timeout = AbortSignal.timeout, start = now();
  Date.now = () => start + (now() - start) * K;
  AbortSignal.timeout = (ms) => timeout.call(AbortSignal, Math.ceil(ms / K));
  return [() => (Date.now() - start) / 1000, () => { Date.now = now; AbortSignal.timeout = timeout; }];
}
/** Trả lời sau chừng ấy giây của hàm; bị hủy trước thì lỗi. Infinity là treo. */
const after = (seconds, signal, make) => new Promise((ok, no) => {
  if (signal?.aborted) return no(signal.reason);
  const timer = setTimeout(() => ok(make()), Math.min(seconds * 1000 / K, 100000)); // hẹn giờ của AbortSignal không giữ Node sống, cái này thì có
  signal?.addEventListener('abort', () => { clearTimeout(timer); no(signal.reason); });
});
const DRAFT = { verdict: 'ready', ask_message: '', posted_at: '', seller: '', phone: '', items: [], category: 'thanh-ly', title: 'Bán ghế gỗ', description: 'Ghế gỗ còn chắc.', price: '50', currency: 'MOP', area: '', attributes: [], warnings: [], crops: [], shots: [], goc: '', lot_vao: false };
const claudeSays = (seconds) => (body, options) => after(seconds, options?.signal, () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ posts: [DRAFT] }) }] }));
const ROW = { id: 'a', body: 'Bán ghế 50', images: [], shots: [], created_at: new Date().toISOString() };
/** Database và nơi bán lại giả. slow: số giây mỗi lượt hỏi database; editor: số giây lượt soát (Infinity là treo); now: dòng quick_posts hiện tại. */
function world({ slow = 0, editor = 1, now = null, lessons = 0 } = {}) {
  const seen = [];
  globalThis.fetch = async (url, { signal } = {}) => {
    const u = new URL(url);
    seen.push(u.hostname === 'db' ? u.pathname.split('/').pop() : 'ai');
    if (u.pathname.endsWith('/admin_quick_posts')) { assert.equal(u.searchParams.get('id'), 'eq.a'); return after(slow, signal, () => Response.json([ROW])); }
    if (u.pathname.endsWith('/cat_on')) return after(slow, signal, () => Response.json(true));
    if (u.pathname.endsWith('/quick_lessons')) return after(lessons, signal, () => Response.json([]));
    if (u.pathname.endsWith('/quick_posts')) return now ? Response.json([now]) : new Response('', { status: 400 });
    if (u.hostname === 'db') return Response.json(true);
    return after(editor, signal, () => Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ ...DRAFT, title: 'Bán ghế gỗ đã soát' }) } }] }));
  };
  return seen;
}

test('số giây hai bên khớp nhau: hàm bỏ cuộc và ghi xong trước khi trang duyệt thôi chờ', () => {
  const fn = readFileSync(new URL('../supabase/functions/viet-tin/index.ts', import.meta.url), 'utf8');
  const web = readFileSync(new URL('../js/services/supabase.js', import.meta.url), 'utf8');
  const num = (text, find) => Number(find.exec(text)[1]);
  const total = num(fn, /const ADMIN_TOTAL = (\d+);/), split = num(fn, /const SPLIT_WAIT = (\d+);/);
  const waits = num(web, /export const writePost = .*timeout: (\d+)/);
  assert.ok(total + split + 10000 <= waits, `hàm ${total} + ${split} ms, trang chờ ${waits} ms`);
  assert.ok(num(fn, /const MINE_TOTAL = (\d+);/) <= 135000); // viết ngầm vẫn phải xong trước hạn máy chủ cho chạy
});

test('database chậm, Claude viết lâu, lượt soát treo: vẫn trả bản viết trước 145 giây, ghi rõ là chưa soát', async () => {
  world({ slow: 9, lessons: Infinity, editor: Infinity });
  globalThis.claude = claudeSays(80); // 9 + 9 + 5 giây database rồi 80 giây Claude: còn chưa đầy 25 giây nên thôi soát
  const [seconds, stop] = fastClock();
  try {
    const res = await post({});
    assert.equal(res.status, 200);
    const got = await res.json();
    assert.equal(got.title, 'Bán ghế gỗ');
    assert.ok(seconds() < 130, `mất ${seconds()} giây`);
  } finally { stop(); }
});

test('Claude viết nhanh nhưng lượt soát treo: giữ bản nháp, trả lời trong hạn', async (t) => {
  t.mock.method(console, 'error', () => {});
  world({ slow: 5, editor: Infinity });
  globalThis.claude = claudeSays(30);
  const [seconds, stop] = fastClock();
  try {
    const res = await post({});
    assert.equal(res.status, 200);
    assert.equal((await res.json()).title, 'Bán ghế gỗ');
    assert.ok(seconds() < 125, `mất ${seconds()} giây`);
  } finally { stop(); }
});

test('database im hẳn: trả lỗi sau một lượt chờ ngắn, không treo tới khi trang hết chờ', async () => {
  world({ slow: Infinity });
  globalThis.claude = () => assert.fail('không được gọi AI');
  const [seconds, stop] = fastClock();
  try {
    const res = await post({});
    assert.equal(res.status, 403);
    assert.ok(seconds() < 15, `mất ${seconds()} giây`);
  } finally { stop(); }
});

test('máy chủ đang viết ngầm đúng tin này: báo "đang viết", không gọi AI lần hai', async () => {
  let asked = 0;
  globalThis.claude = (body, options) => { asked += 1; return claudeSays(0)(body, options); };
  const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
  world({ now: { draft: null, ai_tried_at: ago(20) } });
  const res = await post({ wait: true });
  assert.deepEqual([res.status, await res.json(), asked], [202, { writing: true }, 0]);
  // Bản web cũ không gửi wait: viết như trước, không nhận câu trả lời nó không hiểu.
  assert.equal((await post({})).status, 200);
  assert.equal(asked, 1);
  // Lượt viết ngầm đã quá hạn (hỏng giữa chừng), tin đã có bản viết (nhờ viết lại), hay không đọc được dòng: viết ngay.
  for (const now of [{ draft: null, ai_tried_at: ago(200) }, { draft: null, ai_tried_at: null }, { draft: { title: 'cũ' }, ai_tried_at: ago(20) }, null]) {
    world({ now });
    assert.equal((await post({ wait: true })).status, 200, JSON.stringify(now));
  }
  assert.equal(asked, 5);
});

test('trang duyệt: gửi wait, nhận "đang viết" thì không coi đó là một bản viết', async () => {
  const { draftQuick } = await import('../js/services/quick.js');
  let sent;
  globalThis.fetch = async (url, { body } = {}) => { sent = JSON.parse(body); return Response.json({ writing: true }, { status: 202 }); };
  assert.deepEqual(await draftQuick('a'), { writing: true });
  assert.deepEqual([sent.id, sent.wait], ['a', true]);
  globalThis.fetch = async () => Response.json(DRAFT);
  assert.equal((await draftQuick('a')).values.title, 'Bán ghế gỗ');
});
