import test from 'node:test';
import assert from 'node:assert/strict';
import { findPhotos } from '../js/services/photo-split.js';

/** Màn hình giả nền trắng; noise: ảnh nhiều chi tiết, ngược lại là nền phẳng. */
function screen(blocks, width = 360, height = 700) {
  const data = new Uint8Array(width * height * 4).fill(255);
  let seed = 1;
  for (const [x1, y1, x2, y2, noise] of blocks) for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) {
    seed = (seed * 48271) % 2147483647;
    data.fill(noise ? seed % 200 : 90, (y * width + x) * 4, (y * width + x) * 4 + 3);
  }
  return findPhotos(data, width, height).map((b) => [b.x1, b.y1, b.x2, b.y2]);
}

test('tách ảnh ghép, giữ nguyên ảnh cao bên trái', () => {
  assert.deepEqual(screen([[0, 100, 238, 500, true], [242, 100, 360, 298, true], [242, 302, 360, 500, true]]),
    [[0, 100, 238, 500], [242, 100, 360, 298], [242, 302, 360, 500]]);
});
test('bỏ nền màu phẳng, ảnh đại diện nhỏ và màn hình không có ảnh', () => {
  assert.deepEqual(screen([[0, 100, 360, 400, false], [10, 450, 50, 490, true]]), []);
  assert.deepEqual(screen([]), []);
});
