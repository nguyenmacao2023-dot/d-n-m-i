import test from 'node:test';
import assert from 'node:assert/strict';
import { findPhotos, matchCrops, matchRows, keepFirst } from '../js/services/photo-split.js';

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

test('giao diện tối: tách ảnh trên nền xám đậm', () => {
  const [w, h] = [360, 700]; const data = new Uint8Array(w * h * 4).fill(0x25); let seed = 7;
  for (const [x1, x2] of [[0, 178], [182, 360]]) for (let y = 200; y < 400; y++) for (let x = x1; x < x2; x++) { seed = (seed * 48271) % 2147483647; data.fill(seed % 230, (y * w + x) * 4, (y * w + x) * 4 + 3); }
  assert.deepEqual(findPhotos(data, w, h).map((b) => [b.x1, b.y1, b.x2, b.y2]), [[0, 200, 178, 400], [182, 200, 360, 400]]);
});
const box = (x1, y1, x2, y2) => ({ x1, y1, x2, y2 });
test('khung AI lệch chiều dọc thì về đúng ảnh thật, giữ thứ tự', () => {
  const real = [box(0, 462, 358, 742), box(363, 462, 721, 742), box(0, 747, 358, 1027), box(363, 747, 721, 1027)];
  assert.deepEqual(matchCrops([box(0, 296, 362, 485), box(368, 296, 718, 483), box(0, 492, 362, 676), box(368, 492, 718, 676)], real, 721, 1505), real);
  // Hai bài trong một ảnh màn hình: bài này chỉ có ảnh thứ hai.
  assert.deepEqual(matchCrops([box(0, 375, 721, 605)], [box(0, 150, 721, 400), box(0, 584, 721, 917)], 721, 1505), [box(0, 584, 721, 917)]);
});
test('dò không đủ ảnh hoặc khớp quá xa thì giữ khung AI', () => {
  const said = [box(0, 100, 300, 300)];
  assert.deepEqual(matchCrops(said, [], 721, 1505), said);
  assert.deepEqual(matchCrops(said, [box(400, 1200, 721, 1500), box(400, 800, 721, 1100)], 721, 1505), said);
});

test('ảnh phẳng chỉ nhận khi AI đã nói có ảnh', () => {
  const [w, h] = [360, 700]; const data = new Uint8Array(w * h * 4).fill(255);
  for (let y = 200; y < 400; y++) data.fill(y < 260 ? 90 : 20, y * w * 4, (y + 1) * w * 4);
  data.fill(200, 450 * w * 4, 690 * w * 4); // nền trang xám trống, không phải ảnh
  assert.equal(findPhotos(data, w, h).length, 0);
  assert.deepEqual(findPhotos(data, w, h, true).map((b) => [b.y1, b.y2]), [[200, 400]]);
});

test('bỏ ảnh lặp và đánh lại số', () => {
  const p = (v, ratio = 1.5) => ({ ratio, dots: Array(64).fill(v) });
  assert.deepEqual(keepFirst([p(10), p(90), p(12), p(10, 0.7)]), { keep: [0, 1, 3], place: [0, 1, 0, 2] });
});

test('khung AI lệch góc nhưng nằm trong một ảnh thì lấy ảnh đó, không lấy vùng quá to', () => {
  const said = [box(178, 367, 720, 748)];
  assert.deepEqual(matchCrops(said, [box(0, 276, 721, 629), box(0, 947, 721, 1504)], 721, 1505), [box(0, 276, 721, 629)]);
  const small = [box(300, 500, 500, 650)];
  assert.deepEqual(matchCrops(small, [box(0, 232, 721, 1504), box(0, 0, 721, 120)], 721, 1505), small);
});

test('một khung cho cả hàng ảnh ghép thì tách ra từng ảnh', () => {
  const pair = [box(0, 431, 492, 912), box(497, 431, 989, 912)];
  assert.deepEqual(matchRows([box(0, 192, 945, 426)], pair, 989, 2064), pair);
  assert.equal(matchRows([box(0, 192, 400, 426)], pair, 989, 2064), null); // khung hẹp: AI chỉ một ảnh thôi
  assert.equal(matchRows([box(0, 192, 945, 426)], [box(0, 431, 989, 912)], 989, 2064), null);
});

test('chỉ có một ảnh, AI khoanh món ở giữa thì lấy trọn ảnh', () => {
  const said = [box(225, 420, 620, 770)];
  assert.deepEqual(matchCrops(said, [box(0, 431, 989, 1033)], 989, 2064), [box(0, 431, 989, 1033)]);
  assert.deepEqual(matchCrops(said, [box(0, 300, 989, 2000)], 989, 2064), said);
});

test('AI chỉ khung theo ảnh thu nhỏ cả hai chiều vẫn về đúng ảnh', () => {
  const real = [box(0, 431, 654, 1206), box(661, 431, 989, 815), box(661, 822, 989, 1206)];
  assert.deepEqual(matchCrops([box(0, 330, 462, 800), box(466, 330, 679, 520)], real, 989, 2064), real.slice(0, 2));
});
