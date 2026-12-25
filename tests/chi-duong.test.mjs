// Tìm đường trong ứng dụng: luật một chiều, cấm rẽ, cấm người đi bộ, và mạng đường thật của Macao.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const read = (p) => JSON.parse(readFileSync(new URL(`../assets/data/${p}`, import.meta.url)));
const D = await import('../js/services/duong-di.js');
const B = await import('../js/services/bus.js');
const P = await import('../js/data/places.js');
const roads = D.parseRoads(read('duong-di.json'));
const bus = B.parseBus(read('bus.json'));

/* Ô phố nhỏ, mỗi cạnh chừng 111 m:   3 --- 2
                                      |     |
                                      0 --- 1   cờ: 1 đi bộ, 2 xe đi xuôi, 4 xe đi ngược, 32 bậc thang */
const M = 100; // 0,001 độ
const square = (edges, bans = []) => D.parseRoads({ version: 'thử', names: ['', 'Phố Nam', 'Phố Đông', 'Phố Bắc', 'Phố Tây'], nodes: [2219000, 11354000, 0, M, M, 0, 0, -M], bans, edges });
const at = (y, x) => ({ lat: 22.19 + y / 1000, lng: 113.54 + x / 1000 });
const names = (r) => r.legs.map((l) => l.name);

test('đường một chiều: ô tô phải vòng, người đi bộ đi thẳng', () => {
  const g = square([[0, 1, 1 | 2, 1, 103], [1, 2, 7, 2, 111], [2, 3, 7, 3, 103], [3, 0, 7, 4, 111]]); // Phố Nam chỉ cho xe chạy từ 0 sang 1
  assert.deepEqual(names(D.findRoute(g, at(0, 0.2), at(0, 0.8), 'driving')), ['Phố Nam']);
  const round = D.findRoute(g, at(0, 0.8), at(0, 0.2), 'driving');
  assert.deepEqual(names(round), ['Phố Nam', 'Phố Đông', 'Phố Bắc', 'Phố Tây', 'Phố Nam']);
  assert.ok(round.metres > 330 && round.metres < 400, String(round.metres));
  assert.equal(round.minutes, null, 'không bịa giờ lái xe');
  const walk = D.findRoute(g, at(0, 0.8), at(0, 0.2), 'walking');
  assert.deepEqual([names(walk), walk.minutes], [['Phố Nam'], 1]);
  assert.ok(walk.total < 75);
});
test('cấm rẽ, cấm người đi bộ và bậc thang', () => {
  const edges = [[0, 1, 7, 1, 103], [1, 2, 7, 2, 111], [2, 3, 7, 3, 103], [3, 0, 7, 4, 111]];
  const [a, b] = [at(0, 0.5), at(0.9, 1)];
  assert.deepEqual(names(D.findRoute(square(edges), a, b, 'driving')), ['Phố Nam', 'Phố Đông']);
  assert.deepEqual(names(D.findRoute(square(edges, [0, 2]), a, b, 'driving')).slice(-2), ['Phố Bắc', 'Phố Đông'], 'cấm từ Phố Nam rẽ vào Phố Đông');
  assert.deepEqual(names(D.findRoute(square(edges, [0, 2]), a, b, 'walking')), ['Phố Nam', 'Phố Đông'], 'người đi bộ không bị');
  const noFoot = square([[0, 1, 6, 1, 103], ...edges.slice(1)]);
  assert.ok(!names(D.findRoute(noFoot, at(0.1, 0), at(0.1, 1), 'walking')).includes('Phố Nam'));
  assert.equal(D.findRoute(square([[0, 1, 1, 1, 103]]), at(0, 0.2), at(0, 0.8), 'driving'), null, 'không có đường xe thì nói không có');
  assert.equal(D.findRoute(square(edges), at(0, 0), at(30, 30), 'walking'), null, 'xa mọi con đường');
});
test('lời chỉ đường: rẽ trái, rẽ phải đúng phía', () => {
  const g = square([[0, 1, 7, 1, 103], [1, 2, 7, 2, 111], [2, 3, 7, 3, 103]]); // đi đông rồi lên bắc: rẽ trái
  assert.deepEqual(D.stepsOf(D.findRoute(g, at(0, 0.1), at(0.9, 1), 'walking')).map((s) => s.turn), ['', 'left']);
  assert.deepEqual(D.stepsOf(D.findRoute(g, at(0.9, 1), at(0, 0.1), 'walking')).map((s) => s.turn), ['', 'right']);
});

