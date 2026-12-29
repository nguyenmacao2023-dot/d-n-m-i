// Số điện thoại người dùng gõ không được tới tay AI; giá tiền thì phải giữ nguyên.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.window = Object.assign(new EventTarget(), { localStorage: globalThis.localStorage });
globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'hidden', documentElement: { dataset: {} } });
globalThis.location = { origin: 'http://localhost', pathname: '/', hostname: 'localhost', hash: '', search: '' };

const env = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service', DEEPSEEK_API_KEY: 'ds' };
let handler;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
registerHooks({ load: (url, context, next) => (url.includes('/functions/van-phong/') ? { ...next(url, context), format: 'module-typescript' } : next(url, context)) });
let sent;
globalThis.fetch = async (url, { body } = {}) => {
  if (String(url).endsWith('office_brain_next')) return Response.json([{ id: 'a', mark: 'm', title: 'Phòng 2800', description: 'Giá 1.200.000 VND, cọc 5000000. Gọi 66  55 12 03 hay +84 912 345 678, số tài khoản 0451 000 234 567.', category: 'x', price: '1' }]);
  if (String(url).includes('/rpc/')) return new Response(null, { status: 204 });
  sent = JSON.parse(body);
  return Response.json(String(url).includes('chat/completions') ? { choices: [{ finish_reason: 'stop', message: { content: '{"items":[]}' } }] } : { title: 'Tủ lạnh', description: 'Tủ lạnh cũ còn tốt.', warnings: [] });
};

const { helpWrite, phoneIn } = await import('../js/services/quick.js');
await import('../supabase/functions/van-phong/index.ts');

const PHONES = ['66551203', '6655 1203', '66 55 12 03', '6655  1203', '6655-1203', '+853 6655 1203', '(+853) 66 55 12 03', '0912345678', '0912 345 678', '0912.345.678', '+84 912 345 678', '+84912345678'];
const LEFT = /55\s*-?\s*12|912[\s.]*345/;

test('Viết hộ: mọi cách ghi số điện thoại đều được che trong chữ gõ, câu trả lời và bản viết trước', async () => {
  for (const phone of PHONES) {
    assert.equal(phoneIn(`ban tu lanh goi ${phone} nha`).replace(/\D/g, ''), phone.replace(/\D/g, ''), phone);
    const got = await helpWrite({ typed: `ban tu lanh goi ${phone} nha`, facts: [{ label: 'Liên hệ', value: phone }, { label: 'Giá', value: '500' }], previous: { title: `Tủ lạnh ${phone}`, description: `Gọi mình ${phone} nhé` }, style: 'short' });
    assert.doesNotMatch(JSON.stringify([sent.text, sent.facts, sent.previous]), LEFT, phone);
    assert.equal(got.phone.replace(/\D/g, ''), phone.replace(/\D/g, ''), phone);
    assert.deepEqual(sent.facts, [{ label: 'Giá', value: '500' }]);
  }
});

test('Viết hộ: giá tiền không bị che và không bị coi là số điện thoại', async () => {
  for (const price of ['gia 65000000 d', 'giá 6.500.000đ', 'lương 6000 - 8000 MOP', 'lương 6000-8000', 'iphone 6 2019 128gb', 'giá 1.200.000 VND', 'giá 60000000', 'cọc 2800 còn 1500']) {
    await helpWrite({ typed: `ban do ${price}`, facts: [{ label: 'Giá', value: price }] });
    assert.deepEqual([sent.text, sent.facts[0].value], [`ban do ${price}`, price]);
    assert.equal(phoneIn(price), '', price);
  }
});

test('Văn phòng: tin gửi cho AI đã che số, giữ giá', async () => {
  await handler(new Request('http://x', { method: 'POST', headers: { 'x-push-key': 'k' }, body: JSON.stringify({ kind: 'guard' }) }));
  const text = sent.messages[1].content;
  assert.doesNotMatch(text, /55 12|912 345|000 234/);
  assert.match(text, /1\.200\.000 VND, cọc 5000000/);
});

const { hidePhones, hideNumbers, findPhone } = await import('../js/core/che-so.js');

test('Số điện thoại đọc bằng chữ cũng được che, web vẫn điền được vào ô riêng', async () => {
  const cases = [
    ['sáu sáu năm năm một hai không ba', '66551203'], ['Sáu sáu năm năm 1407', '66551407'], ['66 55 một hai không ba', '66551203'],
    ['sáu, sáu, năm, năm, một, hai, không, ba', '66551203'], ['không chín một hai ba bốn năm sáu bảy tám', '0912345678'],
    ['cộng tám bốn chín một hai ba bốn năm sáu bảy tám', '+84912345678'], ['một sáu sáu năm năm một hai không ba', '66551203'],
    ['sáu sáu năm năm một hai không ba'.normalize('NFD'), '66551203'],
  ];
  for (const [phone, digits] of cases) {
    const text = `ban tu lanh goi ${phone} nha`;
    assert.equal(findPhone(text), digits, phone);
    assert.equal(hidePhones(text).replace(/\s+/g, ' '), 'ban tu lanh goi nha', phone);
    assert.equal(hideNumbers(text), 'ban tu lanh goi [số] nha', phone);
    await helpWrite({ typed: text, facts: [{ label: 'Liên hệ', value: phone }] });
    assert.deepEqual([sent.text.replace(/\s+/g, ' '), sent.facts], ['ban tu lanh goi nha', []], phone);
  }
  assert.equal(hideNumbers('số tài khoản không bốn năm một không không không hai ba bốn'), 'số tài khoản [số]');
});

test('Chữ số trong câu thường, giá tiền, địa chỉ, ngày tháng thì để nguyên', () => {
  for (const text of [
    'giá hai triệu ba trăm năm mươi nghìn', 'một ngàn hai trăm một tháng, cọc hai tháng', 'nhà số ba mươi hai tầng năm phòng một',
    'còn hai ba bốn suất', 'năm 2025', 'từ năm 2019 đến năm 2024', 'không, một hai hôm nữa mình chuyển', 'ba năm kinh nghiệm, lương 6000 - 8000',
    'số 319 đường số hai, tầng 12', 'mỗi người một, hai cái, giá 1.200.000 một cái', 'phòng một người 2800 không bao điện nước',
    'Hồng Cai Sỉ, Ba Đèn, chung cư năm sao', 'bán 2 bàn, 4 ghế, 1 tủ 500', 'sau nam nam mot hai khong ba',
  ]) assert.deepEqual([hideNumbers(text), hidePhones(text), findPhone(text)], [text, text, ''], text);
});
