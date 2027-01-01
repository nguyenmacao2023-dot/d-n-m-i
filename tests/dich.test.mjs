// Dịch tin nhắn: nhận ngôn ngữ, bộ dịch trên máy (giả lập) và hàm máy chủ "dich" (fetch giả). Chạy: node --test tests/dich.test.mjs   (không gọi mạng)
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const store = {};
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } } });
const sent = [];
globalThis.fetch = async (url) => { sent.push(String(url)); throw new Error('không được gọi mạng'); };
const tr = await import('../js/services/translate.js');

/** Bộ dịch giả: ghi lại mọi lời gọi. */
let calls;
function fake({ state = 'available', create, translate = async (x) => `[${x}]`, detect = null } = {}) {
  calls = { create: [], translate: [], destroyed: 0 };
  globalThis.Translator = {
    availability: async () => state,
    create: async (o) => { calls.create.push(`${o.sourceLanguage}>${o.targetLanguage}`); if (create) await create(o); return { translate: (x, o2) => { calls.translate.push(x); return translate(x, o2); }, destroy: () => { calls.destroyed += 1; } }; },
  };
  if (detect) globalThis.LanguageDetector = { availability: async () => 'available', create: async () => ({ detect: async () => detect, destroy() {} }) };
}
beforeEach(() => { tr.closeModels(); delete globalThis.Translator; delete globalThis.LanguageDetector; });

