// Hàm sen-messenger (Sen trả lời Messenger của trang Facebook): chạy thẳng tệp thật với mạng giả. Không gọi Facebook, AI hay database thật.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { registerHooks } from 'node:module';

const env = { SUPABASE_URL: 'http://db', SUPABASE_SERVICE_ROLE_KEY: 'may-chu', DEEPSEEK_API_KEY: 'khoa', MESSENGER_VERIFY_TOKEN: 'ma-xac-minh', MESSENGER_APP_SECRET: 'bi-mat-app', MESSENGER_PAGE_TOKEN: 'ma-trang', SITE_URL: 'https://cho.example/' };
let handler;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
registerHooks({ load: (url, context, next) => (/\/functions\/sen-messenger\/index\.ts(\?|$)/.test(url) ? { ...next(url, context), format: 'module-typescript' } : next(url, context)) });
let jobs = [];
globalThis.EdgeRuntime = { waitUntil: (p) => jobs.push(p) };
const logs = [];
for (const k of ['error', 'info', 'warn', 'log']) console[k] = (...a) => logs.push(a.join(' '));

let calls, take, model, graph;
const says = (content) => () => new Response([...(content.match(/[^]{1,9}/g) ?? []).map((c) => `data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}\n\n`), 'data: [DONE]\n\n'].join(''));
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  const name = u.includes('/rpc/') ? u.split('/').pop() : u.includes('graph.facebook.com') ? 'graph' : 'ai';
  calls.push({ name, url: u, headers: init.headers, body: JSON.parse(init.body) });
  if (name === 'messenger_take') return typeof take === 'number' ? Response.json({}, { status: take }) : Response.json(await take);
  if (name === 'messenger_keep') return new Response(null, { status: 204 });
  return name === 'graph' ? graph() : model();
};
const mod = await import('../supabase/functions/sen-messenger/index.ts');
const { langOf, wantOf, fit, MAX } = mod;

const PSID = '24680135791113', PAGE = '1029384756';
const reset = () => { calls = []; jobs = []; logs.length = 0; take = { state: 'ok', first: false, tell: false, lang: null, turns: [] }; model = says('{"reply":"Dạ có nha","topic":"","look":"","offer":"","use":[]}'); graph = () => Response.json({ recipient_id: PSID, message_id: 'm_ra' }); };
const sign = (raw, secret = env.MESSENGER_APP_SECRET) => `sha256=${createHmac('sha256', secret).update(raw).digest('hex')}`;
const event = (message, more = {}) => ({ sender: { id: PSID }, recipient: { id: PAGE }, timestamp: Date.now(), message: { mid: 'm_1', ...message }, ...more });
const hook = (...messaging) => ({ object: 'page', entry: [{ id: PAGE, time: Date.now(), messaging }] });
/** Gửi một webhook như Meta, chờ phần chạy nền xong. */
async function post(body, headers) {
  const raw = typeof body === 'string' ? body : JSON.stringify(body);
  const res = await handler(new Request('http://fn/sen-messenger', { method: 'POST', headers: headers ?? { 'x-hub-signature-256': sign(raw) }, body: raw }));
  await Promise.all(jobs);
  return res;
}
const sent = () => calls.filter((c) => c.name === 'graph').map((c) => c.body);
const texts = () => sent().filter((b) => b.message).map((b) => b.message.text);
const of = (name) => calls.filter((c) => c.name === name);

test('GET: Meta xác minh webhook, đúng mã thì trả lại hub.challenge, sai thì 403', async () => {
  const get = (q) => handler(new Request(`http://fn/sen-messenger?${q}`));
  const ok = await get('hub.mode=subscribe&hub.verify_token=ma-xac-minh&hub.challenge=1158201444');
  assert.deepEqual([ok.status, await ok.text()], [200, '1158201444']);
  for (const q of ['hub.mode=subscribe&hub.verify_token=sai&hub.challenge=1', 'hub.mode=subscribe&hub.challenge=1', 'hub.mode=khac&hub.verify_token=ma-xac-minh&hub.challenge=1', 'hub.verify_token=ma-xac-minh&hub.challenge=1', '']) {
    const res = await get(q);
    assert.equal(res.status, 403, q);
    assert.notEqual(await res.text(), '1');
  }
  assert.equal((await handler(new Request('http://fn', { method: 'PUT' }))).status, 405);
});

