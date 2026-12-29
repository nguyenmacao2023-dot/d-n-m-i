// Lỗi tìm thấy khi soát các hàm AI: chạy thẳng tệp thật với mạng giả, không gọi AI hay database thật.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
  resolve: (spec, context, next) => (spec === 'npm:@anthropic-ai/sdk' ? { shortCircuit: true, url: 'data:text/javascript,export default class A { static APIError = class extends Error {} }' } : next(spec, context)),
  load: (url, context, next) => (/\/functions\/.*\.ts(\?|$)/.test(url) ? { ...next(url, context), format: 'module-typescript' } : next(url, context)),
});
const env = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service', DEEPSEEK_API_KEY: 'ds', SEN_GPT_KEY: 'gk' };
/** Nạp một hàm máy chủ, trả về phần xử lý yêu cầu của nó. */
async function load(path) {
  let handler;
  globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
  await import(`../supabase/functions/${path}`);
  return handler;
}
const post = (body, headers = { authorization: 'Bearer t' }) => new Request('http://fn', { method: 'POST', headers, body: JSON.stringify(body) });
const says = (content, finish = 'stop') => Response.json({ choices: [{ finish_reason: finish, message: { content } }] });

/** Đồng hồ nhanh: 1 mili giây thật bằng K mili giây của hàm. Trả về [số giây đã trôi, trả lại đồng hồ thật]. */
const K = 50;
function fastClock() {
  const now = Date.now, timeout = AbortSignal.timeout, start = now();
  Date.now = () => start + (now() - start) * K;
  AbortSignal.timeout = (ms) => timeout.call(AbortSignal, Math.ceil(ms / K));
  return [() => (Date.now() - start) / 1000, () => { Date.now = now; AbortSignal.timeout = timeout; }];
}
/** Trả lời sau chừng ấy giây của hàm; bị hủy trước thì lỗi. Infinity là treo. */
const after = (seconds, signal, make) => new Promise((ok, no) => {
  if (signal.aborted) return no(signal.reason);
  const timer = setTimeout(() => ok(make()), Math.min(seconds * 1000 / K, 100000));
  signal.addEventListener('abort', () => { clearTimeout(timer); no(signal.reason); });
});

/* ---------------- Model chính treo hay hết hạn khóa thì model dự phòng phải còn lượt ---------------- */
const tin = await load('viet-tin/index.ts');
function quickDb(models) {
  return async (url, { body, signal } = {}) => {
    const path = new URL(url).pathname;
    if (path.endsWith('admin_quick_posts')) return Response.json([{ id: 'a', body: 'Bán ghế 50', images: [], shots: [], created_at: new Date().toISOString() }]);
    if (path.endsWith('cat_on') || path.endsWith('account_throttle')) return Response.json(true);
    if (path.endsWith('quick_lessons')) return Response.json([]);
    const { model } = JSON.parse(body);
    models.push(model);
    return after(model.startsWith('gpt-') ? Infinity : 8, signal, () => says(JSON.stringify({ posts: [{ title: 'Bán ghế', shots: [] }], photos: [{ i: 0, keep: true }], cover: 0 })));
  };
}

test('viet-tin: GPT treo thì minimax vẫn kịp viết trước khi người duyệt thôi chờ (145 giây)', async () => {
  const models = []; globalThis.fetch = quickDb(models);
  const [seconds, stop] = fastClock();
  try {
    const res = await tin(post({ id: 'a', categories: [{ slug: 'thanh-ly' }] }));
    assert.equal(res.status, 200);
    assert.equal((await res.json()).title, 'Bán ghế');
    assert.ok(seconds() < 142, `mất ${seconds()} giây`);
    assert.equal(models.filter((m) => m.startsWith('gpt-')).length <= 2, true);
  } finally { stop(); }
});

test('viet-tin: soát ảnh mà GPT treo thì minimax trả lời trong phần giờ còn lại', async () => {
  const models = []; globalThis.fetch = quickDb(models);
  const [seconds, stop] = fastClock();
  try {
    const res = await tin(post({ id: 'a', photos: ['data:image/png;base64,AAAA'], categories: [{ slug: 'thanh-ly' }] }));
    assert.equal(res.status, 200);
    assert.deepEqual(models, ['gpt-6.1-sol', 'minimax-m4']);
    assert.ok(seconds() < 30, `mất ${seconds()} giây`);
  } finally { stop(); }
});

