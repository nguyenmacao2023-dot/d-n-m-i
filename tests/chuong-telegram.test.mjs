// Hàm bao-chu (chuông Telegram của chủ chợ): chạy thẳng tệp thật với mạng giả. Không gọi Telegram, AI hay database thật.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const TOKEN = '123456789:AAbbCCddEEffGGhhIIjjKKllMMnnOOppQQr';
const env = { SUPABASE_URL: 'http://db', SUPABASE_SERVICE_ROLE_KEY: 'may-chu', DEEPSEEK_API_KEY: 'khoa-ai', TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_CHAT_ID: '5550001, -100222333 , khong-phai-so', SITE_URL: 'https://cho.example/', BELL_QUIET: 'off', AI_RETRY_MS: '0', BOT_HO_TRO: 'off', BELL_ALL_DAY: '120' };
const handlers = [];
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handlers.push(h); } };
registerHooks({ load: (url, context, next) => (/\/functions\/bao-chu\/index\.ts(\?|$)/.test(url) ? { ...next(url, context), format: 'module-typescript' } : next(url, context)) });
const logs = [];
for (const k of ['error', 'info', 'warn', 'log']) console[k] = (...a) => logs.push(a.join(' '));

let calls, job, model, telegram;
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  const name = u.includes('/rpc/') ? u.split('/').pop() : u.includes('api.telegram.org') ? 'telegram' : 'ai';
  calls.push({ name, url: u, headers: init.headers, body: JSON.parse(init.body) });
  if (name === 'bell_job') return typeof job === 'number' ? Response.json({}, { status: job }) : Response.json(job);
  return name === 'telegram' ? telegram(calls.at(-1).body) : model();
};
const mod = await import('../supabase/functions/bao-chu/index.ts');
const { isViet, tiengOf, quietAt, esc, compose } = mod;
const handler = handlers[0];

const KEY = 'a'.repeat(64), ID = '11111111-2222-4333-8444-555555555555', REF = '99999999-8888-4777-8666-555555555555';
const says = (out, finish = 'stop') => () => Response.json({ choices: [{ finish_reason: finish, message: { content: typeof out === 'string' ? out : JSON.stringify(out) } }] });
const reset = () => {
  calls = []; logs.length = 0;
  job = { state: 'ring', ref: REF, text: 'Kak, cara daftar gimana ya? Harus bayar nggak?', name: 'Sari', kind: 'text' };
  model = says({ text: 'Chị ơi, đăng ký thế nào ạ? Có phải trả tiền không?', from: 'id' });
  telegram = () => Response.json({ ok: true, result: { message_id: 7 } });
};
const post = (body = { id: ID }, headers = { 'x-bell-key': KEY }, h = handler) => {
  const raw = typeof body === 'string' ? body : JSON.stringify(body);
  return h(new Request('http://fn/bao-chu', { method: 'POST', headers: { ...headers, 'content-length': String(Buffer.byteLength(raw)) }, body: raw }));
};
const of = (name) => calls.filter((c) => c.name === name);

test('tin tiếng Indonesia: hỏi database, dịch sang tiếng Việt, reo tới từng người nhận kèm nút mở đúng cuộc trò chuyện', async () => {
  reset();
  const res = await post();
  assert.deepEqual([res.status, await res.json()], [200, { state: 'sent', sent: 2, silent: false }]);
  assert.deepEqual(calls.map((c) => c.name), ['bell_job', 'ai', 'telegram', 'telegram']);
  const asked = of('bell_job')[0];
  assert.equal(asked.url, 'http://db/rest/v1/rpc/bell_job');
  assert.deepEqual(asked.body, { p_key: KEY, p_id: ID, p_all_day: 120 });
  assert.equal(asked.headers.Authorization, 'Bearer may-chu');
  const [one, two] = of('telegram');
  assert.equal(one.url, `https://api.telegram.org/bot${TOKEN}/sendMessage`);
  assert.deepEqual([one.body.chat_id, two.body.chat_id], ['5550001', '-100222333']); // "khong-phai-so" bị bỏ
  assert.equal(one.body.text, '🔔 <b>Sari</b> nhắn bạn · tiếng Indonesia\nChị ơi, đăng ký thế nào ạ? Có phải trả tiền không?\n\n<i>Gốc:</i> Kak, cara daftar gimana ya? Harus bayar nggak?');
  assert.equal(one.body.parse_mode, 'HTML');
  assert.equal(one.body.disable_notification, false);
  assert.deepEqual(one.body.reply_markup, { inline_keyboard: [[{ text: 'Vào trả lời', url: `https://cho.example/#/tro-chuyen/${REF}` }]] });
  assert.deepEqual(one.body.link_preview_options, { is_disabled: true });
});