test('POST: chữ ký sai, thiếu, hoặc ký bằng khóa khác thì 403 và không làm gì', async () => {
  reset();
  const raw = JSON.stringify(hook(event({ text: 'chào' })));
  for (const headers of [{}, { 'x-hub-signature-256': 'sha256=' + '0'.repeat(64) }, { 'x-hub-signature-256': sign(raw, 'khoa-khac') }, { 'x-hub-signature-256': sign(raw + ' ') }, { 'x-hub-signature-256': sign(raw).slice(7) }, { 'x-hub-signature': sign(raw) }]) {
    assert.equal((await post(raw, headers)).status, 403);
  }
  assert.equal(calls.length, 0);
  assert.equal(jobs.length, 0);
});

test('tin chữ: trả 200 ngay, hỏi database, bật "đang gõ", hỏi AI bằng bộ não của Sen rồi trả lời qua Send API', async () => {
  reset();
  take = { state: 'ok', first: false, tell: false, lang: 'vi', turns: [{ role: 'user', content: 'câu cũ' }, { role: 'assistant', content: 'đáp cũ' }] };
  const res = await post(hook(event({ text: '  có phòng trọ không, gọi 6655 1203 nha ' })));
  assert.deepEqual([res.status, await res.text()], [200, 'EVENT_RECEIVED']);
  assert.deepEqual(calls.map((c) => c.name), ['messenger_take', 'graph', 'ai', 'graph', 'messenger_keep']);
  // Database: khóa máy chủ, người gửi là mã băm chứ không phải PSID.
  const asked = of('messenger_take')[0];
  assert.equal(asked.headers.authorization, 'Bearer may-chu');
  assert.match(asked.body.p_sender, /^[0-9a-f]{64}$/);
  assert.deepEqual({ ...asked.body, p_sender: '' }, { p_sender: '', p_mid: 'm_1', p_lang: 'vi', p_want: null, p_per_day: 30, p_all_day: 1500 });
  for (const c of calls.filter((x) => x.name.startsWith('messenger_'))) assert.ok(!JSON.stringify(c.body).includes(PSID));
  // Send API: địa chỉ có phiên bản, mã trang; "đang gõ" là một yêu cầu riêng.
  assert.match(of('graph')[0].url, /^https:\/\/graph\.facebook\.com\/v\d+\.\d\/me\/messages\?access_token=ma-trang$/);
  assert.deepEqual(sent(), [{ recipient: { id: PSID }, sender_action: 'typing_on' }, { recipient: { id: PSID }, messaging_type: 'RESPONSE', message: { text: 'Dạ có nha' } }]);
  // AI: lời dặn của Sen + lời dặn Messenger + mẫu JSON; câu cũ đi kèm; số điện thoại đã che.
  const ai = of('ai')[0];
  assert.equal(ai.url, 'https://xai247.xyz/v1/chat/completions');
  assert.equal(ai.headers.authorization, 'Bearer khoa');
  const [system, ...rest] = ai.body.messages;
  assert.match(system.content, /^Bạn là Sen, trợ lý trong ứng dụng Chợ Việt Macao/);
  assert.match(system.content, /ĐANG TRẢ LỜI QUA MESSENGER/);
  assert.match(system.content, /https:\/\/cho\.example(?!\/\/)/);
  assert.match(system.content, /JSON/);
  assert.doesNotMatch(system.content, /MỤC LỤC CÁCH DÙNG/);
  assert.deepEqual(rest, [{ role: 'user', content: 'câu cũ' }, { role: 'assistant', content: 'đáp cũ' }, { role: 'user', content: 'có phòng trọ không, gọi [số] nha' }]);
  assert.deepEqual({ ...of('messenger_keep')[0].body, p_sender: '' }, { p_sender: '', p_user: 'có phòng trọ không, gọi [số] nha', p_reply: 'Dạ có nha' });
  assert.equal(of('messenger_keep')[0].body.p_sender, asked.body.p_sender);
});

test('trả 200 trước khi soạn xong câu trả lời, để Meta không gửi lại', async () => {
  reset();
  let open;
  take = new Promise((done) => { open = done; });
  const raw = JSON.stringify(hook(event({ text: 'chào' })));
  const res = await handler(new Request('http://fn', { method: 'POST', headers: { 'x-hub-signature-256': sign(raw) }, body: raw }));
  assert.equal(res.status, 200);
  assert.equal(jobs.length, 1);
  await new Promise((done) => setTimeout(done, 30));
  assert.deepEqual(calls.map((c) => c.name), ['messenger_take']); // đang chờ database, chưa gửi gì cho khách
  open({ state: 'ok', first: false, turns: [] });
  await Promise.all(jobs);
  assert.equal(texts().length, 1);
});

