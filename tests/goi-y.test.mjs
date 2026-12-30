// Gợi ý cho người đang tìm: tin nào hợp tới đâu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fitOf, byFit, canOffer, takesOffers } from '../js/data/goi-y.js';
import { SEEKING, CATEGORIES, isFree, isWanted, availabilityOf, wantedOf } from '../js/data/categories.js';
import { validateListing, listingFields } from '../js/services/rules.js';
import { guessQuick } from '../js/services/quick-rules.js';
import vi from '../js/i18n/vi.js';

const base = { status: 'published', isHidden: false, isAnon: false, available: true, currency: 'MOP', attributes: {} };
const want = { ...base, category: 'tim-tro', price: 3500, area: 'taipa', attributes: { roomKind: 'Cần thuê', payPer: 'tháng', roomType: 'Phòng riêng', wantFrom: '2027-01-03' } };
const room = (more = {}, a = {}) => ({ ...base, category: 'tim-tro', price: 3200, area: 'taipa', attributes: { roomKind: 'Cho thuê', payPer: 'tháng', roomType: 'Phòng riêng', moveIn: '2027-01-02', ...a }, ...more });
const oks = (w, l) => fitOf(w, l).map((f) => f.ok);

test('phòng: so khu, giá, loại, ngày; khác tiền hay khác cách tính thì không so giá', () => {
  assert.deepEqual(oks(want, room()), [true, true, true, true]);
  assert.deepEqual(oks(want, room({ price: 4000, area: 'cotai' }, { moveIn: '2027-02-01' })), [false, false, true, false]);
  assert.equal(fitOf(want, room({ currency: 'HKD' })).length, 3);
  assert.equal(fitOf(want, room({}, { payPer: 'ngày' })).length, 3);
  assert.equal(fitOf({ ...want, price: null }, room()).length, 3);
});
test('tìm việc: lương cao hơn mới là hợp', () => {
  const w = { ...base, category: 'viec-lam', price: 50, attributes: { jobKind: 'Tìm việc', payPer: 'giờ' } };
  const job = (price) => ({ ...base, category: 'viec-lam', price, attributes: { jobKind: 'Tuyển người', payPer: 'giờ' } });
  assert.deepEqual([oks(w, job(60)), oks(w, job(40))], [[true], [false]]);
});
test('xếp tin hợp lên đầu; tin nào gửi và nhận được', () => {
  const far = room({ area: 'cotai', price: 9000 }); const near = room();
  assert.deepEqual(byFit(want, [far, near]), [near, far]);
  assert.deepEqual([canOffer(want, near), canOffer(want, want), canOffer(want, room({ available: false })), canOffer(want, room({ category: 'thanh-ly' })), canOffer({ ...want, category: 'rao-vat' }, room())], [true, false, false, false, true]);
  assert.deepEqual([takesOffers(want), takesOffers(near), takesOffers({ ...want, proxyBy: 'A' }), takesOffers({ ...want, isAnon: true })], [true, false, false, false]);
});
test('thông báo có chữ ở hàm push và ứng dụng, cùng một câu', () => {
  const push = readFileSync(new URL('../supabase/functions/push/index.ts', import.meta.url), 'utf8');
  assert.ok(push.includes(`listing_offer: "${vi['notif.listing_offer']}"`));
  assert.equal(push.match(/listing_offer: "/g).length, 4);
  assert.match(push, /listing_offer: \(j\) => `#\/tin\//);
});

const buy = { ...base, category: 'cong-nghe', price: 1000, area: 'taipa', attributes: { needKind: 'Cần mua', deviceType: 'Điện thoại' } };
test('mua bán: người cần mua nhận được hàng ở mục khác, đồ cho không là hợp; dịch vụ thì đúng mục', () => {
  const old = { ...base, category: 'thanh-ly', price: 800, area: 'taipa', attributes: { condition: 'Như mới' } };
  assert.ok(takesOffers(buy) && canOffer(buy, old) && !canOffer(buy, room()));
  assert.deepEqual(oks(buy, old), [true, true]);
  assert.deepEqual(oks(buy, { ...old, price: 0 }), [true, true]);
  assert.deepEqual(oks(buy, { ...old, category: 'cong-nghe', price: 1200, attributes: { deviceType: 'Máy tính' } }), [true, false, false]);
  const fix = { ...base, category: 'sua-chuyen-nha', attributes: { needKind: 'Cần dịch vụ' } };
  assert.deepEqual([canOffer(fix, { ...base, category: 'sua-chuyen-nha' }), canOffer(fix, old)], [true, false]);
});
test('tin cần mua: không đòi tình trạng hàng, không thành đồ cho không, nhãn riêng; tin bán cũ giữ nguyên', () => {
  const form = { category: 'thanh-ly', title: 'Cần mua xe đạp cũ', description: 'Xe còn chạy tốt, ở Taipa', price: '0', currency: 'MOP', phone: '+853 6200 0000', images: [], attributes: wantedOf('thanh-ly') };
  assert.deepEqual(validateListing(form, { isNew: true }), {});
  assert.deepEqual([listingFields(form).attributes, listingFields(form).price], [{ needKind: 'Cần mua' }, null]);
  assert.ok(validateListing({ ...form, attributes: { needKind: 'Cần bán' } }, { isNew: true }).condition);
  assert.deepEqual(listingFields({ ...form, attributes: { needKind: 'Cần bán', condition: 'Mới' } }).attributes, { condition: 'Mới' }, 'tin bán không ghi thêm gì');
  assert.deepEqual([isFree({ ...buy, price: 0 }), isWanted({ ...buy, attributes: {} }), availabilityOf(buy)[0]], [false, false, 'Đang cần mua']);
  for (const c of CATEGORIES.filter((x) => x.need)) assert.deepEqual(Object.keys(validateListing({ ...form, category: c.slug, attributes: { ...wantedOf(c.slug), ...Object.fromEntries(c.fields.filter((f) => f.required && !f.when).map((f) => [f.key, f.options?.[0] ?? 'Macao – Hà Nội'])) } }, { isNew: true })), [], c.slug);
});
test('đoán từ khóa: cần mua đồ thì vào đúng mục hàng, chiều cần mua', () => {
  const { values } = guessQuick('Mình cần mua iphone cũ tầm 1000 mop ở Taipa');
  assert.deepEqual([values.category, values.attributes], ['cong-nghe', { needKind: 'Cần mua' }]);
});
test('tin đi tìm: máy chủ và ứng dụng hiểu giống nhau', () => {
  const sql = readFileSync(new URL('../supabase/proposals/listing_offers.sql', import.meta.url), 'utf8');
  const body = sql.slice(sql.indexOf('function private.is_seeking'), sql.indexOf('function private.live_offers'));
  for (const [key, values] of SEEKING) { assert.ok(body.includes(`'${key}'`), key); for (const v of values) assert.ok(body.includes(`'${v}'`), v); }
  assert.deepEqual(CATEGORIES.filter((c) => c.variant).filter((c) => !SEEKING.find(([k]) => k === c.variant.key)?.[1].includes(c.variant.value)).map((c) => c.slug), []);
});
