// Kiểm thử tổng hợp các thuật toán và tầng dữ liệu mới:
// từ đồng nghĩa, xếp hạng bản đồ, gợi ý nhóm, gói ghim + nhắc sáng, ghép tin 2 chiều,
// xếp hạng bảng tin, chấm điểm rủi ro, mô phỏng biên bản chung 2 bên, Sen, và đề xuất SQL groups_push.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tạo localStorage giả trước khi nạp các module có đọc storage.
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
  clear: () => { mem.clear(); },
};
globalThis.window = Object.assign(new EventTarget(), { localStorage: globalThis.localStorage, location: { hash: '', hostname: '' } });

const {
  synonymAreaFor, synonymCatsFor, expandQueryTerms, expandPhrase, editDistance1, correctTypo,
} = await import('../js/data/tu-dong-nghia.js');
const { findOnMap, rankMapPlaces } = await import('../js/services/vn-map.js');
const { scoreGroupActivity, recommendGroups, makeDemoGroups } = await import('../js/core/nhom.js');
const { exportPinPack, parsePinPack, upcomingReminders } = await import('../js/core/ban-do-ca-nhan.js');
const { buildMorning } = await import('../js/core/sang-nay.js');
const { matchScore, matchListings } = await import('../js/data/goi-y.js');
const { qualityScore, detectDuplicates, rankFeed } = await import('../js/services/ranking.js');
const { extractContacts, assessListingRisk } = await import('../js/core/rui-ro.js');
const { checkListingRisk } = await import('../js/services/lua-dao.js');
const demoRoom = await import('../js/services/demo/bien-ban-chung.js');
const { formatInviteCode } = await import('../js/services/bien-ban-chung.js');
const { mineAsked, groupAsked } = await import('../js/core/sen-cua-toi.js');

const NOW = Date.parse('2027-01-02T08:00:00Z');
const TODAY = '2027-01-02';

test('1. tu-dong-nghia: ánh xạ khu vực, danh mục, cụm từ và sửa lỗi chính tả an toàn', () => {
  assert.deepEqual(synonymAreaFor('đãng tử'), ['taipa']);
  assert.deepEqual(synonymAreaFor('氹仔'), ['taipa']);
  assert.deepEqual(synonymAreaFor('lộ hoàn'), ['coloane']);
  assert.deepEqual(synonymCatsFor('waiter'), ['viec-lam']);
  assert.deepEqual(synonymCatsFor('美甲'), ['lam-dep']);
  assert.ok(expandQueryTerms('waiter').includes('waitress'));
  assert.ok(!expandQueryTerms('phở').includes('phong'));
  assert.ok(expandPhrase('red market').includes('cho do'));
  assert.ok(expandPhrase('紅街市').includes('red market'));
  assert.equal(editDistance1('taipa', 'tiapa'), true);
  assert.equal(editDistance1('pho', 'phu'), false); // < 5 ký tự thì không tự đoán
  assert.equal(correctTypo('tiapa', ['taipa', 'cotai', 'coloane']), 'taipa');
  assert.equal(correctTypo('abcde', ['abcdf', 'abcdg']), 'abcde'); // trùng nhiều ứng viên thì giữ nguyên
});

test('2. vn-map: findOnMap hỗ trợ từ đồng nghĩa đa ngôn ngữ và rankMapPlaces xếp hạng đúng', () => {
  const places = [
    { id: '1', kind: 'cho-viet', groups: ['mua-sam'], name: 'Chợ Đỏ', type: 'Chợ', area: 'peninsula', about: 'Mua rau quả', address: 'Red Market', lat: 22.201, lng: 113.545, isOpen: false, languages: ['zh'] },
    { id: '2', kind: 'quan-an', groups: ['an-uong', 'viet'], name: 'Phở Taipa', type: 'Quán ăn', area: 'taipa', about: 'Bún phở Việt', address: 'Rua do Cunha', lat: 22.153, lng: 113.558, isOpen: true, languages: ['vi', 'zh'] },
    { id: '3', kind: 'tham-quan', groups: ['du-lich'], name: 'Phố cổ Macao', type: 'Điểm tham quan', area: 'peninsula', about: 'Tham quan', address: 'Senado', lat: 22.193, lng: 113.539, isOpen: true, languages: ['en'] },
  ];
  assert.ok(findOnMap(places, { q: 'red market' }).some((p) => p.id === '1'));
  assert.ok(findOnMap(places, { q: '紅街市' }).some((p) => p.id === '1'));
  const phoHits = findOnMap(places, { q: 'phở' });
  assert.ok(phoHits.some((p) => p.id === '2'));
  assert.ok(!phoHits.some((p) => p.id === '3'));

  const ranked = rankMapPlaces(places, { from: { lat: 22.154, lng: 113.558 }, preferOpen: true, spokenLang: 'vi' });
  assert.equal(ranked[0].id, '2');
});

