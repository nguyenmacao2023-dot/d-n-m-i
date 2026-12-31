// Bot hỗ trợ trong hàm bao-chu: chạy thẳng tệp thật với mạng giả. Không gọi Telegram, AI hay database thật.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const TOKEN = '123456789:AAbbCCddEEffGGhhIIjjKKllMMnnOOppQQr';
const env = { SUPABASE_URL: 'http://db', SUPABASE_SERVICE_ROLE_KEY: 'may-chu', DEEPSEEK_API_KEY: 'khoa-ai', TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_CHAT_ID: '5550001', SITE_URL: 'https://cho.example/', BELL_QUIET: 'off', AI_RETRY_MS: '0', BOT_MAX: '4' };
const handlers = [];
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handlers.push(h); } };
registerHooks({ load: (url, context, next) => (/\/functions\/bao-chu\/index\.ts(\?|$)/.test(url) ? { ...next(url, context), format: 'module-typescript' } : next(url, context)) });
const logs = [];
for (const k of ['error', 'info', 'warn', 'log']) console[k] = (...a) => logs.push(a.join(' '));

let calls, job, talk, said, model;
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  const name = u.includes('/rpc/') ? u.split('/').pop() : u.includes('api.telegram.org') ? 'telegram' : 'ai';
  calls.push({ name, url: u, body: JSON.parse(init.body) });
  if (name === 'bell_job') return Response.json(job);
  if (name === 'bot_job') return typeof talk === 'number' ? Response.json({}, { status: talk }) : Response.json(talk);
  if (name === 'bot_say') return Response.json(said);
  if (name === 'telegram') return Response.json({ ok: true });
  return model(calls.at(-1).body);
};
const { contactOf, summary, badLink, planOf } = await import('../supabase/functions/bao-chu/index.ts?bot');
const handler = handlers[0];

const KEY = 'a'.repeat(64), ID = '11111111-2222-4333-8444-555555555555', REF = '99999999-8888-4777-8666-555555555555';
const ai = (out) => Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(out) } }] });
// AI giả: lời gọi dịch (hệ thống bắt đầu bằng "Bạn dịch") trả bản dịch, lời gọi bot trả câu của bot.
let botOut;
const reset = () => {
  calls = []; logs.length = 0;
  job = { state: 'ring', ref: REF, text: 'Halo, saya cari kerja', name: 'Sari', kind: 'text' };
  talk = { state: 'talk', ref: REF, turns: 0, told: false, name: 'Thành viên 12', lines: [{ who: 'k', text: 'Halo, saya cari kerja' }] };
  said = { state: 'said', first: false };
  botOut = { reply: 'Halo! Saya asisten otomatis Chợ Việt Macao. Kamu cari kerja apa?', lang: 'id', name: '', need: 'Tìm việc' };
  model = (body) => (body.messages[0].content.startsWith('Bạn dịch') ? ai({ text: 'Chào, tôi tìm việc', from: 'id' }) : ai(botOut));
};
const post = () => {
  const raw = JSON.stringify({ id: ID });
  return handler(new Request('http://fn/bao-chu', { method: 'POST', headers: { 'x-bell-key': KEY, 'content-length': String(raw.length) }, body: raw }));
};
const of = (name) => calls.filter((c) => c.name === name);
const botAsk = () => of('ai').find((c) => !c.body.messages[0].content.startsWith('Bạn dịch'));

