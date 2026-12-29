// Xóa bài, xóa tin mà mất câu trả lời: bấm lại phải dọn được ảnh, dù database không còn danh sách ảnh.
import test from 'node:test';
import assert from 'node:assert/strict';

const ME = '00000001-1111-4111-8111-111111111111';
const ID = '00000020-1111-4111-8111-111111111111';
const store = new Map([['ctm17:auth', JSON.stringify({ access_token: 't', refresh_token: 'r', expiresAt: Date.now() + 3.6e6, user: { id: ME, email: 'a@x.test' } })]]);
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.window = Object.assign(new EventTarget(), { localStorage: globalThis.localStorage });
globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'hidden', documentElement: { dataset: {} } });
globalThis.location = { origin: 'http://localhost', pathname: '/', hostname: 'localhost', hash: '', search: '' };

let there = true; let lose = true; const removed = [];
globalThis.fetch = async (url, { method = 'GET', body } = {}) => {
  const path = new URL(url).pathname;
  if (path.endsWith('/profiles')) return Response.json([{ display_name: 'An' }]);
  if (path.endsWith('/post_media') || path.endsWith('/listing_images')) return Response.json(there ? [{ storage_path: `${ME}/a.jpg` }] : []);
  if (path.startsWith('/storage/v1/object/') && method === 'DELETE') { removed.push(JSON.parse(body).prefixes); return Response.json([]); }
  if (method === 'DELETE') {
    const had = there;
    there = false; // máy chủ đã xóa xong
    if (lose) { lose = false; throw new Error('mất câu trả lời'); }
    return Response.json(had ? [{ id: ID }] : []);
  }
  return Response.json([]);
};
const { deletePost } = await import('../js/services/live/social.js');
const { deleteListing } = await import('../js/services/live/marketplace.js');

for (const [name, remove] of [['bài viết', deletePost], ['tin đăng', deleteListing]]) {
  test(`xóa ${name}: lần đầu mất câu trả lời, bấm lại vẫn xóa được ảnh`, async () => {
    there = true; lose = true; removed.length = 0;
    await assert.rejects(remove(ID), { code: 'network' });
    await remove(ID);
    assert.deepEqual(removed, [[`${ME}/a.jpg`]]);
  });
}