test('3. nhom: scoreGroupActivity phát hiện nhóm nguội và recommendGroups xếp theo ghim/khu vực', () => {
  const active = { id: 'a', name: 'Nhóm Nhậu Taipa', category: 'nhau', area: 'taipa', meetup_count: 2, member_count: 15, pin_count: 3, updated_at: new Date(NOW - 86400000).toISOString() };
  const dormant = { id: 'd', name: 'Nhóm cũ', category: 'ban-be', area: 'coloane', meetup_count: 0, member_count: 2, pin_count: 0, updated_at: new Date(NOW - 80 * 86400000).toISOString() };
  const joined = { ...active, id: 'j', my_status: 'active' };

  assert.equal(scoreGroupActivity(active, NOW).isDormant, false);
  assert.equal(scoreGroupActivity(dormant, NOW).isDormant, true);
  assert.ok(scoreGroupActivity(active, NOW).score > scoreGroupActivity(dormant, NOW).score);

  const recs = recommendGroups([dormant, joined, active, ...makeDemoGroups().slice(0, 2)], {
    area: 'taipa',
    personalPins: [{ area: 'taipa', kind: 'quan-quen' }],
    preferredCats: ['nhau'],
    excludeJoined: true,
    now: NOW,
    limit: 5,
  });
  assert.equal(recs[0].id, 'a');
  assert.ok(!recs.some((g) => g.id === 'j'));
  assert.ok(recs[0]._reasons.includes('same_area'));
  assert.ok(recs[0]._reasons.includes('matches_pins'));
});

test('4. ban-do-ca-nhan: xuất/nhập gói ghim bỏ ảnh và lọc nhắc hẹn trong [-1, 7] ngày', () => {
  const rawPins = [
    { id: 'p1', title: 'Quán bún quen', kind: 'quan-quen', note: 'Ngon', lat: 22.153, lng: 113.558, area: 'taipa', remindOn: '2027-01-03', photo: 'data:image/jpeg;base64,secret' },
    { id: 'p2', title: 'Hạn thẻ', kind: 'luu-y', note: '', lat: 22.195, lng: 113.541, area: 'peninsula', remindOn: '2027-01-01' },
    { id: 'p3', title: 'Xa lắm', kind: 'khac', note: '', lat: 22.19, lng: 113.54, area: 'peninsula', remindOn: '2027-02-20' },
  ];
  const pack = exportPinPack(rawPins, { name: 'Quán ruột' });
  assert.equal(pack.v, 1);
  assert.equal(pack.pins.length, 3);
  assert.equal(pack.pins[0].photo, undefined);

  const parsed = parsePinPack(JSON.stringify(pack));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.name, 'Quán ruột');
  assert.equal(parsed.pins.length, 3);
  assert.equal(parsePinPack('{bad json').ok, false);
  assert.equal(parsePinPack({ v: 2, pins: [] }).ok, false);

  const due = upcomingReminders(rawPins, TODAY, 7);
  assert.deepEqual(due.map((p) => p.id), ['p2', 'p1']);
  assert.equal(due[0].daysLeft, -1);
  assert.equal(due[1].daysLeft, 1);
});

test('5. sang-nay: thêm thẻ nhắc ghim cá nhân khi có input.pins và giữ nguyên khi không truyền', () => {
  const base = buildMorning({ now: NOW });
  assert.ok(!base.cards.some((c) => c.id === 'pins'));

  const withPins = buildMorning({
    now: NOW,
    pins: [
      { id: 'pin-9', title: 'Gia hạn thẻ xanh', remindOn: '2027-01-02' },
      { id: 'pin-10', title: 'Đóng tiền trọ', remindOn: '2027-01-04' },
    ],
  });
  const card = withPins.cards.find((c) => c.id === 'pins');
  assert.ok(card);
  assert.equal(card.href, '#/ban-do-cua-toi?chon=pin-9');
  assert.equal(card.tone, 'warn');
  assert.deepEqual(card.main, ['sn.pin.today', { title: 'Gia hạn thẻ xanh' }]);
  assert.deepEqual(card.sub, ['sn.pin.subMore', { date: '2027-01-02', n: 1 }]);
});

