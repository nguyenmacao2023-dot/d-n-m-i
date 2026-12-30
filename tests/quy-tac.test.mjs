// Các quy tắc mà nếu sửa nhầm thì mất tiền, lộ thông tin hoặc mất tài khoản: đọc số tiền, liên kết, số điện thoại, lưới vị trí, nháp của người khác, mật khẩu.
// Chạy: node --test tests/quy-tac.test.mjs   (không gọi mạng)
import test from 'node:test';
import assert from 'node:assert/strict';

const saved = new Map();
const set = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
set('location', { hostname: 'localhost', host: 'localhost', origin: 'http://localhost', pathname: '/', hash: '', search: '' });
set('localStorage', { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v), removeItem: (k) => saved.delete(k) });
set('window', { addEventListener() {} });
set('document', { addEventListener() {}, documentElement: {} });
set('navigator', { onLine: true });
const asked = [];
let answer = () => ({});
set('fetch', async (url, o = {}) => { asked.push([String(url), o.method, o.body && JSON.parse(o.body)]); const [body, status = 200] = [answer(String(url))].flat(); return new Response(JSON.stringify(body), { status }); });
console.warn = () => {};

const { readAmount, readPrice, MAX_AMOUNT } = await import('../js/core/amount.js');
const R = await import('../js/services/rules.js');
const api = await import('../js/services/supabase.js');

