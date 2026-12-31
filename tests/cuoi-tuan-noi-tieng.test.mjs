// "Chủ nhật này làm gì" (js/core/cuoi-tuan.js) và "Nơi nói tiếng của bạn" (js/core/noi-tieng.js): luật chọn, xếp, lọc và gắn nhãn. Chỉ là logic thuần, không AI, không mạng.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document ??= { documentElement: {} };
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const C = await import('../js/core/cuoi-tuan.js');
const N = await import('../js/core/noi-tieng.js');
const { hasFeature } = await import('../js/core/config.js');

/* ---- Chủ nhật này làm gì: ngày nghỉ ---- */
test('ngày nghỉ: mặc định là Chủ nhật gần nhất, hôm nay cũng tính; chọn thứ khác thì theo thứ đó', () => {
  assert.equal(C.weekdayOf('2026-12-30'), 3); // thứ Tư
  assert.equal(C.restDay(null, '2026-12-30'), '2027-01-03');
  assert.equal(C.restDay({ weekday: 0 }, '2027-01-03'), '2027-01-03', 'hôm nay là Chủ nhật thì là hôm nay');
  assert.equal(C.restDay({ weekday: 2 }, '2026-12-30'), '2027-01-05', 'nghỉ thứ Ba');
  assert.equal(C.restDay({ weekday: 3 }, '2026-12-30'), '2026-12-30');
  for (let n = 0; n < 7; n += 1) for (const today of ['2026-12-28', '2027-02-27', '2028-02-29']) {
    const day = C.restDay({ weekday: n }, today);
    assert.equal(C.weekdayOf(day), n);
    assert.ok(day >= today && day <= new Date(Date.parse(today) + 6 * 86400000).toISOString().slice(0, 10), `${today} ${n}`);
  }
});
test('ngày nghỉ: dữ liệu hỏng trên máy thì về Chủ nhật, không vỡ trang', () => {
  for (const bad of [undefined, null, 'x', 7, { weekday: 9 }, { weekday: '2' }, { weekday: -1, date: 'mai' }, { date: '2027-13-40' }, []]) assert.deepEqual(C.cleanChoice(bad), { weekday: 0, date: null });
  assert.deepEqual(C.cleanChoice({ weekday: 4, date: '2027-01-06', thua: 1 }), { weekday: 4, date: '2027-01-06' });
});
test('ngày nghỉ lấy từ Lịch ca: chỉ dùng khi còn trong 7 ngày tới; đã qua thì quay về thứ nghỉ hằng tuần', () => {
  assert.equal(C.restDay({ weekday: 0, date: '2027-01-01' }, '2026-12-30'), '2027-01-01');
  assert.equal(C.restDay({ weekday: 0, date: '2026-12-29' }, '2026-12-30'), '2027-01-03', 'ngày đã qua');
  assert.equal(C.restDay({ weekday: 0, date: '2027-01-20' }, '2026-12-30'), '2027-01-03', 'ngày quá xa');
  assert.equal(C.restDay({ weekday: 0, date: '2027-01-05' }, '2026-12-30'), '2027-01-05', 'ngày thứ bảy của cửa sổ');
});
test('Lịch ca: lấy ngày ghi "nghỉ" gần nhất trong 7 ngày tới; ca làm, ngày đã qua, ngày xa, sổ hỏng thì bỏ', () => {
  const days = { '2026-12-29': { k: 'nghi' }, '2026-12-31': { k: 'ngay', h: 8 }, '2027-01-02': { k: 'nghi' }, '2027-01-01': { k: 'nghi' }, '2027-01-09': { k: 'nghi' }, 'x': { k: 'nghi' } };
  assert.equal(C.shiftDayOff(days, '2026-12-30'), '2027-01-01');
  assert.equal(C.shiftDayOff(days, '2027-01-03'), '2027-01-09');
  assert.equal(C.shiftDayOff({ '2026-12-31': { k: 'dem' } }, '2026-12-30'), null);
  for (const bad of [null, undefined, 'x', [], 5]) assert.equal(C.shiftDayOff(bad, '2026-12-30'), null);
});