test('tin tiếng Việt: không gọi AI, không có dòng "Gốc"', async () => {
  reset();
  job.text = 'Cho em hỏi phòng còn không ạ'; job.name = 'Bình';
  await post();
  assert.deepEqual(calls.map((c) => c.name), ['bell_job', 'telegram', 'telegram']);
  assert.equal(of('telegram')[0].body.text, '🔔 <b>Bình</b> nhắn bạn\nCho em hỏi phòng còn không ạ');
  reset(); job.text = 'cho hoi phong tro con khong';
  await post();
  assert.equal(of('ai').length, 0, 'tiếng Việt không dấu cũng không gọi AI');
});

test('AI hỏng, trả sai dạng, bị cắt giữa chừng, hoặc bảo là tiếng Việt: vẫn reo, chỉ có bản gốc', async () => {
  for (const bad of [() => Response.json({}, { status: 500 }), says('không phải json'), says({ from: 'id' }), says({ text: 'dở dang', from: 'id' }, 'length'), says({ text: '', from: 'vi' }), says({ text: 'Đã là tiếng Việt', from: 'vi' }), () => { throw new TypeError('mạng rớt'); }]) {
    reset(); model = bad;
    const res = await post();
    assert.equal(res.status, 200);
    assert.equal(of('telegram')[0].body.text, '🔔 <b>Sari</b> nhắn bạn\nKak, cara daftar gimana ya? Harus bayar nggak?');
  }
});

test('số điện thoại không tới AI, và về đúng chỗ trong bản dịch; AI làm rơi hay bịa số thì bỏ bản dịch', async () => {
  reset();
  job.text = 'Call me at 6655 1203 please, room 3000 MOP';
  model = says({ text: 'Gọi cho tôi số [#1] nhé, phòng 3000 MOP', from: 'en' });
  await post();
  const sent = of('ai')[0].body.messages.at(-1).content;
  assert.ok(!/6655|1203/.test(sent) && sent.includes('[#1]') && sent.includes('3000 MOP'), sent);
  assert.equal(of('ai')[0].headers.Authorization, 'Bearer khoa-ai');
  assert.equal(of('telegram')[0].body.text, '🔔 <b>Sari</b> nhắn bạn · tiếng Anh\nGọi cho tôi số 6655 1203 nhé, phòng 3000 MOP\n\n<i>Gốc:</i> Call me at 6655 1203 please, room 3000 MOP');
  for (const out of ['Gọi cho tôi nhé', 'Gọi [#1] hoặc [#1]', 'Gọi [#1] hoặc [#2]']) {
    reset(); job.text = 'Call me at 6655 1203 please'; model = says({ text: out, from: 'en' });
    await post();
    assert.equal(of('telegram')[0].body.text, '🔔 <b>Sari</b> nhắn bạn\nCall me at 6655 1203 please', out);
  }
});

test('tên và chữ của khách không chen được thẻ HTML vào tin Telegram', async () => {
  reset();
  job.name = '<b>Admin</b> & <a href="https://x.example">bấm</a>'; job.text = 'xin chào <script>alert(1)</script> & bạn';
  await post();
  const text = of('telegram')[0].body.text;
  assert.equal(text, '🔔 <b>&lt;b&gt;Admin&lt;/b&gt; &amp; &lt;a href="https://x.example"&gt;bấm&lt;/a&gt;</b> nhắn bạn\nxin chào &lt;script&gt;alert(1)&lt;/script&gt; &amp; bạn');
  assert.equal(esc('a<b>&c'), 'a&lt;b&gt;&amp;c');
});