test('số tiền: dấu chấm và dấu phẩy như nhau, cách viết lạ thì báo lỗi chứ không đoán', () => {
  const want = { '1.500': 1500, '1,500': 1500, '1 500': 1500, '1,5': 1.5, '1.234,56': 1234.56, '1,234.56': 1234.56, '0.0774': 0.0774, '1500.': 1500, '１２０００': 12000, 0: 0 };
  for (const [text, value] of Object.entries(want)) assert.deepEqual([readAmount(text).value, readAmount(text).error], [value, ''], text);
  const wrong = { '12.34,56': 'unclear', '12,00': '', '12,0000': 'unclear', '1,2,3': 'unclear', '1.5000': 'unclear', '-500': 'negative', '−500': 'negative', '- 500': 'negative', '500k': 'invalid', '5tr': 'invalid', '1e5': 'invalid', '500 MOP': 'invalid' };
  for (const [text, error] of Object.entries(wrong)) assert.equal(readAmount(text).error, error, text);
  for (const text of ['12.34,56', '-500', '500k']) assert.equal(readAmount(text).value, null, text);
});
test('giá: có mức tối đa, tối đa hai số lẻ', () => {
  assert.equal(readPrice(String(MAX_AMOUNT)).value, MAX_AMOUNT);
  assert.deepEqual([readPrice(String(MAX_AMOUNT + 1)).value, readPrice(String(MAX_AMOUNT + 1)).error], [null, 'tooLarge']);
  assert.equal(readPrice('0.0774').error, 'unclear');
  assert.equal(readPrice('').value, null);
  assert.equal(readPrice('').error, '');
});
test('liên kết cửa hàng: chỉ đúng trang của kênh, không nhận tên miền giả', () => {
  const link = (key, text) => R.readLink(R.STORE_LINKS.find((l) => l.key === key), text);
  assert.equal(link('facebook', 'facebook.com/quan-pho'), 'https://facebook.com/quan-pho');
  assert.equal(link('facebook', 'http://www.facebook.com/quan-pho'), 'https://www.facebook.com/quan-pho');
  assert.equal(link('zalo', '+84 912 345 678'), 'https://zalo.me/84912345678');
  assert.equal(link('zalo', ''), '');
  for (const text of ['facebook.com.lua-dao.xyz', 'https://lua-dao.xyz/facebook.com', 'https://facebook.com@lua-dao.xyz', 'xfacebook.com', 'https://facebook.com:8443/x', 'javascript:alert(1)', 'https://a:b@facebook.com']) assert.equal(link('facebook', text), null, text);
  for (const text of ['javascript:alert(1)', 'khong-phai-trang', 'https://localhost/x']) assert.equal(link('website', text), null, text);
});
test('số điện thoại: 8 tới 15 chữ số, dấu + chỉ ở đầu', () => {
  for (const text of ['6333 1111', '+853 6333-1111', '0912345678', '123456789012345']) assert.ok(R.isPhone(text), text);
  for (const text of ['', '633 111', '1234567890123456', '6333+1111', 'gọi 63331111', '6333 1111 (Lan)', null]) assert.ok(!R.isPhone(text), String(text));
});
test('tin đăng: tiêu đề 5 tới 120 ký tự, mô tả từ 10 ký tự', () => {
  const errors = (title, description = 'Mô tả đủ dài') => R.validateListing({ category: 'thanh-ly', title, description, currency: 'MOP', phone: '63331111', price: '1', attributes: { condition: 'Mới' } });
  assert.deepEqual([errors('Bàn ').title, errors('Bàn h').title, errors('x'.repeat(120)).title, errors('x'.repeat(121)).title].map(Boolean), [true, false, false, true]);
  assert.deepEqual([errors('Bàn học', '123456789').description, errors('Bàn học', '1234567890').description].map(Boolean), [true, false]);
});
test('vị trí gần đúng: cả vĩ độ lẫn kinh độ đều về lưới 0,003 độ, mọi điểm trong ô ra cùng một chỗ', () => {
  for (const [lat, lng] of [[22.1981, 113.5432], [22.1544, 113.5569], [22.2099, 113.5511], [22.1204, 113.5633]]) {
    const at = R.nearby({ lat, lng });
    for (const [v, was] of [[at.lat, lat], [at.lng, lng]]) { assert.ok(Math.abs(v / 0.003 - Math.round(v / 0.003)) < 1e-6, `${v} không nằm trên lưới`); assert.ok(Math.abs(v - was) <= 0.00151); }
    assert.deepEqual(R.nearby({ lat: at.lat + 0.0012, lng: at.lng - 0.0012 }), at);
    assert.deepEqual(R.cleanPlace({ name: 'Chợ', lat, lng, near: true, url: 'https://maps.app.goo.gl/abc' }), { name: 'Chợ', ...at });
  }
});
test('mật khẩu: tối thiểu 8 ký tự; đổi mật khẩu phải đúng mật khẩu cũ', async () => {
  assert.equal(R.MIN_PASSWORD, 8);
  const errors = (password, confirm = password) => R.passwordErrors({ username: 'lan_macao', password, confirm });
  assert.ok(errors('Ab3!xyz').password);
  assert.deepEqual(errors('mua-xuan-2027'), {});
  assert.ok(errors('mua-xuan-2027', 'mua-xuan-2026').confirm);
  answer = () => ({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'toi', email: 'lan@x.test', app_metadata: {} } });
  await api.signIn({ username: 'lan@x.test', password: 'mat-khau-cu-1' });
  asked.length = 0;
  answer = (url) => (url.includes('grant_type=password') ? [{ error_code: 'invalid_credentials' }, 400] : {});
  await assert.rejects(api.changePassword({ current: 'sai', password: 'mua-xuan-2027' }), { code: 'invalid_credentials' });
  assert.deepEqual(asked.map(([url, method]) => [url.replace(/^.*\/auth/, '/auth'), method]), [['/auth/v1/token?grant_type=password', 'POST']], 'sai mật khẩu cũ thì không được gửi lệnh đổi');
  assert.equal(asked[0][2].password, 'sai');
});
test('nháp: người khác dùng chung máy không đọc được; đăng xuất thì không ghi lại', async () => {
  const D = await import('../js/core/draft.js');
  D.writeDraft('listing', 'toi', { phone: '63331111' });
  assert.deepEqual(D.readDraft('listing', 'toi'), { phone: '63331111' });
  assert.equal(D.readDraft('listing', 'nguoi-khac'), null);
  assert.equal(D.readDraft('listing', undefined), null);
  answer = () => ({});
  await api.signOut();
  D.clearDrafts();
  D.writeDraft('listing', 'toi', { phone: '63331111' });
  assert.equal(D.readDraft('listing', 'toi'), null);
});
test('số tiền: dấu ngăn lẫn lộn thì báo chưa rõ; viết VND không có số lẻ', async () => {
  const { writeAmount } = await import('../js/core/amount.js');
  for (const text of ['1,234,5', '1.234.5', '1 234 5', '12 50']) assert.equal(readAmount(text).error, 'unclear', text);
  assert.deepEqual([writeAmount(1234.6, 0), writeAmount(0.4, 0), writeAmount(1234.5, 2)], ['1,235', '0', '1,234.50']);
});
test('tin đăng và cửa hàng: tiền tệ lạ, quá 6 ảnh, ghim ngoài Macao, giờ mở cửa chồng nhau đều bị từ chối', () => {
  const listing = (more) => R.validateListing({ category: 'thanh-ly', title: 'Bàn học', description: 'Mô tả đủ dài', currency: 'MOP', phone: '63331111', price: '1', attributes: { condition: 'Mới' }, ...more });
  assert.deepEqual(listing({}), {});
  assert.ok(listing({ currency: 'XXX' }).currency);
  assert.equal(listing({ images: Array(6).fill('a') }).images, undefined);
  assert.ok(listing({ images: Array(7).fill('a') }).images);
  assert.deepEqual(R.readPin('22.1935, 113.5432').pin, [22.1935, 113.5432]);
  for (const far of ['21.0285, 105.8542', '-22.19, 113.54', '10.77, 113.54']) assert.ok(R.readPin(far).error, far);
  const day = (...shifts) => R.wrongDay([shifts]);
  assert.deepEqual([day(['09:00', '12:00'], ['13:00', '20:00']), day(['09:00', '14:00'], ['13:00', '20:00']), day(['18:00', '02:00'], ['20:00', '22:00']), day(['09:00', '09:00'])], [-1, 0, 0, 0]);
});
test('bài viết quá 2.000 ký tự, đơn mở cửa hàng quá ngắn, mật khẩu quá 72 byte đều bị từ chối', () => {
  const post = (content) => R.validatePost({ content, topic: 'share', visibility: 'public' }).content;
  assert.deepEqual([post('x'.repeat(2000)), post('x'.repeat(2001)), post(' ')].map(Boolean), [false, true, true]);
  assert.deepEqual(Object.keys(R.validateMerchant({ shopName: 'Quán Phở', about: 'Bán phở' })), ['about']);
  const password = (value) => R.passwordErrors({ username: 'lan_macao', password: value, confirm: value }).password;
  assert.equal(password('Xuân sang mùa mới 2027'), undefined);
  assert.ok(password('ế'.repeat(25))); // 25 ký tự nhưng 75 byte: máy chủ chỉ đọc 72 byte đầu
});
test('chữ người dùng gõ luôn được mã hóa khi chèn vào trang, kể cả nháy đơn và nháy kép', async () => {
  const { html } = await import('../js/core/html.js');
  assert.equal(String(html`<b title="${`"'<>&`}">${'<img src=x onerror=alert(1)>'}</b>`), '<b title="&quot;&#39;&lt;&gt;&amp;">&lt;img src=x onerror=alert(1)&gt;</b>');
  const { fill } = await import('../api/page.mjs');
  const { readFileSync } = await import('node:fs');
  const page = fill(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), { site: 'https://x.test', path: '/tin/1', found: { title: '"><script>alert(1)</script>', text: '" onload="alert(1)', image: null } });
  assert.ok(!page.includes('"><script>alert(1)') && !page.includes('" onload="'), 'tiêu đề tin thoát ra khỏi thẻ chia sẻ');
});
test('trang giữ lại: có ghi, hoặc đổi người hay khu vực thì không dùng lại', async () => {
  const F = await import('../js/core/fresh.js');
  F.keepShot('#/a', { who: 'lan|', body: 'x' });
  assert.equal(F.recallShot('#/a', 'lan|')?.body, 'x');
  assert.equal(F.recallShot('#/a', 'minh|'), null);
  F.touch();
  assert.equal(F.recallShot('#/a', 'lan|'), null);
});
test('số trang trên địa chỉ: gõ bậy thì về 1, không hỏi quá 1000', async () => {
  const { pageNumber } = await import('../js/core/router.js');
  assert.deepEqual(['3', '-2', '0', 'abc', '2.7', '999999', undefined].map(pageNumber), [3, 1, 1, 1, 2, 1000, 1]);
});
test('giờ và ngày: quán mở qua nửa đêm, ngày theo giờ Macao', async () => {
  const { isOpen } = await import('../js/core/hours.js');
  const { formatDate, timeAgo } = await import('../js/core/format.js');
  const week = Array(7).fill([['18:00', '02:00']]);
  assert.deepEqual(['2026-12-24T17:00:00Z', '2026-12-24T19:00:00Z', '2026-12-24T12:00:00Z'].map((d) => isOpen(week, new Date(d))), [true, false, true]); // 01:00, 03:00, 20:00 ở Macao
  assert.match(formatDate('2026-12-24T17:00:00Z'), /25/); // đã sang ngày 25 ở Macao
  const now = Date.parse('2026-12-24T12:00:00Z');
  assert.notEqual(timeAgo('2026-12-22T12:00:00Z', now), timeAgo('2026-12-23T18:00:00Z', now));
  assert.match(timeAgo('2026-12-22T12:00:00Z', now), /2 ngày/);
});
test('tin nhắn chờ gửi của người khác trên cùng máy không hiện ra', async () => {
  const { readOutbox } = await import('../js/services/chat.js');
  answer = () => ({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'toi', email: 'lan@x.test', app_metadata: {} } });
  await api.signIn({ username: 'lan@x.test', password: 'mat-khau-cu-1' });
  const box = (userId) => saved.set('ctm17:outbox', JSON.stringify({ userId, items: { c1: [{ clientId: 'k', body: 'tin riêng' }] } }));
  box('nguoi-khac');
  assert.deepEqual(readOutbox('c1'), []);
  box('toi');
  assert.equal(readOutbox('c1').length, 1);
});
test('tìm tin, đếm tin theo khu vực và mục Đã lưu: luôn lọc tin đang đăng và không bị ẩn', async () => {
  const L = await import('../js/services/live/marketplace.js');
  const ID = '11111111-1111-4111-8111-111111111111';
  answer = () => ({ access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: ID, email: 'lan@x.test', app_metadata: {} } });
  await api.signIn({ username: 'lan@x.test', password: 'mat-khau-cu-1' });
  asked.length = 0;
  answer = (url) => (url.includes('/favorites') && url.includes('listing_id%2Clisting') ? [[{ listing_id: ID, listing: { id: ID } }]] : [[]]);
  await L.searchListings({ q: 'pho' });
  await L.searchListings({ category: 'tim-tro' });
  await L.countAdsByArea(['tim-tro', 'viec-lam']);
  await L.listFavorites();
  const urls = asked.map(([url]) => decodeURIComponent(url)).filter((u) => u.includes('/listings?'));
  assert.equal(urls.length, 5); // tìm có chữ hỏi hai lượt
  for (const u of urls) assert.ok(u.includes('status=eq.published') && u.includes('is_hidden=eq.false'), u);
});
test('ô Địa điểm: bỏ tên do liên kết điền, giữ chữ tự gõ; tên bị sửa dở thì bỏ hết', () => {
  const link = 'Rua do Almirante Sergio 12, 5 andar B';
  const left = (text, name = link) => R.withoutLinkName(text, name);
  assert.deepEqual([left(link), left(`${link}, gần chợ`), left(`Gần chợ, ${link}`), left('Rua Almirante Sergio 12'), left('Số nhà 12')], ['', 'gần chợ', 'Gần chợ', '', '']);
  assert.deepEqual([left('Gần chợ Đỏ, Macao'), left('Gần chợ Đỏ', ''), left('海邊新街', '沙梨頭海邊街12號'), left('紅街市', '沙梨頭海邊街12號')], ['Gần chợ Đỏ, Macao', 'Gần chợ Đỏ', '', '紅街市']);
});

test('nháp khi sửa tin: ảnh ghi bằng số thứ tự, không ghi ảnh; nháp cũ, nháp hỏng hay ảnh của tin đã đổi thì dùng ảnh của tin', async () => {
  const { photoDraft, photosFromDraft } = await import('../js/core/draft.js');
  const posted = ['https://x.test/a.jpg', 'https://x.test/b.jpg', 'data:image/jpeg;base64,AAAA']; // bản xem thử giữ ảnh đã đăng dưới dạng data:
  const draft = photoDraft(posted, [posted[2], 'data:image/jpeg;base64,MOI', posted[0]]);
  assert.deepEqual([draft.photoOrder, draft.newPhotos], [[2, 0], 1]);
  assert.ok(!JSON.stringify(draft).includes('x.test') && !JSON.stringify(draft).includes('base64'), 'nháp không chứa ảnh hay đường dẫn');
  assert.deepEqual(photosFromDraft(posted, draft), { photos: [posted[2], posted[0]], note: 'new' });
  assert.deepEqual(photosFromDraft(posted, photoDraft(posted, [posted[1], posted[0], posted[2]])), { photos: [posted[1], posted[0], posted[2]], note: 'kept' });
  assert.deepEqual(photosFromDraft(posted, photoDraft(posted, [])), { photos: [], note: 'kept' });
  assert.deepEqual(photosFromDraft(posted, photoDraft(posted, posted)), { photos: posted, note: '' });
  const other = { photos: null, note: 'posted' };
  assert.deepEqual(photosFromDraft(posted, { title: 'nháp trước khi có phần ảnh' }), other);
  assert.deepEqual(photosFromDraft(posted.slice(0, 2), draft), other, 'tin đã bớt ảnh ở nơi khác');
  assert.deepEqual(photosFromDraft([posted[1], posted[0], posted[2]], draft), other, 'tin đã đổi thứ tự ảnh ở nơi khác');
  for (const photoOrder of [[0, 0], [3], [-1], ['0'], [0.5], 'abc', null]) assert.deepEqual(photosFromDraft(posted, { ...draft, photoOrder }), other, JSON.stringify(photoOrder));
});