/* ---- Chủ nhật này làm gì: sự kiện ---- */
const ev = (key, ranges, more = {}) => ({ key, ranges, place: [], type: 'show', tags: [], ...more });
test('sự kiện: chia đúng ngày nghỉ và ngày khác trong 7 ngày; bỏ việc đã hủy, hoãn, chưa chắc lịch, quanh năm, ngoài cửa sổ', () => {
  const items = [
    ev('dung-ngay', [['2027-01-03', '2027-01-03']]), ev('ngay-khac', [['2026-12-31', '2026-12-31']]), ev('trum-ca-tuan', [['2026-12-20', '2027-01-10']]),
    ev('huy', [['2027-01-03', '2027-01-03']], { changed: 'cancelled' }), ev('hoan', [['2027-01-03', '2027-01-03']], { changed: 'postponed' }), ev('chua-chac', [['2027-01-03', '2027-01-03']], { unsure: true }),
    ev('quanh-nam', [], { always: true }), ev('tuan-sau', [['2027-01-06', '2027-01-08']]), ev('da-qua', [['2026-12-01', '2026-12-29']]), ev('doi-noi', [['2027-01-02', '2027-01-02']], { changed: 'moved' }),
  ];
  const { onDay, others } = C.pickEvents(items, { day: '2027-01-03', today: '2026-12-30' });
  assert.deepEqual(onDay.map((e) => e.key), ['dung-ngay', 'trum-ca-tuan']);
  assert.deepEqual(others.map((x) => [x.event.key, x.date]), [['ngay-khac', '2026-12-31'], ['doi-noi', '2027-01-02']]);
  assert.deepEqual(C.pickEvents(null, { day: '2027-01-03', today: '2026-12-30' }), { onDay: [], others: [] }, 'chưa đọc được lịch');
  assert.deepEqual(C.pickEvents([], { day: '2027-01-03', today: '2026-12-30' }), { onDay: [], others: [] }, 'tuần không có gì');
});
test('sự kiện đúng ngày nghỉ: việc ngắn ngày trước hoạt động kéo dài, miễn phí trước, sắp hết trước; thứ tự không đổi giữa các lần gọi', () => {
  const items = [
    ev('trien-lam-dai', [['2026-11-01', '2027-03-01']], { free: true }), ev('mat-tien', [['2027-01-03', '2027-01-03']], { paid: true }), ev('mien-phi-b', [['2027-01-03', '2027-01-04']], { free: true }),
    ev('mien-phi-a', [['2027-01-02', '2027-01-03']], { free: true }), ev('khong-ghi-gia', [['2027-01-03', '2027-01-03']]),
  ];
  const keys = () => C.pickEvents(items, { day: '2027-01-03', today: '2026-12-30' }).onDay.map((e) => e.key);
  assert.deepEqual(keys(), ['mien-phi-a', 'mien-phi-b', 'khong-ghi-gia', 'mat-tien', 'trien-lam-dai']);
  assert.deepEqual(C.pickEvents([...items].reverse(), { day: '2027-01-03', today: '2026-12-30' }).onDay.map((e) => e.key), keys(), 'không phụ thuộc thứ tự của nguồn');
});
test('sự kiện ngày khác: xếp theo ngày; việc đang diễn ra tính từ hôm nay; cùng ngày thì miễn phí trước', () => {
  const items = [ev('thu-sau', [['2027-01-01', '2027-01-01']]), ev('dang-dien-ra', [['2026-12-25', '2026-12-31']]), ev('thu-sau-mien-phi', [['2027-01-01', '2027-01-02']], { free: true }), ev('nhieu-dot', [['2026-12-01', '2026-12-02'], ['2027-01-02', '2027-01-02']])];
  assert.deepEqual(C.pickEvents(items, { day: '2027-01-03', today: '2026-12-30' }).others.map((x) => [x.event.key, x.date]), [['dang-dien-ra', '2026-12-30'], ['thu-sau-mien-phi', '2027-01-01'], ['thu-sau', '2027-01-01'], ['nhieu-dot', '2027-01-02']]);
});

