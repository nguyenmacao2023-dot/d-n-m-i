// Đường dẫn ký sẵn cho kho video (Cloudflare R2, kiểu S3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { presign } from '../supabase/functions/video/r2.js';

test('ký đúng ví dụ mẫu công bố của AWS', async () => {
  const url = new URL(await presign({ method: 'GET', host: 'examplebucket.s3.amazonaws.com', path: '/test.txt', region: 'us-east-1', keyId: 'AKIAIOSFODNN7EXAMPLE', secret: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', expires: 86400, now: new Date('2013-05-24T00:00:00Z') }));
  assert.equal(url.searchParams.get('X-Amz-Signature'), 'aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404');
  assert.equal(url.searchParams.get('X-Amz-SignedHeaders'), 'host');
});

test('tải lên thì khóa cả loại tệp và dung lượng vào chữ ký', async () => {
  const base = { method: 'PUT', host: 'acc.r2.cloudflarestorage.com', path: '/kho/a.mp4', keyId: 'k', secret: 's', expires: 600, now: new Date('2026-01-01T00:00:00Z') };
  const sign = async (headers) => new URL(await presign({ ...base, headers })).searchParams;
  const one = await sign({ 'content-type': 'video/mp4', 'content-length': '100' });
  assert.equal(one.get('X-Amz-SignedHeaders'), 'content-length;content-type;host');
  assert.equal(one.get('X-Amz-Expires'), '600');
  const bigger = await sign({ 'content-type': 'video/mp4', 'content-length': '101' });
  assert.notEqual(one.get('X-Amz-Signature'), bigger.get('X-Amz-Signature'));
  assert.ok(!String(one).includes('secret'));
});