test('nhận ra tiếng Việt và chữ Hán bằng mặt chữ, kể cả tin rất ngắn', () => {
  for (const [text, want] of [['Còn phòng không?', 'vi'], ['Xe còn không chị?'.normalize('NFD'), 'vi'], ['giá bao nhiêu ạ', 'vi'], ['还在吗？', 'zh'], ['還有嗎', 'zh-Hant'], ['這個多少錢', 'zh-Hant'], ['iPhone 还在吗', 'zh'],
    ['Phòng ở gần 新口岸 còn trống không em', 'vi'], ['まだありますか', 'ja'], ['Is it still available?', null], ['Voilà, à demain', null], ['ok', null]]) assert.equal(tr.guess(text), want, text);
  assert.deepEqual(['zh-CN', 'zh-TW', 'zh-Hant', 'yue', 'zh-Latn', 'und', 'en-US', undefined].map(tr.codeOf), ['zh', 'zh-Hant', 'zh-Hant', 'zh-Hant', null, null, 'en', null]);
  assert.deepEqual(['Chào', '👍👍', '6200 0000', 'https://a.example/tin', ''].map(tr.hasWords), [true, false, false, false, false]);
});
test('dịch trên máy: đúng cặp ngôn ngữ, chữ gốc nguyên vẹn, không gọi mạng', async () => {
  fake();
  assert.deepEqual(await tr.translateHere('还在吗？', 'vi'), { status: 'done', from: 'zh', text: '[还在吗？]' });
  assert.deepEqual(await tr.translateHere('還有嗎', 'zh'), { status: 'done', from: 'zh-Hant', text: '[還有嗎]' });
  assert.deepEqual(await tr.translateHere('Còn phòng không', 'vi'), { status: 'same', from: 'vi' });
  assert.deepEqual(calls.create, ['zh>vi', 'zh-Hant>zh']);
  assert.equal(sent.length, 0);
});
test('tin ngắn, không chắc hoặc không có bộ nhận ngôn ngữ thì hỏi người dùng', async () => {
  fake();
  assert.equal((await tr.translateHere('Is it still available?', 'vi')).status, 'pick');
  fake({ detect: [{ detectedLanguage: 'en', confidence: 0.6 }] });
  assert.equal((await tr.translateHere('ok', 'vi')).status, 'pick');
  assert.equal((await tr.translateHere('Hello', 'vi')).status, 'pick');
  assert.equal((await tr.translateHere('Is it still available?', 'vi')).from, 'en');
  assert.equal((await tr.translateHere('ok', 'vi', { from: 'en' })).text, '[ok]');
  tr.closeModels();
  fake({ detect: [{ detectedLanguage: 'und', confidence: 1 }] });
  assert.equal((await tr.translateHere('zxcv qwer asdf poiu', 'vi')).status, 'pick');
});
test('không có bộ dịch, không có cặp ngôn ngữ, trình duyệt đòi bấm lại', async () => {
  assert.equal((await tr.translateHere('还在吗', 'vi')).status, 'none');
  fake({ state: 'unavailable' });
  assert.deepEqual(await tr.translateHere('还在吗', 'vi'), { status: 'pair', from: 'zh' });
  assert.equal(calls.create.length, 0);
  fake({ state: 'downloadable', create: async () => { throw new DOMException('x', 'NotAllowedError'); } });
  assert.deepEqual(await tr.translateHere('还在吗', 'vi'), { status: 'tap', from: 'zh' });
});
test('tải gói: báo tiến độ, hai tin dùng chung một lần tải, một tin hủy không làm hỏng tin kia', async () => {
  let go; let monitor; let signal;
  fake({ state: 'downloadable', create: (o) => { signal = o.signal; o.monitor({ addEventListener: (_, fn) => { monitor = fn; } }); return new Promise((done, fail) => { go = done; o.signal.addEventListener('abort', () => fail(o.signal.reason)); }); } });
  const steps = []; const one = new AbortController();
  const a = tr.translateHere('还在吗', 'vi', { signal: one.signal });
  const b = tr.translateHere('多少钱', 'vi', { onStep: (n) => steps.push(n) });
  await new Promise((r) => { setTimeout(r, 10); });
  monitor({ loaded: 0.4, total: 1 });
  one.abort();
  await assert.rejects(a, { name: 'AbortError' });
  assert.equal(signal.aborted, false);
  go();
  assert.equal((await b).text, '[多少钱]');
  assert.deepEqual([steps, calls.create.length], [[0, 0.4, 1], 1]);
  tr.closeModels();
  await new Promise((r) => { setTimeout(r, 5); });
  assert.equal(calls.destroyed, 1);
  const c = tr.translateHere('还在吗', 'vi');
  await new Promise((r) => { setTimeout(r, 10); });
  tr.closeModels(); // rời trang giữa chừng
  await assert.rejects(c, { name: 'AbortError' });
});
test('dịch hỏng thì lần sau mở bộ dịch mới', async () => {
  let bad = true;
  fake({ translate: async (x) => { if (bad) throw new Error('hỏng'); return x; } });
  await assert.rejects(tr.translateHere('还在吗', 'vi'));
  bad = false;
  assert.equal((await tr.translateHere('还在吗', 'vi')).status, 'done');
  assert.deepEqual([calls.create.length, calls.destroyed], [2, 1]);
});
test('đường máy chủ: chưa đồng ý hoặc người khác đồng ý thì không gọi', async () => {
  tr.setConsent('toi');
  assert.deepEqual([tr.hasConsent('toi'), tr.hasConsent('khac'), tr.hasConsent(undefined)], [true, false, false]);
  await assert.rejects(tr.translateOnServer('x', 'vi', { userId: 'khac' }));
  await assert.rejects(tr.translateOnServer('x', 'vi'));
  tr.setConsent(null);
  await assert.rejects(tr.translateOnServer('x', 'vi', { userId: 'toi' }));
  assert.equal(sent.length, 0);
  for (const file of ['js/services/translate.js', 'js/ui/translate.js']) assert.doesNotMatch(read(file), /https?:\/\/xai247|DEEPSEEK_/, file);
});

