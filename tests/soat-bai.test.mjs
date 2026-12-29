// Người soát bài, soát ảnh và khuôn viết chung.
import test from 'node:test';
import assert from 'node:assert/strict';
import { strayNumbers, noAccent, KHUON } from '../supabase/functions/_chung/khuon.js';
import { applyEdit, readPhotoCheck, NOT_CHECKED } from '../supabase/functions/viet-tin/soat.js';
import { CATEGORIES } from '../js/data/categories.js';

test('số lạ: bắt số tự đặt, không bắt nhầm cách ghi tắt', () => {
  assert.deepEqual(strayNumbers('Phòng 1.600 MOP, cọc 2 tháng, 25 m²', 'phong 1k6 coc 2 thang'), ['25']);
  assert.deepEqual(strayNumbers('Giá 200, 12.500, 9000, 3.000.000', '2 trăm, 12k5, 9k, 3 triệu'), []);
  assert.deepEqual(strayNumbers('Bán bàn 150', 'ban ban 100'), ['150']);
});
test('chưa bỏ dấu', () => { assert.equal(noAccent('Ban tu lanh cu con tot'), true); assert.equal(noAccent('Bán tủ lạnh cũ còn tốt'), false); assert.equal(noAccent('iPhone 13'), false); });
test('khuôn viết chỉ ghi danh mục có thật', () => { const slugs = CATEGORIES.map((c) => c.slug); for (const slug of Object.keys(KHUON)) assert.ok(slugs.includes(slug), slug); });

const draft = { verdict: 'ask', ask_message: 'Giá bao nhiêu ạ?', posted_at: 'x', seller: 'Lan', phone: '66551203', category: 'am-thuc', title: 'Bán bún', description: 'Có bán bún và chả.', price: '', currency: 'MOP', area: '', attributes: [], warnings: ['Thiếu giá'], shots: [0], goc: '',
  crops: [{ shot: 0, x1: 1, y1: 1, x2: 90, y2: 90 }], items: [{ name: 'Bún', price: '45', unit: 'tô', photo: 2 }, { name: 'Chả', price: '30', unit: '', photo: 1 }] };
const opts = { slugs: ['am-thuc'], shotCount: 1, sentAt: '2026-12-27T00:00:00Z', hasPhone: false, body: '' };
const fixed = { facts: ['Bún 50 một tô', 'Chả 30', 'Bán 7h đến 11h'], verdict: 'ready', ask_message: '', title: 'Bún chả nóng mỗi sáng', description: 'Bún chả nấu mỗi sáng.\n\n• Bán từ 7h đến 11h\nLiên hệ: 6655 1203', price: '', currency: 'MOP', area: 'taipa', items: [{ name: 'Bún', price: '50', unit: 'tô' }, { name: 'Chả', price: '30', unit: '' }], attributes: [], warnings: [] };

test('soát xong: sửa giá, bù giờ bán, giữ khung ảnh, người bán, số điện thoại và ảnh của từng món', () => {
  const got = applyEdit(draft, JSON.stringify(fixed), opts);
  assert.deepEqual([got.verdict, got.title, got.items.map((i) => [i.price, i.photo]), got.crops, got.seller, got.phone, got.area, got.warnings, got.checked], ['ask', 'Bún chả nóng mỗi sáng', [['50', 2], ['30', 1]], draft.crops, 'Lan', '66551203', 'taipa', ['Thiếu giá'], true]); // nháp "ask" có cảnh báo: người duyệt tự quyết
  assert.doesNotMatch(got.description, /6655/);
});
test('người soát không được xóa cảnh báo của bản nháp, hay tự nâng "ask" có cảnh báo thành "ready"', () => {
  const scam = { ...draft, ask_message: 'Cọc bao nhiêu?', warnings: ['Đòi chuyển cọc trước khi xem phòng: nghi lừa đảo.'] };
  const got = applyEdit(scam, JSON.stringify({ ...fixed, warnings: ['Ảnh mờ'] }), opts);
  assert.deepEqual([got.verdict, got.ask_message, got.warnings], ['ask', 'Cọc bao nhiêu?', ['Đòi chuyển cọc trước khi xem phòng: nghi lừa đảo.', 'Ảnh mờ']]);
  assert.equal(applyEdit({ ...draft, warnings: [] }, JSON.stringify(fixed), opts).verdict, 'ready'); // nháp không cảnh báo gì thì vẫn được nâng
  assert.deepEqual(applyEdit(scam, JSON.stringify({ ...fixed, warnings: scam.warnings }), opts).warnings, scam.warnings); // không ghi hai lần
});
test('người soát tự thêm số không có trong bài gốc thì nhắc người duyệt', () => { assert.match(applyEdit(draft, JSON.stringify({ ...fixed, description: 'Bún chả nóng, giao hàng phí 15.' }), opts).warnings[0], /15/); });
test('bài ghi đã bán thì người soát cũng không cho đăng ngay', () => { assert.equal(applyEdit(draft, JSON.stringify({ ...fixed, description: 'Đã bán hết hàng rồi nhé mọi người.' }), opts).verdict, 'ask'); });
test('trả lời hỏng thì giữ nháp và nói là chưa soát', () => { for (const bad of ['', 'x', '{}', JSON.stringify({ ...fixed, facts: [] }), JSON.stringify({ ...fixed, title: '' })]) assert.deepEqual(applyEdit(draft, bad, opts), { ...draft, warnings: [NOT_CHECKED, 'Thiếu giá'] }); });
test('soát ảnh: bỏ ảnh hỏng, khung gọt vô lý thì giữ nguyên, ảnh bìa phải là ảnh được giữ', () => {
  const box = { x1: 0, y1: 10, x2: 100, y2: 90 };
  assert.deepEqual(readPhotoCheck(JSON.stringify({ photos: [{ i: 0, keep: false }, { i: 1, keep: true, trim: box }, { i: 2, keep: true, trim: { x1: 40, y1: 40, x2: 50, y2: 50 } }], cover: 0 }), 3),
    { photos: [{ keep: false, trim: { x1: 0, y1: 0, x2: 100, y2: 100 } }, { keep: true, trim: box }, { keep: true, trim: { x1: 0, y1: 0, x2: 100, y2: 100 } }], cover: 1 });
  assert.equal(readPhotoCheck('{"photos":[{"i":0,"keep":true}]}', 2), null);
});
