// Phiên đăng nhập khi mạng chậm hoặc mất, và tỷ giá khi đồng hồ máy từng chạy nhanh. Chạy: node --test tests/phien-ty-gia.test.mjs   (không gọi mạng)
import test from 'node:test';
import assert from 'node:assert/strict';

const saved = new Map([['ctm17:rates', JSON.stringify({ rates: { MOP: 8, HKD: 7.8, CNY: 7.1, USD: 1, VND: 26000 }, updatedAt: Date.now() - 864e5, nextAt: Date.now() + 25 * 864e5, checkedAt: Date.now() + 25 * 864e5 })]]);
const set = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
set('location', { hostname: 'localhost', host: 'localhost', origin: 'http://localhost', pathname: '/', hash: '', search: '' });
set('localStorage', { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v), removeItem: (k) => saved.delete(k) });
set('window', { addEventListener() {} });
set('document', { addEventListener() {}, documentElement: {} });
set('navigator', { onLine: true });
let answer = async () => new Response('{}');
const asked = [];
set('fetch', async (url, o = {}) => { asked.push([String(url), o]); return answer(String(url), o); });
console.warn = () => {};

const api = await import('../js/services/supabase.js');
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const session = (who, n = 1) => ({ access_token: `${who}-${n}`, refresh_token: `${who}-r${n}`, expires_in: 3600, user: { id: who, email: `${who}@x.test`, app_metadata: {} } });
const signIn = async (who, n) => { answer = async () => json(session(who, n)); await api.signIn({ username: `${who}@x.test`, password: 'mat-khau-dai' }); };
const expire = () => { const a = JSON.parse(saved.get('ctm17:auth')); a.expiresAt = Date.now(); saved.set('ctm17:auth', JSON.stringify(a)); api.currentAuth().expiresAt = Date.now(); };
const isRefresh = (url) => url.includes('grant_type=refresh_token');