test('6. goi-y: matchScore/matchListings ghép 2 chiều việc làm (giờ ↔ tháng), phòng trọ và đồ dùng', () => {
  const base = { status: 'published', isHidden: false, isAnon: false, available: true, currency: 'MOP' };
  const wantJob = { ...base, id: 'wj', category: 'viec-lam', area: 'taipa', price: 12000, attributes: { jobKind: 'Tìm việc', jobType: 'Toàn thời gian', payPer: 'tháng' }, title: 'Tìm việc phụ bếp' };
  const offerJob = { ...base, id: 'oj', category: 'viec-lam', area: 'taipa', price: 70, attributes: { jobKind: 'Tuyển người', jobType: 'Toàn thời gian', payPer: 'giờ' }, title: 'Tuyển phụ bếp', publishedAt: new Date(NOW).toISOString() };
  const lowJob = { ...base, id: 'lj', category: 'viec-lam', area: 'coloane', price: 40, attributes: { jobKind: 'Tuyển người', jobType: 'Bán thời gian', payPer: 'giờ' }, title: 'Tuyển rửa bát' };

  const jScore = matchScore(wantJob, offerJob, NOW);
  assert.ok(jScore.score >= 70, `expected high score, got ${jScore.score}`);
  assert.equal(jScore.percent, jScore.score);
  const jList = matchListings(wantJob, [lowJob, offerJob], { now: NOW });
  assert.equal(jList[0].listing.id, 'oj');

  const wantRoom = { ...base, id: 'wr', category: 'tim-tro', area: 'peninsula', price: 5000, attributes: { roomKind: 'Cần thuê', payPer: 'tháng', roomType: 'Phòng riêng', wantFrom: '2027-02-01', amenities: ['wifi', 'máy lạnh'] }, title: 'Tìm phòng riêng' };
  const okRoom = { ...base, id: 'or', category: 'tim-tro', area: 'peninsula', price: 4800, attributes: { roomKind: 'Cho thuê', payPer: 'tháng', roomType: 'Phòng riêng', moveIn: '2027-01-15', amenities: ['wifi', 'máy lạnh', 'ban công'] }, title: 'Cho thuê phòng riêng' };
  assert.ok(matchScore(wantRoom, okRoom, NOW).score >= 80);

  const wantGood = { ...base, id: 'wg', category: 'cong-nghe', area: 'taipa', price: 4000, attributes: { needKind: 'Cần mua' }, title: 'Cần mua iPhone 15' };
  const okGood = { ...base, id: 'og', category: 'cong-nghe', area: 'taipa', price: 3800, attributes: {}, title: 'Pass iPhone 15 đẹp' };
  assert.ok(matchScore(wantGood, okGood, NOW).score >= 55);
});

