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

/* ---- Số gõ không dấu và số đọc theo chục ("sáu mươi sáu", "mười hai", "linh ba") ---- */
// [cách người ta ghi số, các chữ số phải nhận ra]
const NEN_CHE = [
  // không dấu, đọc từng số
  ['khong chin mot hai ba bon nam sau bay tam', '0912345678'],
  ['sau sau nam nam mot hai khong ba', '66551203'],
  ['Sau Sau Nam Nam Mot Hai Khong Ba', '66551203'],
  ['sau, sau, nam, nam, mot, hai, khong, ba', '66551203'],
  ['sau sau nam nam 1407', '66551407'],
  ['66 55 mot hai khong ba', '66551203'],
  ['0912 ba bon nam sau bay tam', '0912345678'],
  ['cong tam bon chin mot hai ba bon nam sau bay tam', '+84912345678'],
  ['sáu sáu nam nam một hai khong ba', '66551203'], // chỗ có dấu chỗ không
  ['sau sau nam lam mot hai khong ba', '66551203'], // "nam lam" là 55
  // đọc theo chục, có dấu
  ['sáu mươi sáu năm mươi lăm mười hai không ba', '66551203'],
  ['sáu mươi sáu, năm mươi lăm, mười hai, linh ba', '66551203'],
  ['sáu sáu năm lăm mười hai lẻ ba', '66551203'],
  ['sáu mươi sáu mươi hai mười hai không ba', '60621203'],
  ['sáu mươi hai, hai mươi mốt, chín mươi tư, mười lăm', '62219415'],
  ['không chín mươi mốt hai ba bốn năm sáu bảy tám', '0912345678'],
  ['không chín mười hai ba mươi tư năm mươi sáu bảy mươi tám', '0912345678'],
  ['sáu mươi sáu năm mươi lăm 1203', '66551203'],
  ['sáu mươi sáu năm mươi lăm mười hai không ba'.normalize('NFD'), '66551203'],
  // đọc theo chục, không dấu
  ['sau muoi sau nam muoi lam muoi hai khong ba', '66551203'],
  ['sau muoi sau nam muoi nam muoi hai linh ba', '66551203'],
  ['khong chin muoi mot hai ba bon nam sau bay tam', '0912345678'],
];
// Câu thường, giá, ngày, địa chỉ có chữ số: không được che, không được coi là số điện thoại.
const DE_NGUYEN = [
  // giá tiền
  'giá ba mươi nghìn', 'ba mươi nghìn một suất, hai suất năm mươi nghìn', 'hai mươi lăm nghìn một hộp, mười hộp hai trăm', 'gia ba muoi nghin, hai muoi lam nghin mot hop',
  'một triệu hai trăm ba mươi bốn nghìn năm trăm sáu mươi bảy đồng', 'mot trieu hai tram ba muoi bon nghin nam tram sau muoi bay dong', 'lương mười hai nghìn, bao ăn ở, mỗi tháng nghỉ bốn ngày',
  'luong muoi hai nghin, lam sau ngay nghi mot ngay', 'cọc hai tháng, mỗi tháng ba nghìn năm', 'năm mươi tệ một giờ, làm tám giờ', 'hai chục một cái, ba cái năm chục',
  // phòng, người, địa chỉ
  'hai phòng', 'nhà hai phòng một khách, ba người ở', 'phong hai nguoi, mot giuong tang, bon nguoi mot phong', 'nhà số ba mươi hai tầng năm phòng một', 'so nha muoi hai, tang ba, phong so nam',
  'tòa hai mươi lăm tầng, mình ở tầng mười bảy phòng số tám', 'phòng hai mươi lăm, hai mươi sáu, hai mươi bảy, hai mươi tám còn trống', 'phong muoi hai, muoi ba, muoi bon, muoi lam con trong',
  // ngày, năm, tuổi
  'năm sau', 'nam sau', 'sau nam nam lam viec o day', 'ba năm kinh nghiệm', 'ba nam sau toi ve nuoc', 'hai ba năm nữa mình về', 'năm 2019 năm 2020 năm 2021', 'nam 2019, nam 2020, nam 2021 deu lam o day',
  'ngày hai mươi lăm tháng mười hai năm hai không hai sáu', 'ngay muoi hai thang muoi hai nam hai khong hai sau', 'mùng một tháng hai năm hai nghìn không trăm hai mươi sáu', 'sinh năm một chín chín không',
  'hai mươi ba tuổi, cao một mét sáu', 'tu sau gio sang den muoi gio toi', 'làm từ tám giờ đến năm giờ, thứ bảy nghỉ', 'thứ hai, thứ ba, thứ tư, thứ năm, thứ sáu, thứ bảy',
  // đếm, liệt kê, câu thường có nhiều chữ số
  'một hai ba bốn năm', 'mot hai ba bon nam sau', 'một hai ba, dzô', 'bán hai bàn, bốn ghế, một tủ, ba kệ', 'ban hai ban bon ghe mot tu ba ke', 'còn hai ba bốn suất', 'con hai ba bon suat',
  'khong lam ba ca, lam hai ca', 'anh nam lam o macao sau nam, khong lam ba ca', 'ba ma em o que, nam nay ba sau muoi', 'tam bay tam ba', 'không, một hai hôm nữa mình chuyển',
  'chi Linh sau khong lam nua', 'chị Tư bán năm sáu năm rồi', 'chin muoi phan tram moi', 'mười phân vẹn mười', 'hai mươi mấy năm ở Macao',
  // số ngắn bằng chữ lẫn số
  'sau nam nam mot hai khong ba', // 7 số không dấu: chưa đủ là số Macao
  'phòng 3 người 2800 không bao điện nước', 'bán 2 bàn, 4 ghế, 1 tủ 500', '66 nam nam lam viec',
];

