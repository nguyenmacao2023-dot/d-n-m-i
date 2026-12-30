// Hàm sen (máy chủ) gọi DeepSeek: chạy thẳng tệp thật với mạng giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const env = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', DEEPSEEK_API_KEY: 'khoa' };
let handler;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
registerHooks({ load: (url, context, next) => (url.endsWith('/functions/sen/index.ts') ? { ...next(url, context), format: 'module-typescript' } : next(url, context)) });

let calls, allowed, model;
let on = true; // công tắc của Sen trong văn phòng
globalThis.fetch = async (url, init) => {
  if (String(url).includes('/rpc/cat_on')) return Response.json(on);
  calls.push({ url: String(url), init });
  return String(url).includes('/rpc/use_sen') ? allowed() : model();
};
// AI trả chữ dần, mỗi mẩu vài ký tự, có khi cắt ngang một dòng.
const says = (content) => () => {
  const all = [...(content.match(/[^]{1,7}/g) ?? []).map((c) => `data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}\n\n`), 'data: [DONE]\n\n'].join('');
  const bytes = new TextEncoder().encode(all);
  return new Response(new ReadableStream({ start(c) { for (let i = 0; i < bytes.length; i += 50) c.enqueue(bytes.slice(i, i + 50)); c.close(); } }));
};
await import('../supabase/functions/sen/index.ts');

const ask = async (messages = [{ role: 'user', content: 'xem xe buyt' }]) => {
  calls = [];
  const res = await handler(new Request('http://sen', { method: 'POST', headers: { authorization: 'Bearer nguoi-dung' }, body: JSON.stringify({ messages, lang: 'vi' }) }));
  return { status: res.status, ...(await res.json()) };
};
const reset = () => { allowed = () => new Response(null, { status: 204 }); model = says('{"reply":"Bấm Đời sống","topic":"bus"}'); };

test('hỏi được: kiểm lượt trước, rồi gọi DeepSeek với khóa máy chủ', async () => {
  reset();
  assert.deepEqual(await ask(), { status: 200, reply: 'Bấm Đời sống', topic: 'bus', look: '', offer: '' });
  assert.equal(calls[1].url, 'https://xai247.xyz/v1/chat/completions');
  assert.equal(calls[1].init.headers.authorization, 'Bearer khoa');
  const body = JSON.parse(calls[1].init.body);
  assert.equal(body.model, 'glm-5.4');
  assert.match(body.messages[0].content, /JSON/);
  assert.equal(body.messages.at(-1).content, 'xem xe buyt');
});

test('hết lượt hoặc không được phép thì không gọi AI', async () => {
  reset();
  allowed = () => Response.json({ code: 'PT429' }, { status: 429 });
  assert.equal((await ask()).status, 429);
  assert.equal(calls.length, 1);
});

test('AI lỗi, trả sai dạng hoặc bịa mã việc', async () => {
  reset();
  model = () => new Response('{}', { status: 402 });
  assert.equal((await ask()).code, 'ai_failed');
  model = says('không phải JSON');
  assert.equal((await ask()).status, 502);
  model = says('{"reply":""}');
  assert.equal((await ask()).code, 'no_answer');
  model = says('{"reply":"ok","topic":"bia-ra"}');
  assert.equal((await ask()).topic, '');
});

test('thông tin hôm nay được đưa cho AI, cắt ngắn', async () => {
  reset();
  calls = [];
  await handler(new Request('http://sen', { method: 'POST', headers: { authorization: 'Bearer nguoi-dung' }, body: JSON.stringify({ messages: [{ role: 'user', content: 'nay sao' }], now: `Trời mưa ${'x'.repeat(2000)}` }) }));
  const system = JSON.parse(calls[1].init.body).messages[0].content;
  assert.match(system, /THÔNG TIN HÔM NAY: Trời mưa x{500,}/);
  assert.ok(!system.includes('x'.repeat(600)));
});