test('ảnh, tin thoại, video, vị trí: ghi rõ loại; không có chữ thì không gọi AI', async () => {
  for (const [kind, mark] of [['image', '[Ảnh]'], ['voice', '[Tin thoại]'], ['video', '[Video]'], ['place', '[Vị trí]']]) {
    reset(); job.kind = kind; job.text = '';
    await post();
    assert.equal(of('ai').length, 0);
    assert.equal(of('telegram')[0].body.text, `🔔 <b>Sari</b> nhắn bạn\n${mark}`);
  }
  reset(); job.kind = 'image'; job.text = 'phòng đây chị'; job.name = '';
  await post();
  assert.equal(of('telegram')[0].body.text, '🔔 <b>Một thành viên</b> nhắn bạn\n[Ảnh]\nphòng đây chị');
});

test('database bảo không cần reo (đã đọc, vừa reo, hết lượt, không phải quản trị viên): không gọi AI, không gọi Telegram', async () => {
  for (const state of ['read', 'quiet', 'limit', 'other']) {
    reset(); job = { state };
    const res = await post();
    assert.deepEqual([res.status, await res.json()], [200, { state, sent: 0 }]);
    assert.deepEqual(calls.map((c) => c.name), ['bell_job']);
  }
  reset(); job = { state: 'ring', ref: 'không phải mã', text: 'a' };
  assert.equal((await (await post()).json()).sent, 0);
  assert.equal(of('telegram').length, 0);
});

test('sai khóa (database trả null) thì 403; database lỗi thì 502; đều không reo', async () => {
  reset(); job = null;
  assert.equal((await post()).status, 403);
  reset(); job = 500;
  assert.equal((await post()).status, 502);
  assert.equal(of('telegram').length, 0);
});

test('yêu cầu sai dạng bị từ chối trước khi hỏi database', async () => {
  reset();
  const many = [
    post({ id: 'khong-phai-ma' }), post({}), post('rác'), post({ id: ID }, {}), post({ id: ID }, { 'x-bell-key': 'ngan' }), post({ id: ID }, { 'x-bell-key': 'G'.repeat(64) }),
    post({ id: ID, more: 'x'.repeat(300) }),
  ];
  for (const res of await Promise.all(many)) assert.equal(res.status, 400);
  assert.equal((await handler(new Request('http://fn/bao-chu'))).status, 405);
  assert.equal(calls.length, 0);
});

test('Telegram từ chối một người thì người kia vẫn nhận; từ chối hết thì 502; rớt mạng không làm hàm sập', async () => {
  reset(); telegram = (b) => (b.chat_id === '5550001' ? Response.json({ ok: false, error_code: 403, description: 'Forbidden: bot was blocked by the user' }, { status: 403 }) : Response.json({ ok: true }));
  assert.deepEqual(await (await post()).json(), { state: 'sent', sent: 1, silent: false });
  reset(); telegram = () => Response.json({ ok: false, error_code: 401 }, { status: 401 });
  const res = await post();
  assert.deepEqual([res.status, await res.json()], [502, { state: 'failed', sent: 0, silent: false }]);
  reset(); telegram = () => { throw new TypeError('mạng rớt'); };
  assert.equal((await post()).status, 502);
});

test('nhật ký không chứa mã bot, khóa, tên hay nội dung tin', async () => {
  reset(); job.name = 'TenRiengCuaKhach'; job.text = 'NoiDungBiMat 6655 1203';
  model = () => Response.json({ error: 'NoiDungBiMat' }, { status: 500 });
  telegram = () => Response.json({ ok: false, description: `bot${TOKEN}` }, { status: 400 });
  await post();
  const all = logs.join('\n');
  assert.ok(all.includes('bao-chu ai 500') && all.includes('bao-chu telegram 400'), all);
  for (const secret of [TOKEN, 'AAbbCC', KEY, 'may-chu', 'khoa-ai', 'TenRiengCuaKhach', 'NoiDungBiMat', '6655', 'api.telegram.org']) assert.ok(!all.includes(secret), secret);
});

