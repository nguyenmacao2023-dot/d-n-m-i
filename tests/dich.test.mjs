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
test('đường máy chủ đang tắt: không gọi được dù đã đồng ý', async () => {
  assert.equal(tr.SERVER_ENABLED, false);
  tr.setConsent('toi');
  assert.deepEqual([tr.hasConsent('toi'), tr.hasConsent('khac'), tr.hasConsent(undefined)], [true, false, false]);
  await assert.rejects(tr.translateOnServer('x', 'vi', { userId: 'toi' }));
  assert.equal(sent.length, 0);
  for (const file of ['js/services/translate.js', 'js/ui/translate.js']) assert.doesNotMatch(read(file), /microsofttranslator|Ocp-Apim|AZURE_/, file);
});

/* Chạy đúng hàm "dich" trong Node, database và Azure giả. */
const ID = '11111111-1111-4111-8111-111111111111';
const EDGE = `
const plan = JSON.parse(process.argv[2]); const calls = []; const logs = []; let handle;
console.error = (...x) => logs.push(x.join(' '));
const env = { SUPABASE_URL: 'http://x', SUPABASE_ANON_KEY: 'cong-khai', SUPABASE_SERVICE_ROLE_KEY: 'sb_bi_mat', AZURE_TRANSLATOR_KEY: 'khoa-azure', AZURE_TRANSLATOR_REGION: 'eastasia', ...plan.env };
globalThis.Deno = { env: { get: (k) => env[k] ?? undefined }, serve: (fn) => { handle = fn; } };
globalThis.fetch = async (url, o = {}) => {
  calls.push({ url, headers: o.headers, body: o.body });
  const reply = (x, status = 200) => new Response(JSON.stringify(x), { status });
  if (url.startsWith('https://api.cognitive')) return plan.azure ? reply({ error: { message: 'NOI DUNG RIENG' } }, plan.azure) : reply([{ detectedLanguage: { language: 'zh-Hans', score: 1 }, translations: [{ text: 'Còn không?', to: 'vi' }] }]);
  if (url === 'http://x/auth/v1/user') return o.headers.Authorization === 'Bearer t' ? reply({ id: 'toi' }) : reply({}, 401);
  if (url.includes('/rpc/account_throttle')) return reply(!plan.full);
  if (url.startsWith('http://x/rest/v1/messages?')) return reply(plan.rows ?? [{ body: 'NOI DUNG RIENG' }]);
  throw new Error('lạ: ' + url);
};
await import(process.argv[1]);
const r = await handle(new Request('http://x', { method: 'POST', headers: plan.token === null ? {} : { authorization: 'Bearer ' + (plan.token ?? 't') }, body: JSON.stringify(plan.body ?? { message_id: '${ID}', to: 'vi' }) }));
console.log(JSON.stringify({ status: r.status, body: await r.json(), calls, logs }));`;
const edge = (plan = {}) => JSON.parse(execFileSync(process.execPath, ['--no-warnings', '--experimental-transform-types', '--input-type=module', '-e', EDGE, new URL('supabase/functions/dich/index.ts', root).pathname, JSON.stringify(plan)]).toString().trim().split('\n').pop());
const toAzure = (r) => r.calls.filter((c) => c.url.includes('microsoft'));

test('hàm "dich": đọc tin bằng phiên người gọi, khóa chỉ đi tới Azure', () => {
  const r = edge();
  assert.deepEqual([r.status, r.body], [200, { text: 'Còn không?', from: 'zh-Hans' }]);
  const message = r.calls.find((c) => c.url.includes('/rest/v1/messages'));
  assert.equal(message.url, `http://x/rest/v1/messages?select=body&id=eq.${ID}`);
  assert.deepEqual(message.headers, { apikey: 'cong-khai', Authorization: 'Bearer t' });
  const [azure] = toAzure(r);
  assert.match(azure.url, /[?&]to=vi$/);
  assert.equal(azure.headers['Ocp-Apim-Subscription-Key'], 'khoa-azure');
  assert.equal(azure.headers.Authorization, undefined);
  assert.equal(JSON.stringify(r.calls.filter((c) => c !== azure)).includes('khoa-azure'), false);
  const throttle = r.calls.filter((c) => c.url.includes('account_throttle'));
  assert.equal(throttle.length, 2);
  assert.doesNotMatch(JSON.stringify(throttle.map((c) => c.body)), /toi|RIENG/);
  assert.match(toAzure(edge({ body: { message_id: ID, to: 'zh-CN' } }))[0].url, /to=zh-Hans$/);
});
test('hàm "dich": từ chối trước khi tới Azure', () => {
  const no = (plan, status, code) => { const r = edge(plan); assert.deepEqual([r.status, r.body, toAzure(r).length], [status, { error_code: code }, 0], JSON.stringify(plan).slice(0, 80)); };
  no({ rows: [] }, 404, 'not_found'); // RLS không trả dòng nào cho người ngoài
  no({ rows: [{ body: '' }] }, 404, 'not_found');
  no({ rows: [{ body: 'a'.repeat(2001) }] }, 413, 'too_long');
  no({ full: true }, 429, 'too_many');
  no({ token: null }, 401, 'sign_in');
  no({ token: 'gia' }, 401, 'sign_in');
  no({ env: { AZURE_TRANSLATOR_KEY: '' } }, 503, 'not_ready');
  no({ body: { message_id: ID, to: 'vi', text: 'dịch hộ' } }, 400, 'bad_request');
  no({ body: { text: 'dịch hộ', to: 'vi' } }, 400, 'bad_request');
  no({ body: { message_id: `${ID}&select=*`, to: 'vi' } }, 400, 'bad_request');
  no({ body: { message_id: ID, to: 'toString' } }, 400, 'bad_request');
  no({ body: { message_id: ID, to: 'v'.repeat(600) } }, 400, 'bad_request');
});
test('hàm "dich": Azure lỗi thì không lộ chi tiết, nhật ký không có nội dung hay khóa', () => {
  const r = edge({ azure: 403 });
  assert.deepEqual([r.status, r.body, r.logs], [502, { error_code: 'server' }, ['dich azure 403']]);
});