/* ---- Chủ nhật này làm gì: nơi đi chơi ---- */
const pl = (id, more = {}) => ({ id, types: [], ...more });
test('nơi: "miễn phí" chỉ khi dữ liệu ghi đúng chữ miễn phí; nơi có ghi giá thì hiện nguyên văn; nơi đóng cửa hoặc không có thông tin giá thì không gợi ý', () => {
  assert.equal(C.placeKind(pl('a', { price: 'Miễn phí' })), 'free');
  assert.equal(C.placeKind(pl('a', { price: 'Free' })), 'free');
  assert.equal(C.placeKind(pl('a', { price: '免费' })), 'free');
  assert.equal(C.placeKind(pl('a', { price: 'Vào tòa nhà miễn phí. Vé lên tầng ngắm cảnh: xem trang của tháp.' })), 'priced', 'miễn phí một phần thì không gắn nhãn miễn phí');
  assert.equal(C.placeKind(pl('a', { price: 'Người lớn 15 MOP' })), 'priced');
  assert.equal(C.placeKind(pl('a', { open: true })), 'open');
  assert.equal(C.placeKind(pl('a')), null, 'dữ liệu không nói gì về giá');
  assert.equal(C.placeKind(pl('a', { price: 'Miễn phí', closed: true })), null, 'đang đóng cửa');
});
test('nơi: dữ liệu thật của trang Địa điểm khớp với luật (chữ miễn phí, nơi đóng cửa, bảo tàng, khu ngoài trời)', async () => {
  const { PLACES } = await import('../js/data/places.js');
  assert.ok(read('js/data/places.js').includes("const FREE = ['Miễn phí', '免费', 'Free'];"), 'Hằng FREE của places.js đổi thì sửa FREE_WORDS trong js/core/cuoi-tuan.js');
  const ranked = C.rankPlaces(PLACES, { day: '2027-01-03' });
  assert.ok(ranked.length >= 15 && ranked.length < PLACES.length);
  assert.ok(ranked.every((x) => PLACES.includes(x.place)), 'không có nơi nào ngoài dữ liệu');
  assert.equal(ranked.filter((x) => x.kind === 'free').length, PLACES.filter((p) => p.price === 'Miễn phí' && !p.closed).length);
  assert.ok(ranked.filter((x) => x.kind === 'free').length >= 5);
  assert.ok(!ranked.some((x) => x.place.closed), 'nơi đang đóng không được gợi ý');
  assert.ok(ranked.filter((x) => x.kind !== 'open').every((x) => x.place.price), 'nơi không phải khu ngoài trời thì phải có giá trong dữ liệu');
  assert.ok(ranked.every((x) => x.place.about && x.place.name && x.place.area && x.place.lat), 'thẻ cần tên, mô tả, khu, tọa độ');
  assert.ok(ranked.some((x) => x.indoor) && ranked.some((x) => C.isOutdoor(x.place)));
});
test('nơi: trời mưa thì nơi trong nhà lên trước, khu ngoài trời xuống cuối; không mưa thì không ưu tiên', () => {
  const places = [pl('bien', { open: true }), pl('bao-tang', { types: ['museum'], price: 'Miễn phí' }), pl('vuon', { price: 'Miễn phí' }), pl('bao-tang-ve', { types: ['museum'], price: '15 MOP' }), pl('pho', { open: true }), pl('thap', { price: 'Xem trang của tháp' })];
  const wet = C.rankPlaces(places, { day: '2027-01-03', rain: true });
  assert.deepEqual(wet.slice(0, 2).map((x) => x.place.id).sort(), ['bao-tang', 'bao-tang-ve']);
  assert.deepEqual(wet.slice(-2).map((x) => x.place.id).sort(), ['bien', 'pho']);
  assert.ok(wet.slice(0, 2).every((x) => x.indoor) && !wet.slice(2).some((x) => x.indoor));
  const dry = C.rankPlaces(places, { day: '2027-01-03', rain: false });
  assert.deepEqual(dry.map((x) => x.kind), ['free', 'open', 'priced', 'free', 'open', 'priced'], 'lần lượt miễn phí, ngoài trời, có ghi giá');
  assert.equal(C.isRainy('rain') && C.isRainy('storm'), true);
  for (const art of ['clear', 'partly', 'cloudy', 'overcast', 'fog', 'wind', undefined]) assert.equal(C.isRainy(art), false, String(art));
});
test('nơi: cùng một ngày thì thứ tự như nhau, ngày nghỉ khác thì thứ tự đổi; không mất, không lặp nơi nào', async () => {
  const { PLACES } = await import('../js/data/places.js');
  const ids = (day, rain = false) => C.rankPlaces(PLACES, { day, rain }).map((x) => x.place.id);
  assert.deepEqual(ids('2027-01-03'), ids('2027-01-03'));
  assert.notDeepEqual(ids('2027-01-03'), ids('2027-01-10'));
  assert.deepEqual([...ids('2027-01-03')].sort(), [...ids('2027-01-10', true)].sort());
  assert.equal(new Set(ids('2027-01-03')).size, ids('2027-01-03').length);
  assert.deepEqual(C.rankPlaces(null, { day: '2027-01-03' }), []);
});
test('bài cộng đồng: chỉ gắn vào sự kiện đang gợi ý mà bài có link tới', async () => {
  globalThis.location ??= { hostname: 'localhost' };
  const { findRef } = await import('../js/services/links.js');
  const { HOSTS } = await import('../js/core/config.js');
  const host = Object.keys(HOSTS)[0];
  const posts = [{ id: 'p1', content: `Chủ nhật đi xem không https://${host}/#/su-kien/le-hoi-anh-sang` }, { id: 'p2', content: `https://${host}/#/su-kien/khac` }, { id: 'p3', content: 'không có link' }, { id: 'p4', content: `https://${host}/#/dia-diem/le-hoi-anh-sang` }, { id: 'p5', content: `mình cũng đi https://${host}/#/su-kien/le-hoi-anh-sang.` }];
  assert.deepEqual(Object.fromEntries(Object.entries(C.postsByEvent(posts, ['le-hoi-anh-sang'], findRef)).map(([k, v]) => [k, v.map((p) => p.id)])), { 'le-hoi-anh-sang': ['p1', 'p5'] });
  assert.deepEqual(C.postsByEvent(null, ['x'], findRef), {});
});

