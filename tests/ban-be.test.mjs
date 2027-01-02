// Kiểm thử logic Bạn bè và hồ sơ cá nhân Macao: helper thuần, thẻ Sáng nay, dịch vụ xem thử,
// bộ máy chủ giả (khớp ban_be.sql), thông báo push 5 ngôn ngữ và kiểm tĩnh bộ ba SQL.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Giả lập kho lưu và địa chỉ xem thử trước khi nạp session/demo.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};
store.set('ctm17:demo', 'true');
globalThis.location ??= { hostname: 'localhost', search: '?demo=1', hash: '#/' };
globalThis.window ??= { addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, location: globalThis.location };

const { COVER_PRESETS, DEFAULT_COVER, PROFILE_LANGS, coverSrc, isPresetCover, presetCoverValue, cleanProfileExtra, collectProfilePhotos } = await import('../js/core/ho-so.js');
const { buildMorning, MAX_CARDS } = await import('../js/core/sang-nay.js');
const { signInDemo } = await import('../js/services/session.js');
const { isDemo } = await import('../js/core/config.js');
const demo = await import('../js/services/demo/friends.js');
const { createServer, seed, WHO } = await import('./trinh-duyet/may-chu-gia.mjs');

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('ho-so: ảnh bìa preset, ảnh tải lên và mặc định', () => {
  assert.ok(COVER_PRESETS.includes(DEFAULT_COVER));
  assert.equal(isPresetCover('preset:dd-hop-sai-van'), true);
  assert.equal(isPresetCover('abc/cover.jpg'), false);
  assert.equal(presetCoverValue('dd-hop-sai-van'), 'preset:dd-hop-sai-van');
  assert.equal(presetCoverValue('khong-co'), null);

  const presetUrl = coverSrc('preset:dd-hop-sai-van');
  assert.ok(presetUrl?.includes('dd-hop-sai-van'));
  assert.equal(coverSrc('u1/anh-bia.jpg', (p) => `https://cdn/${p}`), 'https://cdn/u1/anh-bia.jpg');
  assert.ok(coverSrc('preset:la-lam')?.includes(DEFAULT_COVER));
  assert.ok(coverSrc(null)?.includes(DEFAULT_COVER));
});

test('ho-so: cleanProfileExtra lọc giá trị lạ, cắt độ dài và bỏ trùng ngôn ngữ', () => {
  assert.deepEqual(
    cleanProfileExtra({
      homeArea: 'taipa',
      hometown: '  Nghệ   An  ',
      jobField: 'Khách sạn '.repeat(10),
      languages: ['vi', 'xx', 'yue', 'vi', 'tl'],
    }),
    {
      homeArea: 'taipa',
      hometown: 'Nghệ An',
      jobField: 'Khách sạn '.repeat(10).replace(/\s+/g, ' ').trim().slice(0, 40),
      languages: ['vi', 'yue', 'tl'],
    },
  );
  assert.deepEqual(
    cleanProfileExtra({ homeArea: 'mars', hometown: '   ', jobField: '', languages: 'vi' }),
    { homeArea: null, hometown: null, jobField: null, languages: [] },
  );
  assert.equal(PROFILE_LANGS.length, 6);
});

test('ho-so: collectProfilePhotos xếp mới nhất trước, bỏ trùng và chặn trần 60 ảnh', () => {
  const posts = [
    { id: 'p1', content: 'Bài cũ', createdAt: '2026-12-01T00:00:00Z', media: ['a.jpg', 'b.jpg'] },
    { id: 'p2', content: 'Bài mới', createdAt: '2026-12-20T00:00:00Z', media: ['b.jpg', 'c.jpg'] },
  ];
  const listings = [
    { id: 't1', title: 'Xe đạp', publishedAt: '2026-12-15T00:00:00Z', images: ['d.jpg', 'a.jpg'] },
  ];
  const out = collectProfilePhotos(posts, listings);
  assert.deepEqual(out.map((x) => x.src), ['b.jpg', 'c.jpg', 'd.jpg', 'a.jpg']);

  const many = Array.from({ length: 70 }, (_, i) => ({ id: `t${i}`, title: `Tin ${i}`, publishedAt: new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString(), images: [`img-${i}.jpg`] }));
  assert.equal(collectProfilePhotos([], many).length, 60);
});

