// Sáng nay ở Macao: luật chọn thẻ và soạn câu (js/core/sang-nay.js). Thuần logic, không mạng, không AI.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildMorning, partOfDay, macaoHour, macaoDay, keepRateDay, rateStory, rateValue, MAX_CARDS, RATE_KEEP } from '../js/core/sang-nay.js';

const at = (iso) => Date.parse(iso); // giờ viết theo UTC; Macao = UTC+8
const NOW = at('2026-12-30T00:30:00Z'); // 08:30 sáng 30/12 ở Macao
const ids = (m) => m.cards.map((c) => c.id);
const card = (m, id) => m.cards.find((c) => c.id === id);
const r = (VND, more = {}) => ({ MOP: 1, HKD: 0.97, CNY: 0.9, USD: 0.125, VND, PHP: 7.1, IDR: 2050, ...more });
const days = (list, last = '2026-12-29') => list.map((VND, i) => ({ d: new Date(Date.parse(`${last}T00:00:00Z`) - (list.length - 1 - i) * 86400000).toISOString().slice(0, 10), r: r(VND) }));
const rates = (VND, history = [], more = {}) => ({ code: 'MOP', to: 'VND', today: { d: '2026-12-30', r: r(VND) }, updatedAt: NOW - 1800000, history, ...more });
const CLOUDY = { warnings: [], today: { low: 17, high: 23, art: 'cloudy', sky: 'nhiều mây' }, now: { temp: 21.4, humidity: 78, sky: '' } };
const paper = (date, kind = 'the-lao-dong', name = 'Thẻ lao động') => ({ name, kind, date });

test('Giờ Macao: sáng, chiều, tối; nửa đêm là buổi tối và đã sang ngày mới của Macao', () => {
  assert.equal(partOfDay(at('2026-12-29T20:00:00Z')), 'sang'); // 04:00
  assert.equal(partOfDay(at('2026-12-30T03:59:00Z')), 'sang'); // 11:59
  assert.equal(partOfDay(at('2026-12-30T04:00:00Z')), 'chieu'); // 12:00
  assert.equal(partOfDay(at('2026-12-30T09:59:00Z')), 'chieu'); // 17:59
  assert.equal(partOfDay(at('2026-12-30T10:00:00Z')), 'toi'); // 18:00
  assert.equal(partOfDay(at('2026-12-29T19:59:00Z')), 'toi'); // 03:59
  const midnight = at('2026-12-30T16:10:00Z'); // 00:10 ngày 31/12 ở Macao, trong khi UTC còn là 30/12
  assert.deepEqual([macaoHour(midnight), macaoDay(midnight), partOfDay(midnight)], [0, '2026-12-31', 'toi']);
  const m = buildMorning({ now: midnight, papers: [paper('2026-12-31')] });
  assert.deepEqual([m.hello[0], m.today, card(m, 'papers').main], ['sn.hi.toi', '2026-12-31', ['sn.pp.today', { name: 'Thẻ lao động' }]], 'hạn đếm theo ngày Macao, không theo ngày UTC');
});

test('Không có gì: không thẻ nào, câu chào theo buổi và lời "chưa có gì cần báo"', () => {
  for (const input of [undefined, {}, { now: NOW }, { now: NOW, weather: { warnings: [], today: null, now: null }, rates: null, papers: [], shift: { today: null, tomorrow: null }, listings: { area: '', jobs: 0, rooms: 0, payFrom: null }, events: [] }]) {
    const m = buildMorning(input && { now: NOW, ...input });
    assert.deepEqual([m.cards, m.count], [[], ['sn.none', {}]]);
  }
  assert.deepEqual(buildMorning({ now: NOW }).hello, ['sn.hi.sang', {}]);
});