test('A đang xin mã mới thì thoát, B vào: câu trả lời muộn không bật lại phiên của A, lượt ghi của A không chạy bằng tên B (8-3)', async () => {
  await signIn('A');
  expire();
  let late;
  answer = (url) => (isRefresh(url) ? new Promise((done) => { late = () => done(json(session('A', 2))); }) : Promise.resolve(json([])));
  asked.length = 0;
  const write = api.insert('post_likes', { post_id: 'x' }).then(() => 'đã ghi', (error) => error);
  for (let i = 0; !late && i < 500; i += 1) await new Promise((done) => { setTimeout(done, 1); });
  assert.ok(late, 'phiên sắp hết hạn mà không xin mã mới');
  await api.signOut();
  await signIn('B');
  answer = async () => json([]);
  late();
  const result = await write;
  assert.equal(api.currentAuth().user.id, 'B');
  assert.equal(JSON.parse(saved.get('ctm17:auth')).user.id, 'B');
  assert.ok(result instanceof api.AuthRequiredError, `Lượt ghi của A: ${result}`);
  assert.equal(asked.filter(([url]) => url.includes('/post_likes')).length, 0);
});
test('mất mạng hoặc máy chủ lỗi lúc làm mới phiên: vẫn đăng nhập; bị từ chối hẳn thì mới thoát (10-3)', async () => {
  await signIn('A');
  expire();
  answer = async (url) => { if (isRefresh(url)) throw new TypeError('Failed to fetch'); return json([]); };
  await assert.rejects(api.select('listings', []), { code: 'network' });
  assert.equal(api.currentAuth()?.user.id, 'A');
  answer = async (url) => (isRefresh(url) ? json({ code: 'loi' }, 503) : json([]));
  asked.length = 0;
  await api.select('listings', []); // phần công khai vẫn đọc được, như khách (9-7)
  assert.ok(!asked.filter(([url]) => url.includes('/listings')).some(([, o]) => /Bearer A-/.test(o.headers.Authorization ?? '')), 'không gửi mã đã hết hạn');
  await assert.rejects(api.select('favorites', [])); // của riêng mình: giữ lỗi, không hiện nhầm là trống
  await assert.rejects(api.select('listings', [['owner_id', 'eq.A']]));
  assert.equal(api.currentAuth()?.user.id, 'A');
  answer = async (url) => (isRefresh(url) ? json({ code: 'refresh_token_not_found' }, 400) : json([]));
  await api.select('listings', []);
  assert.equal(api.currentAuth(), null);
});
test('phiên sắp hết hạn thì xin mã mới trước, nhiều yêu cầu cùng lúc chỉ xin một lần; máy chủ báo 401 thì xin lại rồi thử lại (10-3)', async () => {
  await signIn('A');
  expire();
  const sent = (path) => asked.filter(([url]) => url.includes(path)).map(([, o]) => o.headers.Authorization);
  answer = async (url) => json(isRefresh(url) ? session('A', 2) : []);
  asked.length = 0;
  await Promise.all([api.select('listings', []), api.select('stores', []), api.select('posts', [])]);
  assert.equal(asked.filter(([url]) => isRefresh(url)).length, 1);
  assert.deepEqual([...sent('/listings'), ...sent('/stores'), ...sent('/posts')], Array(3).fill('Bearer A-2'));
  answer = async (url, o) => (isRefresh(url) ? json(session('A', 3)) : o.headers.Authorization === 'Bearer A-3' ? json([{ id: 1 }]) : json({ code: 'PGRST301' }, 401));
  assert.deepEqual(await api.select('listings', []), [{ id: 1 }]);
});
test('tab khác vừa đổi mã phiên: dùng phiên của tab đó, không đăng xuất (10-3)', async () => {
  await signIn('A');
  expire();
  answer = async (url) => {
    if (!isRefresh(url)) return json([]);
    const now = { ...session('A', 9), expiresAt: Date.now() + 3.6e6, user: { id: 'A', email: 'A@x.test' } };
    saved.set('ctm17:auth', JSON.stringify(now));
    return json({ code: 'refresh_token_already_used' }, 400);
  };
  await api.select('listings', []);
  assert.equal(api.currentAuth()?.access_token, 'A-9');
});
test('đăng nhập Google/Facebook: gửi đúng mã kiểm chứng của máy này, bỏ mã khỏi thanh địa chỉ (10-3)', async () => {
  await api.signOut();
  saved.set('ctm17:oauth', JSON.stringify({ verifier: 'ma-cua-may-nay', back: '#/tin/1' }));
  location.search = '?code=abc';
  const shown = [];
  set('history', { replaceState: (a, b, url) => shown.push(url) });
  answer = async () => json(session('A'));
  asked.length = 0;
  assert.deepEqual(await api.finishOAuth(), {});
  location.search = '';
  assert.deepEqual(JSON.parse(asked[0][1].body), { auth_code: 'abc', code_verifier: 'ma-cua-may-nay' });
  assert.deepEqual([shown, api.currentAuth()?.user.id], [['/#/tin/1'], 'A']);
});
test('bị chặn: bình luận, thích, theo dõi có câu chung; trong chat nói rõ là không nhắn được (8-7)', async () => {
  await signIn('A');
  const { t } = await import('../js/core/i18n.js');
  answer = async () => json({ code: 'CB001', message: 'x' }, 400);
  await assert.rejects(api.insert('post_likes', { post_id: 'x' }), { code: 'CB001', message: t('error.blockedPerson') });
  const { startDirectConversation } = await import('../js/services/chat.js');
  await assert.rejects(startDirectConversation('B'), { code: 'CB001', message: t('chat.error.blocked') });
});
test('tỷ giá: lần kiểm tra ghi ở tương lai thì vẫn hỏi nguồn, nút làm mới không báo "vừa kiểm tra" (7-4)', async () => {
  const R = await import('../js/services/rates.js');
  assert.ok(R.getRates().data, 'bản lưu phải đọc được thì bài này mới có nghĩa');
  asked.length = 0;
  answer = async () => { throw new TypeError('Failed to fetch'); };
  assert.equal((await R.refreshRates()).key, 'rates.failed');
  assert.equal(asked.length, 1);
});

test('peso, rupiah: có thì đổi được, nguồn thiếu hay số lạ thì chỉ bỏ hai loại đó', async () => {
  const { parseRates, rate } = await import('../js/services/rates.js');
  const now = Date.now();
  const body = (more) => ({ result: 'success', base_code: 'MOP', time_last_update_unix: Math.floor(now / 1000) - 3600, time_next_update_unix: Math.floor(now / 1000) + 3600, rates: { MOP: 1, HKD: 0.97, CNY: 0.9, USD: 0.124, VND: 3200, ...more } });
  const full = parseRates(body({ PHP: 7.1, IDR: 2050 }), now);
  assert.equal(rate(full, 'MOP', 'PHP'), 7.1);
  assert.equal(Math.round(rate(full, 'HKD', 'IDR')), Math.round(2050 / 0.97));
  assert.equal(rate(full, 'MOP', 'VND'), 3200);
  const none = parseRates(body({}), now);
  assert.ok(none && rate(none, 'MOP', 'VND') === 3200 && rate(none, 'MOP', 'PHP') === null);
  const odd = parseRates(body({ PHP: 700, IDR: -1 }), now);
  assert.ok(odd && rate(odd, 'MOP', 'PHP') === null && rate(odd, 'MOP', 'IDR') === null);
});