test('sang-nay: thẻ Bạn bè có ưu tiên thấp nhất và giữ đúng trần MAX_CARDS', () => {
  const base = { now: Date.UTC(2026, 11, 20, 1, 0) };
  assert.equal(buildMorning({ ...base, friends: { requests: 0, near: 0 } }).cards.length, 0);

  const reqOnly = buildMorning({ ...base, friends: { requests: 2, near: 0 } });
  assert.deepEqual(reqOnly.cards[0].main, ['sn.fr.req', { n: 2 }]);
  assert.deepEqual(reqOnly.cards[0].sub, ['sn.fr.reqSub', {}]);
  assert.equal(reqOnly.cards[0].href, '#/ban-be?muc=loi-moi');

  const both = buildMorning({ ...base, friends: { requests: 1, near: 3 } });
  assert.deepEqual(both.cards[0].sub, ['sn.fr.nearMore', { n: 3 }]);

  const nearOnly = buildMorning({ ...base, friends: { requests: 0, near: 2 } });
  assert.deepEqual(nearOnly.cards[0].main, ['sn.fr.near', { n: 2 }]);
  assert.equal(nearOnly.cards[0].href, '#/quanh-day');

  const now = Date.UTC(2026, 11, 30, 0, 30);
  const crowded = buildMorning({
    now,
    weather: { warnings: [{ name: 'Bão T1', kind: 'typhoon', level: 1 }], today: { low: 17, high: 23, art: 'cloudy', sky: 'nhiều mây' }, now: { temp: 21, humidity: 78, sky: '' } },
    rates: { code: 'MOP', to: 'VND', today: { d: '2026-12-30', r: { MOP: 1, VND: 3262 } }, updatedAt: now - 1000, history: [] },
    papers: [{ name: 'Thẻ lao động', kind: 'the-lao-dong', date: '2026-12-30' }],
    shift: { today: { label: 'Ca sáng', start: '08:00', end: '16:00' }, tomorrow: null },
    listings: { area: 'taipa', jobs: 2, rooms: 1, payFrom: null },
    events: [{ id: 'e1', name: 'Lễ', day: '2026-12-31', official: true }],
    friends: { requests: 3, near: 1 },
  });
  assert.equal(crowded.cards.length, MAX_CARDS);
  assert.equal(crowded.cards.some((c) => c.id === 'friends'), false);
});

test('demo/friends: kết bạn, đồng ý/từ chối, chờ 7 ngày, hủy, mã QR riêng tư và đổi mã', async (t) => {
  if (!isDemo) { t.skip('không ở chế độ xem thử'); return; }
  store.clear();
  await signInDemo();

  const init = await demo.listFriends();
  assert.equal(init.friends.length, 2);
  assert.equal(init.incoming.length, 1);
  assert.equal(init.incoming[0].id, 'u-ngoc');
  assert.equal((await demo.getFriendStatus('u-ngoc')).mutualCount, 2);
  assert.equal(await demo.countIncomingRequests(), 1);

  // Từ chối u-ngoc rồi gửi lại phải chờ 7 ngày
  await demo.respondFriendRequest('u-ngoc', false);
  assert.equal((await demo.listFriends()).incoming.length, 0);

  // Hồ sơ riêng tư u-phuong: không có mã QR thì bị chặn, có mã thì gửi được rồi hủy được
  await assert.rejects(() => demo.sendFriendRequest('u-phuong'));
  const hit = await demo.lookupFriendCode('PHNG2727XY');
  assert.equal(hit?.id, 'u-phuong');
  assert.equal(await demo.sendFriendRequest('u-phuong', { note: 'Quét mã', code: 'PHNG2727XY' }), 'pending');
  assert.equal((await demo.getFriendStatus('u-phuong')).state, 'outgoing');
  await demo.cancelFriendRequest('u-phuong');
  assert.equal((await demo.getFriendStatus('u-phuong')).state, 'none');

  // Hủy kết bạn với u-lan
  await demo.removeFriend('u-lan');
  assert.equal((await demo.getFriendStatus('u-lan')).state, 'none');

  // Lấy mã QR rồi đổi mã
  const code1 = await demo.getMyFriendCode();
  const code2 = await demo.getMyFriendCode({ rotate: true });
  assert.match(code1, /^[A-Z2-9]{10}$/);
  assert.match(code2, /^[A-Z2-9]{10}$/);
  assert.notEqual(code1, code2);
  assert.equal((await demo.lookupFriendCode(code2))?.isMe, true);

  const next = demo.demoFriendIds();
  assert.ok(!next.includes('u-lan'));
});