test('Chỉ thời tiết: một thẻ, câu theo dự báo hôm nay, dẫn tới trang Thời tiết', () => {
  const m = buildMorning({ now: NOW, weather: CLOUDY });
  assert.deepEqual(ids(m), ['weather']);
  assert.deepEqual(m.count, ['sn.count', { n: 1 }]);
  assert.deepEqual(card(m, 'weather'), { id: 'weather', icon: 'm-sun', href: '#/thoi-tiet', main: ['sn.wx.sky', { sky: 'nhiều mây', range: '17–23°C' }], sub: ['sn.wx.now', { temp: 21, n: 78 }] });
  const sub = (today, now = null) => { const c = card(buildMorning({ now: NOW, weather: { warnings: [], today, now } }), 'weather'); return [c.main[0], c.sub[0]]; };
  assert.deepEqual(sub({ low: 20, high: 24, art: 'rain', sky: 'mưa rào' }), ['sn.wx.rain', 'sn.wx.umbrella']);
  assert.deepEqual(sub({ low: 20, high: 24, art: 'storm', sky: '' }), ['sn.wx.rain', 'sn.wx.umbrella']);
  assert.deepEqual(sub({ low: 27, high: 34, art: 'clear', sky: 'trời quang' }), ['sn.wx.sky', 'sn.wx.hot']);
  assert.deepEqual(sub({ low: 9, high: 14, art: 'cloudy', sky: '' }), ['sn.wx.range', 'sn.wx.cold']);
  assert.deepEqual(sub({ low: 17, high: 23, art: 'cloudy', sky: '' }), ['sn.wx.range', 'sn.wx.source'], 'không có số đo lúc này thì không bịa nhiệt độ');
  // Chưa có dự báo: nói số đo đang có. Không có cả hai: không có thẻ.
  assert.deepEqual(sub(null, { temp: 21, humidity: 80, sky: 'nhiều mây' }), ['sn.wx.nowSky', 'sn.wx.humid']);
  assert.deepEqual(sub(null, { temp: 21, humidity: 80, sky: '' }), ['sn.wx.nowMain', 'sn.wx.humid']);
  assert.deepEqual(ids(buildMorning({ now: NOW, weather: { warnings: [], today: null, now: null } })), []);
});

test('Có bão: thẻ thời tiết nói cảnh báo trước dự báo, màu cảnh báo, đứng đầu', () => {
  const storm = (level, more = {}) => ({ ...CLOUDY, warnings: [{ name: `Bão nhiệt đới · tín hiệu số ${level}`, kind: 'typhoon', level }, { name: 'Mưa bão lớn', kind: 'rainstorm', level: 0 }], ...more });
  const m = buildMorning({ now: NOW, weather: storm(8), rates: rates(3262), papers: [paper('2026-12-30')] });
  assert.deepEqual(ids(m), ['weather', 'rates', 'papers']);
  assert.deepEqual(card(m, 'weather'), { id: 'weather', icon: 'm-storm', href: '#/thoi-tiet', tone: 'warn', main: ['sn.wx.warn', { list: 'Bão nhiệt đới · tín hiệu số 8; Mưa bão lớn' }], sub: ['sn.wx.warn8', {}] });
  assert.equal(card(buildMorning({ now: NOW, weather: storm(3) }), 'weather').sub[0], 'sn.wx.warnSub', 'tín hiệu số 3 chưa phải số 8');
  assert.equal(card(buildMorning({ now: NOW, weather: storm(10) }), 'weather').sub[0], 'sn.wx.warn8');
  // Cảnh báo đọc đã lâu: nói rõ giờ đọc, không khẳng định như đang đúng.
  assert.deepEqual(card(buildMorning({ now: NOW, weather: storm(8, { warningsOld: true, warningsAt: '06:10' }) }), 'weather').sub, ['sn.wx.warnOld', { time: '06:10' }]);
  // Cảnh báo không phải bão (mưa lớn) vẫn là thẻ cảnh báo, kể cả khi trạm đo hỏng và không có dự báo.
  const rain = buildMorning({ now: NOW, weather: { warnings: [{ name: 'Mưa bão lớn', kind: 'rainstorm', level: 0 }], today: null, now: null } });
  assert.deepEqual([card(rain, 'weather').tone, card(rain, 'weather').sub[0]], ['warn', 'sn.wx.warnSub']);
});

