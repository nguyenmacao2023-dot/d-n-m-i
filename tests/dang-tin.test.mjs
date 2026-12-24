import test from 'node:test';
import assert from 'node:assert/strict';
import { splitPlace, cleanPlace, mapLink, placeUrl, areaAt, validateListing, listingFields } from '../js/services/rules.js';
import { PLACES } from '../js/data/places.js';

const JOB = { category: 'viec-lam', title: 'Cần tìm việc phụ bếp', description: 'Làm được cả tuần, có kinh nghiệm', price: '9000', currency: 'MOP', phone: '66123456', attributes: { jobType: 'Toàn thời gian' } };

test('tin việc làm đăng được khi bỏ trống công việc, địa điểm và khu vực', () => {
  assert.deepEqual(validateListing({ ...JOB, area: '', place: { name: '' } }), {});
  const f = listingFields({ ...JOB, area: '', place: { name: ' ' } });
  assert.equal(f.area, null);
  assert.equal(f.place, null);
  assert.ok(validateListing({ ...JOB, area: 'hanoi' }).area);
});

test('ô địa điểm: tên bất kỳ, tọa độ, liên kết đầy đủ và liên kết rút gọn', () => {
  assert.deepEqual(splitPlace('Quán Phở số 5, gần chợ'), { name: 'Quán Phở số 5, gần chợ', spot: null, error: '' });
  assert.deepEqual(splitPlace('22.1937, 113.5399').spot, { lat: 22.1937, lng: 113.5399 });
  const full = splitPlace('https://www.google.com/maps/place/Ph%E1%BB%9F+H%C3%A0+N%E1%BB%99i/@22.19,113.54,17z/data=!3d22.1937!4d113.5399');
  assert.deepEqual([full.name, full.spot], ['Phở Hà Nội', { lat: 22.1937, lng: 113.5399 }]);
  assert.deepEqual(splitPlace('Quán Lan https://maps.app.goo.gl/AbC123'), { name: 'Quán Lan', spot: { url: 'https://maps.app.goo.gl/AbC123' }, error: '' });
  assert.ok(splitPlace('https://www.google.com/maps/@10.77,106.7,15z').error, 'ngoài Macao');
  for (const bad of ['https://evil.example/maps', 'https://google.com.evil.example/maps/x', 'https://maps.app.goo.gl@evil.example/x']) assert.ok(splitPlace(bad).error, bad);
  for (const bad of ['javascript:alert(1)', 'https://google.zip/maps/x', 'https://www.google.com/mapsx', 'https://www.google.com/url?q=x']) assert.equal(mapLink(bad), null, bad);
  for (const good of ['https://www.google.com.vn/maps/place/x', 'https://maps.google.com/?q=22.19,113.54', 'https://www.google.com/maps?q=a', 'https://goo.gl/maps/x']) assert.ok(mapLink(good), good);
  assert.ok(validateListing({ ...JOB, place: { name: 'https://evil.example' } }).place);
});

test('địa điểm đọc từ database: bỏ phần hỏng, chỉ mở tới Google Maps', () => {
  for (const bad of [null, 'x', {}, { name: 5 }, { lat: 10, lng: 106 }, { url: 'https://evil.example' }, { url: 'javascript:alert(1)' }]) assert.equal(cleanPlace(bad), null);
  assert.deepEqual(cleanPlace({ name: 'A', lat: 'x', lng: 1, url: 'https://goo.gl/maps/a', x: 1 }), { name: 'A', url: 'https://goo.gl/maps/a' });
  assert.equal(placeUrl({ name: 'A' }), null);
  assert.match(placeUrl({ lat: 22.19, lng: 113.54 }), /^https:\/\/www\.google\.com\/maps\/search/);
});

test('khu vực đoán từ ghim khớp với hầu hết địa điểm đã có', () => {
  const known = PLACES.map((p) => ({ area: p.area, at: { lat: p.lat ?? p.at?.lat ?? p.at?.[0], lng: 0 } })).filter((p) => Number.isFinite(p.at.lat));
  const wrong = known.filter((p) => areaAt(p.at) !== p.area).length;
  assert.ok(known.length > 20 && wrong / known.length < 0.08, `${wrong}/${known.length}`);
});

test('tên ngắn có emoji: đếm theo ký tự như database, một emoji là một ký tự (3-4)', async () => {
  const { validateListing, validateStore } = await import('../js/services/rules.js');
  const title = (s) => validateListing({ category: 'thanh-ly', title: s, currency: 'MOP' }).errors?.title ?? validateListing({ category: 'thanh-ly', title: s, currency: 'MOP' }).title;
  for (const s of ['Phở🍜', 'Xe 🚲', '🍜🍜🍜']) assert.ok(title(s), s);
  assert.equal(title('Phở 🍜'), undefined);
  assert.ok(validateStore({ name: '🍜', days: [] }).name);
  assert.equal(validateStore({ name: 'Q🍜', days: [] }).name, undefined);
});

test('số WhatsApp: 8 chữ số ở Macao thì thêm 853, số đã có mã nước giữ nguyên, không đoán số khác (2-2)', async () => {
  const { waNumber } = await import('../js/core/format.js');
  assert.deepEqual(['6333 1111', '+853 6333 1111', '85363331111', '+84 912 345 678', '0912345678', '28331111'].map(waNumber), ['85363331111', '85363331111', '85363331111', '84912345678', '0912345678', '28331111']);
});
