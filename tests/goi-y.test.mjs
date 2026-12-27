// Gợi ý cho người đang tìm: tin nào hợp tới đâu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fitOf, byFit, canOffer, takesOffers } from '../js/data/goi-y.js';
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
  assert.equal(push.match(/listing_offer: "/g).length, 3);
  assert.match(push, /listing_offer: \(j\) => `#\/tin\//);
});
