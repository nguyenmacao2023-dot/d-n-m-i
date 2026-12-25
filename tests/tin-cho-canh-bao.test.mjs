import test from 'node:test';
import assert from 'node:assert/strict';
import { duplicateWarnings, ageWarnings } from '../js/services/quick-rules.js';

const draft = { title: 'Ba chiếc vali kéo đã qua sử dụng', description: 'Vali nhỏ, vừa, lớn còn dùng tốt ở Taipa.', category: 'thanh-ly', posted_at: 'khoảng 9 giờ ngày 01/12/2026' };
const row = (id, over = {}) => ({ id, body: '', phone: '', seller: '', draft, ...over });

test('tin chỉ có ảnh chụp vẫn dò được trùng theo bản đã viết', () => {
  assert.match(duplicateWarnings(row(1, { seller: 'Loan' }), [row(2, { seller: 'Loan' })])[0], /cùng người bán/);
  assert.match(duplicateWarnings(row(1, { seller: 'Loan' }), [row(2, { seller: 'Bình' })])[0], /người khác/);
  assert.match(duplicateWarnings(row(1), [row(2)])[0], /gửi hai lần/);
  assert.deepEqual(duplicateWarnings(row(1), [row(2, { draft: { title: 'Bánh chưng nóng nhà làm', description: 'Giao tận nơi buổi tối.' } })]), []);
});

test('bài gốc đăng lâu thì nhắc, đồ ăn và việc làm nhắc sớm hơn', () => {
  const now = Date.parse('2026-12-10T12:00:00+08:00');
  assert.deepEqual(ageWarnings(row(1), now), []);
  assert.match(ageWarnings(row(1, { draft: { ...draft, category: 'viec-lam' } }), now)[0], /9 ngày/);
  assert.match(ageWarnings(row(1), now + 6 * 86400000)[0], /15 ngày/);
  assert.deepEqual(ageWarnings(row(1, { draft: null }), now), []);
});
