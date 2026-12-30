// Dữ liệu và bộ lọc của "Macao về đêm". Chạy: node --test tests/macao-ve-dem.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { NIGHT, SHARED, CLOSURES } from '../js/data/night-places.js';
import { PLACES } from '../js/data/places.js';
import { cleanSchedule } from '../js/core/hours.js';
import { allNight, filterNight, stateOf, closureOf, closesAt, CAT_IDS, HOURS_TTL } from '../js/services/night.js';

test('mỗi nơi một mã, có nhóm hợp lệ, có nguồn và ngày tra cứu', () => {
  const ids = allNight().map((v) => v.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const v of NIGHT) {
    assert.ok(v.cats.length && v.cats.every((c) => CAT_IDS.includes(c)), v.id);
    assert.ok(v.sources.length && v.sources.every((s) => /^https?:\/\//.test(s.url)), `${v.id}: thiếu nguồn`);
    assert.match(v.checked, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(v.about.length, 3);
    assert.ok(!('rating' in v), `${v.id}: không được tự đặt đánh giá`);
    if (v.hours) assert.ok(cleanSchedule(v.hours), `${v.id}: giờ sai dạng`);
    if (v.lat) assert.ok(v.lat > 22.1 && v.lat < 22.22 && v.lng > 113.52 && v.lng < 113.6, `${v.id}: tọa độ ngoài Macao`);
  }
  for (const id of Object.keys(SHARED)) assert.ok(PLACES.some((p) => p.id === id), id);
});

const bar = { id: 'x', hours: Array.from({ length: 7 }, () => [['18:00', '02:00']]), checked: '2026-12-25' };
const at = (s) => Date.parse(`${s}+08:00`);
test('trạng thái giờ: qua nửa đêm, giờ cũ, không có giờ, thông báo đóng', () => {
  assert.equal(stateOf(bar, at('2026-12-26T01:00:00')), 'open');
  assert.equal(stateOf(bar, at('2026-12-26T12:00:00')), 'shut');
  assert.equal(stateOf(bar, at('2026-12-25T00:00:00') + (HOURS_TTL + 1) * 86400000), 'stale');
  assert.equal(stateOf({ ...bar, hours: null }), 'unknown');
  assert.equal(stateOf({ ...bar, id: 'thap-eiffel-macao' }, at('2026-12-28T20:00:00')), 'closed');
  assert.equal(closureOf('thap-eiffel-macao', at('2027-01-02T10:00:00')), null);
});
test('ngày đối chiếu: hạn 30 ngày tính từ lần mở trang chính thức gần nhất', () => {
  const DAY = 86400000;
  // Tra cứu ngày 25/12, mở trang chính thức ngày 30/12: giờ còn dùng tới hết 29/01, không phải 24/01.
  const seen = { ...bar, verified: '2026-12-30' };
  assert.equal(stateOf(bar, at('2027-01-25T20:00:00')), 'stale');
  assert.equal(stateOf(seen, at('2027-01-25T20:00:00')), 'open');
  assert.equal(stateOf(seen, Date.parse('2026-12-30') + HOURS_TTL * DAY), 'shut'); // 8 giờ sáng 29/01 ở Macao: còn trong hạn, quán chưa mở
  assert.equal(stateOf(seen, Date.parse('2026-12-30') + HOURS_TTL * DAY + 1), 'stale');
  const checked = NIGHT.filter((v) => v.verified);
  assert.ok(checked.length >= 32);
  for (const v of checked) {
    assert.match(v.verified, /^\d{4}-\d{2}-\d{2}$/, v.id);
    assert.ok(v.checked >= v.verified, `${v.id}: đối chiếu xong thì ngày tra cứu phải theo kịp`);
    assert.ok(v.sources.some((s) => s.official), `${v.id}: đã xác minh thì phải có nguồn chính thức`);
    assert.equal(v.conflict, false, `${v.id}: còn lệch nguồn thì chưa gọi là đã xác minh`);
  }
  // Nơi chưa mở được trang chính thức giữ nguyên ngày cũ, không được tự làm mới.
  for (const v of NIGHT.filter((x) => !x.verified)) assert.equal(v.checked, '2026-12-25', v.id);
});
test('thông báo tạm đóng: đúng nơi, đúng ngày, hết ngày thì mở lại theo lịch', () => {
  const known = new Set(allNight().map((v) => v.id));
  for (const [id, [from, to]] of Object.entries(CLOSURES)) { assert.ok(known.has(id), id); assert.ok(from <= to, id); }
  const vida = NIGHT.find((v) => v.id === 'vida-rica-bar');
  assert.equal(stateOf(vida, at('2026-12-30T20:00:00')), 'open'); // thứ Tư, 18:00–24:00
  assert.equal(stateOf(vida, at('2026-12-31T20:00:00')), 'closed'); // tiệc riêng
  assert.equal(stateOf(vida, at('2027-01-02T00:30:00')), 'open'); // tối thứ Sáu mở tới 1:00
  assert.equal(stateOf(vida, at('2027-01-04T00:30:00')), 'shut'); // tối Chủ nhật chỉ tới nửa đêm
});
test('tìm không dấu theo tên, lọc theo nhóm và khu; nơi nhiều nhóm chỉ hiện một lần', () => {
  const all = allNight();
  assert.ok(filterNight(all, { q: 'lord stow' }).some((v) => v.id === 'lord-stows-bakery-coloane'));
  assert.ok(filterNight(all, { nhom: 'bar', khu: 'cotai' }).every((v) => v.cats.includes('bar') && v.area === 'cotai'));
  const family = filterNight(all, { nhom: 'gia-dinh' });
  assert.ok(family.length && family.every((v) => v.cats.includes('gia-dinh')));
  assert.equal(filterNight(all, {}).length, all.length);
});

test('"mở tới mấy giờ": lấy đúng ca đang mở, kể cả nghỉ trưa và ca từ đêm trước', () => {
  const at = (s) => Date.parse(`${s}+08:00`);
  const lunch = [['12:00', '15:00'], ['17:30', '23:00']];
  assert.equal(closesAt({ hours: Array(7).fill(lunch) }, at('2026-12-28T13:00:00')), '15:00');
  assert.equal(closesAt({ hours: Array(7).fill(lunch) }, at('2026-12-28T19:00:00')), '23:00');
  // Chủ nhật mở 18:00–01:00, thứ Hai nghỉ: 00:30 sáng thứ Hai vẫn đang mở của tối Chủ nhật.
  const bar = { hours: [[['18:00', '01:00']], [], [], [], [], [], [['11:00', '02:00']]] };
  assert.equal(closesAt(bar, at('2026-12-28T00:30:00')), '01:00');
  // Sáng Chủ nhật 01:30 còn ca thứ Bảy tới 02:00, không phải giờ đóng của tối Chủ nhật.
  assert.equal(closesAt(bar, at('2026-12-27T01:30:00')), '02:00');
  assert.equal(closesAt(bar, at('2026-12-28T12:00:00')), '');
});
