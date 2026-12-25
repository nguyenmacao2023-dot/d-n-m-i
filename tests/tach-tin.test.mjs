import test from 'node:test';
import assert from 'node:assert/strict';
import { splitParts } from '../scripts/tach-tin.mjs';

test('mỗi bài chỉ giữ ảnh màn hình của mình và khung cắt được đánh số lại', () => {
  const [a, b] = splitParts([{ title: 'a', shots: [0], crops: [{ shot: 0, x1: 1 }] }, { title: 'b', crops: [{ shot: 2, x1: 3 }, { shot: 1, x1: 2 }] }]);
  assert.deepEqual(a.shots, [0]);
  assert.deepEqual(b.shots, [1, 2]);
  assert.deepEqual(b.draft.crops.map((c) => c.shot), [1, 0]);
});

test('bài không rõ ảnh nào thì báo lỗi', () => assert.throws(() => splitParts([{ crops: [] }])));