test('Hạn giấy tờ: quá hạn, hôm nay, còn 46 ngày thì nhắc; còn 90 ngày thì không', () => {
  const one = (date, kind) => card(buildMorning({ now: NOW, papers: [paper(date, kind)] }, { date: (d) => `<${d}>` }), 'papers');
  assert.deepEqual(one('2026-12-25'), { id: 'papers', icon: 'id-card', href: '#/giay-to', tone: 'warn', main: ['sn.pp.past', { name: 'Thẻ lao động', n: 5 }], sub: ['sn.pp.pastSub', { date: '<2026-12-25>' }] });
  assert.deepEqual([one('2026-12-30').main, one('2026-12-30').sub, one('2026-12-30').tone], [['sn.pp.today', { name: 'Thẻ lao động' }], ['sn.pp.until', { date: '<2026-12-30>' }], 'warn']);
  const in46 = one('2027-02-14');
  assert.deepEqual([in46.main, in46.sub, in46.tone], [['sn.pp.left', { name: 'Thẻ lao động', n: 46 }], ['sn.pp.boss', { date: '<2027-02-14>' }], undefined], 'thẻ lao động: nhắc chủ gia hạn');
  assert.deepEqual(one('2027-02-14', 'ho-chieu').sub, ['sn.pp.until', { date: '<2027-02-14>' }], 'giấy khác không có câu "nhắc chủ"');
  assert.equal(one('2027-03-30'), undefined, 'còn 90 ngày thì chưa nhắc');
  assert.equal(one('2027-02-28').main[1].n, 60);
  assert.equal(one('2027-03-01'), undefined, 'còn 61 ngày');
  assert.equal(one('2026-11-30').main[1].n, 30, 'quá hạn 30 ngày vẫn nhắc');
  assert.equal(one('2026-11-29'), undefined, 'quá hạn hơn 30 ngày thì thôi, như trang Chợ');
  assert.equal(one('2027-01-06').tone, 'warn');
  assert.equal(one('2027-01-07').tone, undefined);
  // Nhiều giấy: nêu cái gấp nhất, đếm những cái còn lại trong 60 ngày.
  const many = card(buildMorning({ now: NOW, papers: [paper('2027-03-30', 'ho-chieu', 'Hộ chiếu'), paper('2027-01-20', 'hop-dong-nha', 'Hợp đồng thuê nhà'), paper('2027-01-10', 'luu-tru', 'Giấy lưu trú'), paper('2027-02-01')] }), 'papers');
  assert.deepEqual([many.main, many.sub], [['sn.pp.left', { name: 'Giấy lưu trú', n: 11 }], ['sn.pp.untilMore', { date: '2027-01-10', n: 2 }]]);
});

test('Tỷ giá thiếu lịch sử: chỉ nêu tỷ giá hôm nay, không so sánh', () => {
  const money = (n, code) => `${n}|${code}`;
  const c = card(buildMorning({ now: NOW, rates: rates(3262.4) }, { money }), 'rates');
  assert.deepEqual(c, { id: 'rates', icon: 'm-money', href: '#/ty-gia', main: ['sn.fx.today', { rate: '1 MOP = 3262|VND' }], sub: ['sn.fx.ref', {}] });
  // Có số của hôm kia nhưng thiếu hôm qua: vẫn không được nói "hôm qua".
  const gap = card(buildMorning({ now: NOW, rates: rates(3262, days([3200], '2026-12-28')) }, { money }), 'rates');
  assert.equal(gap.main[0], 'sn.fx.today');
  // Bản lưu hỏng trong sổ thì coi như không có.
  assert.equal(card(buildMorning({ now: NOW, rates: rates(3262, [{ d: 'hôm qua', r: r(3000) }, { d: '2026-12-29', r: { VND: -1 } }, null]) }), 'rates').main[0], 'sn.fx.today');
  // Bản tỷ giá quá cũ (nguồn hỏng nhiều ngày) thì không gọi là "hôm nay"; không có tỷ giá thì không có thẻ.
  assert.equal(card(buildMorning({ now: NOW, rates: rates(3262, [], { updatedAt: NOW - 3 * 86400000 }) }), 'rates'), undefined);
  assert.equal(card(buildMorning({ now: NOW, rates: null }), 'rates'), undefined);
});