/* Chạy đúng hàm "dich" trong Node, database và AI giả. */
const ID = '11111111-1111-4111-8111-111111111111';
// Node tự bóc kiểu tệp .ts, chạy được cả Node 22 lẫn Node 26, không cần cờ riêng.
const TS_HOOK = `import { registerHooks } from 'node:module';
registerHooks({ load: (u, c, next) => (/\\.ts(\\?|$)/.test(u) ? { ...next(u, c), format: 'module-typescript' } : next(u, c)) });`;
const EDGE = TS_HOOK + `
const plan = JSON.parse(process.argv[2]); const calls = []; const logs = []; let handle;
console.error = (...x) => logs.push(x.join(' '));
const env = { SUPABASE_URL: 'http://x', SUPABASE_ANON_KEY: 'cong-khai', SUPABASE_SERVICE_ROLE_KEY: 'sb_bi_mat', DEEPSEEK_API_KEY: 'khoa-ai', ...plan.env };
globalThis.Deno = { env: { get: (k) => env[k] ?? undefined }, serve: (fn) => { handle = fn; } };
globalThis.fetch = async (url, o = {}) => {
  calls.push({ url, headers: o.headers, body: o.body });
  const reply = (x, status = 200) => new Response(JSON.stringify(x), { status });
  if (url.startsWith('https://xai247.xyz/')) return plan.ai ? reply({ error: { message: 'NOI DUNG RIENG' } }, plan.ai) : reply({ choices: [{ finish_reason: plan.finish ?? 'stop', message: { content: plan.says ?? '{"text":"Còn không?","from":"zh-Hans"}' } }] });
  if (url === 'http://x/auth/v1/user') return o.headers.Authorization === 'Bearer t' ? reply({ id: 'toi' }) : reply({}, 401);
  if (url.includes('/rpc/account_throttle')) return reply(!plan.full);
  if (url.startsWith('http://x/rest/v1/messages?')) return reply(plan.rows ?? [{ body: 'NOI DUNG RIENG' }]);
  throw new Error('lạ: ' + url);
};
await import(process.argv[1]);
const r = await handle(new Request('http://x', { method: 'POST', headers: plan.token === null ? {} : { authorization: 'Bearer ' + (plan.token ?? 't') }, body: JSON.stringify(plan.body ?? { message_id: '${ID}', to: 'vi' }) }));
console.log(JSON.stringify({ status: r.status, body: await r.json(), calls, logs }));`;
const edge = (plan = {}) => JSON.parse(execFileSync(process.execPath, ['--no-warnings', '--input-type=module', '-e', EDGE, new URL('supabase/functions/dich/index.ts', root).href, JSON.stringify(plan)]).toString().trim().split('\n').pop());
const toAi = (r) => r.calls.filter((c) => c.url.includes('xai247'));

