// Tiền quê nhà ở Tính lương và So chỗ gửi tiền: tiền Việt, peso, rupiah.
import test from 'node:test';
import assert from 'node:assert/strict';

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v), removeItem: (k) => saved.delete(k) };
const { homeCode, saveHome, roundHome } = await import('../js/services/rates.js');
const { readRate } = await import('../js/core/amount.js');

test('chọn tiền quê nhà một lần thì mọi trang cùng nhớ, không làm mất loại ngoại tệ đã chọn; giá trị lạ bị bỏ', () => {
  assert.equal(homeCode(), 'VND');
  localStorage.setItem('ctm17:ratesView', JSON.stringify({ code: 'HKD', open: true }));
  saveHome('PHP');
  assert.equal(homeCode(), 'PHP');
  assert.deepEqual(JSON.parse(saved.get('ctm17:ratesView')), { code: 'HKD', open: true, to: 'PHP' });
  saveHome('XYZ');
  assert.equal(homeCode(), 'PHP');
});

test('tỷ giá peso ba, bốn số lẻ là số lẻ; tiền Việt, rupiah vẫn đọc là hàng nghìn', () => {
  assert.equal(readRate('7.135', 'PHP').value, 7.135);
  assert.equal(readRate('7,1352', 'PHP').value, 7.1352);
  assert.equal(readRate('7.1', 'PHP').value, 7.1);
  assert.equal(readRate('3.180', 'VND').value, 3180);
  assert.equal(readRate('2,050', 'IDR').value, 2050);
  assert.equal(readRate('7.135', 'PHP', true).text, '7,135', 'tiếng Việt viết lại bằng dấu phẩy');
  assert.equal(readRate(readRate('7.135', 'PHP', true).text, 'PHP', true).value, 7.135, 'viết lại rồi đọc lại vẫn là bảy phẩy');
  assert.equal(readRate('3180', 'VND', true).text, '3.180');
  assert.equal(readRate('abc', 'PHP').error, 'invalid');
});

test('số ước tính: tiền Việt và rupiah tới nghìn, peso tới đồng', () => {
  assert.deepEqual([roundHome(71750, 'IDR'), roundHome(111300, 'VND'), roundHome(248.5, 'PHP')], [72000, 111000, 249]);
});