test('tin vọng lại (echo), báo đã nhận, đã đọc, bấm nút, tin của chính trang, tin quá cũ: bỏ qua hết', async () => {
  reset();
  const res = await post(hook(
    event({ text: 'trang vừa trả lời', is_echo: true, app_id: 1 }),
    { sender: { id: PSID }, recipient: { id: PAGE }, timestamp: Date.now(), delivery: { mids: ['m_1'], watermark: 1 } },
    { sender: { id: PSID }, recipient: { id: PAGE }, timestamp: Date.now(), read: { watermark: 1 } },
    { sender: { id: PSID }, recipient: { id: PAGE }, timestamp: Date.now(), postback: { title: 'Bắt đầu', payload: 'x' } },
    { ...event({ text: 'tự nhắn' }), sender: { id: PAGE } },
    event({ text: 'tin hôm kia' }, { timestamp: Date.now() - 25 * 3600000 }),
    event({ text: 'thiếu mã', mid: undefined }),
    { timestamp: Date.now(), message: { mid: 'm_x', text: 'không có người gửi' } },
    null,
  ));
  assert.equal(res.status, 200);
  assert.equal(calls.length, 0);
  // "standby" và các loại khác trong entry cũng không đọc.
  await post({ object: 'page', entry: [{ id: PAGE, standby: [event({ text: 'app khác đang giữ' })] }, { id: PAGE }, null] });
  assert.equal(calls.length, 0);
  assert.equal((await post({ object: 'instagram', entry: [] })).status, 404);
  assert.equal((await post('không phải JSON')).status, 404);
});

test('chống trùng theo mid: database báo đã nhận thì không gọi AI, không gửi gì; công tắc tắt hay database hỏng cũng vậy', async () => {
  for (const state of [{ state: 'dup' }, { state: 'off' }, { state: 'human' }, 500, null, { state: 'la' }]) {
    reset(); take = state;
    assert.equal((await post(hook(event({ text: 'chào' })))).status, 200);
    assert.deepEqual(calls.map((c) => c.name), ['messenger_take'], JSON.stringify(state));
  }
  // Hai sự kiện cùng mid trong một lần gọi: cả hai đều hỏi database (nơi giữ danh sách mid), lần sau bị báo trùng.
  reset(); let n = 0;
  const first = take; Object.defineProperty(globalThis, 'takeOnce', { configurable: true, get: () => (n++ ? { state: 'dup' } : first) });
  const usual = globalThis.fetch;
  globalThis.fetch = (url, init) => { if (String(url).endsWith('messenger_take')) take = globalThis.takeOnce; return usual(url, init); };
  await post(hook(event({ text: 'a' }), event({ text: 'a' })));
  globalThis.fetch = usual;
  assert.equal(of('messenger_take').length, 2);
  assert.equal(texts().length, 1);
});

test('ảnh, nhãn dán, giọng nói, tệp: một câu soạn sẵn mời mở web, đúng tiếng lần trước, không gọi AI', async () => {
  for (const [lang, said, attachments] of [['vi', /mới đọc được chữ.*https:\/\/cho\.example$/, [{ type: 'image', payload: { url: 'https://x/a.jpg' } }]], [null, /mới đọc được chữ/, [{ type: 'sticker', payload: { sticker_id: 369239263222822 } }]],
    ['en', /only read text.*https:\/\/cho\.example$/, [{ type: 'audio', payload: { url: 'https://x/a.mp4' } }]], ['zh', /只能看文字/, [{ type: 'file', payload: {} }]], ['id', /baru bisa membaca teks/, [{ type: 'video', payload: {} }]]]) {
    reset(); take = { ...take, lang };
    await post(hook(event({ attachments })));
    assert.equal(of('ai').length, 0);
    assert.equal(of('messenger_keep').length, 0);
    assert.equal(of('messenger_take')[0].body.p_lang, null);
    assert.equal(texts().length, 1);
    assert.match(texts()[0], said);
  }
});