async function callMock(s, method, url, { body, token } = {}) {
  let out = null;
  await s.handle({
    request: () => ({
      method: () => method,
      url: () => url,
      postData: () => (body !== undefined ? JSON.stringify(body) : null),
      headers: () => (token ? { authorization: `Bearer ${token}` } : {}),
    }),
    fulfill: async (res) => { out = { status: res.status ?? 200, json: res.body ? JSON.parse(res.body) : null }; },
  });
  return out;
}

test('may-chu-gia: đủ 9 RPC bạn bè, mở khóa hồ sơ riêng tư/chat/Quanh đây, từ chối im lặng, chặn hủy kết bạn và ràng buộc hồ sơ', async () => {
  const s = seed({});
  // Khách bị chặn mọi hàm friend_*
  assert.throws(() => s.rpc('friend_list', {}, null), (e) => e.code === '42501');
  assert.throws(() => s.rpc('friend_send', { p_user: WHO.lan }, null), (e) => e.code === '42501');
  assert.throws(() => s.rpc('friend_code_get', { p_rotate: false }, null), (e) => e.code === '42501');
  assert.throws(() => s.rpc('friend_code_lookup', { p_code: 'MCVN2727AB' }, null), (e) => e.code === '42501');

  // Ràng buộc hồ sơ mới khi cập nhật qua PATCH profiles
  const lanToken = s.storedSession(WHO.lan).access_token;
  const badPatch = await callMock(s, 'PATCH', `http://test/rest/v1/profiles?id=eq.${WHO.lan}&select=id`, {
    body: { cover_url: 'https://evil.example/a.jpg' },
    token: lanToken,
  });
  assert.equal(badPatch.status, 400);
  const okPatch = await callMock(s, 'PATCH', `http://test/rest/v1/profiles?id=eq.${WHO.lan}&select=id`, {
    body: { cover_url: 'preset:dd-hop-sai-van', home_area: 'taipa', hometown: 'Nghệ An', job_field: 'Khách sạn', languages: ['vi', 'yue'] },
    token: lanToken,
  });
  assert.equal(okPatch.status, 200);

  // Hồ sơ riêng tư (WHO.hoa): thiếu mã QR không gửi được & không chat thẳng được
  assert.throws(() => s.rpc('friend_send', { p_user: WHO.hoa }, WHO.lan), (e) => e.code === 'P0002');
  assert.throws(() => s.rpc('start_direct_conversation', { p_user: WHO.hoa }, WHO.lan), (e) => e.code === 'P0002');

  // Lấy mã QR của Hoa, đổi mã thì mã cũ vô hiệu
  const oldCode = s.rpc('friend_code_get', { p_rotate: false }, WHO.hoa);
  const newCode = s.rpc('friend_code_get', { p_rotate: true }, WHO.hoa);
  assert.notEqual(oldCode, newCode);
  assert.equal(s.rpc('friend_code_lookup', { p_code: oldCode }, WHO.lan), null);
  assert.equal(s.rpc('friend_code_lookup', { p_code: newCode }, WHO.lan).id, WHO.hoa);

  // Lan gửi lời mời qua mã, Hoa đồng ý -> chat_pairs accepted, đọc bài 'friends' & Quanh đây 'friends'
  assert.equal(s.rpc('friend_send', { p_user: WHO.hoa, p_note: 'Chào Hoa', p_code: newCode }, WHO.lan), 'pending');
  assert.equal(s.rpc('friend_list', {}, WHO.hoa).incoming[0].note, 'Chào Hoa');
  s.rpc('friend_respond', { p_user: WHO.lan, p_accept: true }, WHO.hoa);
  assert.equal(s.rpc('friend_status', { p_user: WHO.hoa }, WHO.lan).state, 'friends');
  assert.ok(s.db.pairs.some((p) => p.status === 'accepted' && [p.a, p.b].includes(WHO.lan) && [p.a, p.b].includes(WHO.hoa)));
  assert.ok(s.rpc('start_direct_conversation', { p_user: WHO.hoa }, WHO.lan));

  // Bài 'friends' và Quanh đây 'friends' của Hoa: Lan xem được, Quán (người lạ) không xem được
  const pFr = s.addPost({ author_id: WHO.hoa, content: 'Riêng cho bạn bè', visibility: 'friends' });
  const nearId = s.rpc('near_put', { p: { mood: 'cafe', body: 'Đi cà phê nha', lat: 22.1973, lng: 113.5425, friends: true, hours: 1, adult: true } }, WHO.hoa);
  assert.ok(s.rpc('near_list', {}, WHO.lan).items.some((i) => i.id === nearId && i.is_friends && i.is_friend));
  assert.equal(s.rpc('near_list', {}, WHO.quan).items.some((i) => i.id === nearId), false);
  const lanPosts = await callMock(s, 'GET', `http://test/rest/v1/posts?id=eq.${pFr}&select=id`, { token: lanToken });
  assert.equal(lanPosts.json.length, 1);
  const quanPosts = await callMock(s, 'GET', `http://test/rest/v1/posts?id=eq.${pFr}&select=id`, { token: s.storedSession(WHO.quan).access_token });
  assert.equal(quanPosts.json.length, 0);

  // Gửi chéo tự đồng ý & đếm bạn chung không lộ danh sách ID
  s.rpc('friend_send', { p_user: WHO.lan }, WHO.minh);
  assert.equal(s.rpc('friend_send', { p_user: WHO.minh }, WHO.lan), 'accepted');
  const st = s.rpc('friend_status', { p_user: WHO.hoa }, WHO.minh);
  assert.equal(st.mutual_count, 1);
  assert.equal('mutual_ids' in st, false);
  assert.equal(s.rpc('friend_mutuals', { p_users: [WHO.hoa, WHO.lan] }, WHO.minh)[WHO.hoa].mutual_count, 1);
  assert.equal(s.rpc('friend_mutuals', { p_users: [WHO.hoa, WHO.lan] }, WHO.minh)[WHO.lan].is_friend, true);

  // Từ chối im lặng -> không thông báo cho người gửi + chờ 7 ngày (CB031)
  s.rpc('friend_send', { p_user: WHO.quan }, WHO.minh);
  s.db.notifications.length = 0;
  s.rpc('friend_respond', { p_user: WHO.minh, p_accept: false }, WHO.quan);
  assert.equal(s.db.notifications.some((n) => n.recipient_id === WHO.minh && n.actor_id === WHO.quan), false);
  assert.throws(() => s.rpc('friend_send', { p_user: WHO.quan }, WHO.minh), (e) => e.code === 'CB031');

  // Chặn tự xóa sạch kết bạn và ngăn gửi lại (CB001)
  s.insert('user_blocks', { blocker_id: WHO.lan, blocked_id: WHO.minh }, WHO.lan);
  assert.equal(s.rpc('friend_status', { p_user: WHO.minh }, WHO.lan).state, 'none');
  assert.throws(() => s.rpc('friend_send', { p_user: WHO.minh }, WHO.lan), (e) => e.code === 'CB001');

  // Kiểm tĩnh server còn lại chưa có friend_cancel / friend_remove bị lỗi
  s.rpc('friend_remove', { p_user: WHO.hoa }, WHO.lan);
  assert.equal(s.rpc('friend_status', { p_user: WHO.hoa }, WHO.lan).state, 'none');
  s.rpc('friend_send', { p_user: WHO.quan }, WHO.lan);
  s.rpc('friend_cancel', { p_user: WHO.quan }, WHO.lan);
  assert.equal(s.rpc('friend_status', { p_user: WHO.quan }, WHO.lan).state, 'none');
});