test('Tỷ giá có lịch sử: so với hôm qua; "cao nhất N ngày" chỉ khi đủ 7 ngày liền nhau', () => {
  const money = (n) => String(n);
  const story = (VND, history, more) => card(buildMorning({ now: NOW, rates: rates(VND, history, more) }, { money }), 'rates');
  assert.deepEqual([story(3262, days([3241])).main, story(3262, days([3241])).sub, story(3262, days([3241])).tone], [['sn.fx.up', {}], ['sn.fx.vs', { rate: '1 MOP = 3262', old: '3241' }], undefined]);
  assert.deepEqual(story(3230, days([3241])).main, ['sn.fx.down', {}]);
  assert.deepEqual([story(3241.2, days([3241])).main, story(3241.2, days([3241])).sub], [['sn.fx.same', {}], ['sn.fx.rate', { rate: '1 MOP = 3241' }]], 'lệch dưới một đồng là bằng nhau, như số hiện ra');
  // 6 ngày trước + hôm nay = 7 ngày liền: được nói cao nhất 7 ngày.
  const week = story(3262, days([3200, 3210, 3220, 3215, 3230, 3241]));
  assert.deepEqual([week.main, week.sub, week.tone], [['sn.fx.high', { n: 7 }], ['sn.fx.vs', { rate: '1 MOP = 3262', old: '3241' }], 'good']);
  assert.deepEqual(story(3190, days([3200, 3210, 3220, 3215, 3230, 3241])).main, ['sn.fx.low', { n: 7 }]);
  assert.deepEqual(story(3235, days([3200, 3210, 3220, 3215, 3230, 3241])).main, ['sn.fx.down', {}], 'không cao nhất, không thấp nhất');
  assert.deepEqual(story(3262, days([3200, 3210, 3220, 3215, 3241])).main, ['sn.fx.up', {}], 'mới 6 ngày liền thì chưa được nói cao nhất');
  // Đứt một ngày ở giữa: chỉ tính đoạn liền nhau sát hôm nay.
  const broken = days([3200, 3210, 3220, 3215, 3230, 3235, 3241]).filter((x) => x.d !== '2026-12-26');
  assert.deepEqual(story(3262, broken).main, ['sn.fx.up', {}]);
  // 20 ngày trong sổ: chỉ nói tối đa 14 ngày (hai tuần), và số cao hơn nằm ngoài 14 ngày không tính.
  const long = days([9999, 9999, 9999, 9999, 9999, 9999, 9999, 3200, 3201, 3202, 3203, 3204, 3205, 3206, 3207, 3208, 3209, 3210, 3211, 3212]);
  assert.deepEqual(story(3262, long).main, ['sn.fx.high', { n: 14 }]);
  // Theo đồng tiền đã chọn ở trang Tỷ giá: HKD sang peso, peso viết hai số lẻ.
  const php = story(3262, days([3241]), { code: 'HKD', to: 'PHP', today: { d: '2026-12-30', r: r(3262, { PHP: 7.2 }) } });
  assert.deepEqual([php.main, php.sub], [['sn.fx.up', {}], ['sn.fx.vs', { rate: '1 HKD = 7.42', old: '7.32' }]]);
  assert.equal(rateValue(r(3262), 'USD', 'VND'), 26096);
  assert.equal(rateValue({ VND: 3262 }, 'HKD', 'VND'), null, 'thiếu loại tiền thì không tính');
  assert.equal(rateStory([], { d: '2026-12-30', r: { VND: 3262 } }, 'MOP', 'PHP'), null);
});

