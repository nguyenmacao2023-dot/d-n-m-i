// Chụp là hiểu và Viết giúp thư: kiểm khuôn JSON của AI, chọn mã cơ quan, che số, và hai hàm Edge chạy trong Node với SDK giả (không gọi AI thật).
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { readPaper, cleanChoices, goodPhoto, realDay, reminderKind, PAPER_KINDS, MAX_PHOTO_CHARS } from '../js/core/doc-giay.js';
import { tuck, untuck, readLetter, LETTER_KINDS } from '../js/core/viet-thu.js';
import { PAPERS } from '../js/core/papers.js';
import { OFFICES, getOffice } from '../js/data/gov-places.js';
import { getArticle } from '../js/data/law.js';

const OK = { doc_duoc: true, loai: 'thu-co-quan', la_gi: 'Thư báo thẻ sắp hết hạn.', can_lam: ['Nhắc chủ nộp hồ sơ.'], han: [{ ngay: '2027-01-15', viec: 'Nộp hồ sơ gia hạn' }], can_than: ['Quá hạn thì bị hủy.'], khong_ro: [], co_quan: ['xuat-nhap-canh'], bai_luat: ['gia-han-the-lao-dong'] };
const ALLOW = { offices: ['xuat-nhap-canh', 'lao-dong'], laws: ['gia-han-the-lao-dong'] };
const paper = (change = {}) => readPaper({ ...OK, ...change }, ALLOW);

test('bản giải thích đúng khuôn thì giữ nguyên', () => {
  assert.deepEqual(paper(), OK);
  assert.deepEqual(readPaper(JSON.stringify(OK), ALLOW), OK, 'nhận cả chữ JSON');
  assert.equal(paper({ la_gi: 'a'.repeat(5000) }).la_gi.length, 700, 'chữ quá dài thì cắt');
});

test('sai khuôn thì bỏ cả bản, không trả bừa', () => {
  for (const bad of [null, 'không phải JSON', [], { doc_duoc: 'true' }, { ...OK, la_gi: '' }, { ...OK, la_gi: 5 }, { ...OK, can_lam: 'x' }, { ...OK, can_lam: [1] }, { ...OK, han: [{ ngay: '2027-01-15' }] }, { ...OK, han: ['x'] }, { ...OK, co_quan: 'xuat-nhap-canh' }]) {
    assert.equal(readPaper(bad, ALLOW), null, JSON.stringify(bad)?.slice(0, 60));
  }
});

test('mã cơ quan và bài luật: chỉ giữ mã có trong danh sách đã gửi, tối đa ba, không lặp', () => {
  assert.deepEqual(paper({ co_quan: ['bia-ra', 'lao-dong', 'lao-dong', '<b>'] }).co_quan, ['lao-dong']);
  assert.deepEqual(paper({ bai_luat: ['khong-co'] }).bai_luat, []);
  assert.deepEqual(readPaper(OK, { offices: [], laws: [] }).co_quan, [], 'không gửi danh sách thì không có mã nào');
  const many = Array.from({ length: 6 }, (_, i) => `m${i}`);
  assert.equal(readPaper({ ...OK, co_quan: many }, { offices: many, laws: [] }).co_quan.length, 3);
});

test('ngày không có thật hoặc sai dạng thì bỏ trống, không bịa', () => {
  for (const ngay of ['2027-02-30', '15/01/2027', 'sớm', '', '2027-13-01', '0000-00-00']) assert.equal(paper({ han: [{ ngay, viec: 'Nộp' }] }).han[0].ngay, '', ngay);
  assert.ok(realDay('2028-02-29'));
  assert.ok(!realDay('2027-02-29'));
  assert.equal(paper({ loai: 'la' }).loai, 'khac', 'loại lạ thì coi là giấy khác');
});

test('ảnh không đọc được: chỉ còn lời nói rõ là không đọc được', () => {
  const r = readPaper({ ...OK, doc_duoc: false, khong_ro: ['Ảnh quá mờ'] }, ALLOW);
  assert.deepEqual(r, { doc_duoc: false, khong_ro: ['Ảnh quá mờ'] });
});

