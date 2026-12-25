// Khung giờ của giao diện. Chạy: node --test tests/gio-macao.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { periodAt, PERIODS } from '../js/core/theme.js';

const at = (clock) => periodAt(new Date(`2026-12-25T${clock}:00+08:00`));
test('buổi tính theo giờ Macao, đúng ở từng mốc đổi', () => {
  assert.deepEqual(['00:00', '04:59', '05:00', '11:59', '12:00', '16:59', '17:00', '20:59', '21:00', '23:59'].map(at),
    ['night', 'night', 'morning', 'morning', 'afternoon', 'afternoon', 'evening', 'evening', 'night', 'night']);
  assert.equal(periodAt(new Date('2026-12-25T13:00:00Z')), 'night'); // 21 giờ ở Macao dù máy đặt múi giờ khác
});
test('khung giờ xếp tăng dần và nằm trong ngày', () => {
  const hours = PERIODS.map(([, h]) => h);
  assert.deepEqual(hours, [...hours].sort((a, b) => a - b));
  assert.ok(hours.every((h) => h >= 0 && h < 24));
});