const giup = await load('viet-giup/index.ts?gpt');
const GOOD = JSON.stringify({ title: 'Bán tủ lạnh cũ', description: 'Tủ lạnh cũ còn dùng tốt.', price: '', warnings: [] });
/** eyes(model) trả lời cho lượt có ảnh; lượt chỉ có chữ luôn viết được. */
function helper(eyes, asked) {
  return async (url, { body, signal } = {}) => {
    const path = new URL(url).pathname;
    if (path.includes('/rpc/')) return path.endsWith('use_ai_help') ? new Response(null, { status: 204 }) : Response.json(true);
    const { model, messages } = JSON.parse(body);
    const seen = Array.isArray(messages[1].content);
    asked.push([model, seen]);
    return seen ? eyes(model, signal) : says(GOOD);
  };
}
const photoAsk = async (text) => {
  const res = await giup(post({ text, photos: ['data:image/png;base64,AAAA'], categories: [{ slug: 'thanh-ly' }] }));
  return [res.status, await res.json()];
};

test('viet-giup: khóa GPT hết hạn thì minimax đọc ảnh, kể cả khi chỉ gửi ảnh hay GPT trả lời bị cắt', async () => {
  for (const [name, gpt] of [['hết hạn', () => new Response('', { status: 401 })], ['bị cắt', () => says('{"title":"Bán', 'length')]]) {
    for (const text of ['', 'ban tu lanh cu']) {
      const asked = [];
      globalThis.fetch = helper((model) => (model.startsWith('gpt-') ? gpt() : says(GOOD)), asked);
      const [status, got] = await photoAsk(text);
      assert.deepEqual([status, got.title, got.warnings, asked], [200, 'Bán tủ lạnh cũ', [], [['gpt-6.1-sol', true], ['minimax-m4', true]]], `${name} "${text}"`);
    }
  }
});

test('viet-giup: không model nào đọc được ảnh thì viết từ chữ và nói rõ là chưa đọc ảnh', async () => {
  const asked = [];
  globalThis.fetch = helper(() => new Response('', { status: 500 }), asked);
  const [status, got] = await photoAsk('ban tu lanh cu');
  assert.equal(status, 200);
  assert.match(got.warnings[0], /Chưa đọc được ảnh/);
  assert.deepEqual(asked.map(([m]) => m), ['gpt-6.1-sol', 'minimax-m4', 'deepseek-v4.1-flash']);
});

test('viet-giup: GPT và minimax cùng treo vẫn trả lời trước khi web thôi chờ (90 giây)', async () => {
  globalThis.fetch = helper((_, signal) => after(Infinity, signal), []);
  const [seconds, stop] = fastClock();
  try {
    assert.equal((await photoAsk('ban tu lanh cu'))[0], 200);
    assert.ok(seconds() < 87, `mất ${seconds()} giây`);
  } finally { stop(); }
});

/* ---------------- Bài Phóng viên tự đăng: không để tin rao cài liên hệ vào ---------------- */
const phong = await load('van-phong/index.ts');
const { faultOf } = await import('../supabase/functions/van-phong/index.ts');
const bai = (more) => `Tựa của mèo\nChuyện này dài vừa đủ để qua được vòng đếm chữ nhé. ${more}`;

test('Phóng viên: chặn tên miền trần, Zalo, Telegram, WhatsApp và mọi kiểu viết số điện thoại', () => {
  for (const xau of [
    'Vào t.me/vieclamnhe nha bà con.', 'Xem thêm ở vieclam-macao.vip nha.', 'Đặt hàng tại shopgiare.com.vn nhé.', 'Nhắn zalo cho mèo nha.', 'Ib Telegram để nhận việc.', 'Liên hệ WhatsApp chủ quán.', 'Nhắn @viec_nhe nhé.',
    'Gọi 66  55 12 03 nha.', 'Gọi 6655  1203 nha.', 'Gọi +84 912 345 678 nha.', 'Gọi (+853) 6655-1203 nha.', 'Gọi 0912.345.678 nha.',
    'Gọi sáu sáu năm năm một hai không ba nha.', 'Alo sáu sáu năm năm 1203 liền.', 'Số không chín một hai ba bốn năm sáu bảy tám đó.',
  ]) assert.notEqual(faultOf(bai(xau), bai(xau)), '', xau);
});

test('Phóng viên: giá tiền và ngày tháng bình thường không bị coi là số điện thoại', () => {
  for (const tot of [
    'Giá 1.200.000 VND, đăng ngày 28.12.2026.', 'Lương 6000 - 8000 MOP một tháng.', 'Lương 6000-8000 MOP.', 'Giá 12000000 đ.', 'Lương 6.000 - 8.000 MOP.', 'Nghỉ từ 20/12 tới 02/01/2027.', 'Đợt 28.12 - 02.01 đông khách.', 'Năm học 2026-2027.',
    'Giá 2.500.000 đồng, cọc 5000000.', 'Pháo đài xây năm 1622–1638, có tranh tường.', 'Một hai ba là tới, năm này qua năm khác.', 'Từ năm 2026 tới năm 2027.',
  ]) assert.equal(faultOf(bai(tot), bai(tot)), '', tot);
});

