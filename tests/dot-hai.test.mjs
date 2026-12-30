// Cần thuê phòng, ưu tiên đúng dấu, nhắc hạn giấy tờ, so chỗ gửi tiền, câu hỏi soạn sẵn. Không gọi mạng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { getCategory, availabilityOf, isAsked, isWanted, CATEGORIES } from '../js/data/categories.js';
import { validateListing, listingFields } from '../js/services/rules.js';
import { alike, fitOf, marked } from '../js/services/ranking.js';
import { compareRemit } from '../js/core/pay.js';
import { PAPERS, addDays, calendarFile, daysLeft, paperState, remindDays } from '../js/core/papers.js';
import { questionsFor } from '../js/data/ask.js';
import { TASKS } from '../js/data/gov-tasks.js';
import vi from '../js/i18n/vi.js';

const rooms = getCategory('tim-tro');
const field = (key) => rooms.fields.find((f) => f.key === key);

test('cần thuê: chỉ hỏi ô của người đi thuê; tin cũ không ghi loại vẫn là tin cho thuê', () => {
  const want = { roomKind: 'Cần thuê' };
  assert.deepEqual(rooms.fields.filter((f) => f.when && isAsked(f, want)).map((f) => f.key), ['wantFrom', 'wantPeople']);
  for (const old of [{}, undefined, { roomKind: '' }, { roomKind: 'Cho thuê' }]) {
    assert.ok(isAsked(field('deposit'), old) && isAsked(field('people'), old), JSON.stringify(old));
    assert.ok(!isAsked(field('wantFrom'), old));
    assert.equal(isWanted({ category: 'tim-tro', attributes: old }), false);
    assert.deepEqual(availabilityOf({ category: 'tim-tro', attributes: old, price: 1 }), ['Còn phòng', 'Đã thuê']);
  }
  assert.deepEqual(availabilityOf({ category: 'tim-tro', attributes: want, price: 1 }), ['Đang cần thuê', 'Đã thuê được']);
});

test('cần thuê: không ép ghi tiền cọc, điện nước, ngày trống; đổi loại thì không lưu lại ô của loại kia', () => {
  const base = { category: 'tim-tro', title: 'Cần thuê phòng', description: 'Hai người đi làm cần thuê phòng.', phone: '+853 6200 0000', currency: 'MOP', price: '3000', area: 'taipa' };
  const attributes = { roomKind: 'Cần thuê', roomType: field('roomType').options[0], deposit: 'cọc 1 tháng', people: '4', wantPeople: '2', wantFrom: '2099-01-02' };
  const wrong = validateListing({ ...base, attributes }, { isNew: true });
  for (const key of ['deposit', 'utilities', 'moveIn']) assert.equal(wrong[key], undefined, key);
  const kept = listingFields({ ...base, attributes }).attributes;
  assert.deepEqual([kept.deposit, kept.people, kept.wantPeople, kept.wantFrom], [undefined, undefined, 2, '2099-01-02']);
  assert.equal(kept.roomKind, 'Cần thuê');
  assert.equal('roomKind' in listingFields({ ...base, attributes: { roomKind: 'Cho thuê' } }).attributes, false, 'cho thuê là mặc định, không ghi thêm vào tin cũ');
  assert.ok(validateListing({ ...base, attributes: { roomKind: 'Cho thuê' } }, { isNew: true }).deposit, 'tin cho thuê mới vẫn phải ghi tiền cọc');
});

test('tin tương tự: tin cho thuê cũ không ghi loại vẫn đi với tin cho thuê mới, không lẫn tin cần thuê', () => {
  const l = (id, attributes) => ({ id, ownerId: `chu-${id}`, category: 'tim-tro', attributes, area: 'taipa', price: 3000, currency: 'MOP', isAvailable: true });
  const all = [l('cu', {}), l('moi', { roomKind: 'Cho thuê' }), l('can', { roomKind: 'Cần thuê' })];
  const options = { kind: 'roomType', variant: 'roomKind', usual: 'Cho thuê' };
  assert.deepEqual(alike(l('x', { roomKind: 'Cho thuê' }), all, options).map((x) => x.id).sort(), ['cu', 'moi']);
  assert.deepEqual(alike(l('x', { roomKind: 'Cần thuê' }), all, options).map((x) => x.id), ['can']);
});

test('đúng dấu lên trước: chỉ tính chữ người tìm gõ có dấu, chữ dựng sẵn và chữ ghép dấu như nhau', () => {
  assert.deepEqual([marked('Bún bo'), marked('bun bo'), marked('phở'.normalize('NFD')), marked(''), marked(undefined)], [['bún'], [], ['phở'], [], []]);
  assert.deepEqual([fitOf('Bún bò Huế', 'Bún bò Huế', 'bún', ['bun']), fitOf('Dọn bùn đất', 'Dọn bùn đất', 'bún', ['bun']), fitOf('Bung lụa', 'Bung lụa', 'bún', ['bun'])], [2, 1, 0]);
  assert.equal(fitOf('Bún bò', 'Bún bò', 'bun', ['bun']), 1, 'gõ không dấu thì mọi tin khớp trọn từ ngang nhau');
});

