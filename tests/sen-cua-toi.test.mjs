// Sen trả lời về đồ của chính người hỏi và nhớ điều được dặn: nhận đúng câu, không cướp câu hỏi cách làm, và mọi câu trả lời đều ở lại trên máy.
import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.window ??= globalThis;
globalThis.addEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, documentElement: {} };
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => { store.delete(k); } };
globalThis.location ??= { hostname: 'localhost', hash: '', search: '' };
globalThis.fetch = async () => Response.json([]);
const { mineAsked, rememberAsked, recallAsked, forgetAsked } = await import('../js/core/sen-cua-toi.js');
const { remember, recall, forget, notesLine } = await import('../js/services/sen-cua-toi.js');
const { MAX_SEN_NOTES } = await import('../js/core/mine.js');
const { aboutApp } = await import('../js/core/sen-app.js');
const { todayFacts } = await import('../js/services/sen-du-lieu.js');

test('hỏi về đồ của mình: nhận đúng loại', () => {
  const wrong = [];
  for (const [q, kind] of [
    ['tin của mình sao rồi', 'ads'], ['tin minh dang con han khong', 'ads'], ['mình đang đăng mấy tin', 'ads'], ['tin nào của mình sắp hết hạn', 'ads'], ['sen ơi xem tin của tôi', 'ads'], ['tin của em còn mấy ngày nữa hết hạn', 'ads'],
    ['tin mình đã lưu', 'saved'], ['xem mấy tin đã lưu của mình', 'saved'], ['mình đã lưu những tin nào', 'saved'],
    ['tìm kiếm đã lưu của mình', 'searches'], ['mình đang lưu tìm kiếm nào', 'searches'],
    ['quán của mình tuần này có ai xem không', 'shop'], ['cửa hàng của tôi có bao nhiêu người theo dõi', 'shop'], ['tiệm mình dạo này sao rồi', 'shop'],
    ['có ai gợi ý phòng cho mình chưa', 'offers'], ['tin tìm phòng của mình có ai gợi ý chưa', 'offers'],
  ]) if (mineAsked(q) !== kind) wrong.push(`${q} → ${mineAsked(q)}; cần ${kind}`);
  assert.deepEqual(wrong, []);
});

test('câu hỏi cách làm và chuyện khác: không nhận nhầm', () => {
  const wrong = ['tin đã lưu xem ở đâu', 'sao tin mình không thấy', 'làm sao xóa tin của mình', 'tin của mình bị ẩn rồi', 'phòng trọ ở taipa', 'quán phở ở đâu', 'tin nhắn của mình', 'có tin nhắn mới không', 'mình muốn đăng tin', 'tin tức hôm nay',
    'quán của chị Lan ở đâu', 'cửa hàng tiện lợi gần đây', 'giấy tờ của tôi còn bao lâu', 'mở cửa hàng làm sao', 'gợi ý cho mình đi', 'gợi ý cho em chỗ ăn', 'lưu tin lại được không'].filter((q) => mineAsked(q));
  assert.deepEqual(wrong, []);
});

test('dặn Sen nhớ: chỉ khi nói rõ là nhờ nhớ', () => {
  assert.equal(rememberAsked('nhớ giùm mình là mình ở Taipa, làm phụ bếp'), 'mình ở Taipa, làm phụ bếp');
  assert.equal(rememberAsked('Sen ơi ghi nhớ nha: mẹ mình không ăn được cay.'), 'mẹ mình không ăn được cay');
  assert.equal(rememberAsked('nho giup toi toi nghi thu ba'), 'toi nghi thu ba');
  for (const q of ['nhớ nhà quá sen ơi', 'sen có nhớ mình không', 'mình nhớ mẹ', 'nhớ giùm mình', 'sen nhớ gì về mình', 'nhớ mua sữa ở đâu rẻ', 'nhớ giùm mình mật khẩu là gì?']) assert.equal(rememberAsked(q), null, q);
  for (const q of ['sen nhớ gì về mình', 'Sen đang nhớ những gì về tôi vậy']) assert.ok(recallAsked(q), q);
  for (const q of ['quên hết đi', 'sen ơi quên hết đi nha', 'xóa hết những điều sen đã nhớ', 'đừng nhớ gì về mình nữa']) assert.ok(forgetAsked(q), q);
  for (const q of ['mình quên mật khẩu', 'quên hết đường về rồi', 'sen quên mình rồi hả']) assert.ok(!forgetAsked(q), q);
});

test('ghi, kể lại, gửi kèm cho AI, rồi quên: số điện thoại bị che, tối đa năm điều, câu trả lời ở lại trên máy', () => {
  const kept = remember('mình ở Taipa, số mình là 6612 3456');
  assert.ok(kept.private && kept.content.includes('mình ở Taipa') && !/6612|3456/.test(kept.content), kept.content);
  assert.match(notesLine(), /^NGƯỜI HỎI ĐÃ DẶN SEN NHỚ: mình ở Taipa/);
  assert.ok(todayFacts('có gì ăn').includes('NGƯỜI HỎI ĐÃ DẶN SEN NHỚ'), 'AI phải được biết điều đã dặn');
  assert.ok(recall().content.includes('mình ở Taipa') && recall().private);
  for (let i = 0; i < MAX_SEN_NOTES; i += 1) remember(`điều số ${i} cần nhớ`);
  assert.equal(JSON.parse(store.get([...store.keys()].find((k) => k.includes('senNotes')))).length, MAX_SEN_NOTES);
  assert.ok(forget().private);
  assert.equal(notesLine(), '');
  assert.ok(!todayFacts('có gì ăn').includes('DẶN SEN NHỚ'));
});

test('mục hướng dẫn về việc Sen nhớ: hỏi là ra', () => {
  assert.equal(aboutApp('sen có nhớ được chuyện mình kể không')?.id, 'sen-nho');
});
