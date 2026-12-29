// Giờ chạy xe buýt theo đúng ngày (thường, thứ Bảy, Chủ nhật, lễ) và cách tính ga tàu điện như trang của hãng.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runsWhen } from '../js/services/xe-gio.js';
import { railTrip, stationNamed, STATIONS } from '../js/services/tau-dien.js';
import { dayOf } from '../js/core/lunar.js';

const at = (iso, clock) => ({ day: dayOf(iso), clock });
const WEEK = '星期一至五（公眾假期除外）', SAT = '星期六（公眾假期除外）', SUN = '星期日及公眾假期';
const route = { id: 'x', times: [[WEEK, '06:00', '20:00', 5, 9], [WEEK, '20:00', '01:15', 12, 15], [SAT, '07:00', '23:00', 8, 10], [SUN, '08:00', '22:00', 10, 10]] };

test('ngày thường, thứ Bảy, Chủ nhật, ngày lễ lấy đúng bảng giờ', () => {
  assert.deepEqual(runsWhen(route, at('2026-12-29', '07:30')).on, { min: 5, max: 9 }); // thứ Ba
  assert.deepEqual(runsWhen(route, at('2027-01-02', '07:30')).on, { min: 8, max: 10 }); // thứ Bảy
  assert.equal(runsWhen(route, at('2027-01-03', '07:30')).on, null); // Chủ nhật, 8 giờ mới chạy
  assert.equal(runsWhen(route, at('2027-01-03', '07:30')).first, '08:00');
  assert.deepEqual(runsWhen(route, at('2027-01-01', '09:00')).on, { min: 10, max: 10 }); // Tết Dương lịch rơi vào thứ Sáu
});
test('chuyến qua nửa đêm thuộc về ngày hôm trước', () => {
  assert.deepEqual(runsWhen(route, at('2026-12-30', '00:40')).on, { min: 12, max: 15 }); // rạng sáng thứ Tư: chuyến khuya của thứ Ba
  assert.equal(runsWhen(route, at('2027-01-03', '00:40')).on, null); // rạng sáng Chủ nhật: thứ Bảy nghỉ lúc 23 giờ
  assert.equal(runsWhen(route, at('2026-12-29', '21:00')).last, '01:15');
});
test('tuyến chỉ chạy vài ngày trong tuần', () => {
  const weekend = { id: 'y', times: [['星期六、日及公眾假期', '11:00', '19:30', 10, 22], ['星期一至五']] };
  assert.deepEqual(runsWhen(weekend, at('2026-12-29', '12:00')), { on: null, first: null, last: null, rest: true });
  assert.deepEqual(runsWhen(weekend, at('2027-01-01', '12:00')).on, { min: 10, max: 22 }); // lễ rơi vào thứ Sáu thì vẫn chạy
  const work = { id: 'z', times: [['星期一至五（強制性假日除外）', '06:30', '20:00', 25, 30], ['星期六、日及強制性假日']] };
  assert.ok(runsWhen(work, at('2026-12-08', '10:00')).on); // lễ công cộng nhưng không phải ngày nghỉ bắt buộc
  assert.equal(runsWhen(work, at('2027-01-01', '10:00')).on, null);
  assert.equal(runsWhen({ id: 'k', times: [] }, at('2027-01-01', '10:00')), null, 'nguồn không ghi giờ');
});

test('tàu điện: số ga, số phút, giá vé như bảng tính của hãng', () => {
  const trip = (a, b) => { const x = railTrip(a, b); return [x.count, x.minutes, x.fare, x.change.join(',')]; };
  assert.deepEqual(trip('barra', 'ocean'), [2, 5, 6, '']); // qua biển tính thêm một ga
  assert.deepEqual(trip('barra', 'airport'), [11, 25, 12, '']); // không lên xuống ở Union Hospital thì ga đó không tính
  assert.deepEqual(trip('ocean', 'cotai-west'), [4, 8, 8, '']);
  assert.deepEqual(trip('seac-pai-van', 'union-hospital'), [1, 2, 6, '']);
  assert.deepEqual(trip('hengqin', 'lotus'), [2, 2, 6, '']);
  assert.deepEqual(trip('cotai-west', 'seac-pai-van'), [3, 6, 6, 'union-hospital']);
  assert.deepEqual(trip('hengqin', 'cotai-west'), [3, 4, 6, 'lotus']);
  assert.deepEqual(trip('hengqin', 'seac-pai-van'), [4, 8, 8, 'lotus,union-hospital']);
  for (const a of STATIONS) for (const b of STATIONS) if (a !== b) assert.deepEqual(trip(a.id, b.id).slice(0, 3), trip(b.id, a.id).slice(0, 3));
});
test('tàu điện: gọi tên ga kiểu nào cũng hiểu', () => {
  for (const [said, id] of [['barra', 'barra'], ['ga Barra', 'barra'], ['sân bay', 'airport'], ['bến phà taipa', 'taipa-ferry-terminal'], ['cotai tây', 'cotai-west'], ['Pai Kok', 'pai-kok'], ['hoành cầm', 'hengqin'], ['MUST', 'must'], ['thạch bài loan', 'seac-pai-van']]) assert.equal(stationNamed(said)?.id, id, said);
  assert.equal(stationNamed('chợ đỏ'), null);
});