test('hạn giấy tờ: đếm ngày qua năm và năm nhuận, đúng mốc cần để ý', () => {
  assert.deepEqual([daysLeft('2027-01-01', '2026-12-25'), daysLeft('2028-03-01', '2028-02-28'), daysLeft('2026-12-24', '2026-12-25')], [7, 2, -1]);
  assert.equal(addDays('2027-03-01', -1), '2027-02-28');
  const card = (date) => paperState({ kind: 'the-lao-dong', date }, '2026-12-25');
  assert.deepEqual([card('2027-02-23'), card('2027-02-24'), card('2026-12-25'), card('2026-12-24')], ['soon', 'ok', 'soon', 'past']);
  assert.equal(paperState({ kind: 'la-gi', date: '2027-01-24' }, '2026-12-25'), 'soon', 'loại lạ tính như giấy tờ khác');
});

test('hạn giấy tờ: chỉ nhắc từ hôm nay trở đi; mỗi loại có tên, việc dẫn tới có thật', () => {
  assert.deepEqual(remindDays({ kind: 'the-lao-dong', date: '2027-01-15' }, '2026-12-25'), [['2027-01-08', 7], ['2027-01-15', 0]]);
  assert.deepEqual(remindDays({ kind: 'ho-chieu', date: '2028-01-01' }, '2026-12-25').map(([, n]) => n), [180, 30, 7, 0]);
  assert.deepEqual(remindDays({ kind: 'khac', date: '2026-12-01' }, '2026-12-25'), []);
  for (const p of PAPERS) { assert.ok(vi[`paper.kind.${p.id}`], p.id); if (p.task) assert.ok(TASKS.some((x) => x.id === p.task), p.task); }
  assert.ok(JSON.stringify(TASKS.find((x) => x.id === 'the-xanh-gia-han')).includes('60 ngày'), 'nguồn của mốc 60 ngày');
});

test('tệp lịch: đủ ngày đầu cuối, có chuông, ghép lại dòng gấp thì chữ còn nguyên, không dòng nào quá 75 byte', () => {
  const title = 'Còn 30 ngày: Hộ chiếu (của vợ, con; bé\\Na) hết hạn, nhớ chuẩn bị ảnh và đơn trước khi tới lãnh sự quán';
  const text = calendarFile([{ uid: 'a-30', day: '2026-12-31', title, note: 'Dòng 1\nDòng 2' }], new Date('2026-12-25T01:02:03Z'));
  const lines = text.split('\r\n');
  assert.ok(lines.every((l) => Buffer.byteLength(l) <= 75) && text.endsWith('END:VCALENDAR\r\n') && !/[^\r]\n/.test(text));
  const whole = text.replaceAll('\r\n ', '').split('\r\n');
  for (const l of ['BEGIN:VCALENDAR', 'UID:a-30@cho-viet-macao', 'DTSTAMP:20261225T010203Z', 'DTSTART;VALUE=DATE:20261231', 'DTEND;VALUE=DATE:20270101', 'TRIGGER:PT9H', 'DESCRIPTION:Dòng 1\\nDòng 2']) assert.ok(whole.includes(l), l);
  assert.equal(whole.find((l) => l.startsWith('SUMMARY:')).slice(8).replace(/\\([\\;,])/g, '$1'), title);
});

test('so chỗ gửi tiền: trừ phí trước khi đổi, xếp nhiều nhất lên trước, bỏ nơi chưa đủ số', () => {
  const list = compareRemit(1000, [{ name: 'A', rate: 3200, fee: 30 }, { name: 'B', rate: 3150, fee: 0 }, { name: 'C', rate: 0, fee: 0 }, { name: 'D', rate: 9999, fee: 1000 }]);
  assert.deepEqual(list.map((r) => [r.name, r.got]), [['B', 3150000], ['A', 3104000]]);
  assert.equal(compareRemit(0.3, [{ rate: 10, fee: 0 }])[0].got, 3, 'không hụt một đồng vì số lẻ của máy');
  assert.equal(compareRemit(1000, [{ rate: 7.135, fee: 30 }], 2)[0].got, 6920.95, 'peso giữ hai số lẻ');
  assert.deepEqual(compareRemit(100, []), []);
});

test('câu hỏi soạn sẵn: danh mục nào cũng có câu, đồ cho không hay chưa ghi giá thì không hỏi bớt', () => {
  for (const c of CATEGORIES) for (const key of questionsFor({ category: c.slug, attributes: {}, price: 100 })) assert.ok(vi[key], `${c.slug}: ${key}`);
  const goods = (price) => questionsFor({ category: 'thanh-ly', attributes: {}, price });
  assert.deepEqual([goods(100), goods(0), goods(null)].map((l) => l.includes('ask.goodsLess')), [true, false, false]);
  assert.ok(questionsFor({ category: 'tim-tro', attributes: { roomKind: 'Cần thuê' } }).includes('ask.wantHave'));
  assert.ok(questionsFor({ category: 'viec-lam', attributes: { jobKind: 'Tìm việc' } }).includes('ask.seekStill'));
});
