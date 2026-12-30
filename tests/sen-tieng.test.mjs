// Sen nhận ra người hỏi viết tiếng gì; tiếng Việt không dấu không được nhận nhầm.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tongueOf, keepsTongue } from '../js/core/sen-tieng.js';

test('nhận đúng tiếng Trung, Tagalog, Indonesia, Anh, Việt', () => {
  for (const [q, want] of [
    ['氹仔有房間出租嗎', 'zh'], ['我想找工作', 'zh'], ['巴士26A几点到', 'zh'],
    ['May kwarto ba sa Taipa?', 'tl'], ['Saan ako makakahanap ng trabaho dito?', 'tl'], ['magkano ang upa ng bahay', 'tl'], ['Paano mag-post ng benta?', 'tl'], ['salamat po', 'tl'],
    ['Saya cari kamar di Taipa', 'id'], ['Bagaimana cara kirim uang ke Indonesia?', 'id'], ['ada lowongan kerja tidak', 'id'], ['terima kasih', 'id'], ['Paspor saya hampir habis, perpanjang di mana?', 'id'], ['Bagaimana cara ganti kata sandi?', 'id'], ['Magkano ang palitan ng MOP sa piso ngayon?', 'tl'],
    ['Where can I find a cheap room?', 'en'], ['how do I post an ad', 'en'], ['is there any job near Taipa', 'en'], ['bus 26A what time is the last one', 'en'],
    ['có phòng trọ ở Taipa không', 'vi'], ['Sen ơi', 'vi'],
  ]) assert.equal(tongueOf(q), want, q);
});

test('tiếng Việt không dấu, câu ngắn, câu lẫn tên riêng: không đoán bừa', () => {
  for (const q of ['co phong tro o taipa khong', 'tim viec lam them', 'ban tu lanh cu', 'ko co ai ban ha', 'di xe buyt may', 'mua do o dau', 'ok', 'taipa', '2000', 'may gio roi', 'toi can mua noi com', 'xe 26a', 'the xanh het han', 'an gi ngon', 'ba con noi gi ve gui do', 'cho minh hoi', 'hello', 'room', 'tim job o macao', 'co room nao khong', 'last time di choi o dau', 'gui money ve nha', 'i can do']) assert.equal(tongueOf(q), null, q);
});

test('câu nối ngắn giữ tiếng của câu trước; câu có dấu tiếng Việt thì không', () => {
  assert.ok(keepsTongue('ok'));
  assert.ok(keepsTongue('Taipa'));
  assert.ok(!keepsTongue('ừ'));
  assert.ok(!keepsTongue('co phong nao re hon khong'));
});