test('Sổ tỷ giá trên máy: mỗi ngày Macao một bản, không ghi trùng, giữ tối đa 20 ngày', () => {
  const data = (iso, VND) => ({ rates: r(VND), updatedAt: at(iso) });
  let book = keepRateDay([], data('2026-12-29T00:02:00Z', 3241));
  assert.deepEqual(book.map((x) => x.d), ['2026-12-29']);
  assert.deepEqual(keepRateDay(book, data('2026-12-29T00:02:00Z', 3241)), book, 'gọi lại không đổi gì');
  book = keepRateDay(book, data('2026-12-29T18:00:00Z', 3262)); // 02:00 ngày 30/12 ở Macao
  assert.deepEqual(book.map((x) => [x.d, x.r.VND]), [['2026-12-29', 3241], ['2026-12-30', 3262]]);
  book = keepRateDay(book, data('2026-12-30T01:00:00Z', 3270)); // cùng ngày Macao, nguồn sửa số: thay bản cũ
  assert.deepEqual(book.map((x) => [x.d, x.r.VND]), [['2026-12-29', 3241], ['2026-12-30', 3270]]);
  assert.deepEqual(keepRateDay(book, null), book);
  assert.deepEqual(keepRateDay('hỏng', { rates: { VND: 0 }, updatedAt: 5 }), []);
  for (let i = 0; i < 30; i += 1) book = keepRateDay(book, data(new Date(at('2027-01-01T00:02:00Z') + i * 86400000).toISOString(), 3300 + i));
  assert.deepEqual([book.length, book.at(-1).d, book[0].d], [RATE_KEEP, '2027-01-30', '2027-01-11']);
  assert.equal(Object.hasOwn(book[0].r, 'MOP'), false, 'chỉ giữ các loại tiền cần so');
});

test('Ca làm hôm nay: theo sổ Lịch ca; không ghi thì không có thẻ; không nói gì về ngày lương', () => {
  const one = (today, tomorrow = null) => card(buildMorning({ now: NOW, shift: { today, tomorrow } }, { hours: (n) => `${n}h` }), 'shift');
  assert.deepEqual(one({ k: 'ngay', h: 8, ot: 0 }), { id: 'shift', icon: 'clock', href: '#/lich-ca', main: ['sn.ca.day', { h: '8h' }], sub: ['sn.ca.noted', {}] });
  assert.deepEqual([one({ k: 'dem', h: 10 }, { k: 'nghi', h: 0 }).main, one({ k: 'dem', h: 10 }, { k: 'nghi', h: 0 }).sub], [['sn.ca.night', { h: '10h' }], ['sn.ca.next.off', { h: '0h' }]]);
  assert.deepEqual([one({ k: 'gio', h: 5.5 }, { k: 'ngay', h: 8 }).main[0], one({ k: 'gio', h: 5.5 }, { k: 'ngay', h: 8 }).sub[0]], ['sn.ca.hours', 'sn.ca.next.day']);
  assert.equal(one({ k: 'nghi', h: 0 }).main[0], 'sn.ca.off');
  assert.equal(one(null, { k: 'ngay', h: 8 }), undefined, 'chỉ có ca ngày mai thì chưa có gì để nói về hôm nay');
  assert.equal(one({ k: 'la', h: 8 }), undefined);
  assert.doesNotMatch(readFileSync(new URL('../js/core/sang-nay.js', import.meta.url), 'utf8'), /sn\.ca\.(pay|luong)/, 'trang Lịch ca chưa có ngày lương nên không có câu nào về ngày lương');
});

test('Tin mới 24 giờ: việc, phòng hoặc cả hai; có khu vực, có lương tháng thì nói, không có thì thôi', () => {
  const one = (listings) => card(buildMorning({ now: NOW, listings }, { money: (n, code) => `${n} ${code}` }), 'listings');
  assert.deepEqual(one({ area: 'Cotai', jobs: 2, rooms: 0, payFrom: 9000 }), { id: 'listings', icon: 'm-work', href: '#/danh-muc/viec-lam', main: ['sn.new.jobs', { n: 2 }], sub: ['sn.new.payArea', { area: 'Cotai', pay: '9000 MOP' }], go: [{ key: 'sn.new.goJobs', href: '#/danh-muc/viec-lam' }] });
  assert.deepEqual(one({ area: '', jobs: 0, rooms: 3, payFrom: 9000 }), { id: 'listings', icon: 'm-work', href: '#/danh-muc/tim-tro', main: ['sn.new.rooms', { n: 3 }], sub: ['sn.new.sub', {}], go: [{ key: 'sn.new.goRooms', href: '#/danh-muc/tim-tro' }] }, 'không có việc thì không nói lương');
  const both = one({ area: 'Taipa', jobs: 1, rooms: 2, payFrom: null });
  assert.deepEqual([both.main, both.sub, both.go.map((g) => g.href)], [['sn.new.both', { jobs: 1, rooms: 2 }], ['sn.new.subArea', { area: 'Taipa' }], ['#/danh-muc/viec-lam', '#/danh-muc/tim-tro']]);
  assert.deepEqual(one({ area: '', jobs: 4, rooms: 0, payFrom: 12000 }).sub, ['sn.new.pay', { pay: '12000 MOP' }]);
  assert.equal(one({ area: 'Cotai', jobs: 0, rooms: 0, payFrom: null }), undefined);
  assert.equal(one(null), undefined, 'chưa đọc được danh sách thì không có thẻ');
});