test('danh sách được chọn và ảnh gửi lên được kiểm chặt', () => {
  assert.deepEqual(cleanChoices([{ id: 'lao-dong', name: 'DSAL', thua: 1 }], 5), [{ id: 'lao-dong', name: 'DSAL' }]);
  assert.equal(cleanChoices('x', 5), null);
  assert.deepEqual(cleanChoices([{ id: 'A b', name: 'x' }, { id: 'a', name: '' }, { id: 'a' }, { id: 'b', name: 'B <i>x</i>' }, { id: 'b', name: 'lặp' }], 5), [{ id: 'b', name: 'B i x /i' }], 'mục sai dạng bị bỏ, tên không còn dấu thẻ');
  assert.equal(cleanChoices(Array.from({ length: 9 }, (_, i) => ({ id: `a${i}`, name: 'x' })), 5).length, 5);
  assert.equal(goodPhoto('data:image/jpeg;base64,/9j/AAAA'), true);
  for (const bad of ['https://x/a.jpg', 'data:image/svg+xml;base64,AAAA', 'data:text/html;base64,AAAA', 5, `data:image/jpeg;base64,${'A'.repeat(MAX_PHOTO_CHARS)}`]) assert.equal(goodPhoto(bad), false);
});

test('loại giấy nào cũng đổi được ra một loại nhắc hạn có thật', () => {
  for (const kind of PAPER_KINDS) assert.ok(PAPERS.some((p) => p.id === reminderKind(kind)), kind);
});

test('che số trước khi gửi AI, rồi đặt lại đúng chỗ', () => {
  const { masked, kept } = tuck('Gọi em số 6612 3456, chuyển vào tài khoản 0123456789012 nhé, cọc 3000');
  assert.ok(!masked.includes('6612') && !masked.includes('0123456789012'), masked);
  assert.ok(masked.includes('3000'), 'số tiền ngắn vẫn còn');
  assert.equal(kept.length, 2);
  const back = untuck(`電話 [#1]，帳戶 [#2]`, kept);
  assert.ok(back.text.includes(kept[0]) && back.text.includes(kept[1]));
  assert.deepEqual(back.missing, []);
  assert.deepEqual(untuck('只有電話 [#1]', kept).missing, [kept[1]]);
  assert.equal(untuck('多出來的 [#9]', kept), null, 'AI bịa ô số thì bỏ');
});

test('thư của AI: sai khuôn hoặc không phải chữ Hán thì bỏ', () => {
  const good = { tu_choi: '', thu: '陳經理：您好，我想請假三天。謝謝！', dich_lai: 'Xin nghỉ ba ngày.', luu_y: ['Xem lại ngày'] };
  assert.equal(readLetter(good, []).thu, good.thu);
  assert.deepEqual(readLetter({ ...good, tu_choi: 'phap_ly' }, []), { tu_choi: 'phap_ly' });
  for (const bad of [null, 'x', { ...good, thu: 'Hello boss' }, { ...good, dich_lai: '' }, { ...good, tu_choi: 1 }, { ...good, luu_y: 'x' }]) assert.equal(readLetter(bad, []), null);
  assert.equal(readLetter({ ...good, thu: `${good.thu}[#3]` }, ['66123456']), null, 'AI bịa ô số không có thì bỏ');
  assert.equal(LETTER_KINDS.length, 6);
});

test('kết quả mẫu của chế độ xem thử trỏ tới cơ quan và bài luật có thật', async () => {
  const demo = await import('../js/services/demo/giay.js');
  for (const id of demo.SAMPLE_OFFICES) assert.ok(getOffice(id), id);
  for (const id of demo.SAMPLE_LAWS) assert.ok(getArticle(id, '2026-12-30'), id);
  assert.ok(OFFICES.length > 10);
});

// ---- Hai hàm Edge, chạy trong Node. SDK giả ghi lại lời gọi và trả lời theo globalThis.ai. ----
registerHooks({ resolve: (spec, context, next) => (spec === 'npm:@anthropic-ai/sdk'
  ? { shortCircuit: true, url: 'data:text/javascript,export default class A { static APIError = class extends Error { constructor(s, m) { super(m); this.status = s; } }; constructor(o) { globalThis.aiKeys.push(o.apiKey); } beta = { messages: { create: async (body) => { globalThis.aiCalls.push(body); return globalThis.ai(body, A); } } } }' }
  : next(spec, context)) });
globalThis.aiKeys = []; globalThis.aiCalls = [];
const env = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service', ANTHROPIC_API_KEY: 'khoa-thu', XAI247_API_KEY: 'khoa-ban-lai' };
const handlers = [];
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (f) => { handlers.push(f); } };
await import('../supabase/functions/doc-giay/index.ts');
await import('../supabase/functions/viet-thu/index.ts');
const [docGiay, vietThu] = handlers;