const SPOT = { gate: { lat: 22.21518, lng: 113.54895 }, senado: { lat: 22.19363, lng: 113.53995 }, ruins: { lat: 22.19755, lng: 113.54092 }, taipa: { lat: 22.15356, lng: 113.55703 }, ferry: { lat: 22.1967, lng: 113.5563 } };
test('Macao thật: mọi địa điểm đều có đường đi bộ và ô tô, cả đi lẫn về, dài hợp lý', () => {
  for (const p of P.PLACES) for (const from of [SPOT.gate, SPOT.taipa]) for (const mode of ['walking', 'driving']) for (const [a, b] of [[from, p], [p, from]]) {
    const r = D.findRoute(roads, a, b, mode);
    const air = B.metres(a, b);
    assert.ok(r, `${p.id} ${mode}`);
    assert.ok(r.total >= air * 0.98 && r.total < air * 2.6 + 800, `${p.id} ${mode}: ${r.total} m so với ${Math.round(air)} m`);
    const drawn = r.points.slice(1).reduce((n, q, i) => n + B.metres(r.points[i], q), 0);
    assert.ok(Math.abs(drawn - r.total) < r.total * 0.03 + 25, `${p.id} ${mode}: vẽ ${Math.round(drawn)} m, ghi ${r.total} m`);
    assert.ok(Math.abs(D.stepsOf(r).reduce((n, s) => n + s.metres, 0) - r.metres) < 25, `${p.id}: các đoạn cộng lại phải bằng cả đường`);
  }
});
test('Macao thật: người đi bộ không bị dẫn lên cầu cấm đi bộ, ô tô không lên cầu chỉ dành cho xe buýt', () => {
  const over = (mode) => D.findRoute(roads, SPOT.senado, SPOT.taipa, mode).legs.map((l) => l.name).join(' ');
  assert.match(over('walking'), /Nobre de Carvalho/);
  assert.doesNotMatch(over('driving'), /Ponte Governador Nobre de Carvalho/);
  for (const bridge of ['西灣大橋', '友誼大橋', '澳門大橋']) { // chỉ mẩu ngắn ở chân cầu là đi bộ được
    const own = roads.edges.filter((e) => e.name.startsWith(bridge));
    const sum = (list) => list.reduce((n, e) => n + e.long, 0);
    assert.ok(sum(own) > 4000 && sum(own.filter((e) => e.flag & 1)) < sum(own) * 0.05, bridge);
  }
  assert.ok(D.findRoute(roads, SPOT.senado, SPOT.ruins, 'walking').total < 700);
});
test('đường xe buýt bám theo phố, chỉ vài chặng (phần lớn qua Hoành Cầm) phải nối thẳng', () => {
  let legs = 0;
  const bad = new Set();
  for (const r of bus.routes) for (const d of r.dirs) for (let i = 1; i < d.stops.length; i += 1) { legs += 1; if (D.busLine(roads, [d.stops[i - 1], d.stops[i]]).guessed) bad.add(`${d.stops[i - 1].zh}>${d.stops[i].zh}`); }
  assert.ok(legs > 2500 && bad.size <= 12, `${bad.size} chặng: ${[...bad].join(', ')}`);
});
test('xe buýt phải đổi một lần: đúng thứ tự trạm, đổi ở gần, không ghép tuyến đêm với tuyến ngày', () => {
  let some = 0;
  const far = { lat: 22.129, lng: 113.588 };
  for (const from of [...P.PLACES, SPOT.gate]) for (const x of B.transferRoutes(bus, from, far, 3, '12:00')) {
    some += 1;
    const [a, b] = [x.route.dirs[x.dir].stops, x.next.route.dirs[x.next.dir].stops];
    assert.deepEqual([a[x.seq], a[x.seq + x.stops], b[x.next.seq], b[x.next.seq + x.next.stops]], [x.on, x.off, x.next.on, x.next.off]);
    assert.ok(x.stops > 0 && x.next.stops > 0 && x.route !== x.next.route && x.walkChange <= 150 && x.walkOn <= 550 && x.walkOff <= 550);
    const night = (r) => B.timetable(r).every((g) => g.night);
    assert.equal(night(x.route), night(x.next.route), `${x.route.id} rồi ${x.next.route.id}`);
  }
  assert.ok(some > 40, String(some));
});
test('giờ chạy: tuyến đêm, tuyến ngày, chuyến qua nửa đêm; tuyến đang chạy xếp trước', () => {
  const route = (...times) => ({ times: times.map(([a, b]) => ['每日', a, b, 5, 10]) });
  assert.deepEqual(['05:59', '06:00', '23:59', '00:30', '01:00'].map((c) => B.runsAt(route(['06:00', '00:30']), c)), [false, true, true, true, false]);
  assert.deepEqual(['23:00', '00:00', '05:00', '06:30'].map((c) => B.runsAt(route(['00:00', '06:00']), c)), [false, true, true, false]);
  assert.equal(B.runsAt({ times: [] }, '12:00'), true, 'nguồn không ghi giờ');
  for (const clock of ['03:00', '12:00']) { const list = B.directRoutes(bus, SPOT.gate, SPOT.senado, 9, clock); assert.deepEqual(list.map((x) => x.idle), list.map((x) => x.idle).sort(), clock); for (const x of list) assert.equal(x.idle, !B.runsAt(x.route, clock)); }
});