test('Ngày lễ: trong 7 ngày thì nhắc; ngày chỉ dành cho công chức thì bỏ; ngày bắt buộc nói rõ', () => {
  const one = (events) => card(buildMorning({ now: NOW, events }, { dayLong: (d) => `[${d}]` }), 'holiday');
  const newYear = { day: '2027-01-01', name: 'Tết Dương lịch', official: true, must: true, civil: false };
  const half = { day: '2026-12-31', name: 'Nghỉ buổi chiều (công chức)', official: false, must: false, civil: true };
  assert.deepEqual(one([half, newYear]), { id: 'holiday', icon: 'm-star', href: '#/lich?ngay=2027-01-01', main: ['sn.le.in', { name: 'Tết Dương lịch', n: 2 }], sub: ['sn.le.must', { date: '[2027-01-01]' }] });
  assert.deepEqual(one([{ ...newYear, day: '2026-12-30' }]).main, ['sn.le.today', { name: 'Tết Dương lịch' }]);
  assert.deepEqual(one([{ ...newYear, day: '2026-12-31', must: false }]), { id: 'holiday', icon: 'm-star', href: '#/lich?ngay=2026-12-31', main: ['sn.le.tomorrow', { name: 'Tết Dương lịch' }], sub: ['sn.le.macao', { date: '[2026-12-31]' }] });
  assert.equal(one([{ day: '2027-01-06', name: 'Ông Công, Ông Táo', official: false }]).sub[0], 'sn.le.day');
  assert.equal(one([{ ...newYear, day: '2027-01-07' }]), undefined, 'còn 8 ngày');
  assert.equal(one([{ ...newYear, day: '2026-12-29' }]), undefined, 'đã qua');
  assert.equal(one([half]), undefined);
  // Hai sự kiện cùng ngày: ngày nghỉ bắt buộc đứng trước.
  assert.equal(one([{ day: '2027-01-01', name: 'Lễ khác', official: false }, newYear]).main[1].name, 'Tết Dương lịch');
});

test('Đủ mọi thứ: đúng thứ tự quan trọng, tối đa 5 thẻ, thẻ nào cũng có câu chính, câu phụ và trang gốc', () => {
  const full = { now: NOW, weather: CLOUDY, rates: rates(3262, days([3241])), papers: [paper('2027-02-14')], shift: { today: { k: 'ngay', h: 8 }, tomorrow: null },
    listings: { area: 'Cotai', jobs: 2, rooms: 1, payFrom: 9000 }, events: [{ day: '2027-01-01', name: 'Tết Dương lịch', official: true, must: true }] };
  const m = buildMorning(full);
  assert.equal(MAX_CARDS, 5);
  assert.deepEqual(ids(m), ['weather', 'rates', 'papers', 'shift', 'listings'], 'thẻ thứ sáu (ngày lễ) nhường chỗ');
  assert.deepEqual(m.count, ['sn.count', { n: 5 }]);
  assert.deepEqual(ids(buildMorning({ ...full, shift: null })), ['weather', 'rates', 'papers', 'listings', 'holiday']);
  assert.deepEqual(ids(buildMorning({ ...full, weather: null, rates: null })), ['papers', 'shift', 'listings', 'holiday']);
  const PAGES = { weather: '#/thoi-tiet', rates: '#/ty-gia', papers: '#/giay-to', shift: '#/lich-ca', listings: '#/danh-muc/viec-lam', holiday: '#/lich?ngay=2027-01-01' };
  for (const c of [...m.cards, ...buildMorning({ ...full, shift: null }).cards]) {
    assert.equal(c.href, PAGES[c.id]);
    assert.ok(typeof c.main[0] === 'string' && typeof c.sub[0] === 'string' && c.icon, c.id);
  }
});