test('push edge function có đủ 5 ngôn ngữ và đường dẫn cho friend_request / friend_accepted', () => {
  const src = read('supabase/functions/push/index.ts');
  for (const lang of ['vi', 'zh-CN', 'en', 'id', 'tl']) {
    const line = src.split('\n').find((l) => l.trimStart().startsWith(`${lang === 'zh-CN' ? '"zh-CN"' : lang}:`));
    assert.ok(line, `thiếu từ điển ${lang} trong push/index.ts`);
    for (const k of ['friend_request', 'friend_requestBody', 'friend_accepted', 'friend_acceptedBody']) {
      assert.ok(line.includes(`${k}:`), `${lang} thiếu ${k}`);
    }
  }
  assert.ok(src.includes('friend_request: () => "#/ban-be?muc=loi-moi"'));
  assert.ok(src.includes('friend_accepted: (j) => `#/nguoi-dung/${j.actor}`'));
});

test('bộ ba SQL ban_be khai báo đủ 9 hàm RPC, kiểm tra hoàn tác và không dùng pgcrypto', () => {
  const sql = read('supabase/proposals/ban_be.sql');
  const rb = read('supabase/proposals/ban_be_rollback.sql');
  const testSql = read('supabase/proposals/ban_be_test.sql');
  const fns = [
    'friend_send', 'friend_respond', 'friend_cancel', 'friend_remove',
    'friend_list', 'friend_status', 'friend_mutuals', 'friend_code_get', 'friend_code_lookup',
  ];
  for (const fn of fns) {
    assert.match(sql, new RegExp(`create function public\\.${fn}\\(`), `ban_be.sql thiếu ${fn}`);
    assert.match(rb, new RegExp(`public\\.${fn}\\(`), `ban_be_rollback.sql thiếu ${fn}`);
  }
  assert.doesNotMatch(sql, /gen_random_bytes|pgcrypto/, 'không phụ thuộc pgcrypto');
  assert.match(sql, /private\.friendships/);
  assert.match(sql, /private\.friend_codes/);
  assert.match(sql, /block_ends_friend/);
  assert.match(rb, /drop table if exists private\.friendships/);
  assert.match(rb, /drop table if exists private\.friend_codes/);
  assert.match(testSql, /to_regprocedure\('public\.friend_send\(uuid,text,text\)'\)/);
  assert.match(read('js/core/config.js'), /banBe:\s*false/, 'banBe phải giữ false trên LIVE_READY');
});