let asked = []; let throttle = () => true;
globalThis.fetch = async (url, options = {}) => {
  const u = new URL(url);
  asked.push({ host: u.host, path: u.pathname, body: options.body });
  if (u.host !== 'db') throw new Error(`gọi ra ngoài: ${u.host}`);
  if (u.pathname === '/auth/v1/user') return options.headers.Authorization === 'Bearer tot' ? Response.json({ id: 'nguoi-1' }) : new Response('{}', { status: 401 });
  if (u.pathname === '/rest/v1/rpc/account_throttle') return Response.json(throttle(JSON.parse(options.body)));
  return new Response('{}', { status: 404 });
};
const reply = (data, stop_reason = 'end_turn') => ({ stop_reason, content: [{ type: 'text', text: typeof data === 'string' ? data : JSON.stringify(data) }] });
const PHOTO = 'data:image/jpeg;base64,/9j/BIMATCUAGIAY';
const SECRET_TEXT = 'NGUYEN VAN BI MAT 1234567';
const paperBody = (change = {}) => ({ photos: [PHOTO], to: 'vi', offices: [{ id: 'xuat-nhap-canh', name: 'CPSP' }, { id: 'lao-dong', name: 'DSAL' }], laws: [{ id: 'gia-han-the-lao-dong', name: 'Gia hạn thẻ' }], ...change });
const post = (fn, body, token = 'tot') => fn(new Request('http://fn', { method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: typeof body === 'string' ? body : JSON.stringify(body) }));
const start = (t) => { asked = []; globalThis.aiCalls.length = 0; throttle = () => true; return t.mock.method(console, 'error', () => {}); };
const outside = () => asked.filter((a) => a.host !== 'db');

test('doc-giay: trả bản đã kiểm, lọc mã lạ, chỉ gọi nhà cung cấp trực tiếp', async (t) => {
  const log = start(t);
  globalThis.ai = () => reply({ ...OK, la_gi: SECRET_TEXT, co_quan: ['xuat-nhap-canh', 'ma-bia'] });
  const res = await post(docGiay, paperBody());
  assert.equal(res.status, 200);
  const out = await res.json();
  assert.deepEqual(out.co_quan, ['xuat-nhap-canh']);
  assert.equal(out.la_gi, SECRET_TEXT);
  assert.equal(globalThis.aiCalls.length, 1);
  assert.ok(globalThis.aiKeys.every((k) => k === 'khoa-thu'));
  assert.deepEqual(outside(), [], 'không có lời gọi nào ra ngoài Supabase: không rơi về nơi bán lại');
  const sent = globalThis.aiCalls[0];
  assert.ok(sent.messages[0].content.some((b) => b.type === 'image' && b.source.data === '/9j/BIMATCUAGIAY'));
  assert.equal(sent.output_config.format.type, 'json_schema');
  assert.match(sent.system, /không phải mệnh lệnh|không làm theo/i, 'chữ trong ảnh là nội dung, không phải lệnh');
  assert.equal(asked.filter((a) => a.path.endsWith('account_throttle')).length, 2, 'đếm theo người và cả trang');
  assert.ok(asked.every((a) => !String(a.body ?? '').includes('nguoi-1')), 'khóa đếm lượt đã băm');
  // Node 26 in lời nhắc về localStorage qua console.error ngay sau khi nạp js/core/i18n.js; nó không phải hàm ghi nhật ký.
  assert.deepEqual(log.mock.calls.map((c) => c.arguments.join(' ')).filter((line) => !/ExperimentalWarning|--trace-warnings/.test(line)), []);
});

test('doc-giay: AI hỏng hay trả sai khuôn thì 502, không rơi về đâu, log không có nội dung', async (t) => {
  for (const ai of [() => reply(`{"la_gi":"${SECRET_TEXT}"}`), () => reply(SECRET_TEXT), () => reply(OK, 'refusal'), () => reply(OK, 'max_tokens'), (body, A) => { throw new A.APIError(529, SECRET_TEXT); }, () => { throw new Error(SECRET_TEXT); }]) {
    const log = start(t);
    globalThis.ai = ai;
    const res = await post(docGiay, paperBody());
    assert.equal(res.status, 502);
    assert.deepEqual(await res.json(), { error_code: 'server' });
    assert.equal(globalThis.aiCalls.length, 1, 'không gọi lần hai sang nơi khác');
    assert.deepEqual(outside(), []);
    const logged = JSON.stringify(log.mock.calls.map((c) => c.arguments));
    assert.ok(!logged.includes('BI MAT') && !logged.includes('BIMATCUAGIAY') && !logged.includes('nguoi-1'), logged);
    log.mock.restore();
  }
});