test('AI nhờ ứng dụng tra dữ liệu: chỉ nhận chữ, cắt ngắn', async () => {
  reset();
  model = says('{"reply":"Để Sen tìm nha","topic":"","look":" quán ăn gần đây "}');
  assert.equal((await ask()).look, 'quán ăn gần đây');
  model = says(JSON.stringify({ reply: 'ok', look: 'x'.repeat(500) }));
  assert.equal((await ask()).look.length, 80);
  model = says('{"reply":"ok","look":{"a":1}}');
  assert.equal((await ask()).look, '');
});

const askStream = async (messages = [{ role: 'user', content: 'xem xe buyt' }]) => {
  calls = [];
  const res = await handler(new Request('http://sen', { method: 'POST', headers: { authorization: 'Bearer nguoi-dung' }, body: JSON.stringify({ messages, stream: true }) }));
  return { status: res.status, rows: (await res.text()).trim().split('\n').map((r) => JSON.parse(r)) };
};

test('trả chữ dần: ghép các mẩu lại đúng bằng câu trọn, kể cả xuống dòng, ngoặc kép, biểu tượng', async () => {
  reset();
  const reply = 'Vào "Chợ" nha 🐱\n1. Bấm Đăng tin.\n2. Xong!';
  model = says(JSON.stringify({ reply, topic: 'bus', look: 'thời tiết' }).replace('ấ', '\\u1ea5'));
  const { rows } = await askStream();
  assert.ok(rows.length > 3);
  assert.equal(rows.slice(0, -1).map((r) => r.t).join(''), reply);
  assert.deepEqual(rows.at(-1).done, { reply, topic: 'bus', look: 'thời tiết', offer: '' });
});

test('đánh thức hàm: không tính lượt, không gọi AI', async () => {
  reset();
  calls = [];
  const res = await handler(new Request('http://sen', { method: 'POST', body: JSON.stringify({ warm: true }) }));
  assert.equal(res.status, 204);
  assert.equal(calls.length, 0);
});

test('model chính hỏng thì gọi model dự phòng', async () => {
  reset();
  let n = 0;
  model = () => (n++ ? says('{"reply":"Lần hai"}')() : new Response('{}', { status: 500 }));
  assert.equal((await ask()).reply, 'Lần hai');
  assert.deepEqual(calls.slice(1).map((c) => JSON.parse(c.init.body).model), ['glm-5.4', 'deepseek-v4.1-flash']);
});

test('AI im quá 3,5 giây: gọi thêm model dự phòng, bên nào có chữ trước thì lấy, lượt kia bị ngắt', async (x) => {
  reset();
  x.mock.timers.enable({ apis: ['setTimeout'] });
  let n = 0;
  model = () => (n++ ? says('{"reply":"Lượt nhanh"}')() : new Promise((_, no) => { const s = calls.at(-1).init.signal; s.addEventListener('abort', () => no(s.reason)); }));
  const asked = ask();
  while (calls.length < 2) await new Promise(setImmediate);
  await new Promise(setImmediate);
  x.mock.timers.tick(3500);
  assert.equal((await asked).reply, 'Lượt nhanh');
  assert.equal(calls[1].init.signal.aborted, true);
  assert.equal(calls[2].init.signal.aborted, false);
});

test('số điện thoại, số tài khoản người dùng lỡ gõ không tới AI, kể cả bản web cũ không tự che; giá tiền giữ nguyên', async () => {
  reset();
  await ask([
    { role: 'user', content: 'so minh la sau sau nam nam mot hai khong ba' },
    { role: 'assistant', content: 'Dạ, quán Phở Việt gọi 6655 1203 nha.' },
    { role: 'user', content: 'chuyen khoan 0451 000 234 567 hay goi sáu mươi sáu năm mươi lăm mười hai không ba, phong 2800 coc 5.000.000' },
  ]);
  const sent = JSON.parse(calls[1].init.body).messages.slice(1).map((m) => m.content);
  assert.deepEqual(sent, ['so minh la [số]', 'Dạ, quán Phở Việt gọi [số] nha.', 'chuyen khoan [số] hay goi [số], phong 2800 coc 5.000.000']);
});