test('nhom-ban: lưu nhãn và ghi chú kín theo từng tài khoản, xóa sạch khi để trống và lọc không dấu', async () => {
  const { FRIEND_TAGS, MAX_FRIEND_MEMO, cleanFriendMemo, readFriendMeta, setFriendMemo, getFriendMemo, filterFriends } = await import('../js/core/nhom-ban.js');
  store.clear();
  assert.deepEqual(FRIEND_TAGS, ['roommate', 'coworker', 'neighbor', 'shop', 'hometown']);
  assert.deepEqual(
    cleanFriendMemo({ tags: ['roommate', 'la-lam', 'shop', 'roommate'], note: `  Anh   chợ  Đỏ ${'x'.repeat(120)}` }),
    { tags: ['roommate', 'shop'], note: `Anh chợ Đỏ ${'x'.repeat(120)}`.slice(0, MAX_FRIEND_MEMO) },
  );

  setFriendMemo('u-a', 'f-1', { tags: ['roommate', 'hometown'], note: 'Bạn cùng phòng ở Taipa' });
  setFriendMemo('u-a', 'f-2', { tags: ['shop'], note: 'Bán giò chả chợ Đỏ' });
  setFriendMemo('u-b', 'f-1', { tags: ['coworker'], note: 'Đồng nghiệp ca tối' });

  // Hai tài khoản hoàn toàn tách biệt trên cùng máy
  assert.deepEqual(getFriendMemo('u-a', 'f-1').tags, ['roommate', 'hometown']);
  assert.deepEqual(getFriendMemo('u-b', 'f-1').tags, ['coworker']);
  assert.equal(Object.keys(readFriendMeta('u-a')).length, 2);

  // Lọc theo nhãn và theo từ khóa không dấu (tên, ghi chú, tên nhãn, khu)
  const list = [
    { id: 'f-1', displayName: 'Nguyễn Lan', homeArea: 'taipa', hometown: 'Nghệ An' },
    { id: 'f-2', displayName: 'Trần Minh', homeArea: 'peninsula', hometown: 'Hà Nội' },
  ];
  const meta = readFriendMeta('u-a');
  const tagLabel = (k) => ({ roommate: 'Cùng phòng', coworker: 'Đồng nghiệp', neighbor: 'Hàng xóm', shop: 'Quán quen', hometown: 'Đồng hương' }[k] ?? '');
  const subOf = (f) => `${f.homeArea} ${f.hometown}`;

  assert.deepEqual(filterFriends(list, { tag: 'shop', meta, tagLabel, subOf }).map((x) => x.id), ['f-2']);
  assert.deepEqual(filterFriends(list, { query: 'gio cha cho do', meta, tagLabel, subOf }).map((x) => x.id), ['f-2']);
  assert.deepEqual(filterFriends(list, { query: 'dong huong', meta, tagLabel, subOf }).map((x) => x.id), ['f-1']);
  assert.deepEqual(filterFriends(list, { query: 'nghe an', meta, tagLabel, subOf }).map((x) => x.id), ['f-1']);
  assert.deepEqual(filterFriends(list, { query: 'lan', tag: 'shop', meta, tagLabel, subOf }), []);

  // Xóa hết nhãn và ghi chú sẽ gỡ hẳn khóa khỏi bản đồ lưu
  setFriendMemo('u-a', 'f-1', { tags: [], note: '   ' });
  assert.equal('f-1' in readFriendMeta('u-a'), false);
  assert.deepEqual(getFriendMemo('u-a', 'f-1'), { tags: [], note: '' });
});