test('Mọi khóa câu chữ mà luật dùng đều có trong từ điển, đủ tham số', async () => {
  const vi = (await import('../js/i18n/vi.js')).default;
  const source = readFileSync(new URL('../js/core/sang-nay.js', import.meta.url), 'utf8');
  const keys = [...new Set([...source.matchAll(/'(sn\.[a-zA-Z0-9.]+)'/g)].map((x) => x[1]))];
  assert.ok(keys.length >= 40, `chỉ thấy ${keys.length} khóa`);
  for (const k of keys) assert.ok(typeof vi[k] === 'string', `thiếu ${k}`);
  for (const k of ['day', 'night', 'hours', 'off']) { assert.ok(vi[`sn.ca.${k}`], k); assert.ok(vi[`sn.ca.next.${k}`], k); }
  for (const k of ['sang', 'chieu', 'toi']) assert.ok(vi[`sn.hi.${k}`]);
  // Câu soạn ra không còn sót {tham số}.
  const fill = ([key, params]) => vi[key].replace(/\{(\w+)\}/g, (all, name) => (name in params ? params[name] : all));
  const m = buildMorning({ now: NOW, weather: CLOUDY, rates: rates(3262, days([3200, 3210, 3220, 3215, 3230, 3241])), papers: [paper('2027-02-14')], shift: { today: { k: 'dem', h: 10 }, tomorrow: { k: 'nghi', h: 0 } }, listings: { area: 'Cotai', jobs: 2, rooms: 1, payFrom: 9000 } });
  const text = [m.hello, m.count, ...m.cards.flatMap((c) => [c.main, c.sub])].map(fill);
  assert.deepEqual(text.filter((s) => /[{}]/.test(s)), []);
  assert.deepEqual(text.slice(0, 4), ['Chào buổi sáng!', 'Hôm nay có 5 điều bạn nên biết', 'Hôm nay nhiều mây, 17–23°C.', 'Bây giờ 21°C, độ ẩm 78%.']);
  assert.ok(text.includes('Tỷ giá hôm nay cao nhất 7 ngày qua.') && text.includes('Thẻ lao động còn 46 ngày.') && text.includes('Nhắc chủ gia hạn trước 2027-02-14.'));
});

test('Luật soạn sẵn: tệp logic không gọi mạng, không đọc ghi máy, không dùng AI', () => {
  const source = readFileSync(new URL('../js/core/sang-nay.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /\bimport\b|fetch\(|localStorage|readStore|writeStore|supabase|functions\/v1/);
});

test('Nối vào ứng dụng: cờ sangNay bật sẵn, trang và mọi lối vào đi theo cờ; chưa có công tắc thông báo sáng', () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  assert.match(read('js/core/config.js'), /thiepSen: true, sangNay: true \};/);
  assert.match(read('js/main.js'), /if \(hasFeature\('sangNay'\)\) route\('\/sang-nay', later\('\.\/pages\/sang-nay\.js', 'morningPage'\)\)/);
  const fn = read('js/pages/functions.js');
  assert.ok(fn.includes("${hasFeature('sangNay') && morningEntry()}") && fn.includes("hasFeature('sangNay') && tile({ href: '#/sang-nay' }"));
  // Trang và phần gom dữ liệu không gọi hàm máy chủ nào, không ghi gì ngoài sổ tỷ giá trên máy.
  const ui = read('js/ui/sang-nay.js') + read('js/pages/sang-nay.js');
  assert.doesNotMatch(ui, /functions\/v1|invoke\(|services\/push|saveListing|\.insert\(|raw\(/);
  assert.deepEqual([...ui.matchAll(/writeStore\(([A-Z_a-z']+)/g)].map((m) => m[1]), ['RATE_DAYS']);
  // Phần gửi thông báo mỗi sáng chưa làm: không có công tắc nào trong Cài đặt cho thứ chưa chạy.
  assert.doesNotMatch(read('js/pages/account.js') + read('js/services/push.js'), /sang-nay|sangNay|sn\./);
});
