// Nhờ Sen làm giùm: nhận đúng câu nhờ, không nhận câu hỏi cách làm hay câu hỏi về tin người khác; việc nào cũng chỉ soạn nút, bấm mới làm.
import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.window ??= globalThis;
globalThis.addEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, documentElement: {} };
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => { store.delete(k); } };
globalThis.location ??= { hostname: 'localhost', hash: '', search: '' };
const { doAsked } = await import('../js/core/sen-lam.js');
const { runAct } = await import('../js/services/sen-lam.js');
const { readPapers } = await import('../js/core/mine.js');
const { aboutApp } = await import('../js/core/sen-app.js');

test('nhận đúng việc được nhờ', () => {
  const wrong = [];
  for (const [q, want] of [
    ['gia hạn tin giùm mình', { kind: 'renew', words: [] }], ['gia hạn tin tủ lạnh', { kind: 'renew', words: ['tu', 'lanh'] }],
    ['tin tủ lạnh của mình bán rồi', { kind: 'sold', words: ['tu', 'lanh'] }], ['đánh dấu tin phòng đã cho thuê', { kind: 'sold', words: ['phong'] }],
    ['lưu tin thứ hai giùm mình', { kind: 'save', pick: 2 }], ['lưu cái đó lại', { kind: 'save', pick: 0 }],
    ['có phòng ở taipa dưới 4000 thì báo mình', { kind: 'watch', category: 'tim-tro', area: 'taipa', max: 4000 }],
    ['khi nào có việc phụ bếp thì báo mình nha', { kind: 'watch', category: 'viec-lam', q: 'phụ bếp' }],
    ['báo mình khi có tủ lạnh cũ', { kind: 'watch', category: '', q: 'tủ lạnh' }], ['có ai bán xe đạp thì nhắn mình', { kind: 'watch', category: '', q: 'xe đạp' }],
    ['nhắc mình thẻ xanh hết hạn ngày 12/5/2027', { kind: 'paper', paper: 'the-lao-dong', date: '2027-05-12' }], ['ghi giùm hộ chiếu hết hạn ngày 3 tháng 11 năm 2028', { kind: 'paper', paper: 'ho-chieu', date: '2028-11-03' }],
  ]) { try { assert.deepEqual(doAsked(q), want); } catch { wrong.push(`${q} → ${JSON.stringify(doAsked(q))}`); } }
  assert.deepEqual(wrong, []);
});

test('câu hỏi cách làm, câu hỏi về tin người khác, chuyện khác: không coi là nhờ làm', () => {
  const wrong = ['gia hạn tin làm sao', 'gia hạn tin có mất phí không', 'gia hạn thẻ xanh', 'gia hạn thẻ xanh giùm mình', 'tin này bán rồi hả', 'tin đó còn không', 'lưu tin lại được không', 'lưu số điện thoại', 'tin đã lưu của mình',
    'có tin nhắn mới thì báo mình', 'có gì mới thì báo em', 'có bão thì báo mình', 'có ai nhắn thì báo mình', 'thẻ xanh hết hạn ngày 12/5/2027 thì gia hạn sao', 'nhắc mình thẻ xanh hết hạn ngày 31/2/2027', 'nhớ giùm mình là mình ở Taipa',
    'tìm phòng ở taipa dưới 4000', 'mình muốn bán tủ lạnh', 'bán rồi', 'tủ lạnh này ai bán'].filter((q) => doAsked(q));
  assert.deepEqual(wrong, []);
});

test('ghi hạn giấy tờ: bấm mới ghi, ghi lại thì đổi ngày chứ không thêm dòng', async () => {
  assert.equal(readPapers().length, 0);
  await runAct({ do: 'paper', id: 'the-lao-dong', more: '2027-05-12' });
  await runAct({ do: 'paper', id: 'the-lao-dong', more: '2027-06-01' });
  assert.deepEqual(readPapers().map((p) => [p.kind, p.date]), [['the-lao-dong', '2027-06-01']]);
  await assert.rejects(runAct({ do: 'xoa-het', id: 'x' }));
});

test('hỏi Sen làm giùm được gì: có mục hướng dẫn', () => {
  assert.equal(aboutApp('nhờ sen làm được những gì')?.id, 'sen-lam-giup');
});