/* ---- Nơi nói tiếng của bạn ---- */
const at = (id, source, groups, more = {}) => ({ id, source, groups, kind: 'quan-an', name: id, area: 'peninsula', lat: 22.19, lng: 113.54, ...more });
test('tiếng mặc định theo ngôn ngữ giao diện; ngôn ngữ lạ thì tiếng Anh', () => {
  assert.deepEqual(['vi', 'id', 'tl', 'en', 'zh-CN', 'fr', undefined].map(N.tongueOf), ['vi', 'id', 'tl', 'en', 'zh', 'en', 'en']);
  assert.deepEqual(N.TONGUES, ['vi', 'id', 'tl', 'en', 'zh']);
});
test('tiếng Việt chỉ suy cho cửa hàng trên chợ, nơi bà con mách, nơi mẫu thuộc nhóm Cộng đồng Việt; cơ quan, quán món Việt trong danh mục, điểm tham quan thì KHÔNG', () => {
  assert.equal(N.isVietInferred(at('a', 'store', ['viet', 'cua-hang'])), true);
  assert.equal(N.isVietInferred(at('a', 'place', ['viet'])), true);
  assert.equal(N.isVietInferred(at('a', 'demo', ['viet', 'cua-hang'])), true);
  assert.equal(N.isVietInferred(at('a', 'office', ['viet', 'co-quan'])), false, 'bệnh viện, cơ quan có ích cho người Việt không có nghĩa là nói tiếng Việt');
  assert.equal(N.isVietInferred(at('a', 'dir', ['an-uong'], { kind: 'vietnamese' })), false, 'quán món Việt trong danh mục chung: dữ liệu chỉ nói món ăn');
  assert.equal(N.isVietInferred(at('a', 'store', ['cua-hang'])), false, 'cửa hàng chưa rõ phục vụ cộng đồng Việt');
  assert.equal(N.isVietInferred(at('a', 'tour', ['du-lich'])), false);
  assert.equal(N.isVietInferred(at('a', 'night', ['giai-tri'])), false);
});
test('không gắn nhãn tiếng nào cho nơi mà dữ liệu không nói; tiếng đã tick chỉ tính khi cờ noiTieng bật', () => {
  const office = at('bv', 'office', ['viet', 'co-quan']);
  assert.deepEqual(N.tonguesAt(office), []);
  assert.deepEqual(N.tonguesAt(office, ['id', 'en'], false), [], 'cờ tắt thì bỏ qua tiếng đã tick');
  assert.deepEqual(N.tonguesAt(office, ['id', 'en'], true), [{ tongue: 'id', why: 'said' }, { tongue: 'en', why: 'said' }]);
  const shop = at('pho', 'store', ['viet', 'cua-hang']);
  assert.deepEqual(N.tonguesAt(shop), [{ tongue: 'vi', why: 'viet' }]);
  assert.deepEqual(N.tonguesAt(shop, ['zh', 'xx', 'en', 'en'], true), [{ tongue: 'vi', why: 'viet' }, { tongue: 'en', why: 'said' }, { tongue: 'zh', why: 'said' }], 'chữ lạ bị bỏ, không lặp');
  assert.deepEqual(N.tonguesAt(shop, ['vi', 'id'], true), [{ tongue: 'vi', why: 'said' }, { tongue: 'id', why: 'said' }], 'chủ đã tick tiếng Việt thì không cần suy luận nữa');
  assert.deepEqual(N.tonguesAt(shop, 'vi', true), [{ tongue: 'vi', why: 'viet' }], 'dữ liệu hỏng');
  assert.deepEqual(N.cleanTongues(['en', 'vi', 'fr', null, 'vi']), ['vi', 'en']);
});
test('lọc theo tiếng: mỗi tiếng chỉ ra nơi có dữ liệu; lãnh sự hiện ở tiếng của nước mình; mục "không có lãnh sự" không thành một nơi', async () => {
  const { CONSULS } = await import('../js/data/lanh-su.js');
  const places = [at('pho', 'store', ['viet', 'cua-hang']), at('warung', 'place', ['viet'], { kind: 'quan-an' }), at('benh-vien', 'office', ['viet', 'co-quan'], { kind: 'y-te' }), at('bao-tang', 'tour', ['du-lich'], { kind: 'tham-quan' })];
  const spoken = { warung: ['id', 'en'], 'bao-tang': ['en'] };
  const ids = (tongue, hasSaid) => N.listFor(tongue, { places, spoken, consuls: CONSULS, hasSaid }).map((x) => `${x.place.id}:${x.why}`);
  assert.deepEqual(ids('vi', false), ['pho:viet', 'warung:viet']);
  assert.deepEqual(ids('id', false), ['id:consul'], 'cờ tắt: chỉ có sổ lãnh sự');
  assert.deepEqual(ids('tl', false), ['ph:consul']);
  assert.deepEqual(ids('en', false), [], 'chưa có dữ liệu thì rỗng, không bịa');
  assert.deepEqual(ids('zh', false), [], 'mục cn không có địa chỉ: là lời giải thích, không phải một nơi');
  assert.deepEqual(ids('id', true), ['warung:said', 'id:consul']);
  assert.deepEqual(ids('en', true), ['warung:said', 'bao-tang:said']);
  assert.deepEqual(ids('vi', true), ['pho:viet', 'warung:viet']);
  assert.deepEqual(N.listFor('vi'), []);
  // Không nơi nào xuất hiện ở một tiếng mà dữ liệu không nói.
  for (const tongue of N.TONGUES) for (const x of N.listFor(tongue, { places, spoken, consuls: CONSULS, hasSaid: true })) {
    if (x.why === 'consul') assert.equal(N.consulTongue(x.place.id), tongue);
    else assert.ok(N.tonguesAt(x.place, spoken[x.place.id], true).some((y) => y.tongue === tongue), `${x.place.id} ${tongue}`);
  }
});
test('nhóm lọc lấy từ loại nơi của bản đồ; chỉ hiện nhóm đang có nơi', () => {
  assert.deepEqual(['quan-an', 'cho-viet', 'rau-thit', 'y-te', 'tam-linh', 'chuyen-tien', 'gui-do', 'sua-do', 'khac', 'lanh-su', undefined].map((kind) => N.catOf({ kind })), ['an', 'cua-hang', 'cua-hang', 'kham', 'tho-tu', 'gui', 'gui', 'dich-vu', 'dich-vu', 'lanh-su', 'dich-vu']);
  assert.deepEqual(N.catsIn([{ cat: 'dich-vu' }, { cat: 'an' }, { cat: 'an' }, { cat: 'lanh-su' }]), ['an', 'dich-vu', 'lanh-su']);
  assert.deepEqual(N.catsIn([]), []);
});
test('xếp: có vị trí thì gần trước, nơi chưa ghim sau; không có vị trí thì theo khu rồi theo tên; lãnh sự luôn cuối', () => {
  const metres = (a, b) => Math.hypot(a.lat - b.lat, a.lng - b.lng) * 100000;
  const items = [
    { place: at('Taipa B', 'place', ['viet'], { area: 'taipa', lat: 22.16, lng: 113.55 }), why: 'viet' }, { place: { id: 'ph', name: 'Lãnh sự', area: '', lat: null, lng: null }, why: 'consul' },
    { place: at('Coloane', 'place', ['viet'], { area: 'coloane', lat: 22.12, lng: 113.56 }), why: 'viet' }, { place: at('Bán đảo Z', 'store', ['viet'], { area: 'peninsula', lat: 22.2, lng: 113.54 }), why: 'viet' },
    { place: at('Bán đảo A', 'store', ['viet'], { area: 'peninsula', lat: null, lng: null }), why: 'viet' }, { place: at('Taipa A', 'place', ['viet'], { area: 'taipa', lat: 22.15, lng: 113.55 }), why: 'viet' },
  ];
  assert.deepEqual(N.sortPlaces(items).map((x) => x.place.name), ['Bán đảo A', 'Bán đảo Z', 'Taipa A', 'Taipa B', 'Coloane', 'Lãnh sự']);
  assert.ok(N.sortPlaces(items).every((x) => x.far === null), 'không có vị trí thì không ghi khoảng cách');
  const near = N.sortPlaces(items, { lat: 22.151, lng: 113.55 }, metres);
  assert.deepEqual(near.map((x) => x.place.name), ['Taipa A', 'Taipa B', 'Coloane', 'Bán đảo Z', 'Bán đảo A', 'Lãnh sự']);
  assert.ok(near[0].far < near[1].far && near.at(-2).far === null);
  assert.equal(items[0].far, undefined, 'không sửa danh sách gốc');
});

