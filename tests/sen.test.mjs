// Hàm sen (máy chủ) gọi DeepSeek: chạy thẳng tệp thật với mạng giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const env = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', DEEPSEEK_API_KEY: 'khoa' };
let handler;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
registerHooks({ load: (url, context, next) => (/\/functions\/sen\/index\.ts(\?|$)/.test(url) ? { ...next(url, context), format: 'module-typescript' } : next(url, context)) });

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

const ask = async (messages = [{ role: 'user', content: 'xem xe buyt' }], more = {}) => {
  calls = [];
  const res = await handler(new Request('http://sen', { method: 'POST', headers: { authorization: 'Bearer nguoi-dung' }, body: JSON.stringify({ messages, lang: 'vi', ...more }) }));
  return { status: res.status, ...(await res.json()) };
};
const reset = () => { allowed = () => new Response(null, { status: 204 }); model = says('{"reply":"Bấm Đời sống","topic":"bus"}'); };

test('hỏi được: kiểm lượt trước, rồi gọi DeepSeek với khóa máy chủ', async () => {
  reset();
  assert.deepEqual(await ask(), { status: 200, reply: 'Bấm Đời sống', topic: 'bus', look: '', offer: '', use: [] });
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
  assert.ok(!system.includes('x'.repeat(900)));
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
  assert.deepEqual(rows.at(-1).done, { reply, topic: 'bus', look: 'thời tiết', offer: '', use: [] });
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
  assert.deepEqual(calls.slice(1).map((c) => JSON.parse(c.init.body).model), ['glm-5.4', 'deepseek-v4.1-flash-1214']);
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

const sent = () => JSON.parse(calls.at(-1).init.body);
test('tài liệu ứng dụng tìm được: đưa cho AI, cắt ngắn, và bớt bay bổng', async () => {
  reset();
  await ask(undefined, { docs: `[1] Lương tối thiểu\n7.280 MOP ${'y'.repeat(9000)}` });
  assert.match(sent().messages[0].content, /\nTÀI LIỆU:?\n\[1\] Lương tối thiểu\n7\.280 MOP y{3000,}/);
  assert.ok(!sent().messages[0].content.includes('y'.repeat(4000)));
  const careful = sent().temperature;
  await ask();
  assert.ok(!/\nTÀI LIỆU:?\n\[1\]/.test(sent().messages[0].content));
  assert.ok(careful < sent().temperature, 'Trả lời theo tài liệu thì phải chắc chữ hơn tán gẫu');
  for (const docs of [5, { a: 1 }, '  ']) { await ask(undefined, { docs }); assert.ok(!sent().messages[0].content.includes('[object')); }
});

test('AI báo đã dựa vào mục nào: chỉ nhận số mục có thật, không trùng, tối đa ba', async () => {
  reset();
  const docs = '[1] a\nx\n[2] b\nx\n[3] c\nx\n[4] d\nx';
  for (const [use, want] of [[[2, 1], [2, 1]], [[2, 2, 9, 0, -1, '1', 1.5, null], [2]], [[1, 2, 3, 4], [1, 2, 3]], ['1', []], [undefined, []]]) {
    model = says(JSON.stringify({ reply: 'ok', use }));
    assert.deepEqual((await ask(undefined, { docs })).use, want, JSON.stringify(use));
  }
  model = says('{"reply":"ok","use":[1]}');
  assert.deepEqual((await ask()).use, [], 'Không gửi tài liệu thì không có mục nào');
});

test('AI trả lời theo tài liệu mà quên ghi mục: so chữ để biết đã dựa vào mục nào', async () => {
  reset();
  const docs = '[1] Lương tối thiểu 7.280 MOP mỗi tháng từ 1/1/2026 (luật và quy định Macao, kiểm tra ngày 23/12/2026)\nLuật 14/2025 nâng lương tối thiểu lên 7.280 MOP mỗi tháng, 280 MOP mỗi ngày. Thấy thấp hơn thì hỏi DSAL: 2871 7810.\n[2] Khám bệnh thường ở trạm y tế công (thủ tục ở Macao, kiểm tra ngày 24/12/2026)\nNgười có nhu cầu khám bệnh cơ bản. Đăng ký tại quầy, hoặc lấy số qua ứng dụng.';
  for (const [reply, want] of [
    ['Từ 1/1/2026 lương tối thiểu là 7.280 MOP mỗi tháng, tính ra 280 MOP mỗi ngày nha.', [1]],
    ['Bạn đăng ký tại quầy, hoặc lấy số qua ứng dụng cũng được.', [2]],
    ['Sen chưa có thông tin chắc về chuyện này nha bạn.', []],
    ['Kho cá thì ướp nước màu trước, để lửa riu riu.', []],
  ]) {
    model = says(JSON.stringify({ reply, use: [] }));
    assert.deepEqual((await ask(undefined, { docs })).use, want, reply);
  }
});

test('luật, giấy tờ, sức khỏe: lời dặn cấm suy ra điều tài liệu không nói, cấm mở đầu bằng câu đùa', async () => {
  reset(); model = says('{"reply":"ok"}');
  await ask();
  const said = sent().messages[0].content;
  assert.match(said, /không tự suy ra/);
  assert.match(said, /vào thẳng câu trả lời/);
});

test('gói đang mua không có model đứng đầu: model kế trả lời, lần sau khỏi thử lại; ô SEN_MODEL cũ không còn chen lên đầu', async () => {
  reset();
  const usual = handler;
  env.SEN_MODEL = 'gpt-la';
  await import('../supabase/functions/sen/index.ts?rieng');
  model = () => { const { model: name } = sent(); return name === 'glm-5.4' ? Response.json({ error: { code: 'model_not_in_pack' } }, { status: 403 }) : says(`{"reply":"${name}"}`)(); };
  assert.equal((await ask()).reply, 'deepseek-v4.1-flash-1214');
  assert.deepEqual(calls.slice(1).map((c) => JSON.parse(c.init.body).model), ['glm-5.4', 'deepseek-v4.1-flash-1214']);
  await ask();
  assert.deepEqual(calls.slice(1).map((c) => JSON.parse(c.init.body).model), ['deepseek-v4.1-flash-1214']);
  delete env.SEN_MODEL;
  handler = usual;
});

test('nơi bán báo đang quá nhiều lượt: chờ chút rồi gọi lại', async () => {
  reset();
  let n = 0;
  model = () => (n++ < 2 ? Response.json({ error: { code: 'too_many_concurrent' } }, { status: 429 }) : says('{"reply":"Được rồi"}')());
  assert.equal((await ask()).reply, 'Được rồi');
});

test('mục lục cách dùng gửi cho mọi thứ tiếng; người hỏi tiếng khác thì dặn trả lời đúng tiếng đó, câu tra vẫn tiếng Việt', async () => {
  reset();
  await ask();
  const system = () => JSON.parse(calls[1].init.body).messages[0].content;
  assert.match(system(), /\nsua-tin: Sửa tin đã đăng/);
  assert.match(system(), /look ghi "cách: mã"/);
  // Mã trong lời dặn mẫu phải là mã có thật.
  const codes = new Set([...system().matchAll(/^([a-z-]+): \S/gm)].map((m) => m[1]));
  for (const [, code] of system().matchAll(/look"?:? "cách: ([a-z-]+)"/g)) assert.ok(codes.has(code), code);
  assert.doesNotMatch(system(), /NGƯỜI HỎI KHÔNG DÙNG TIẾNG VIỆT/);
  await ask(undefined, { lang: 'en' });
  assert.match(system(), /\nsua-tin: /);
  assert.match(system(), /NGƯỜI HỎI KHÔNG DÙNG TIẾNG VIỆT[^]*look và offer LUÔN viết bằng tiếng Việt/);
  assert.match(system(), /Trả lời bằng English, trừ khi/);
  // Ứng dụng tiếng Việt mà người hỏi gõ tiếng Tagalog, Indonesia, Trung: theo tiếng họ gõ.
  for (const [tongue, name] of [['tl', /Trả lời bằng tiếng Tagalog \(Filipino\)/], ['id', /Trả lời bằng Bahasa Indonesia/], ['zh', /Trả lời bằng tiếng Trung/], ['en', /Trả lời bằng tiếng Anh/]]) {
    await ask(undefined, { tongue });
    assert.match(system(), name, tongue);
    assert.match(system(), /NGƯỜI HỎI KHÔNG DÙNG TIẾNG VIỆT/, tongue);
  }
  // Sổ lãnh sự của ba cộng đồng bạn luôn được gửi.
  await ask(undefined, { tongue: 'tl' });
  assert.match(system(), /SỔ LÃNH SỰ\nngười Philippines: [^\n]*2875 7111[^\n]*6687 2509[^\n]*\nngười Indonesia: [^\n]*\+852 3651 0200/);
  await ask();
  assert.match(system(), /SỔ LÃNH SỰ\nngười Philippines: /); // ứng dụng không đoán ra tiếng thì AI vẫn có sổ
  // AI tự báo tiếng của người hỏi; chỉ nhận mã có trong danh sách.
  model = says(JSON.stringify({ reply: 'Halo!', topic: '', look: '', offer: '', use: [], lang: 'id' }));
  assert.equal((await ask()).lang, 'id');
  assert.match(system(), /Câu cuối của người hỏi không phải tiếng Việt/);
  model = says(JSON.stringify({ reply: 'Chào!', topic: '', look: '', offer: '', use: [], lang: 'vi' }));
  assert.equal((await ask()).lang, undefined);
  // Lượt kể lại: lời dặn riêng, ngắn, không kèm mục lục.
  await ask(undefined, { tongue: 'id', docs: 'LƯỢT KỂ LẠI. KẾT QUẢ TRA TRONG ỨNG DỤNG: …\n[1] Kết quả tra\nDạ, giờ chưa có tin nào đang mở ạ.' });
  assert.match(system(), /kể lại ĐỦ nội dung mục \[1\] bằng Bahasa Indonesia[^]*giờ chưa có tin nào đang mở/);
  assert.doesNotMatch(system(), /\nsua-tin: /);
  assert.ok(system().length < 2500);
  await ask(undefined, { tongue: 'xx' });
  assert.doesNotMatch(system(), /NGƯỜI HỎI KHÔNG DÙNG TIẾNG VIỆT/);
});

/* ----- GPT giữ chỗ cuối, bằng khóa riêng ----- */
async function withGpt(run) {
  reset();
  const usual = handler;
  env.SEN_GPT_KEY = 'khoa-gpt';
  await import(`../supabase/functions/sen/index.ts?gpt${Math.random()}`);
  try { await run(); } finally { delete env.SEN_GPT_KEY; handler = usual; }
}
const used = () => calls.slice(1).map((c) => [JSON.parse(c.init.body).model, c.init.headers.authorization]);
const SHARED = [['glm-5.4', 'Bearer khoa'], ['deepseek-v4.1-flash-1214', 'Bearer khoa']], GPT = ['gpt-6.1-sol', 'Bearer khoa-gpt'];
const byModel = (gpt, others) => () => (JSON.parse(calls.at(-1).init.body).model.startsWith('gpt-') ? gpt : others)();

test('có khóa GPT: GLM vẫn trả lời trước, không đụng tới gói GPT', () => withGpt(async () => {
  assert.equal((await ask()).reply, 'Bấm Đời sống');
  assert.deepEqual(used(), SHARED.slice(0, 1));
}));

test('khóa chung hết tiền: GPT trả lời bằng khóa riêng, không gửi tham số GPT không nhận', () => withGpt(async () => {
  model = byModel(says('{"reply":"GPT đây"}'), () => new Response('{}', { status: 402 }));
  assert.equal((await ask()).reply, 'GPT đây');
  assert.deepEqual(used(), [...SHARED, GPT]);
  const body = JSON.parse(calls.at(-1).init.body);
  for (const k of ['max_tokens', 'temperature', 'thinking']) assert.ok(!(k in body), k);
  assert.equal(body.reasoning_effort, 'none');
  assert.equal(body.stream, true);
}));

test('gói GPT hết tiền, hết hạn: câu sau khỏi hỏi GPT nữa', async () => {
  for (const status of [401, 402, 403]) await withGpt(async () => {
    model = byModel(() => Response.json({ error: { code: 'pack_empty' } }, { status }), () => new Response('{}', { status: 500 }));
    assert.equal((await ask()).code, 'ai_failed');
    assert.deepEqual(used(), [...SHARED, GPT]);
    await ask();
    assert.deepEqual(used(), SHARED);
  });
});

test('AI chép luôn dấu ngoặc vuông của mẫu câu tra: bỏ đi', async () => {
  reset(); model = says('{"reply":"ok","look":"việc làm [bưng bê]","offer":"phòng trọ ở [Taipa] dưới [3000]"}');
  const got = await ask();
  assert.equal(got.look, 'việc làm bưng bê');
  assert.equal(got.offer, 'phòng trọ ở Taipa dưới 3000');
});

/* ----- trả lời lâu, câu nói bị nghe sai (30/12/2026: 3 trong 6 câu mất 8 giây vì đợi GPT đủ 5 giây) ----- */
console.info = () => {}; // máy chủ ghi tên model và số mili giây
const never = () => new Response(new ReadableStream({ start() {} })); // nhận câu hỏi rồi im
const timed = async (run) => { const began = performance.now(); return { got: await run(), ms: performance.now() - began }; };

test('GLM im: chưa tới 3 giây là gọi thêm DeepSeek; câu sau, GLM vừa chậm nên gọi DeepSeek gần như ngay', () => withGpt(async () => {
  const byGlm = (glm, others) => () => (sent().model === 'glm-5.4' ? glm : others)();
  model = byGlm(never, says('{"reply":"DeepSeek trả lời"}'));
  const first = await timed(() => ask());
  assert.equal(first.got.reply, 'DeepSeek trả lời');
  assert.ok(first.ms > 2600 && first.ms < 3000, `lần đầu ${Math.round(first.ms)} ms`);
  const second = await timed(() => ask());
  assert.equal(second.got.reply, 'DeepSeek trả lời');
  assert.ok(second.ms < 1400, `lần sau ${Math.round(second.ms)} ms`);
  // GLM khỏe lại mà vẫn về trước: thôi coi là chậm, câu sau khỏi gọi thừa DeepSeek.
  const slow = (text, wait) => () => new Response(new ReadableStream({ async start(c) { await new Promise((r) => setTimeout(r, wait)); c.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\ndata: [DONE]\n\n`)); c.close(); } }));
  model = byGlm(slow('{"reply":"GLM đây"}', 1000), slow('{"reply":"DeepSeek trả lời"}', 3000));
  assert.equal((await ask()).reply, 'GLM đây');
  assert.equal(used().length, 2);
  assert.equal((await ask()).reply, 'GLM đây');
  assert.equal(used().length, 1);
  model = byGlm(says('{"reply":"GLM đây"}'), never);
  assert.equal((await ask()).reply, 'GLM đây');
  assert.equal(used().length, 1);
}));

test('câu nói: dặn AI đoán theo âm, kèm các cách nghe khác, hỏi lại khi không đoán ra; câu gõ tay thì không dặn', async () => {
  reset();
  const system = () => JSON.parse(calls[1].init.body).messages[0].content;
  await ask(undefined, { spoken: ['đi tay ba "xe" nào', 7, 'x'.repeat(900)] });
  assert.match(system(), /máy chép lại từ giọng nói/);
  assert.match(system(), /đi tay ba xe nào/);
  for (const place of ['Khu Cam Lùng (ZAPE)', 'Fan Chi Kei (Fai Chi Kei)', 'Hắc Sao Bản', 'Quan Áp', 'Nhà thờ Đổ']) assert.ok(system().includes(place), `AI phải biết tên bà con hay gọi: ${place}`);
  assert.match(system(), /đừng gán bừa/);
  assert.match(system(), /đoán được là hỏi gì, thì CẤM hỏi lại/, 'câu rõ mà hỏi lại "Ý bạn là…" thì còn bực hơn (thử thật 30/12/2026)');
  assert.ok(!system().includes('x'.repeat(201)), 'cách nghe dài phải cắt bớt');
  await ask(undefined, { spoken: [] });
  assert.match(system(), /máy chép lại từ giọng nói/);
  assert.doesNotMatch(system(), /Máy còn nghe thành/);
  await ask();
  assert.doesNotMatch(system(), /máy chép lại từ giọng nói/);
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