test('Số điện thoại gõ không dấu hoặc đọc theo chục: che trước khi tới AI, web vẫn tìm được số', async () => {
  for (const [phone, digits] of NEN_CHE) {
    const text = `ban tu lanh goi ${phone} nha`;
    assert.equal(findPhone(text), digits, phone);
    assert.equal(hidePhones(text).replace(/\s+/g, ' '), 'ban tu lanh goi nha', phone);
    assert.equal(hideNumbers(text), 'ban tu lanh goi [số] nha', phone);
    await helpWrite({ typed: text, facts: [{ label: 'Liên hệ', value: phone }] });
    assert.deepEqual([sent.text.replace(/\s+/g, ' '), sent.facts], ['ban tu lanh goi nha', []], phone);
  }
  // Tên người đứng ngay trước số không bị nuốt mất.
  assert.equal(hideNumbers('lien he Linh sau sau nam nam mot hai khong ba'), 'lien he Linh [số]');
  assert.equal(hideNumbers('het gio lam goi sau sau nam nam mot hai khong ba'), 'het gio lam goi [số]');
  // Số tài khoản đọc không dấu, đủ dài, cũng che (không phải số điện thoại nên hidePhones để nguyên).
  assert.equal(hideNumbers('so tai khoan mot hai ba bon nam chin bay tam chin'), 'so tai khoan [số]');
});

test('Chữ số trong giá tiền, ngày tháng, địa chỉ, câu thường (có dấu và không dấu) thì để nguyên', () => {
  for (const text of DE_NGUYEN) assert.deepEqual([hideNumbers(text), hidePhones(text), findPhone(text)], [text, text, ''], text);
});

test('hideNumbers nhận hàm thay thế: biết đoạn bị che và các chữ số đọc bằng chữ', () => {
  const seen = [];
  const out = hideNumbers('goi sau sau nam nam mot hai khong ba hay 0912 345 678, gia 1.200.000', (part, digits) => { seen.push([part, digits]); return `[#${seen.length}]`; });
  assert.equal(out, 'goi [#1] hay [#2], gia 1.200.000');
  assert.deepEqual(seen, [['sau sau nam nam mot hai khong ba', '66551203'], ['0912 345 678', '']]);
});