test('the-ban-be: tạo mô hình chuẩn hóa, sinh ma trận QR hợp lệ và vẽ đủ thành phần lên Canvas 2D', async () => {
  const { CARD_W, CARD_H, buildFriendCardModel, drawFriendCard } = await import('../js/core/the-ban-be.js');
  const model = buildFriendCardModel({
    displayName: '  Nguyễn   Thị Lan  ',
    subtitle: 'Taipa · Nghệ An',
    code: 'mcvn2727ab',
    url: 'https://chovietmacao.example/#/ket-ban/MCVN2727AB',
    scanHint: 'Quét mã để kết bạn',
    footer: 'Chợ Việt Macao',
  });
  assert.equal(model.width, CARD_W);
  assert.equal(model.height, CARD_H);
  assert.equal(model.displayName, 'Nguyễn Thị Lan');
  assert.equal(model.code, 'MCVN2727AB');
  assert.ok(Array.isArray(model.matrix) && model.matrix.length >= 21);
  assert.throws(() => buildFriendCardModel({ url: 'x'.repeat(500) }));

  const makeCtx = () => {
    const texts = [];
    let rects = 0;
    let images = 0;
    const grad = { addColorStop() {} };
    return {
      texts,
      get rects() { return rects; },
      get images() { return images; },
      fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
      createLinearGradient: () => grad,
      measureText: (s) => ({ width: [...String(s)].length * 16 }),
      fillRect: () => { rects += 1; },
      fillText: (s) => { texts.push(String(s)); },
      drawImage: () => { images += 1; },
      beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, closePath() {},
      fill() {}, stroke() {}, save() {}, restore() {}, clip() {},
    };
  };

  // Không có ảnh bìa -> nền gradient, không gọi drawImage, vẫn vẽ đủ tên, mã tách đôi và ô QR
  const plain = makeCtx();
  drawFriendCard(plain, model, null);
  assert.equal(plain.images, 0);
  assert.ok(plain.rects > 50, 'phải vẽ nhiều ô đen của mã QR');
  assert.ok(plain.texts.includes('Nguyễn Thị Lan'));
  assert.ok(plain.texts.includes('MCVN2 · 727AB'));
  assert.ok(plain.texts.includes('Quét mã để kết bạn'));
  assert.ok(plain.texts.includes('Chợ Việt Macao'));

  // Có ảnh bìa -> vẽ ảnh bìa lên banner bằng drawImage
  const withCover = makeCtx();
  drawFriendCard(withCover, model, { width: 1200, height: 600 });
  assert.equal(withCover.images, 1);
  assert.ok(withCover.texts.includes('MCVN2 · 727AB'));
});

