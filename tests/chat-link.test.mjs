// Link về chính web trong tin nhắn thành nút bấm được; link ngoài vẫn là chữ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { splitLinks } from '../js/services/links.js';

test('link về chính web: tách ra, giữ chữ hai bên, bỏ dấu câu dính sau', () => {
  assert.deepEqual(splitLinks('Xem ở https://d-n-m-i-tau.vercel.app/#/danh-muc/tim-tro. Cảm ơn'), [{ text: 'Xem ở ' }, { hash: '#/danh-muc/tim-tro' }, { text: '. Cảm ơn' }]);
  assert.deepEqual(splitLinks('https://d-n-m-i-tau.vercel.app/'), [{ hash: '#/' }]);
  assert.deepEqual(splitLinks('a https://d-n-m-i-git-preview-ui-nguyenmacao.vercel.app/#/xe-buyt b'), [{ text: 'a ' }, { hash: '#/xe-buyt' }, { text: ' b' }]);
});
test('link ngoài, link giả tên máy, link có đường lạ: vẫn là chữ', () => {
  for (const text of ['xem https://la.example/#/x', 'https://d-n-m-i-tau.vercel.app.evil.com/#/x', 'https://user@d-n-m-i-tau.vercel.app/#/x', 'https://d-n-m-i-tau.vercel.app/quyen-rieng-tu.html', 'không có link'])
    assert.deepEqual(splitLinks(text), [{ text }], text);
});
test('chữ rỗng', () => { assert.deepEqual(splitLinks(''), []); assert.deepEqual(splitLinks(null), []); });