test('7. ranking: qualityScore, detectDuplicates và rankFeed đa dạng tối đa 2 bài liên tiếp', () => {
  const good = { id: 'g1', images: ['a.jpg'], description: 'Phòng sạch thoáng gần bến xe buýt trung tâm Taipa.', price: 4500, area: 'taipa', store: { isVerified: true }, attributes: { roomType: 'Phòng riêng' }, publishedAt: new Date(NOW).toISOString(), title: 'Cho thuê phòng Taipa' };
  const spam = { id: 's1', images: [], description: 'OK', title: 'TUYỂN GẤP LƯƠNG CAO!!!!!!!' };
  assert.ok(qualityScore(good, NOW).score > qualityScore(spam, NOW).score + 50);
  assert.ok(qualityScore(spam, NOW).signals.includes('all_caps'));

  const dups = detectDuplicates([
    { id: 'd1', ownerId: 'u1', title: 'Pass bàn gỗ nhỏ Taipa', description: 'Mới dùng hai tháng còn rất đẹp', publishedAt: new Date(NOW - 3600000).toISOString() },
    { id: 'd2', ownerId: 'u1', title: 'Pass bàn gỗ nhỏ Taipa', description: 'Mới dùng hai tháng còn rất đẹp', publishedAt: new Date(NOW).toISOString() },
    { id: 'd3', ownerId: 'u2', title: 'Pass bàn gỗ nhỏ Taipa', description: 'Mới dùng hai tháng còn rất đẹp', publishedAt: new Date(NOW).toISOString() },
  ]);
  assert.equal(dups.has('d1'), false);
  assert.equal(dups.has('d2'), true);
  assert.equal(dups.has('d3'), false);

  const mkPost = (id, authorId, cat, likes) => ({
    id, type: 'listing', media: [], likeCount: likes, commentCount: 0,
    createdAt: new Date(NOW).toISOString(),
    author: { id: authorId, isFollowed: false },
    listing: { id, ownerId: authorId, category: cat, area: 'taipa', images: ['x.jpg'], description: 'Nội dung tin đủ dài để chấm điểm chất lượng tốt.', price: 100 },
  });
  const feed = rankFeed([
    mkPost('1', 'a1', 'tim-tro', 50),
    mkPost('2', 'a1', 'tim-tro', 49),
    mkPost('3', 'a1', 'tim-tro', 48),
    mkPost('4', 'a2', 'viec-lam', 10),
  ], { now: NOW });
  assert.equal(feed[0].id, '1');
  assert.equal(feed[1].id, '2');
  assert.equal(feed[2].id, '4'); // tránh 3 bài liên tiếp cùng tác giả/danh mục
});

test('8. rui-ro & lua-dao: trích xuất liên hệ và phát hiện đủ 8 quy tắc rủi ro', async () => {
  const c = extractContacts('Gọi +853 6612 3456, WeChat: my_wx88, @tele_shop99, https://bit.ly/abc https://facebook.com/x');
  assert.ok(c.phones.includes('+85366123456'));
  assert.ok(c.wechat.includes('my_wx88'));
  assert.ok(c.telegram.includes('tele_shop99'));
  assert.equal(c.urls.length, 2);

  const checks = [
    ['forbidden_service', { title: 'Nhận đổi tiền lậu giá tốt' }],
    ['passport_trafficking', { title: 'Việc làm lương cao, giữ hộ chiếu khi vào làm' }],
    ['upfront_job_fee', { title: 'Tuyển gấp, nộp phí hồ sơ nhận việc trước' }],
    ['reported_contact', { title: 'Cho thuê phòng', contacts: { phone: '66123456' } }, { warnedPhones: new Set(['+85366123456']) }],
    ['deposit_before_view', { title: 'Bán xe', description: 'Vui lòng đặt cọc trước khi giao' }],
    ['unrealistic_salary', { title: 'Tuyển nhân viên', category: 'viec-lam', currency: 'MOP', price: 90000, attributes: { payPer: 'tháng' } }],
    ['suspicious_link', { title: 'Xem tại https://bit.ly/tin-moi' }],
    ['offplatform_crypto_lure', { title: 'Đầu tư USDT lợi nhuận ngày' }],
  ];
  for (const [code, listing, opts] of checks) {
    const res = assessListingRisk(listing, opts);
    assert.ok(res.flags.some((f) => f.code === code && f.key === `risk.${code}`), `missing flag ${code}`);
    assert.notEqual(res.level, 'safe');
  }
  assert.equal(assessListingRisk({ title: 'Bán quạt bàn cũ', description: 'Xem trực tiếp ở Taipa' }).level, 'safe');

  const asyncRes = await checkListingRisk({ title: 'Tuyển dụng thu phí giới thiệu' });
  assert.equal(asyncRes.level, 'high');
});