/* ---- Sổ lãnh sự và chữ giao diện ---- */
test('lời dịch lãnh sự: bản tiếng Việt đúng từng chữ với sổ js/data/lanh-su.js; năm thứ tiếng đều giữ nguyên số điện thoại, giờ và chữ Hán của sổ', async () => {
  const { CONSULS } = await import('../js/data/lanh-su.js');
  const words = Object.fromEntries(await Promise.all(['vi', 'zh-CN', 'en', 'id', 'tl'].map(async (l) => [l, (await import(`../js/i18n/${l}.js`)).default])));
  for (const c of CONSULS) {
    assert.equal(words.vi[`ntb.c.${c.id}.name`], c.name, c.id);
    c.more.forEach((line, i) => assert.equal(words.vi[`ntb.c.${c.id}.more${i + 1}`], line, `${c.id} more${i + 1}`));
    assert.equal(words.vi[`ntb.c.${c.id}.more${c.more.length + 1}`], undefined, 'không có dòng thừa');
    if (!c.address) continue;
    assert.equal(words.vi[`ntb.c.${c.id}.hours`], c.hours, c.id);
    assert.equal(words.vi[`ntb.c.${c.id}.does`], c.does, c.id);
    assert.equal(words.vi[`ntb.c.${c.id}.for`], `Phục vụ ${c.people}`, c.id);
  }
  const numbers = (text) => (text.match(/\+?\d[\d ]{2,}\d|\d{1,2}[:.]\d{2}/g) ?? []).map((n) => n.replace(/[ .:]/g, '')).sort();
  const han = (text) => (text.match(/\p{Script=Han}+/gu) ?? []).join(' ');
  for (const key of Object.keys(words.vi).filter((k) => k.startsWith('ntb.c.'))) for (const l of ['zh-CN', 'en', 'id', 'tl']) {
    assert.deepEqual(numbers(words[l][key]), numbers(words.vi[key]), `${l} ${key}: số điện thoại hoặc giờ khác bản gốc`);
    if (l !== 'zh-CN') assert.equal(han(words[l][key]), han(words.vi[key]), `${l} ${key}: tên giấy tờ chữ Hán khác bản gốc`);
  }
});