test('Bảo vệ: cả mẻ hỏng vì một tin thì đọc từng tin một, không bỏ sót tin lành', async () => {
  const batch = ['lành', 'độc', 'lành nữa'].map((title, i) => ({ id: `l${i}`, mark: `m${i}`, title, description: '', category: 'x', price: '' }));
  const asked = []; let saved; let dead = false;
  globalThis.fetch = async (url, { body } = {}) => {
    const path = new URL(url).pathname;
    if (path.endsWith('office_brain_next')) return Response.json(batch);
    if (path.endsWith('office_brain_save')) { saved = JSON.parse(body).p_items; return new Response(null, { status: 204 }); }
    const items = JSON.parse(JSON.parse(body).messages[1].content);
    asked.push(items.length);
    if (dead || items.some((x) => x.tieu_de === 'độc')) return says('', 'content_filter');
    return says(JSON.stringify({ items: items.map((x) => ({ i: x.i, odd: false, note: '' })) }));
  };
  const guard = () => phong(post({ kind: 'guard' }, { 'x-push-key': 'k' }));
  let res = await guard();
  assert.deepEqual([res.status, await res.json(), asked, saved.map((x) => [x.id, x.mark])], [200, { read: 2 }, [3, 1, 1, 1], [['l0', 'm0'], ['l2', 'm2']]]);
  dead = true; saved = undefined; // AI hỏng hẳn: vẫn báo lỗi, không lưu gì
  res = await guard();
  assert.deepEqual([res.status, saved], [502, undefined]);
});

/* ---------------- Sen: câu trả lời có khoảng cách tính từ chỗ người dùng thì ở lại trên máy ---------------- */
test('Sen: quán ăn gần đây (và trang "còn nữa") mang dấu riêng tư khi đã dùng vị trí', async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  globalThis.window = Object.assign(new EventTarget(), { localStorage: globalThis.localStorage });
  globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'hidden', documentElement: { dataset: {} } });
  globalThis.location = { origin: 'http://localhost', pathname: '/', hostname: 'localhost', hash: '', search: '' };
  const at = (geolocation) => Object.defineProperty(globalThis, 'navigator', { value: { geolocation, language: 'vi' }, configurable: true });
  at({ getCurrentPosition: (ok) => ok({ coords: { latitude: 22.1987, longitude: 113.5439 } }) });
  const { dataAnswer } = await import('../js/services/sen-du-lieu.js');
  const near = await dataAnswer('ở gần đây có quán ăn nào không');
  assert.match(near.content, / m\b/, 'bài thử cần có khoảng cách trong câu trả lời');
  assert.equal(near.private, true);
  const more = await dataAnswer('còn nữa không');
  assert.match(more.content, / m\b/);
  assert.equal(more.private, true);
  assert.ok(!(await dataAnswer('quán ăn')).private); // không dùng vị trí thì vẫn kể cho AI được
  at(undefined);
  assert.ok(!(await dataAnswer('ở gần đây có quán ăn nào không')).private);
});

/* ---------------- Sen: đường truyền đứt giữa chừng không phải câu trả lời trọn ---------------- */
const sen = await load('sen/index.ts');
const piece = (content, finish) => `data: ${JSON.stringify({ choices: [{ delta: { content }, ...(finish && { finish_reason: finish }) }] })}\n\n`;
async function senSays(stream, sse) {
  globalThis.fetch = async (url) => (String(url).includes('/rpc/cat_on') ? Response.json(true) : String(url).includes('/rpc/') ? new Response(null, { status: 204 }) : new Response(sse));
  const res = await sen(post({ messages: [{ role: 'user', content: 'x' }], stream }));
  return [res.status, (await res.text()).trim().split('\n').map((r) => JSON.parse(r)).at(-1)];
}

test('Sen: luồng đóng mà chưa có "stop" hay [DONE] thì báo lỗi, không trả câu cụt', async () => {
  const cut = piece('{"reply": "Bị đuổi việc thì được ở lại, không cần');
  assert.deepEqual(await senSays(false, cut), [502, { code: 'ai_failed' }]);
  assert.deepEqual(await senSays(true, cut), [200, { error: 'ai_failed' }]);
});

test('Sen: kết thúc bằng "stop" hoặc [DONE] thì vẫn trả câu trả lời', async () => {
  for (const sse of [`${piece('{"reply":"Được nha"}')}data: [DONE]\n\n`, piece('{"reply":"Được nha"}', 'stop'), `${piece('{"reply":"Được nha"}')}data: [DONE]`]) {
    assert.equal((await senSays(false, sse))[1].reply, 'Được nha');
    assert.equal((await senSays(true, sse))[1].done.reply, 'Được nha');
  }
});
