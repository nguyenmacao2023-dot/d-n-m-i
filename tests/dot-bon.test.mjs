// Mã QR, bài rao soạn sẵn, tin đi tìm. Không gọi mạng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { qrMatrix, qrPath } from '../js/core/qr.js';
import { CATEGORIES, wantedOf, isWanted } from '../js/data/categories.js';
import vi from '../js/i18n/vi.js';

const ID = '11111111-1111-4111-8111-111111111111';
const mark = (text) => createHash('sha256').update(qrMatrix(text).map((r) => r.join('')).join('\n')).digest('hex').slice(0, 16);

test('mã QR: giống hệt những mã đã đọc lại được bằng bộ đọc jsQR', () => {
  // [chữ, số ô mỗi cạnh, dấu vân tay]. Sửa js/core/qr.js mà bài này hỏng thì phải đọc lại bằng máy trước khi đổi dấu.
  for (const [text, size, hash] of [['https://d-n-m-i-tau.vercel.app/', 29, '3c9f9807524c3af6'], [`https://d-n-m-i-tau.vercel.app/tin/${ID}`, 37, 'd95a17b07b9c004e'], ['https://d-n-m-i-tau.vercel.app/cua-hang/22222222-2222-4222-8222-222222222222', 37, 'a939243606b545c7'], ['Chợ Việt Macao', 25, 'e89a51892bfba624'], ['x'.repeat(150), 49, '9782fa7f0642d3e6'], ['x'.repeat(213), 57, 'f8a692e420006d88']])
    assert.deepEqual([qrMatrix(text).length, mark(text)], [size, hash], text.slice(0, 60));
});
test('mã QR: quá dài thì báo lỗi chứ không vẽ mã hỏng; hình vẽ chừa đủ lề trắng', () => {
  assert.throws(() => qrMatrix('x'.repeat(214)), RangeError);
  const { size, d } = qrPath('https://d-n-m-i-tau.vercel.app/');
  assert.equal(size, 29 + 8);
  const at = [...d.matchAll(/M(\d+) (\d+)/g)].flatMap(([, x, y]) => [Number(x), Number(y)]);
  assert.deepEqual([Math.min(...at), Math.max(...at)], [4, 32]);
});
test('tin đi tìm: điền sẵn đúng ô, và danh mục nào có thì có chữ cho nút', () => {
  assert.deepEqual(Object.fromEntries(CATEGORIES.map((c) => [c.slug, wantedOf(c.slug)]).filter(([, v]) => v)), {
    ...Object.fromEntries(['cho-viet', 'am-thuc', 'thanh-ly', 've-may-bay', 'cong-nghe', 'thuoc-my-pham'].map((c) => [c, { needKind: 'Cần mua' }])),
    ...Object.fromEntries(['sua-chuyen-nha', 'gui-do', 'lam-dep', 'suc-khoe', 'giay-to-dich-vu'].map((c) => [c, { needKind: 'Cần dịch vụ' }])),
    'tim-tro': { roomKind: 'Cần thuê' }, 'viec-lam': { jobKind: 'Tìm việc' }, 'rao-vat': { adType: 'Cần tìm' } });
  assert.equal(wantedOf('khong-co'), null);
  for (const c of CATEGORIES.filter((x) => wantedOf(x.slug))) {
    assert.ok(vi[`seek.want.${c.need ?? c.slug}`], c.slug);
    for (const [key, value] of Object.entries(wantedOf(c.slug))) assert.ok(c.fields.find((f) => f.key === key).options.includes(value));
    if (c.variant) assert.ok(isWanted({ category: c.slug, attributes: wantedOf(c.slug) }));
  }
});