test('tin đầu của mỗi người: Sen tự giới thiệu là máy (AI), có thể sai, kèm trang Quyền riêng tư, rồi mới trả lời', async () => {
  reset(); take = { ...take, first: true };
  await post(hook(event({ text: 'xin chào' })));
  assert.equal(texts().length, 2);
  assert.match(texts()[0], /trợ lý tự động \(AI\) của Chợ Việt Macao.*có thể sai.*gặp người.*https:\/\/cho\.example\/quyen-rieng-tu\.html#vi$/);
  assert.equal(texts()[1], 'Dạ có nha');
  for (const [text, said] of [['你好，有房间吗', /自动助理（AI）.*可能有错.*人工.*quyen-rieng-tu\.html#zh$/], ['hello, is there any room', /automated \(AI\) assistant.*can be wrong.*"human".*quyen-rieng-tu\.html#en$/], ['halo, apakah ada kamar', /asisten otomatis \(AI\).*bisa salah.*quyen-rieng-tu\.html/]]) {
    reset(); take = { ...take, first: true };
    await post(hook(event({ text })));
    assert.match(texts()[0], said);
  }
  // Tin đầu là ảnh: vẫn giới thiệu trước.
  reset(); take = { ...take, first: true };
  await post(hook(event({ attachments: [{ type: 'image' }] })));
  assert.match(texts()[0], /trợ lý tự động/); assert.match(texts()[1], /mới đọc được chữ/);
});

test('cắt câu trả lời cho vừa giới hạn của Messenger (dưới 2000 ký tự)', async () => {
  assert.ok(MAX < 2000);
  reset(); model = says(JSON.stringify({ reply: 'Câu này dài lắm nha bạn. '.repeat(300) }));
  await post(hook(event({ text: 'kể chuyện dài đi' })));
  const [text] = texts();
  assert.ok(text.length <= MAX && text.length > MAX / 2, String(text.length));
  assert.match(text, /bạn\.…$/);
  assert.ok(of('messenger_keep')[0].body.p_reply.length <= MAX);
  assert.equal(fit('ngắn'), 'ngắn');
  assert.equal(fit('a'.repeat(MAX)), 'a'.repeat(MAX));
  assert.equal(fit('a'.repeat(5000)).length, MAX);
  assert.equal(fit(`${'chữ '.repeat(600)}`).length <= MAX, true);
  assert.doesNotMatch(fit(`${'a'.repeat(MAX - 2)}😀😀`), /[\ud800-\udbff]…$/); // không cắt đôi một biểu tượng
  assert.match(fit(`${'中文句子。'.repeat(500)}`), /。…$/);
});

test('giới hạn lượt: người hết lượt hoặc cả trang hết lượt thì trả câu soạn sẵn một lần, không gọi AI', async () => {
  for (const state of ['limit', 'busy']) {
    reset(); take = { state, first: false, tell: true, lang: 'vi', turns: [] };
    await post(hook(event({ text: 'hỏi nữa nè' })));
    assert.equal(of('ai').length, 0);
    assert.deepEqual(texts().map((t) => /hết lượt.*https:\/\/cho\.example$/.test(t)), [true]);
    reset(); take = { state, first: false, tell: false, lang: 'vi', turns: [] };
    await post(hook(event({ text: 'hỏi nữa nè' })));
    assert.deepEqual(calls.map((c) => c.name), ['messenger_take']);
  }
  reset(); take = { state: 'limit', tell: true, lang: 'en' };
  await post(hook(event({ attachments: [{ type: 'image' }] })));
  assert.match(texts()[0], /used up today/);
});

test('xin gặp người: báo một lần là chủ trang sẽ trả lời, rồi Sen im; nhắn "Sen" để gọi lại', async () => {
  reset(); take = { state: 'human_start', first: false, tell: false, lang: 'vi', turns: [] };
  await post(hook(event({ text: 'Cho mình gặp người' })));
  assert.equal(of('messenger_take')[0].body.p_want, 'human');
  assert.equal(of('ai').length, 0);
  assert.equal(texts().length, 1);
  assert.match(texts()[0], /ngừng trả lời tự động trong 24 giờ.*người quản lý trang/);
  reset(); take = { state: 'human' };
  await post(hook(event({ text: 'alo có ai không' })));
  assert.equal(sent().length, 0);
  reset();
  await post(hook(event({ text: 'Sen ơi' })));
  assert.equal(of('messenger_take')[0].body.p_want, 'bot');
  for (const q of ['gặp người', 'gap nguoi', 'cho em gặp admin', 'nói chuyện với nhân viên', 'human', 'Human please', 'talk to a person', 'I want to speak with someone', '人工', '转人工', '我要找客服', 'bicara dengan admin']) assert.equal(wantOf(q), 'human', q);
  for (const q of ['Sen là người thật hả', 'are you human or a bot?', 'ở Macao gặp người Việt ở đâu vui', `gặp người ${'rất dài '.repeat(12)}`, '人工智能是什么', 'có phòng trọ không']) assert.notEqual(wantOf(q), 'human', q);
  for (const q of ['sen', 'Sen ơi!', 'goi sen', 'bot']) assert.equal(wantOf(q), 'bot', q);
  assert.equal(wantOf('sen ơi có phòng trọ không'), null);
});

test('đoán tiếng người viết: Việt (có dấu, không dấu), Trung, Anh, Indonesia; không chắc thì để trống', () => {
  for (const [q, lang] of [['Có phòng trọ không', 'vi'], ['co phong tro khong', 'vi'], ['thẻ xanh', 'vi'], ['有房间出租吗', 'zh'], ['Is there any room for rent?', 'en'], ['how much', 'en'], ['Apakah ada kamar sewa?', 'id'], ['saya cari kerja', 'id'], ['ok', null], ['123', null], ['👍', null]]) assert.equal(langOf(q), lang, q);
});

test('AI lỗi: xin lỗi một câu soạn sẵn, không giữ ngữ cảnh; Send API lỗi: không giữ ngữ cảnh', async () => {
  reset(); model = () => new Response('{}', { status: 402 });
  await post(hook(event({ text: 'chào' })));
  assert.match(texts().at(-1), /trục trặc/);
  assert.equal(of('messenger_keep').length, 0);
  reset(); model = says('{"reply":""}');
  await post(hook(event({ text: 'chào' })));
  assert.match(texts().at(-1), /trục trặc/);
  reset(); graph = () => Response.json({ error: { code: 190, message: 'Error validating access token' } }, { status: 400 });
  await post(hook(event({ text: 'chào' })));
  assert.equal(of('messenger_keep').length, 0);
  assert.ok(logs.some((l) => l === 'messenger send 400 190'));
});

test('trả lời tiếng Việt thì đổi phiên âm Quảng Đông ra cách đọc kiểu Việt như trong ứng dụng; AI lỡ ghi look thì người đọc cũng không thấy', async () => {
  reset(); model = says(JSON.stringify({ reply: 'Cảm ơn là 唔該 (m4 goi1) nha [1]', look: 'quán ăn', topic: 'bus' }));
  await post(hook(event({ text: 'cảm ơn tiếng Quảng nói sao' })));
  assert.equal(texts()[0], 'Cảm ơn là 唔該 (ừm cói) nha');
});

test('nhật ký không có nội dung tin nhắn, PSID hay mã truy cập', async () => {
  reset(); take = { ...take, first: true };
  await post(hook(event({ text: 'bí mật của tôi là hoa sen' })));
  graph = () => Response.json({ error: { code: 10 } }, { status: 403 }); model = () => new Response('{}', { status: 500 }); take = 500;
  await post(hook(event({ text: 'bí mật của tôi là hoa sen' })));
  const all = logs.join('\n');
  for (const secret of ['hoa sen', PSID, 'ma-trang', 'bi-mat-app', 'ma-xac-minh', 'may-chu', 'm_1']) assert.ok(!all.includes(secret), secret);
});

test('thiếu secret: không xác minh được, không nhận tin; thiếu mã trang thì nhận nhưng không làm gì', async () => {
  const usual = handler;
  const app = env.MESSENGER_APP_SECRET, verify = env.MESSENGER_VERIFY_TOKEN;
  delete env.MESSENGER_APP_SECRET; delete env.MESSENGER_VERIFY_TOKEN;
  await import('../supabase/functions/sen-messenger/index.ts?thieu');
  reset();
  const raw = JSON.stringify(hook(event({ text: 'chào' })));
  assert.equal((await post(raw, { 'x-hub-signature-256': sign(raw, '') })).status, 403);
  assert.equal((await handler(new Request('http://fn?hub.mode=subscribe&hub.verify_token=&hub.challenge=1'))).status, 403);
  env.MESSENGER_APP_SECRET = app; env.MESSENGER_VERIFY_TOKEN = verify;
  const token = env.MESSENGER_PAGE_TOKEN; delete env.MESSENGER_PAGE_TOKEN; env.MESSENGER_GRAPH_VERSION = 'v99.0'; env.MESSENGER_PER_DAY = '5';
  await import('../supabase/functions/sen-messenger/index.ts?thieu-ma-trang');
  assert.equal((await post(raw)).status, 200);
  assert.equal(calls.length, 0);
  env.MESSENGER_PAGE_TOKEN = token;
  await import('../supabase/functions/sen-messenger/index.ts?doi-phien-ban');
  await post(raw);
  assert.match(of('graph')[0].url, /graph\.facebook\.com\/v99\.0\/me\/messages/);
  assert.equal(of('messenger_take')[0].body.p_per_day, 5);
  delete env.MESSENGER_GRAPH_VERSION; delete env.MESSENGER_PER_DAY; handler = usual;
});