test('tin đầu của khách: chuông rung, bot trả lời thay quản trị viên, chưa có số thì chưa gửi tóm tắt', async () => {
  reset();
  const res = await post();
  assert.deepEqual([res.status, await res.json()], [200, { state: 'sent', sent: 1, silent: false, bot: 'said' }]);
  assert.deepEqual(calls.map((c) => c.name).sort(), ['ai', 'ai', 'bell_job', 'bot_job', 'bot_say', 'telegram']);
  assert.deepEqual(calls.slice(0, 2).map((c) => c.name), ['bell_job', 'bot_job']);
  assert.deepEqual(of('bot_job')[0].body, { p_key: KEY, p_id: ID, p_max: 4 });
  assert.deepEqual(of('bot_say')[0].body, { p_key: KEY, p_id: ID, p_body: botOut.reply, p_told: false });
  const asked = botAsk().body;
  assert.match(asked.messages[0].content, /trợ lý TỰ ĐỘNG/);
  assert.match(asked.messages[0].content, /https:\/\/cho\.example\/#\/danh-muc\/viec-lam/);
  assert.ok(!asked.messages[0].content.includes('{SITE}'));
  assert.match(asked.messages[1].content, /^Lượt này: Mở đầu bằng một câu: bạn là trợ lý tự động[^\n]*\n\nKhách: Halo, saya cari kerja\n\n\(Reply in the language[^\n]*\)$/);
});

test('khách cho số: số không tới AI, bot_say báo có số, chủ chợ nhận tóm tắt rung chuông', async () => {
  reset();
  job.text = 'Sari, +853 6612 3456';
  talk = { ...talk, turns: 2, lines: [{ who: 'k', text: 'Halo' }, { who: 'b', text: 'Boleh minta nomor WhatsApp?' }, { who: 'k', text: 'Sari, +853 6612 3456' }] };
  said = { state: 'said', first: true };
  botOut = { reply: 'Terima kasih Sari! Staf akan menghubungi kamu.', lang: 'id', name: 'Sari', need: 'Tìm việc nhà hàng' };
  const res = await post();
  assert.equal((await res.json()).bot, 'told');
  const all = JSON.stringify(of('ai').map((c) => c.body));
  assert.ok(!/6612|3456/.test(all), 'số điện thoại không được tới AI');
  assert.match(botAsk().body.messages[1].content, /Khách: Sari, \[số\]\n\n\(Reply in/);
  assert.equal(of('bot_say')[0].body.p_told, true);
  const sum = of('telegram').find((c) => c.body.text.includes('Khách mới')), bell = of('telegram').find((c) => c !== sum);
  assert.equal(bell.body.disable_notification, true); // bot đang tiếp: tin lẻ im
  assert.equal(sum.body.disable_notification, false);
  assert.equal(sum.body.text, '🔔 <b>Khách mới cần hỗ trợ</b> · tiếng Indonesia\nTên: <b>Sari</b> (trong app: Thành viên 12)\nLiên lạc: <b>+853 6612 3456</b>\nCần: Tìm việc nhà hàng');
  assert.equal(sum.body.reply_markup.inline_keyboard[0][0].url, `https://cho.example/#/tro-chuyen/${REF}`);
});

test('đã báo số rồi thì không tìm số, không gửi tóm tắt nữa', async () => {
  reset();
  talk = { ...talk, turns: 3, told: true, lines: [{ who: 'k', text: 'nomor saya 66123456' }] };
  await post();
  assert.equal(of('bot_say')[0].body.p_told, false);
  assert.equal(of('telegram').length, 1);
});

for (const state of ['off', 'old', 'human', 'full', 'limit']) {
  test(`bot_job trả "${state}": bot im, chuông vẫn reo như thường`, async () => {
    reset(); talk = { state };
    const res = await post();
    assert.deepEqual(await res.json(), { state: 'sent', sent: 1, silent: false, bot: state });
    assert.equal(of('bot_say').length, 0);
    assert.equal(of('ai').length, 1); // chỉ lượt dịch
  });
}

test('chưa chạy tệp database của bot (404): chuông vẫn reo, không gọi AI cho bot', async () => {
  reset(); talk = 404;
  const res = await post();
  assert.deepEqual([res.status, await res.json()], [200, { state: 'sent', sent: 1, silent: false }]);
  assert.ok(logs.includes('bao-chu bot_job 404'));
});

test('chuông không reo (tin liền sau) nhưng bot vẫn đáp tin mới nhất', async () => {
  reset(); job = { state: 'quiet' };
  const res = await post();
  assert.deepEqual(await res.json(), { state: 'quiet', sent: 0, bot: 'said' });
  assert.equal(of('telegram').length, 0);
});

test('AI tự viết ra số điện thoại, dẫn sang trang lạ, trả rỗng hoặc hỏng: bot im', async () => {
  for (const reply of ['Hubungi 66123456 ya', 'Lihat https://la.example/x', 'Xem https://cho.example.evil.com/', '', 'a'.repeat(1001)]) {
    reset(); botOut.reply = reply;
    assert.equal((await (await post()).json()).bot, 'mute', reply.slice(0, 30));
    assert.equal(of('bot_say').length, 0);
  }
  reset(); model = (body) => (body.messages[0].content.startsWith('Bạn dịch') ? ai({ text: 'x', from: 'id' }) : Response.json({}, { status: 500 }));
  assert.equal((await (await post()).json()).bot, 'mute');
  assert.ok(logs.includes('bao-chu bot ai 500'));
});

test('câu của bot được phép dẫn về trang của mình; chữ [số] bị gỡ khỏi câu trả lời', async () => {
  reset(); botOut.reply = 'Lihat https://cho.example/#/danh-muc/viec-lam ya. Nomor [số] sudah diterima.';
  await post();
  assert.equal(of('bot_say')[0].body.p_body, 'Lihat https://cho.example/#/danh-muc/viec-lam ya. Nomor sudah diterima.');
  assert.equal(badLink('xem https://cho.example/ nhé'), false);
  assert.equal(badLink('xem http://cho.example/ nhé'), true);
});

test('bot_say báo đã có tin mới hơn: không gửi tóm tắt', async () => {
  reset(); talk.lines = [{ who: 'k', text: '66123456' }]; said = { state: 'old' };
  assert.equal((await (await post()).json()).bot, 'old');
  assert.equal(of('telegram').length, 1);
});

test('contactOf: lấy số ở tin mới nhất của khách, bỏ qua lời bot; không có thì rỗng', () => {
  assert.equal(contactOf([{ who: 'k', text: 'wa 0812 3456 789' }, { who: 'b', text: 'gọi 66000000' }, { who: 'k', text: 'ok' }]), '0812 3456 789');
  assert.equal(contactOf([{ who: 'k', text: 'tôi 25 tuổi, cần 2 phòng' }]), '');
  assert.equal(contactOf([{ who: 'k', text: 'id line 12345678901234567890' }]), '12345678901234567890');
});

test('summary: chống chèn thẻ HTML, thiếu tên thì dùng tên trong app', () => {
  const text = summary({ name: '<b>x</b>' }, { lang: 'tl', name: '', need: 'thuê <phòng>' }, '+63 912 345 6789');
  assert.equal(text, '🔔 <b>Khách mới cần hỗ trợ</b> · tiếng Philippines\nTên: <b>&lt;b&gt;x&lt;/b&gt;</b>\nLiên lạc: <b>+63 912 345 6789</b>\nCần: thuê &lt;phòng&gt;');
});

test('nhật ký không có lời khách, câu của bot, số liên lạc hay mã bot', async () => {
  reset(); talk.lines = [{ who: 'k', text: 'Sari 66123456' }]; said = { state: 'said', first: true };
  await post();
  const all = logs.join('\n');
  for (const secret of ['Sari', '66123456', 'asisten', TOKEN, 'khoa-ai']) assert.ok(!all.includes(secret), secret);
});

test('việc xin số do máy chủ quyết: chỉ xin ở lượt hai, không xin lại, có số thì cảm ơn', () => {
  const k = (text) => [{ who: 'k', text }];
  assert.match(planOf({ turns: 0 }, k('halo')), /Không xin số liên lạc/);
  assert.match(planOf({ turns: 1 }, k('cari kerja')), /xin tên và số WhatsApp/);
  assert.match(planOf({ turns: 1, told: true }, k('cari kerja')), /KHÔNG xin/);
  assert.match(planOf({ turns: 2 }, k('có xe bus nào đi không')), /KHÔNG xin/);
  assert.match(planOf({ turns: 3 }, k('ok')), /lượt cuối/);
  assert.match(planOf({ turns: 2 }, k('Sari 66123456')), /^khách vừa cho số.*Không đưa đường dẫn/);
  assert.match(planOf({ turns: 0 }, k('Putri +62 812 3456 7890 cari kerja')), /^Mở đầu bằng một câu: bạn là trợ lý tự động.*khách vừa cho số.*đưa đường dẫn hợp/);
});

test('AI báo quá tải (429) một lần: thử lại và bot vẫn trả lời', async () => {
  reset();
  let n = 0;
  model = (body) => (body.messages[0].content.startsWith('Bạn dịch') ? ai({ text: 'x', from: 'id' }) : n++ ? ai(botOut) : Response.json({}, { status: 429 }));
  assert.equal((await (await post()).json()).bot, 'said');
  assert.equal(of('ai').length, 3);
});

test('khách cho WeChat thay vì số: báo cho chủ chợ; tài khoản AI bịa ra hoặc là dãy số thì bỏ', async () => {
  reset(); talk = { ...talk, turns: 2, lines: [{ who: 'k', text: '我叫小李，微信 lixiao88' }] }; said = { state: 'said', first: true };
  botOut = { reply: '谢谢小李！工作人员会联系你。', lang: 'zh', name: '小李', handle: 'lixiao88', need: 'Tìm việc' };
  assert.equal((await (await post()).json()).bot, 'told');
  assert.equal(of('bot_say')[0].body.p_told, true);
  assert.match(of('telegram').find((c) => c.body.text.includes('Khách mới')).body.text, /Liên lạc: <b>lixiao88<\/b>/);
  for (const handle of ['khong-co-trong-loi', '12345678901']) {
    reset(); talk = { ...talk, turns: 2, lines: [{ who: 'k', text: 'tôi tên Lý' }] }; botOut = { ...botOut, handle };
    await post();
    assert.equal(of('bot_say')[0].body.p_told, false, handle);
  }
});
