// Vị trí ẩn trong video gửi ở chat phải bị xóa trước khi tải lên. Chạy: node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { withoutPlace } from '../js/core/video.js';

const bytesOf = async (blob) => Buffer.from(await blob.arrayBuffer());
const box = (type, ...parts) => { const body = Buffer.concat(parts.map((p) => (Buffer.isBuffer(p) ? p : Buffer.from(p, 'latin1')))); const head = Buffer.alloc(8); head.writeUInt32BE(body.length + 8); head.write(type, 4, 'latin1'); return Buffer.concat([head, body]); };
const POINT = '+22.20561+113.54789+005.000/';
const FILE = [box('ftyp', 'isom0000'), box('mdat', `hinh ${POINT} khong phai mo ta`)];
const clean = async (parts, type = 'video/mp4') => { const before = Buffer.concat(parts); return { before, after: await bytesOf(await withoutPlace(new Blob([before], { type }))) }; };

test('ba kiểu ghi tọa độ của điện thoại đều bị xóa, phần còn lại giữ nguyên từng byte', async () => {
  const loci = Buffer.alloc(30, 7);
  const kinds = {
    '©xyz (Android)': box('moov', box('udta', box('\u00a9xyz', '\0\x12\x15\xc7', POINT))),
    'khóa của Apple': box('moov', box('trak', box('mdia', 'x')), box('meta', box('keys', 'com.apple.quicktime.location.ISO6709'), box('ilst', POINT))),
    'loci (3GPP)': box('moov', box('udta', box('loci', loci))),
  };
  for (const [name, moov] of Object.entries(kinds)) {
    for (const parts of [[FILE[0], moov, FILE[1]], [...FILE, moov]]) {
      const { before, after } = await clean(parts, 'video/quicktime');
      assert.equal(after.length, before.length, name);
      const at = parts.slice(0, parts.indexOf(moov)).reduce((n, p) => n + p.length, 0);
      const inside = after.subarray(at, at + moov.length).toString('latin1');
      assert.doesNotMatch(inside, /22\.20561|113\.54789/, name);
      if (name.startsWith('loci')) assert.ok(!after.subarray(at + 28, at + moov.length).some((b) => b === 7), 'loci còn số');
      assert.deepEqual(after.subarray(0, at), before.subarray(0, at), name);
      assert.deepEqual(after.subarray(at + moov.length), before.subarray(at + moov.length), `${name}: hình và tiếng không được đổi`);
    }
  }
});

test('thẻ GPS trong XMP cũng bị xóa', async () => {
  const { after } = await clean([...FILE, box('uuid', '<x exif:GPSLatitude="22,12.3366N" exif:GPSLongitude="113,32.8734E" tiff:Make="May 12"/>')]);
  assert.doesNotMatch(after.toString('latin1'), /22,12|113,32/);
  assert.match(after.toString('latin1'), /May 12/);
  const inUdta = await clean([...FILE, box('moov', box('udta', box('XMP_', '<x exif:GPSLatitude="22,12.3366N"/>')))]); // phần mềm dựng phim ghi vào đây
  assert.doesNotMatch(inUdta.after.toString('latin1'), /22,12/);
});

test('video không có tọa độ, tệp hỏng, tệp webm: trả lại nguyên tệp', async () => {
  const plain = new Blob([...FILE, box('moov', box('udta', box('name', 'phong tro 12 m2')))], { type: 'video/mp4' });
  assert.equal(await withoutPlace(plain), plain);
  const broken = new Blob([FILE[0], Buffer.from([255, 255, 255, 255]), 'moov'], { type: 'video/mp4' });
  assert.equal(await withoutPlace(broken), broken);
  const webm = new Blob([POINT], { type: 'video/webm' });
  assert.equal(await withoutPlace(webm), webm);
});

test('tệp MP4 thật: hết tọa độ, vẫn cùng độ dài', async () => {
  const before = await readFile(new URL('./mau/video-co-vi-tri.mp4', import.meta.url));
  assert.match(before.toString('latin1'), /\+22\.20561\+113\.54789/);
  const after = await bytesOf(await withoutPlace(new Blob([before], { type: 'video/mp4' })));
  assert.equal(after.length, before.length);
  assert.match(after.toString('latin1'), /\+00\.00000\+000\.00000/);
});