test('hàm "dich": đọc tin bằng phiên người gọi, khóa chỉ đi tới XAI247', () => {
  const r = edge();
  assert.deepEqual([r.status, r.body], [200, { text: 'Còn không?', from: 'zh-Hans' }]);
  const message = r.calls.find((c) => c.url.includes('/rest/v1/messages'));
  assert.equal(message.url, `http://x/rest/v1/messages?select=body&id=eq.${ID}`);
  assert.deepEqual(message.headers, { apikey: 'cong-khai', Authorization: 'Bearer t' });
  const [ai] = toAi(r);
  assert.equal(ai.url, 'https://xai247.xyz/v1/chat/completions');
  assert.equal(ai.headers.Authorization, 'Bearer khoa-ai');
  const asked = JSON.parse(ai.body);
  assert.equal(asked.model, 'deepseek-v4.1-flash');
  assert.match(asked.messages[0].content, /sang tiếng Việt có dấu/);
  assert.equal(asked.messages[1].content, '<tin>\nNOI DUNG RIENG\n</tin>');
  assert.doesNotMatch(ai.body, /toi"|1111/); // AI không biết ai hỏi và tin nào
  assert.equal(JSON.stringify(r.calls.filter((c) => c !== ai)).includes('khoa-ai'), false);
  const throttle = r.calls.filter((c) => c.url.includes('account_throttle'));
  assert.equal(throttle.length, 3); // mỗi giờ, mỗi ngày của người này, rồi cả web
  assert.doesNotMatch(JSON.stringify(throttle.map((c) => c.body)), /toi|RIENG/);
  assert.match(toAi(edge({ body: { message_id: ID, to: 'zh-CN' } }))[0].body, /sang tiếng Trung giản thể/);
});
test('hàm "dich": số điện thoại, số tài khoản được cất đi trước khi gửi AI rồi đặt lại vào bản dịch; giá giữ nguyên', () => {
  const body = 'Phòng 2800, cọc 5.000.000. Gọi 6655 1203 hoặc khong chin mot hai ba bon nam sau bay tam, chuyển khoản 0451 000 234 567';
  const r = edge({ rows: [{ body }], says: JSON.stringify({ text: '房间 2800，押金 5.000.000。请打 [#2] 或 [# 1]，转账 [#3]', from: 'vi' }) });
  const asked = JSON.parse(toAi(r)[0].body);
  assert.equal(asked.messages[1].content, '<tin>\nPhòng 2800, cọc 5.000.000. Gọi [#2] hoặc [#1], chuyển khoản [#3]\n</tin>');
  assert.match(asked.messages[0].content, /\[#1\]/);
  assert.doesNotMatch(toAi(r)[0].body, /1203|khong chin|234 567/);
  // Số đọc bằng chữ được ghi lại bằng chữ số cho người đọc tiếng khác; số gõ sẵn thì giữ đúng cách ghi.
  assert.deepEqual([r.status, r.body], [200, { text: '房间 2800，押金 5.000.000。请打 6655 1203 或 0912345678，转账 0451 000 234 567', from: 'vi' }]);
});
test('hàm "dich": AI làm rơi, lặp hay bịa ký hiệu thay số thì báo chưa dịch được, không đưa bản dịch thiếu số', () => {
  const rows = [{ body: 'Gọi 6655 1203 hoặc 0912 345 678 nhé' }];
  for (const text of ['请打 [#1]', '请打 [#1] 或 [#1]', '请打 [#1] 或 [#2] 或 [#3]', '请打 66551203 或 [#2]']) {
    const r = edge({ rows, says: JSON.stringify({ text, from: 'vi' }) });
    assert.deepEqual([r.status, r.body, r.logs], [502, { error_code: 'server' }, ['dich ai shape']], text);
  }
  // Tin không có số nào thì ký hiệu trong bản dịch là chữ của người viết, để nguyên.
  assert.equal(edge({ rows: [{ body: 'xem mục [#1] nhé' }], says: '{"text":"see item [#1]","from":"vi"}' }).body.text, 'see item [#1]');
});
test('hàm "dich": từ chối trước khi tới AI', () => {
  const no = (plan, status, code) => { const r = edge(plan); assert.deepEqual([r.status, r.body, toAi(r).length], [status, { error_code: code }, 0], JSON.stringify(plan).slice(0, 80)); };
  no({ rows: [] }, 404, 'not_found'); // RLS không trả dòng nào cho người ngoài
  no({ rows: [{ body: '' }] }, 404, 'not_found');
  no({ rows: [{ body: 'a'.repeat(2001) }] }, 413, 'too_long');
  no({ full: true }, 429, 'too_many');
  no({ token: null }, 401, 'sign_in');
  no({ token: 'gia' }, 401, 'sign_in');
  no({ env: { DEEPSEEK_API_KEY: '' } }, 503, 'not_ready');
  no({ body: { message_id: ID, to: 'vi', text: 'dịch hộ' } }, 400, 'bad_request');
  no({ body: { text: 'dịch hộ', to: 'vi' } }, 400, 'bad_request');
  no({ body: { message_id: `${ID}&select=*`, to: 'vi' } }, 400, 'bad_request');
  no({ body: { message_id: ID, to: 'toString' } }, 400, 'bad_request');
  no({ body: { message_id: ID, to: 'v'.repeat(600) } }, 400, 'bad_request');
});
test('hàm "dich": AI lỗi thì không lộ chi tiết, nhật ký không có nội dung hay khóa', () => {
  const bad = (plan, log) => { const r = edge(plan); assert.deepEqual([r.status, r.body, r.logs], [502, { error_code: 'server' }, [log]]); };
  bad({ ai: 403 }, 'dich ai 403');
  for (const plan of [{ says: 'NOI DUNG RIENG' }, { says: '{"text":" "}' }, { says: 'null' }, { finish: 'length' }]) bad(plan, 'dich ai shape');
  assert.deepEqual(edge({ says: '{"text":"Chào","from":"tiếng Trung"}' }).body, { text: 'Chào', from: null });
});