test('9. bien-ban-chung demo: luồng 2 bên lập, mời, thêm mục, xác nhận khóa CB041 và xóa', async () => {
  localStorage.clear();
  const owner = 'u-owner';
  const peer = 'u-peer';

  const id = await demoRoom.saveSharedRecordDemo(null, {
    owner_role: 'tenant', room: 'Taipa 502', check_in: '2027-01-02', deposit: 5000, currency: 'MOP',
  }, { userId: owner });
  assert.ok(id);

  // Chưa có ảnh thì xác nhận ném CB042.
  await assert.rejects(() => demoRoom.confirmSharedPhaseDemo(id, 'in', { userId: owner }), (e) => e.code === 'CB042');

  const code = await demoRoom.createInviteCodeDemo(id, { userId: owner });
  assert.match(code, /^[0-9A-F]{12}$/);
  assert.equal(formatInviteCode(code).length, 14);
  assert.equal(await demoRoom.joinByInviteCodeDemo('000000000000', { userId: peer }), null);
  assert.equal(await demoRoom.joinByInviteCodeDemo(code, { userId: peer }), id);
  // Mã dùng 1 lần.
  assert.equal(await demoRoom.joinByInviteCodeDemo(code, { userId: 'u-other' }), null);

  await demoRoom.saveSharedItemDemo(id, 'in', 'cua', { name: 'Cửa chính', state: 'ok' }, { photoDataUrl: 'data:image/jpeg;base64,a', userId: owner });
  assert.equal(await demoRoom.confirmSharedPhaseDemo(id, 'in', { userId: owner }), false);
  // Sửa mục sau khi 1 bên xác nhận sẽ làm mất xác nhận cũ.
  await demoRoom.saveSharedItemDemo(id, 'in', 'cua', { name: 'Cửa chính', state: 'issue', note: 'Trầy nhẹ' }, { photoDataUrl: 'data:image/jpeg;base64,b', userId: peer });
  assert.equal(await demoRoom.confirmSharedPhaseDemo(id, 'in', { userId: owner }), false);
  assert.equal(await demoRoom.confirmSharedPhaseDemo(id, 'in', { userId: peer }), true);

  // Đã khóa thì sửa hoặc xóa đều bị CB041.
  await assert.rejects(() => demoRoom.saveSharedItemDemo(id, 'in', 'cua', { name: 'Sửa' }, { userId: owner }), (e) => e.code === 'CB041');
  await assert.rejects(() => demoRoom.deleteSharedRecordDemo(id, { userId: owner }), (e) => e.code === 'CB041');

  // Biên bản khác chưa khóa thì xóa được bình thường.
  const id2 = await demoRoom.saveSharedRecordDemo(null, { owner_role: 'landlord', room: 'Cotai 12', check_in: '2027-01-03' }, { userId: owner });
  await demoRoom.deleteSharedRecordDemo(id2, { userId: owner });
  assert.deepEqual((await demoRoom.listSharedRecordsDemo({ userId: owner })).map((r) => r.id), [id]);
});

test('10. sen-cua-toi: nhận diện câu hỏi ghim cá nhân, nhóm của tôi, tìm nhóm và không cướp câu khác', () => {
  assert.equal(mineAsked('xem ghim của mình'), 'pins');
  assert.equal(mineAsked('hôm nay mình có ghim nào cần nhớ'), 'pins');
  assert.equal(mineAsked('nhóm của mình'), 'my_groups');
  assert.equal(mineAsked('mình đang tham gia những nhóm nào'), 'my_groups');
  assert.equal(mineAsked('ghim cá nhân xem ở đâu'), null);

  assert.deepEqual(groupAsked('tìm nhóm nhậu ở Taipa'), { category: 'nhau', area: 'taipa', meetup: false });
  assert.deepEqual(groupAsked('cuối tuần có kèo hẹn nào không'), { category: '', area: '', meetup: true });
  assert.equal(groupAsked('cách tạo nhóm làm sao'), null);
  assert.equal(groupAsked('tìm nhóm facebook ở Taipa'), null);
  assert.equal(groupAsked('nhóm của mình'), null);
  assert.equal(groupAsked('tìm phòng trọ Taipa'), null);
});

test('11. groups_push: đủ bộ 3 tệp SQL đề xuất và có kiểm quyền/RLS/rollback', () => {
  const up = readFileSync(new URL('../supabase/proposals/groups_push.sql', import.meta.url), 'utf8');
  const down = readFileSync(new URL('../supabase/proposals/groups_push_rollback.sql', import.meta.url), 'utf8');
  const testSql = readFileSync(new URL('../supabase/proposals/groups_push_test.sql', import.meta.url), 'utf8');
  assert.match(up, /enable row level security/i);
  assert.match(up, /group_join_request/);
  assert.match(up, /group_approved/);
  assert.match(up, /group_meetup_soon/);
  assert.match(down, /drop table if exists private\.group_push_events/i);
  assert.match(testSql, /LỖI:/);
  const runner = readFileSync(new URL('../supabase/tests/run_local.sh', import.meta.url), 'utf8');
  assert.match(runner, /groups_push/);
});
