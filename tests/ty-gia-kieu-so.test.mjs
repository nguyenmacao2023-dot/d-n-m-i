// Số trên thẻ tỷ giá và trong câu trả lời đổi tiền của Sen viết theo ngôn ngữ đang chọn: tiếng Việt 4.770.000, tiếng Trung và tiếng Anh 4,770,000.
// Ngôn ngữ chốt lúc nạp ứng dụng, nên mỗi ngôn ngữ chạy trong một tiến trình riêng. Chạy: node --test tests/ty-gia-kieu-so.test.mjs   (không gọi mạng)
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const LANG = process.env.KIEU_SO;
if (LANG) {
  const now = Date.now();
  const saved = new Map([['ctm17:lang', JSON.stringify(LANG)], ['ctm17:rates', JSON.stringify({ rates: { MOP: 1, HKD: 0.97, CNY: 0.9, USD: 0.125, VND: 3180 }, updatedAt: now - 36e5, nextAt: now + 8e7, checkedAt: now - 1000 })]]);
  const set = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  set('location', { hostname: 'localhost', host: 'localhost', origin: 'http://localhost', pathname: '/', hash: '', search: '' });
  set('localStorage', { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)), removeItem: (k) => saved.delete(k) });
  set('window', Object.assign(new EventTarget(), { localStorage: globalThis.localStorage }));
  set('document', Object.assign(new EventTarget(), { visibilityState: 'hidden', documentElement: { dataset: {} } }));
  set('navigator', { onLine: true, language: LANG });
  set('fetch', async () => { throw new TypeError('bài thử không gọi mạng'); });
  console.warn = () => {};
  await (await import('../js/core/i18n.js')).loadLanguage();
  const { readAmount, writeAmount, amountError, localAmount, localText } = await import('../js/core/amount.js');
  const { formatPrice, formatDistance, formatTenth } = await import('../js/core/format.js');
  const { dataAnswer } = await import('../js/services/sen-du-lieu.js');
  const typed = ['1500.5', '1.500,5', '1,500.5', '4770000', '0.0774', '0,5', '12', '1 234 567,89'];
  const values = [0, 0.4, 0.0774, 12, 999.99, 1000, 1234.5, 4770000, 999999999999];
  process.stdout.write(JSON.stringify({
    read: typed.map((x) => { const a = readAmount(x, true); return [a.text, a.plain.replaceAll('\u00a0', ' '), readAmount(a.text, true).value === a.value && readAmount(a.plain, true).value === a.value && readAmount(x).value === a.value]; }),
    vnd: values.map((v) => writeAmount(v, 0, true)),
    foreign: values.map((v) => writeAmount(v, 2, true)),
    back: values.every((v) => readAmount(writeAmount(v, 2, true)).value === (v < 1 ? Number(v.toFixed(4)) : Number(v.toFixed(2))) && readAmount(writeAmount(v, 0, true)).value === Math.round(v)),
    tiny: writeAmount(0.00001, 2, true),
    plainStyle: [readAmount('1500.5').text, writeAmount(1234.5, 2), writeAmount(4770000, 0), amountError('tooLarge')],
    max: amountError('tooLarge', 'VND', true),
    price: formatPrice(3180),
    tool: [localAmount('9000').text, localText('9000'), localText('1234.5'), localText(''), readAmount(localAmount('1234.5').text).value],
    far: [formatDistance(3), formatDistance(456), formatDistance(1234)],
    tenth: formatTenth(21),
    sen: [(await dataAnswer('500 pataca bằng bao nhiêu tiền việt'))?.content, (await dataAnswer('2 triệu bằng bao nhiêu mop'))?.content],
  }));
  process.exit(0);
}

const run = (lang) => JSON.parse(execFileSync(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, KIEU_SO: lang }, encoding: 'utf8' }));