/* ---- Cờ, đường vào, đề xuất database ---- */
test('cờ: cuoiTuan và noiTiengBan bật trên web chính, noiTieng tắt cho tới khi chạy noi_tieng.sql; hai trang đi theo cờ', () => {
  assert.equal(hasFeature('cuoiTuan', 'live'), true);
  assert.equal(hasFeature('noiTiengBan', 'live'), true);
  assert.equal(hasFeature('noiTieng', 'live'), false);
  const config = read('js/core/config.js');
  assert.match(config, /nhanQuan: false, cuoiTuan: true, noiTiengBan: true, noiTieng: false \};/, 'ba cờ nằm cuối LIVE_READY');
  assert.match(config, /noiTieng: .*noi_tieng\.sql, CHƯA chạy ở đâu/);
  const main = read('js/main.js');
  assert.ok(main.includes("if (hasFeature('cuoiTuan')) route('/cuoi-tuan', later('./pages/cuoi-tuan.js', 'weekendPage'));"));
  assert.ok(main.includes("if (hasFeature('noiTiengBan')) route('/noi-tieng-ban', later('./pages/noi-tieng.js', 'tonguesPage'));"));
  assert.match(main, /const LIVING = .*\|cuoi-tuan\|noi-tieng-ban\)/, 'thanh dưới sáng mục Đời sống');
  const functions = read('js/pages/functions.js');
  assert.match(functions, /\['#\/cuoi-tuan', 'm-sun', 'ct\.short', 'y', 'cuoiTuan'\], \['#\/noi-tieng-ban', 'm-chat', 'ntb\.short', 'v', 'noiTiengBan'\]/, 'ô ở Đời sống theo cờ');
  assert.ok(functions.includes("hasFeature('cuoiTuan') && tile({ href: '#/cuoi-tuan' }") && functions.includes("hasFeature('noiTiengBan') && tile({ href: '#/noi-tieng-ban' }"), 'ô ở Tất cả chức năng theo cờ');
});
test('hai trang không tự viết nội dung: không có tên nơi, giá, giờ nào nằm trong mã trang; không dùng raw(); trang không tự xin quyền vị trí lúc mở', () => {
  for (const file of ['js/pages/cuoi-tuan.js', 'js/pages/noi-tieng.js', 'js/core/cuoi-tuan.js', 'js/core/noi-tieng.js', 'js/ui/noi-tieng.js']) {
    const code = read(file).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(code, /\braw\(/, `${file}: không dùng raw()`);
    assert.doesNotMatch(code, /\d+\s?(MOP|澳門元|patacas)/i, `${file}: không ghi giá trong mã`);
    assert.doesNotMatch(code, /\bfetch\(|anthropic|openai\b/i, `${file}: không gọi mạng riêng, không AI`);
  }
  const page = read('js/pages/noi-tieng.js');
  assert.match(page, /state === 'granted' \? askPosition\(\) : null/, 'lúc mở trang chỉ lấy vị trí khi đã được cho phép từ trước');
  assert.equal(page.match(/askPosition\(\)/g).length, 2, 'ngoài ra chỉ hỏi vị trí khi người dùng bấm nút');
  assert.ok(page.includes('b.dataset.near !== undefined'));
});
test('ô tick tiếng trong biểu mẫu chỉ hiện khi cờ noiTieng bật, không lọt vào dữ liệu biểu mẫu sẵn có; lưu hỏng không làm hỏng việc lưu cửa hàng', () => {
  const ui = read('js/ui/noi-tieng.js');
  assert.match(ui, /tongueTicks = \(checked = \[\], hint = t\('ntb\.form\.hint'\)\) => hasSaid\(\) &&/);
  assert.doesNotMatch(ui, /<input[^>]*\bname=/, 'ô tick không có name');
  const service = read('js/services/noi-tieng.js');
  assert.match(service, /if \(!hasSaid\(\)\) return \{ spoken: \{\}, pending: \{\} \};/);
  assert.match(service, /if \(!hasSaid\(\) \|\| !id\) return false;/);
  assert.match(service, /\.then\(\(\) => true, quiet\(false\)\)/, 'ghi hỏng thì bỏ qua');
  assert.ok(read('js/services/live/noi-tieng.js').includes("['PGRST202', '42883'].includes(error.code)"), 'máy chủ chưa chạy noi_tieng.sql thì coi như chưa có');
});
test('đề xuất noi_tieng: đủ bộ ba, có trong run_local.sh, bảng ở schema private có RLS, hàm kiểm quyền và giới hạn lượt', () => {
  const sql = read('supabase/proposals/noi_tieng.sql');
  for (const f of ['noi_tieng_test.sql', 'noi_tieng_rollback.sql']) assert.ok(read(`supabase/proposals/${f}`).length > 200, f);
  assert.match(read('supabase/tests/run_local.sh'), /db=noi_tieng; echo "--- \$db \(chưa áp dụng\)"; try_one/);
  assert.equal(sql.match(/create table private\.\w+_tongues/g).length, 2);
  assert.equal(sql.match(/enable row level security/g).length, 2);
  assert.match(sql, /revoke all on private\.store_tongues, private\.place_tongues from public, anon, authenticated;/);
  assert.equal(sql.match(/security definer set search_path = ''/g).length, 4);
  assert.equal(sql.match(/account_throttle\('tongues:'/g).length, 2);
  assert.match(sql, /p\.submitted_by = v_me and p\.status = 'pending'/, 'người mách chỉ tick lúc còn chờ duyệt');
  assert.doesNotMatch(sql, /create or replace function public\.(save_store|suggest_spot|review_spot)/, 'không sửa hàm sẵn có');
  assert.match(sql, /array\['vi', 'id', 'tl', 'en', 'zh'\]/);
  const rollback = read('supabase/proposals/noi_tieng_rollback.sql');
  for (const name of [...sql.matchAll(/create (?:function|table) ((?:public|private)\.\w+)/g)].map((m) => m[1])) assert.ok(rollback.includes(`${name}`), `hoàn tác thiếu ${name}`);
});
