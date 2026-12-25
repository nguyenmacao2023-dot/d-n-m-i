// Tính lương, chia tiền phòng, câu tiếng Quảng Đông, tin tương tự. Không gọi mạng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { convertPay, belowMinimum, MIN_WAGE, PERS, share, splitBill } from '../js/core/pay.js';
import { nearVi } from '../js/core/jyutping.js';
import { PHRASES } from '../js/data/phrases.js';
import { alike } from '../js/services/ranking.js';
import { CATEGORIES } from '../js/data/categories.js';
import { ALL } from '../js/data/law.js';
import vi from '../js/i18n/vi.js';

test('đổi lương: mức đã nhập giữ nguyên, đổi đi đổi lại không lệch', () => {
  const work = { hours: 8, days: 6 };
  assert.deepEqual(convertPay({ amount: 45, per: 'giờ', ...work }), { 'giờ': 45, 'ngày': 360, 'tuần': 2160, 'tháng': 9360 });
  for (const per of PERS) {
    const once = convertPay({ amount: 7777, per, hours: 9.5, days: 5 });
    assert.equal(once[per], 7777);
    for (const other of PERS) assert.ok(Math.abs(convertPay({ amount: once[other], per: other, hours: 9.5, days: 5 })[per] - 7777) < 1e-6, `${per} -> ${other}`);
  }
});

test('lương tối thiểu trong mã trùng với bài luật đã kiểm nguồn, và danh mục Việc làm dùng đúng bốn cách tính đó', () => {
  const article = ALL.find((a) => a.id === 'luong-toi-thieu');
  const text = JSON.stringify(article);
  for (const n of Object.values(MIN_WAGE)) assert.ok(text.includes(n.toLocaleString('en-US')) || text.includes(n.toLocaleString('de-DE')), `bài luật không có số ${n}`);
  assert.deepEqual(CATEGORIES.find((c) => c.slug === 'viec-lam').fields.find((f) => f.isUnit).options, PERS);
  assert.deepEqual([belowMinimum(7000, 'tháng'), belowMinimum(7280, 'tháng'), belowMinimum(34.5, 'giờ')], [280, 0, 0.5]);
});

test('chia tiền: cộng lại luôn đúng bằng tổng, chia theo số ngày, người không ở ngày nào chỉ trả tiền phòng', () => {
  const sum = (list) => Math.round(list.reduce((a, b) => a + b, 0) * 10) / 10;
  for (const total of [0, 0.1, 1, 100, 233.4, 3500, 9999.9]) for (const w of [[1, 1, 1], [30, 30, 12], [31, 7], [1, 0, 0], Array(12).fill(30), [1, 2, 3, 4, 5, 6, 7]]) {
    const parts = share(total, w);
    assert.equal(sum(parts), total, `${total} chia ${w}`);
    assert.ok(parts.every((p, i) => p >= 0 && (w[i] > 0 || p === 0)));
  }
  assert.deepEqual(share(100, [0, 0]), [0, 0]);
  const parts = splitBill({ rent: 3000, bills: 300 }, [30, 15, 0]);
  assert.deepEqual(parts, [{ rent: 1000, bills: 200, total: 1200 }, { rent: 1000, bills: 100, total: 1100 }, { rent: 1000, bills: 0, total: 1000 }]);
});

test('cách đọc gần giống kiểu Việt: các câu quen thuộc', () => {
  const cases = { 'nei5 hou2': 'nẩy hẩu', 'm4 goi1': 'ừm cói', 'do1 ze6': 'tó chẹ', 'gei2 do1 cin2': 'cẩy tó xỉn', 'jyut6 naam4 jan4': 'uyệt nàm yằn', 'sik6 faan6': 'sịch phạn', 'ng5 luk6 cat1': 'ửng lục xắt', 'gwong2 dung1 waa2': 'quỏng túng wả', 'jyun4': 'uyền' };
  for (const [from, to] of Object.entries(cases)) assert.equal(nearVi(from), to.normalize('NFC'), from);
});

test('danh sách câu: đủ năm phần, số âm khớp số chữ Hán, âm nào cũng đổi được, không câu nào lặp trong nhóm', () => {
  for (const g of PHRASES) {
    assert.ok(vi[`phrase.${g.id}`], `thiếu tên nhóm ${g.id}`);
    assert.equal(new Set(g.list.map((p) => p[0])).size, g.list.length, `nhóm ${g.id} có câu lặp`);
    for (const p of g.list) {
      assert.ok(p.length === 5 && p.every((x) => typeof x === 'string' && x.trim()), p[0]);
      assert.equal(p[1].match(/[a-z]+[1-6]/g).length, [...p[0].replace(/[^\p{Script=Han}]/gu, '')].length, p[0]);
      assert.ok(!/\d/.test(nearVi(p[1])), `chưa đổi được: ${p[1]} -> ${nearVi(p[1])}`);
    }
  }
});

test('tin tương tự: cùng kiểu trước, rồi khu vực, rồi giá; bỏ tin của cùng người, tin khác chiều tuyển và tìm việc', () => {
  const at = (h) => new Date(Date.now() - h * 3600000).toISOString();
  const room = (id, more = {}) => ({ id, ownerId: `chu-${id}`, area: 'taipa', price: 3000, currency: 'MOP', publishedAt: at(1), attributes: { roomType: 'Phòng riêng', payPer: 'tháng' }, ...more });
  const l = room('goc');
  const items = [room('khac-kieu', { attributes: { roomType: 'Căn hộ', payPer: 'tháng' } }), room('khac-khu', { area: 'cotai' }), room('gia-xa', { price: 9000 }), room('giong-nhat'), room('cua-minh', { ownerId: 'chu-goc' })];
  assert.deepEqual(alike(l, items, { kind: 'roomType' }).map((x) => x.id), ['giong-nhat', 'gia-xa', 'khac-khu', 'khac-kieu']);
  const job = (id, jobKind) => room(id, { attributes: { jobKind, jobType: 'Thời vụ' } });
  assert.deepEqual(alike(job('a', 'Tìm việc'), [job('b', 'Tuyển người'), job('c', 'Tìm việc')], { kind: 'jobType', variant: 'jobKind' }).map((x) => x.id), ['c']);
  assert.equal(alike(l, Array.from({ length: 9 }, (_, i) => room(`x${i}`))).length, 4);
});
