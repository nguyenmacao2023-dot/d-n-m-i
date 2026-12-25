import test from 'node:test';
import assert from 'node:assert/strict';
import { guessTyped } from '../js/services/quick-rules.js';

const rows = [
  ['ban hoc cu 100 o taipa lh 66123456', { category: 'thanh-ly', price: '100', area: 'taipa', title: 'Ban hoc cu 100 o taipa' }],
  ['Phòng cho nữ thuê ở gần cửa khẩu, 1800 một tháng, bao điện nước, ai cần ib em 62345678', { category: 'tim-tro', price: '1800' }],
  ['Còn 3 suất chân gà 50 cái, alo em ship liền', { category: 'am-thuc', price: '50' }],
  ['cần tuyển 1 bạn nữ phụ quán ăn, lương 60 một giờ, làm ở cotai', { category: 'viec-lam', price: '60', area: 'cotai' }],
  ['thanh ly tu lanh con moi 500 hkd ai lay alo', { category: 'thanh-ly', price: '500', currency: 'HKD', title: 'Thanh ly tu lanh con moi 500 hkd' }],
];
for (const [text, want] of rows) {
  test(`đoán từ chữ gõ vội: ${text.slice(0, 30)}`, () => {
    const got = guessTyped(text);
    for (const [key, value] of Object.entries(want)) assert.equal(got[key], value, key);
  });
}