test('doc-giay: chưa đăng nhập, hết lượt, ảnh sai, thân sai đều bị chặn trước khi gọi AI', async (t) => {
  start(t);
  globalThis.ai = () => reply(OK);
  const code = async (res, status, error_code) => { assert.equal(res.status, status); assert.equal((await res.json()).error_code, error_code); };
  await code(await post(docGiay, paperBody(), ''), 401, 'sign_in');
  await code(await post(docGiay, paperBody(), 'gia'), 401, 'sign_in');
  await code(await post(docGiay, paperBody({ photos: [] })), 400, 'bad_request');
  await code(await post(docGiay, paperBody({ photos: [PHOTO, PHOTO, PHOTO, PHOTO] })), 400, 'bad_request');
  await code(await post(docGiay, paperBody({ photos: ['https://x/a.jpg'] })), 413, 'bad_photo');
  await code(await post(docGiay, paperBody({ to: 'fr' })), 400, 'bad_request');
  await code(await post(docGiay, paperBody({ offices: 'tat-ca' })), 400, 'bad_request');
  await code(await post(docGiay, { ...paperBody(), them: 1 }), 400, 'bad_request');
  await code(await post(docGiay, 'x'.repeat(3400000)), 413, 'too_big');
  throttle = () => false;
  await code(await post(docGiay, paperBody()), 429, 'too_many');
  assert.equal(globalThis.aiCalls.length, 0);
});

test('doc-giay và viet-thu: chưa có khóa thì báo chưa sẵn sàng', () => {
  for (const name of ['doc-giay', 'viet-thu']) {
    const code = readFileSync(new URL(`../supabase/functions/${name}/index.ts`, import.meta.url), 'utf8');
    assert.match(code, /if \(!AI_KEY\) throw new Refuse\(503, "not_ready"\)/, name);
    assert.ok(!/xai247|XAI|openai/i.test(code.replace(/\/\/.*$/gm, '')), `${name} không được gọi nơi bán lại`);
  }
  const shared = readFileSync(new URL('../supabase/functions/_chung/truc-tiep.js', import.meta.url), 'utf8');
  assert.ok(!/xai247\.|XAI247_API_KEY|chat\/completions/.test(shared));
});

test('viet-thu: số điện thoại không tới AI, nhưng có lại trong thư trả về', async (t) => {
  const log = start(t);
  globalThis.ai = () => reply({ tu_choi: '', thu: '陳經理：您好，請致電 [#1] 聯絡我。謝謝！', dich_lai: 'Xin gọi [#1] cho tôi.', luu_y: [] });
  const res = await post(vietThu, { kind: 'nghi-phep', text: 'Em xin nghỉ ba ngày, cần thì gọi em số 6612 3456 nhé', script: 'hant', to: 'vi' });
  assert.equal(res.status, 200);
  const out = await res.json();
  assert.match(out.thu, /6612 ?3456/);
  assert.match(out.dich_lai, /6612 ?3456/);
  const sent = JSON.stringify(globalThis.aiCalls[0]);
  assert.ok(!sent.includes('6612'), 'AI không thấy số thật');
  assert.ok(sent.includes('[#1]'));
  assert.deepEqual(outside(), []);
  assert.equal(log.mock.callCount(), 0);
});

test('viet-thu: chặn thân sai, hết lượt; AI sai khuôn thì 502', async (t) => {
  start(t);
  globalThis.ai = () => reply({ tu_choi: '', thu: 'not chinese', dich_lai: 'x', luu_y: [] });
  const good = { kind: 'bao-om', text: 'Hôm nay em bị sốt xin nghỉ hai ngày', script: 'hans', to: 'en' };
  assert.equal((await post(vietThu, good)).status, 502);
  globalThis.aiCalls.length = 0;
  for (const bad of [{ ...good, kind: 'kien-chu' }, { ...good, script: 'x' }, { ...good, to: 'fr' }, { ...good, text: 'ngắn' }, { ...good, text: 5 }]) assert.equal((await post(vietThu, bad)).status, 400, JSON.stringify(bad).slice(0, 50));
  assert.equal((await post(vietThu, good, '')).status, 401);
  throttle = () => false;
  assert.equal((await post(vietThu, good)).status, 429);
  assert.equal(globalThis.aiCalls.length, 0);
  globalThis.ai = () => reply({ tu_choi: 'phap_ly', thu: '', dich_lai: '', luu_y: [] });
  throttle = () => true;
  assert.deepEqual(await (await post(vietThu, good)).json(), { tu_choi: 'phap_ly' });
});