test('giờ không rung theo giờ Macao', () => {
  const at = (hourMacao) => new Date(Date.UTC(2026, 11, 30, (hourMacao + 16) % 24, 30));
  assert.deepEqual([21, 23, 0, 8, 9, 12, 20].map((h) => quietAt(at(h), '21-9')), [true, true, true, true, false, false, false]);
  assert.deepEqual([12, 13, 14, 15].map((h) => quietAt(at(h), '13-15')), [false, true, true, false]);
  for (const spec of ['off', '', '9', '25-3', '7-7', 'a-b']) assert.equal(quietAt(at(23), spec), false, spec);
});

test('trong giờ không rung: vẫn gửi nhưng tắt tiếng', async (t) => {
  const old = env.BELL_QUIET; env.BELL_QUIET = '21-9';
  try { await import('../supabase/functions/bao-chu/index.ts?quiet=21-9'); } finally { env.BELL_QUIET = old; }
  const quietOne = handlers.at(-1);
  for (const [utcHour, silent] of [[15, true], [0, true], [1, false], [12, false]]) { // 23 giờ, 8 giờ, 9 giờ, 20 giờ ở Macao
    t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 30, utcHour, 30) });
    reset();
    assert.deepEqual(await (await post({ id: ID }, { 'x-bell-key': KEY }, quietOne)).json(), { state: 'sent', sent: 2, silent });
    assert.equal(of('telegram')[0].body.disable_notification, silent);
    t.mock.timers.reset();
  }
});

test('đoán tiếng Việt và tên thứ tiếng', () => {
  for (const s of ['Cho em hỏi', 'phòng còn không', 'cho hoi gia bao nhieu', 'ban oi con hang ko', 'Đăng ký']) assert.equal(isViet(s), true, s);
  for (const s of ['Kak, cara daftar gimana ya?', 'Magkano po ang upa?', '請問點樣登廣告？', 'how much is the room', 'ok', '123', 'kong']) assert.equal(isViet(s), false, s);
  assert.deepEqual(['id', 'tl', 'fil', 'zh', 'zh-Hant', 'yue', 'en', 'pt', 'vi', 'xx', '', null, 7].map(tiengOf), ['tiếng Indonesia', 'tiếng Philippines', 'tiếng Philippines', 'tiếng Trung', 'tiếng Trung', 'tiếng Trung', 'tiếng Anh', 'tiếng Bồ Đào Nha', 'tiếng Việt', '', '', '', '']);
});

test('tin rất dài được cắt gọn: phần chữ người đọc thấy không vượt giới hạn 4096 ký tự của Telegram (Telegram đếm sau khi đọc thẻ)', () => {
  const html = compose({ name: 'N'.repeat(200), text: '<'.repeat(900), kind: 'image' }, '&'.repeat(5000), 'id');
  const seen = html.replace(/<\/?[bi]>/g, '').replace(/&(lt|gt|amp);/g, '.');
  assert.ok(seen.length <= 2000, String(seen.length));
  assert.equal((html.match(/…/g) ?? []).length, 3); // tên, bản dịch, bản gốc đều bị cắt
});

test('thiếu secret Telegram thì 503 và không hỏi database', async () => {
  for (const [k, v] of [['TELEGRAM_BOT_TOKEN', ''], ['TELEGRAM_BOT_TOKEN', 'khong-dung-dang'], ['TELEGRAM_CHAT_ID', ''], ['TELEGRAM_CHAT_ID', '@ten_nguoi_dung']]) {
    const old = env[k]; env[k] = v;
    try {
      await import(`../supabase/functions/bao-chu/index.ts?${k}=${encodeURIComponent(v)}`);
      reset();
      assert.equal((await post({ id: ID }, { 'x-bell-key': KEY }, handlers.at(-1))).status, 503);
      assert.equal(calls.length, 0);
    } finally { env[k] = old; }
  }
});

test('tệp hàm không dùng cú pháp TypeScript mà node không bóc được, và không in nội dung ra nhật ký', () => {
  const src = readFileSync(new URL('../supabase/functions/bao-chu/index.ts', import.meta.url), 'utf8');
  assert.ok(!/console\.\w+\([^)]*(job\.|text|html|TOKEN|vi\b)/.test(src.replace(/\/\/.*$/gm, '')));
});