test('tiếng Việt: dấu chấm ngăn hàng nghìn, dấu phẩy cho phần lẻ; số viết ra đọc lại được đúng', () => {
  const r = run('vi');
  assert.deepEqual(r.read.map(([text]) => text), ['1.500,5', '1.500,5', '1.500,5', '4.770.000', '0,0774', '0,5', '12', '1.234.567,89']);
  assert.deepEqual(r.read.map(([, plain]) => plain), ['1 500,5', '1 500,5', '1 500,5', '4 770 000', '0,0774', '0,5', '12', '1 234 567,89']);
  assert.ok(r.read.every(([, , same]) => same), 'số viết lại phải đọc ra đúng giá trị cũ');
  assert.deepEqual(r.vnd, ['0', '0', '0', '12', '1.000', '1.000', '1.235', '4.770.000', '999.999.999.999']);
  assert.deepEqual(r.foreign, ['0,00', '0,40', '0,0774', '12,00', '999,99', '1.000,00', '1.234,50', '4.770.000,00', '999.999.999.999,00']);
  assert.ok(r.back);
  assert.equal(r.tiny, '< 0,0001');
  assert.ok(r.max.includes('999.999.999.999 VND'), r.max);
  assert.equal(r.price, '3.180');
  assert.ok(r.sen[0].includes('500 MOP') && r.sen[0].includes('1.590.000 VND'), r.sen[0]);
  assert.ok(r.sen[1].includes('2.000.000 VND') && r.sen[1].includes('628,93 MOP'), r.sen[1]);
});
for (const lang of ['en', 'zh-CN']) {
  test(`${lang}: dấu phẩy ngăn hàng nghìn, dấu chấm cho phần lẻ`, () => {
    const r = run(lang);
    assert.deepEqual(r.read.map(([text]) => text), ['1,500.5', '1,500.5', '1,500.5', '4,770,000', '0.0774', '0.5', '12', '1,234,567.89']);
    assert.ok(r.read.every(([, , same]) => same));
    assert.deepEqual(r.vnd, ['0', '0', '0', '12', '1,000', '1,000', '1,235', '4,770,000', '999,999,999,999']);
    assert.deepEqual(r.foreign, ['0.00', '0.40', '0.0774', '12.00', '999.99', '1,000.00', '1,234.50', '4,770,000.00', '999,999,999,999.00']);
    assert.ok(r.back);
    assert.equal(r.tiny, '< 0.0001');
    assert.ok(r.max.includes('999,999,999,999 VND'), r.max);
    assert.equal(r.price, '3,180');
    assert.ok(r.sen[0].includes('1,590,000 VND'), r.sen[0]);
    assert.ok(r.sen[1].includes('2,000,000 VND') && r.sen[1].includes('628.93 MOP'), r.sen[1]);
  });
}
test('đọc số không bật local thì vẫn viết 1,500.50 ở mọi ngôn ngữ (biểu mẫu đăng tin và các công cụ tiền dùng bản viết theo ngôn ngữ)', () => {
  for (const lang of ['vi', 'en']) assert.deepEqual(run(lang).plainStyle.slice(0, 3), ['1,500.5', '1,234.50', '4,770,000'], lang);
});

test('Công cụ tiền, quãng đường, nhiệt độ: số viết đúng kiểu của năm ngôn ngữ; tiếng Indonesia dùng dấu chấm như tiếng Việt', () => {
  for (const lang of ['vi', 'id', 'zh-CN', 'en', 'tl']) {
    const r = run(lang);
    const dot = ['vi', 'id'].includes(lang);
    assert.deepEqual(r.tool, dot ? ['9.000', '9.000', '1.234,5', '', 1234.5] : ['9,000', '9,000', '1,234.5', '', 1234.5], lang);
    assert.deepEqual(r.far, ['10 m', '460 m', dot ? '1,2 km' : '1.2 km'], lang);
    assert.equal(r.tenth, dot ? '21,0' : '21.0', lang);
    assert.ok(r.back && r.read.every(([, , same]) => same), `${lang}: số viết lại phải đọc ra đúng giá trị cũ`);
  }
});
