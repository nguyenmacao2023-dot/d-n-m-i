// Sen trả lời câu hỏi về xe buýt, tàu điện, đi bộ: đón ở trạm nào, bên nào đường, mấy trạm, xuống đâu, giờ này còn xe không. Mọi con số lấy từ dữ liệu trong ứng dụng.
// Vị trí của người dùng chỉ dùng trên máy: câu trả lời nào tính từ đó mang dấu `private`, không bao giờ gửi cho AI.
import { t } from '../core/i18n.js';
import { fold } from '../core/format.js';
import { HERE } from '../core/sen-xe.js';
import { isoOf } from '../core/lunar.js';
import { loadBus, changesFor, directRoutes, transferRoutes, WALK, nearest, routesAt, metres, inMacao, readable, signName } from './bus.js';
import { nightRoutes, rideEnd, endName, busHours } from './sen-noi-xe.js';
import { runsWhen, macaoNow, nextDayOff } from './xe-gio.js';
import { STATIONS, RAIL_PAGE, railTrip, stationNamed } from './tau-dien.js';
import { loadRoads, findRoute, busLine } from './duong-di.js';

const ROUND = (m) => Math.max(10, Math.round(m / 10) * 10);
const END = / (?:\((?:bến cuối|terminus)\)|– \d+)$/;
/* Nhiều trạm cùng một tên đường ("Đường Cotai"), chỉ khác mốc ở cạnh: "Đường Cotai, chỗ Venetian". */
const partsOf = (stop) => { const all = readable(stop.zh) || signName(stop.zh) || stop.zh; const tail = END.exec(all)?.[0] ?? ''; return { parts: all.replace(END, '').split(' · '), tail }; };
const named = (stop) => { const { parts: [a, b], tail } = partsOf(stop); return `${b ? t('sen.xe.corner', { a, b }) : a}${tail}`; };
let shared = null; // tên đường nào có hơn một trạm
/** Tên ngắn để chỉ hướng: đường có nhiều trạm thì gọi theo mốc ở cạnh. */
const brief = (stop) => { const { parts: [a, b] } = partsOf(stop); return b && shared?.get(a) > 1 ? b : a; };
const countNames = (bus) => { if (shared) return; shared = new Map(); for (const s of bus.stops) { const [a] = partsOf(s).parts; shared.set(a, (shared.get(a) ?? 0) + 1); } };
const lineEnd = (zh) => endName(zh).split(' · ')[0];
const long = (m) => (m >= 950 ? `${(m / 1000).toFixed(1).replace('.', ',').replace(',0', '')} km` : `${ROUND(m)} m`);
const span = ({ min, max }) => (min === max ? t('sen.xe.minutes', { n: min }) : t('sen.xe.range', { a: min, b: max }));
const routeCard = (r, dir = 0) => ({ href: `#/xe-buyt/tuyen/${encodeURIComponent(r.id)}${dir ? '?chieu=1' : ''}`, title: t('sen.xe.openRoute', { n: r.id }) });
const stopCard = (s) => ({ href: `#/xe-buyt/tram/${encodeURIComponent(s.id)}`, title: t('sen.xe.openStop', { id: s.id }) });
const busCard = () => ({ href: '#/xe-buyt', title: t('sen.data.openBus') });
/* Câu thứ hai không "Dạ" thêm lần nữa. */
const goOnWith = (line) => { const rest = line.replace(/^Dạ,? /, ''); return `${rest[0].toUpperCase()}${rest.slice(1)}`; };
const said = (content, cards, more = {}) => ({ content: [content].flat().filter(Boolean).join('\n'), topic: '', cards, ...more });

/* ----- nhận ra chỗ ----- */
const codeOf = (name) => /^(?:(?:trạm|tram|bến|ben|mã|ma|số|so)\s+)*([mtc]\s?\d{1,3})$/i.exec(name.trim())?.[1].replace(/\s/g, '').toUpperCase();
/** Tên người ta nói → { name, lat, lng, stop?, here? }; không chắc thì null. `whole`: phải gọi đủ tên, không đoán theo một phần. */
async function endOf(name, bus, { whole, rail }) {
  const code = codeOf(name);
  if (code) { const stop = bus.stops.find((s) => s.id === code); return stop ? { name: t('sen.xe.stopName', { stop: named(stop), id: stop.id }), lat: stop.lat, lng: stop.lng, stop } : null; }
  if (rail) { const station = stationNamed(name); if (station) return { name: t('sen.xe.station', { name: station.name }), lat: station.lat, lng: station.lng, station }; }
  const station = /^ga (?!hàng|hang)/i.test(name) && stationNamed(name); // "từ ga Barra đi Quan Áp"
  if (station) return { name: t('sen.xe.station', { name: station.name }), lat: station.lat, lng: station.lng, station };
  return rideEnd(name, { whole });
}
/* Thử từng cách tách "từ … tới …": cách nào cả hai chỗ đều có thật thì lấy. */
async function settleWay(ways, bus, options, locate) {
  const known = new Map();
  const find = async (name) => {
    if (!name) return null;
    if (!known.has(name)) known.set(name, name === HERE ? await locate() : await endOf(name, bus, options));
    return known.get(name);
  };
  let best = null;
  for (const way of ways.slice(0, 6)) {
    const [from, to] = [await find(way.from), await find(way.to)];
    const score = [[way.from, from], [way.to, to]].reduce((n, [word, spot]) => n + (!word ? 0 : spot ? 2 : -1), 0);
    if (!best || score > best.score) best = { way, from, to, score };
    if ((!way.from || from) && (!way.to || to)) break;
  }
  return best;
}

/* ----- tìm chuyến ----- */
const isOn = (route, now) => { const x = runsWhen(route, now); return !x || Boolean(x.on); };
/** Đi thẳng trước, không có thì đổi một lần; tuyến đang chạy đứng trước. */
function tripsOf(bus, from, to, now, n = '', { change = false, walk } = {}) {
  const order = (list) => list.map((x) => ({ ...x, idle: ![x.route, x.next?.route].filter(Boolean).every((r) => isOn(r, now)) })).sort((a, b) => a.idle - b.idle || (to.stop && (b.off === to.stop) - (a.off === to.stop)) || (from.stop && (b.on === from.stop) - (a.on === from.stop)) || a.cost - b.cost); // đang đứng ở trạm nào thì xe của trạm đó trước
  const straight = order(directRoutes(bus, from, to, 40, '', walk)).filter((x) => !n || fold(x.route.id) === n);
  if ((straight.length && !change && straight.some((x) => !x.idle)) || n) return straight; // mọi xe đi thẳng đều nghỉ (khuya) thì tìm thêm cách đổi xe đang chạy
  const two = order(transferRoutes(bus, from, to, 12, now.clock, walk)).slice(0, 4);
  return straight.length && !change ? (two[0] && !two[0].idle ? [...two.filter((x) => !x.idle), ...straight] : straight) : [...straight, ...two];
}
const nextOf = (route, dir, seq) => route.dirs[dir].stops[seq + 1];
/* Xe chạy hướng về đâu: trạm kế tiếp mang tên khác trạm đang đứng. */
const ahead = (route, dir, seq) => { const { stops } = route.dirs[dir]; return brief(stops.slice(seq + 1).find((s) => brief(s) !== brief(stops[seq])) ?? stops[seq + 1]); };
/** Trạm gần đó mà cùng xe này chạy hướng khác: chỗ dễ đứng nhầm nhất. */
function wrongSide({ route, dir, seq, on, off }) {
  const goal = route.dirs[dir].stops.indexOf(off, seq);
  const near = [];
  route.dirs.forEach((d, j) => d.stops.forEach((s, i) => { if (s !== on && d.stops[i + 1] && (j !== dir || i > goal) && metres(s, on) <= 220) near.push({ stop: s, next: ahead(route, j, i), far: metres(s, on) }); }));
  return near.sort((a, b) => a.far - b.far)[0] ?? null;
}
const onStep = (key, r, walk) => t(key, { n: r.route.id, stop: named(r.on), id: r.on.id, far: walk > 40 ? t('sen.xe.far', { m: ROUND(walk) }) : '', next: ahead(r.route, r.dir, r.seq) });
const offStep = (r) => t('sen.xe.ride', { k: r.stops, stop: named(r.off), id: r.off.id });
function stepsOf(trip) {
  const steps = [onStep('sen.xe.on', trip, trip.walkOn), offStep(trip)];
  if (trip.next) steps.push(onStep('sen.xe.swap', trip.next, trip.walkChange), offStep(trip.next));
  if (trip.walkOff > 60) steps.push(t('sen.xe.walkOn', { m: ROUND(trip.walkOff) }));
  return steps.map((line, i) => `${i + 1}. ${line}`);
}
const total = (trip) => trip.stops + (trip.next?.stops ?? 0);
/* "Giờ này xe 25 khoảng 8 tới 12 phút một chuyến", hoặc nói rõ là không chạy và khi nào chạy. */
function hourLine(route, now, asked = '') {
  const x = runsWhen(route, now);
  if (!x) return '';
  if (x.on) return t('sen.xe.every', { n: route.id, f: span(x.on) });
  return x.rest ? t(asked ? 'sen.xe.restDay' : 'sen.xe.restToday', { n: route.id }) : t(asked ? 'sen.xe.notNow' : 'sen.xe.notToday', { n: route.id, time: asked || now.clock, first: x.first, last: x.last });
}

/* "Chủ nhật xe 59 chạy từ 6:00 tới 0:00": hỏi một ngày mà không nói giờ. */
function dayLine(route, now, day) {
  const x = runsWhen(route, now);
  return !x ? '' : t(x.rest ? 'sen.xe.dayRest' : 'sen.xe.dayRuns', { day, n: route.id, first: x.first, last: x.last });
}

/* ----- tàu điện ----- */
const RAIL_WALK = 700;
const stationNear = (spot) => { if (spot.station) return { station: spot.station, far: 0 }; const best = STATIONS.map((station) => ({ station, far: metres(spot, station) })).sort((a, b) => a.far - b.far)[0]; return best.far <= RAIL_WALK ? best : null; };
function railBetween(from, to) {
  const [a, b] = [stationNear(from), stationNear(to)];
  return a && b && a.station !== b.station ? { ...railTrip(a.station.id, b.station.id), walkOn: a.far, walkOff: b.far } : null;
}
const railOn = ({ day, clock }) => { const m = Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3)); return m >= 390 && m <= ([0, 5, 6].includes((day + 4) % 7) ? 1439 : 1395); }; // 06:30 tới 23:15, thứ Sáu tới Chủ nhật tới 23:59

/* ----- chỉ đường một chuyến ----- */
function tripAnswer({ ask, from, to, n, trips, at = 0, now, time, others, day }) {
  const trip = trips[at];
  const names = { from: from.name, to: to.name };
  const a = trip.route.id;
  const last = trip.next ?? trip;
  const first = ask[0];
  const lines = [];
  const lead = {
    count: () => t(trip.next ? 'sen.xe.countTwo' : 'sen.xe.count', { ...names, n: a, b: trip.next?.route.id, k: total(trip) }),
    board: () => t('sen.xe.board', { n: a, stop: named(trip.on), id: trip.on.id }),
    side: () => t('sen.xe.side', { n: a, stop: named(trip.on), id: trip.on.id, next: ahead(trip.route, trip.dir, trip.seq) }),
    off: () => t(trip.next ? 'sen.xe.offTwo' : 'sen.xe.off', { stop: named(last.off), id: last.off.id, k: last.stops, mid: brief(trip.off), b: trip.next?.route.id }),
    change: () => (trip.next ? t('sen.xe.change', { stop: named(trip.off), id: trip.off.id, b: trip.next.route.id }) : t('sen.xe.noChange', { ...names, n: a })),
    every: () => (trip.idle ? hourLine(trip.route, now) : t('sen.xe.everyLead', { n: a, f: span(runsWhen(trip.route, now)?.on ?? { min: 0, max: 0 }) })),
    now: () => (day ? t('sen.xe.dayYes', { ...names, n: a, day }) : trip.idle ? t('sen.xe.nowNone', { ...names, time: time || now.clock }) : t(time ? 'sen.xe.nowYesAt' : 'sen.xe.nowYes', { ...names, n: a, time })),
    long: () => t('sen.xe.long', { ...names, n: trip.next ? `${a}, ${trip.next.route.id}` : a, k: total(trip), km: long(trip.km) }),
  }[first];
  lines.push(lead ? lead() : t(trip.next ? 'sen.xe.tripTwo' : n ? 'sen.xe.tripThis' : 'sen.xe.trip', { ...names, n: a, b: trip.next?.route.id }));
  lines.push(...stepsOf(trip));
  if (['side', 'board'].includes(first) || ask.includes('side')) {
    const wrong = wrongSide(trip);
    if (wrong) lines.push(t('sen.xe.wrong', { n: a, stop: named(wrong.stop), id: wrong.stop.id, next: wrong.next }));
    if (first === 'side' || ask.includes('side')) lines.push(t('sen.xe.tip'));
  }
  const idle = [trip.route, trip.next?.route].filter((r) => r && !isOn(r, now));
  if (day) lines.push(...[trip.route, trip.next?.route].filter(Boolean).map((x) => dayLine(x, now, day))); else if (idle.length) lines.push(...idle.map((r) => hourLine(r, now, time))); else if (first !== 'every' && !['off', 'side'].includes(first)) lines.push(hourLine(trip.route, now));
  if (first === 'long') lines.push(t('sen.xe.longNote'));
  const rest = others.filter((x) => x !== trip && x.idle === trip.idle && !x.next).slice(0, 3);
  if (!trip.next && rest.length && !['off', 'side', 'board', 'long'].includes(first)) lines.push(t('sen.xe.others', { list: rest.map((x) => t('sen.xe.other', { n: x.route.id, k: x.stops })).join(', ') }));
  const rail = !n && railOn(now) && railBetween(from, to);
  if (rail && rail.count > 1) lines.push(t('sen.xe.orRail', { a: rail.from.name, b: rail.to.name, min: rail.minutes, fare: rail.fare }));
  return said(lines, [routeCard(trip.route, trip.dir), stopCard(trip.on), ...(trip.next ? [routeCard(trip.next.route, trip.next.dir)] : []), ...(first === 'off' ? [stopCard(last.off)] : [])]);
}
/* Chuyến cuối, chuyến đầu của các xe đi được giữa hai nơi, theo bảng giờ của hôm nay. Bảng ghi giờ rời bến, không ghi giờ tới từng trạm. */
const late = (clock, first) => { const m = (c) => Number(c.slice(0, 2)) * 60 + Number(c.slice(3)); return m(clock) <= m(first) ? m(clock) + 1440 : m(clock); };
function lastAnswer(from, to, trips, now) {
  const rows = trips.filter((x) => !x.next).map((trip) => ({ trip, x: runsWhen(trip.route, now) })).filter(({ x }) => x?.last).sort((a, b) => late(b.x.last, b.x.first) - late(a.x.last, a.x.first));
  if (!rows.length) return null;
  const [{ trip, x }, ...rest] = rows;
  return said([t('sen.xe.last', { from: from.name, to: to.name, n: trip.route.id, first: x.first, last: x.last }), ...stepsOf(trip), rest.length ? t('sen.xe.lastOthers', { list: rest.slice(0, 4).map((r) => t('sen.xe.lastOther', { n: r.trip.route.id, first: r.x.first, last: r.x.last })).join('; ') }) : '', t('sen.xe.lastNote')], [routeCard(trip.route, trip.dir), stopCard(trip.on)]);
}
/* Đường xe chạy giữa hai trạm, theo bản đồ đường; không tải được thì nối thẳng các trạm. */
async function kmOf(trip) {
  const legs = [trip, trip.next].filter(Boolean).map((r) => r.route.dirs[r.dir].stops.slice(r.seq, r.seq + r.stops + 1));
  const straight = (list) => list.slice(1).reduce((sum, p, i) => sum + metres(list[i], p), 0);
  const roads = await loadRoads().catch(() => null);
  return legs.reduce((sum, stops) => sum + (roads ? straight(busLine(roads, stops).points) : straight(stops)), 0);
}

async function walkAnswer(from, to, trips) {
  const roads = await loadRoads().catch(() => null);
  const way = roads && findRoute(roads, from, to, 'walking');
  if (!way) return null;
  const names = { from: from.name, to: to.name, far: long(way.total), min: way.minutes };
  const lines = [t(way.total <= 1500 ? 'sen.xe.walk' : 'sen.xe.walkFar', names)];
  const quick = way.total > 700 && [...trips].sort((a, b) => total(a) - total(b))[0];
  const bus = quick && total(quick) <= Math.max(6, way.total / 250) ? quick : null; // sân bay ra bến phà Taipa: đi xe 25 trạm thì thà đi bộ
  if (bus) lines.push(t(bus.next ? 'sen.xe.orBusTwo' : 'sen.xe.orBus', { n: bus.route.id, b: bus.next?.route.id, k: total(bus) }));
  return said(lines, [...(to.href ? [{ href: to.href, title: t('sen.data.openSpot', { name: to.name }) }] : []), ...(bus ? [routeCard(bus.route, bus.dir)] : [])]);
}

/* ----- trạm quanh một chỗ ----- */
const NEAR_STOP = 600;
/* Từ một trạm, phần lớn các xe chạy tới trạm nào kế tiếp: cách dễ nhất để biết đứng đúng bên đường. */
function heading(stop, n = '') {
  const count = new Map();
  for (const r of routesAt(stop)) if (!n || fold(r.route.id) === n) { const next = nextOf(r.route, r.dir, r.seq) && ahead(r.route, r.dir, r.seq); if (next) count.set(next, (count.get(next) ?? 0) + 1); }
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
const linesAt = (stop, now) => { const ids = new Map(); for (const { route } of routesAt(stop)) ids.set(route.id, isOn(route, now)); return [...ids].sort((a, b) => b[1] - a[1]).map(([id]) => id); };
function stopsAnswer(bus, spot, { n, ask, now, rail, going = false }) {
  if (rail) {
    const list = STATIONS.map((s) => ({ s, far: metres(spot, s) })).sort((a, b) => a.far - b.far).slice(0, 2);
    return said([t(list[0].far > FAR_WALK && going ? 'sen.xe.railNo' : 'sen.xe.nearRail', { name: spot.name }), ...list.map(({ s, far }, i) => `${i + 1}. ${t('sen.xe.railItem', { name: s.name, m: long(far) })}`)], [{ href: RAIL_PAGE, title: t('sen.xe.openRail') }]);
  }
  // Gọi đúng tên một trạm: kể trạm đó và trạm cùng tên bên kia đường.
  const own = spot.stop ? [spot.stop] : [];
  const serves = (s) => routesAt(s).some((r) => !n || fold(r.route.id) === n);
  const all = nearest(bus, spot, n ? bus.stops.length : 40).filter((x) => serves(x.stop));
  const twin = own.length ? all.filter((x) => x.stop !== own[0] && x.far <= 150 && partsOf(x.stop).parts[0] === partsOf(own[0]).parts[0]) : [];
  const list = own.length ? [{ stop: own[0], far: 0 }, ...twin].slice(0, 3) : all.filter((x) => x.far <= NEAR_STOP).slice(0, 3);
  const far = !list.length && all[0] ? [all[0]] : [];
  const shown = list.length ? list : far;
  if (!shown.length) return said(t('sen.xe.noStops', { name: spot.name, n: n.toUpperCase() }), [busCard()]);
  const item = ({ stop, far: m }) => { const next = heading(stop, n); const ids = linesAt(stop, now); return [t('sen.xe.stopName', { stop: named(stop), id: stop.id }), m > 5 && t('sen.xe.away', { m: ROUND(m) }), n ? '' : t('sen.xe.lines', { list: ids.slice(0, 8).join(', ') + (ids.length > 8 ? t('sen.xe.andMore', { n: ids.length - 8 }) : '') }), next && t('sen.xe.toward', { next })].filter(Boolean).join(', '); };
  if (ask.includes('zh')) return said([t('sen.xe.zhLead'), ...shown.map(({ stop }, i) => `${i + 1}. ${t('sen.xe.stopName', { stop: named(stop), id: stop.id })}: ${stop.zh}`)], shown.map((x) => stopCard(x.stop)));
  const lead = far.length ? t(n ? 'sen.xe.farStopN' : 'sen.xe.farStop', { name: spot.name, n: n.toUpperCase() }) : own.length ? t('sen.xe.atStop', { name: named(own[0]) }) : t(n ? 'sen.xe.nearN' : 'sen.xe.near', { name: spot.name, n: n.toUpperCase() });
  const lines = [lead, ...shown.map((x, i) => `${i + 1}. ${item(x)}`)];
  if (ask.includes('side')) lines.push(t('sen.xe.tip'));
  return said(lines, [...shown.map((x) => stopCard(x.stop)), busCard()]);
}

/* ----- chuyện của một tuyến ----- */
const wayText = (r, dir) => t('sen.xe.way', { from: lineEnd(r.dirs[dir].from), to: lineEnd(r.dirs[dir].to) });
/* Vài trạm lớn trên đường đi, đúng thứ tự: đọc cả năm chục trạm thì không ai nghe nổi. */
function mainStops({ stops }, count = 9) {
  const inside = stops.length <= 10 ? stops.slice(1) : stops.slice(1, -1); // tuyến ngắn thì kể đủ
  const seen = new Set([brief(stops[0])]);
  const big = inside.map((s, i) => ({ s, i })).filter(({ s }) => !seen.has(brief(s)) && seen.add(brief(s))).sort((a, b) => new Set(b.s.routes.map((r) => r.route.id)).size - new Set(a.s.routes.map((r) => r.route.id)).size).slice(0, count);
  return big.sort((a, b) => a.i - b.i).map(({ s }) => brief(s));
}
/* Tuyến có dừng ở những phía nào. Mã trạm: M là bán đảo, T là Taipa, C là Coloane. */
const sidesOf = (route) => new Set(route.dirs.flatMap((d) => d.stops.map((s) => s.id[0])));
async function routeAnswer(bus, asked, now) {
  const { ask, n, time } = asked;
  const route = bus.routes.find((r) => fold(r.id) === n);
  if (!route) return said(t('sen.data.noBus', { n: n.toUpperCase() }), [busCard()]);
  const id = route.id;
  const card = [routeCard(route)];
  const first = ask[0];
  const [d0, d1] = route.dirs;
  if (first === 'count') return said(d1 ? t('sen.xe.total', { n: id, a: d0.stops.length, ways: wayText(route, 0), b: d1.stops.length, back: wayText(route, 1) }) : t(route.loop ? 'sen.xe.totalLoop' : 'sen.xe.totalOne', { n: id, a: d0.stops.length, from: lineEnd(d0.from) }), card);
  if (first === 'stops') return said([t('sen.xe.stops', { n: id, way: route.loop ? t('sen.xe.loop', { from: lineEnd(d0.from) }) : t('sen.xe.run', { from: lineEnd(d0.from), to: lineEnd(d0.to) }), k: d0.stops.length, list: mainStops(d0).join(', ') }), d1 ? t('sen.xe.stopsBack', { list: mainStops(d1, 5).join(', ') }) : ''], [...card, ...(d1 ? [{ ...routeCard(route, 1), title: t('sen.xe.openBack') }] : [])]);
  if (first === 'back') return said(d1 ? t('sen.xe.back', { n: id, way: wayText(route, 1), k: d1.stops.length }) : t(route.loop ? 'sen.xe.backLoop' : 'sen.xe.backNone', { n: id, from: lineEnd(d0.from), way: wayText(route, 0) }), [routeCard(route, d1 ? 1 : 0)]);
  if (first === 'ends') return said(route.loop ? t('sen.xe.endsLoop', { n: id, from: named(d0.stops[0]), id: d0.stops[0].id }) : t('sen.xe.ends', { n: id, a: named(d0.stops[0]), ai: d0.stops[0].id, b: named(d0.stops.at(-1)), bi: d0.stops.at(-1).id }), card);
  if (first === 'live') return said([t('sen.xe.live'), hourLine(route, now)], card);
  if (first === 'bridge' || first === 'bridgeName') {
    const on = sidesOf(route);
    const sides = t('sen.xe.sides').split('|');
    const south = on.has('T') && on.has('C') ? sides[3] : on.has('C') ? sides[2] : sides[1];
    return said(on.has('M') && on.size > 1 ? [t('sen.xe.bridge', { n: id, a: sides[0], b: south }), first === 'bridgeName' && t('sen.xe.bridgeName')] : t('sen.xe.noBridge', { n: id, a: on.has('M') ? sides[0] : south }), card);
  }
  if (first === 'changes') { const list = changesFor(id, isoOf(now.day)); return said(list.length ? [t('sen.xe.notice', { n: id }), ...list.map((c) => c.text)] : t('sen.xe.noNotice', { n: id }), card); }
  if (['every', 'now', 'long', 'hours'].includes(first)) {
    const hours = await busHours(n);
    const x = runsWhen(route, now);
    const lead = asked.day ? dayLine(route, now, asked.day) : x?.on && first === 'now' ? t(time ? 'sen.xe.runsAt' : 'sen.xe.runs', { n: id, time, f: span(x.on) }) : hourLine(route, now, time);
    return said([lead ? t('sen.xe.yes', { line: `${lead[0].toLowerCase()}${lead.slice(1)}` }) : '', t('sen.xe.hours'), ...(hours?.lines ?? [])], card);
  }
  if (['board', 'which', 'how', 'side'].includes(first)) return said([route.loop ? t('sen.data.busLoop', { n: id, from: lineEnd(d0.from) }) : t('sen.data.bus', { n: id, from: lineEnd(d0.from), to: lineEnd(d0.to) }), t('sen.xe.askHereN', { n: id })], card, { need: 'from' });
  return null;
}
async function nextAnswer(bus, { n, at, prev }, options) {
  const spot = at.length ? await endOf(at[0], bus, options) : null;
  if (!spot) return null;
  const near = new Set(spot.stop ? [spot.stop] : nearest(bus, spot, 12).filter((x) => x.far <= 350).map((x) => x.stop));
  const lines = [];
  const cards = [];
  for (const route of bus.routes) {
    if (n && fold(route.id) !== n) continue;
    route.dirs.forEach((d, dir) => {
      const i = d.stops.map((s, k) => ({ s, k })).filter(({ s }) => near.has(s)).sort((a, b) => metres(a.s, spot) - metres(b.s, spot))[0];
      const other = i && d.stops[prev ? i.k - 1 : i.k + 1];
      if (!other || lines.length >= 4) return;
      lines.push(t(prev ? 'sen.xe.prevStop' : 'sen.xe.nextStop', { n: route.id, at: named(i.s), id: i.s.id, stop: named(other), to: other.id, end: lineEnd(d.to) }));
      if (cards.length < 2) cards.push(routeCard(route, dir));
    });
  }
  return lines.length ? said(lines.length > 1 ? [t('sen.xe.nextLead'), ...lines] : [t('sen.xe.yes', { line: lines[0] })], cards) : n ? said(t('sen.xe.nextNone', { n: n.toUpperCase(), name: spot.name }), [busCard()]) : null;
}

/* ----- cửa vào ----- */
const OF_TRIP = ['last', 'off', 'side', 'board', 'change', 'long', 'walk', 'other']; // hỏi về một chuyến đi, không phải về cả tuyến
/**
 * asked: kết quả của rideAsked. before: chuyến vừa nói ({ n, from, to, ask, at, need }). locate: hỏi định vị (có thể hiện hộp hỏi quyền); quiet: chỉ dùng khi đã được phép sẵn.
 * Trả { answer, ride } để trả lời và để nhớ; không trả lời được thì null.
 */
export async function rideAnswer(asked, { before = null, locate, quiet }) {
  const bus = await loadBus();
  countNames(bus);
  const now = macaoNow();
  const day = asked.day ? t('sen.xe.dayNames').split('|')[['mai', 'mot', '1', '2', '3', '4', '5', '6', '7', 'le'].indexOf(asked.day)] : '';
  if (asked.day) { now.day = nextDayOff(asked.day); now.clock = asked.time || '12:00'; } else if (asked.time) { if (asked.time < now.clock) now.day += 1; now.clock = asked.time; } // "4 giờ sáng còn xe không" hỏi buổi tối là nói rạng sáng mai
  const options = { whole: !asked.strong, rail: asked.rail && asked.ask[0] !== 'near' };
  let noGps = false;
  const here = async (get = locate) => { const p = await get(); if (p && inMacao(p)) return { name: t('sen.xe.here'), lat: p.lat, lng: p.lng, here: true }; if (get === locate) noGps = true; return null; };
  const old = before ?? {};
  const { ways, at } = asked;
  const same = { time: day && asked.time ? t('sen.xe.clockDay', { clock: asked.time, day }) : asked.time, rail: asked.rail, now, day: asked.time ? '' : day, skip: asked.skip }; // những điều giữ nguyên khi chuyển cho từng loại câu trả lời
  const tellPlace = (ride) => ({ answer: said(t('sen.xe.noGps'), [busCard()]), ride });

  if (asked.ask[0] === 'next') { const answer = await nextAnswer(bus, { ...asked, n: asked.n || old.n || '' }, options); return answer && { answer, ride: { n: asked.n || old.n || '' } }; }

  let ask = asked.ask;
  if (ask[0] === 'last' && asked.n && !asked.ways.length) return null; // "chuyến cuối xe 2 mấy giờ": bảng giờ của cả tuyến
  let { from = null, to = null } = old;
  let wantN = asked.n;
  if (ways.length) {
    const found = await settleWay(ways, bus, options, here);
    const lost = [[found.way.to, found.to], [found.way.from, found.from]].find(([word, spot]) => word && !spot && word !== HERE)?.[0];
    if (lost && !(asked.strong && (found.from || found.to || asked.n) && lost.split(' ').length <= 8)) return null; // không chắc là hỏi đường: để phần khác hoặc AI lo
    if (lost && GENERIC.test(fold(lost))) return null; // "ra casino", "tới chợ": không phải tên riêng, chỗ khác lo
    if (lost) return { lost: true, answer: said(t('sen.xe.lost', { name: lost }), [busCard()]), ride: { n: asked.n, wantN: asked.n, from: found.from, to: found.to, need: found.from ? 'to' : 'from', ask } };
    if (found.way.from) from = found.from;
    if (found.way.to) to = found.to;
    if (asked.rail && to?.vague && !ways[0]?.from) return { answer: railLines(), ride: {} }; // "tàu điện có qua bán đảo không"
    if (!ask.length) ask = old.ask ?? [];
    if ((from?.vague && !to) || (to?.vague && !from)) return null; // "tới Macao" mà không nói từ đâu
    if (to && !from && asked.rail && !noGps) return around(bus, to, { ...same, n: '', ask, going: !ask.includes('near') });
  } else if (at.length) {
    const sure = asked.link || asked.strong || old.need;
    const spot = at[0] === HERE ? await here() : sure && await stopSpot(at[0], bus, options);
    if (spot?.vague && !to) return null;
    if (!spot) return noGps ? tellPlace({ ...old, wantN: wantN || old.wantN, need: 'from' }) : null;
    if (old.need === 'to' && !asked.link) { to = spot; ask = ask.length ? ask : old.ask ?? []; } else if (to && ask[0] !== 'near') { from = spot; ask = ask.length ? ask : old.ask ?? []; wantN ||= old.wantN ?? ''; } else return around(bus, spot, { ...same, n: wantN || old.wantN || '', ask: ask.length ? ask : old.ask ?? [] });
  } else if (ask[0] === 'near' || (!before && ask[0] === 'board' && !asked.n)) {
    const spot = await here();
    return spot ? around(bus, spot, { ...same, n: asked.n, ask }) : tellPlace({ n: asked.n, wantN: asked.n, need: 'from', ask });
  } else if (asked.n && (!to || (ask.length && !OF_TRIP.includes(ask[0])))) { from = null; to = null; } else if (!asked.n && ask[0] === 'back' && from && to) { [from, to] = [to, from]; ask = []; } else if (!asked.n && !asked.rail && ask[0] !== 'other') wantN = old.n ?? '';

  if (noGps && ask[0] === 'fare') return null; // chưa biết ga đi thì để câu chung về giá vé trả lời
  if (from && !to && old.need === 'to' && ask[0] && ask[0] !== 'near') return { answer: said(t('sen.xe.askTo'), [busCard()]), ride: { ...old, ask } };
  if (from && !to && ways.length && ask.includes('near')) return around(bus, from, { ...same, n: '', ask }); // "từ Cam Lùng ra ga gần nhất"
  if (from && !to) return noGps ? tellPlace({ n: wantN, wantN, need: 'from', ask }) : before && from === old.from ? around(bus, from, { ...same, n: wantN, ask }) : null;
  if (to) {
    if (!from && !noGps) from = await here(quiet);
    if (!from) return { ...needFrom(bus, { to, ask, n: wantN, noGps, now, time: same.time }), ...(to.rough && { rough: true }) };
    const again = !ways.length && !at.length && !asked.n && from === old.from && to === old.to;
    return between(bus, { from, to, ask, n: wantN, ...same, start: again ? old.at ?? 0 : 0, wantN: again ? old.wantN ?? '' : wantN });
  }
  if (noGps) return tellPlace({ n: wantN, wantN, need: 'from', ask });
  const n = wantN || old.n;
  const answer = n && await routeAnswer(bus, { ...asked, ask: ask.length ? ask : ['stops'], n, day: same.day, time: same.time }, now);
  return answer ? { answer, ride: { n, wantN: n, need: answer.need, ask: ask.filter((x) => OF_TRIP.includes(x)) } } : null;
}
/* "trạm Ponte 16": đúng tên một trạm thì lấy trạm đó, không thì các trạm quanh nơi mang tên ấy. */
async function stopSpot(name, bus, options) {
  const spot = await endOf(name, bus, options);
  if (!spot || spot.stop || options.rail) return spot;
  const own = nearest(bus, spot, 1)[0];
  const same = own && own.far < 3 && fold(partsOf(own.stop).parts.join(' ')).includes(fold(spot.name));
  return same ? { ...spot, stop: own.stop } : spot;
}
/* Phía nào: 0 là bắc, đi theo chiều kim đồng hồ, mỗi nấc 45 độ. */
const facing = (a, b) => Math.round(((Math.atan2((b.lng - a.lng) * Math.cos((a.lat * Math.PI) / 180), b.lat - a.lat) * 180) / Math.PI + 360) / 45) % 8;
/** Đi bộ ra một trạm vừa nhắc: "bến đấy đi kiểu gì". */
export function walkToStop(ride, stop) {
  const { from } = ride;
  return { answer: said([t('sen.xe.toStop', { from: from.name, stop: named(stop), id: stop.id, m: Math.max(10, ROUND(metres(from, stop))), way: t(`sen.xe.way.${facing(from, stop)}`) }), t('sen.xe.toStopHow', { id: stop.id, button: t('bus.walk') })], [stopCard(stop), busCard()], from.here ? { private: true } : {}), ride };
}
/** Chủ nhật hay ngày lễ sắp tới: xe nào nghỉ cả ngày. */
export async function daysOff(kind) {
  const { routes } = await loadBus();
  const day = nextDayOff(kind);
  const list = routes.filter((r) => runsWhen(r, { day, clock: '12:00' })?.rest).map((r) => r.id);
  return said(t('sen.xe.daysOff', { list: list.join(', ') }), [busCard()]);
}
/** Xem xe thật đang ở đâu: ứng dụng của Cục Giao thông. */
export const liveHelp = () => said(t('sen.xe.live'), [busCard()]);
/** Cách biết đứng đúng trạm, đúng bên đường. */
export const signHelp = () => said(t('sen.xe.sign'), [busCard()]);
/** Ga tàu điện nằm ở đâu: kể các trạm xe buýt sát ga. */
export async function stopsAt(name) {
  const s = stationNamed(name);
  return s ? around(await loadBus(), { ...s, name: t('sen.xe.station', { name: s.name }) }, { n: '', ask: ['near'], now: macaoNow() }) : null;
}
/** Hỏi chung về cả mạng xe buýt (wideAsked). */
export async function wideAnswer(kind) {
  const { routes } = await loadBus();
  const night = routes.filter((r) => /^N\d/.test(r.id)).map((r) => r.id);
  if (kind === 'count') return said(t('sen.xe.allCount', { k: routes.length, d: night.length, list: night.join(', ') }), [busCard()]);
  if (kind === 'hours') return said([t('sen.xe.allHours'), ...await nightRoutes(), t('sen.xe.allHoursNext')], [busCard()]);
  return said(t('sen.xe.allBridges', { list: routes.filter((r) => !night.includes(r.id) && sidesOf(r).size > 1 && sidesOf(r).has('M')).map((r) => r.id).join(', ') }), [busCard()]);
}
/** Các tuyến, các ga tàu điện. */
export function railLines() {
  const names = (list) => list.map((s) => s.name).join(', ');
  const branch = (id) => { const s = STATIONS.find((x) => x.id === id); return `${STATIONS.find((x) => x.id === s.off).name}, ${s.name}`; };
  return said(t('sen.xe.railLines', { main: names(STATIONS.filter((s) => !s.off)), hq: branch('hengqin'), spv: branch('seac-pai-van') }), [{ href: RAIL_PAGE, title: t('sen.xe.openRail') }]);
}
/** Đi nhầm hướng, xuống nhầm trạm, đi lạc: việc cần làm ngay, rồi hỏi đang ở đâu để chỉ lại đường. */
export function wrongWayAnswer(kind, to) {
  return { answer: said([t(`sen.xe.oops.${kind}`), to ? t('sen.xe.oopsTo', { to: to.name }) : t('sen.xe.oopsAsk')], [busCard()]), ride: { n: '', wantN: '', ask: [], need: 'from', ...(to && { to }) } };
}
function around(bus, spot, options) {
  const answer = stopsAnswer(bus, spot, options);
  const stops = answer.cards.map((c) => /\/tram\/(\w+)$/.exec(c.href)?.[1]).filter(Boolean); // để hỏi tiếp "bến đấy", "trạm thứ hai"
  return { ...(spot.rough && { rough: true }), answer: { ...answer, ...(spot.here && { private: true }) }, ride: { n: options.n, wantN: options.n, from: spot, stops, ask: options.ask.filter((x) => x === 'side') } };
}
const FAR_WALK = 1000;
const NIGHT_WALK = FAR_WALK;
const GENERIC = /^(?:cai |mot |cac |may )?(?:casino|song bai|cho|sieu thi|nha tho|chua|mieu|benh vien|cong vien|ngan hang|truong hoc|buu dien|nha thuoc|khach san|quan an|quan|tiem|nha hang|cang|bien|bai bien|trung tam|mall|cho lam|cong ty|nha|vong(?: quanh| vong)*)(?: (?:gan nhat|nao|lon|viet|viet nam))?$/;
const isZone = (spot) => Boolean(spot.zone || spot.kind === 'zone');
const ZONE_REACH = 1200;
const inZone = (bus, spot, n) => nearest(bus, spot, 60).find((x) => x.far <= ZONE_REACH && routesAt(x.stop).some((r) => fold(r.route.id) === n))?.stop ?? null;
/** Biết nơi tới mà chưa biết đang ở đâu. */
function needFrom(bus, { to, ask, n, noGps, now, time }) {
  const ride = { n, wantN: n, to, need: 'from', ask };
  const near = new Map();
  const reach = isZone(to) ? (n ? ZONE_REACH : 600) : 400;
  for (const { stop, far } of nearest(bus, to, isZone(to) ? 60 : 12)) if (far <= reach) for (const { route, dir, seq } of stop.routes) if (seq > 0 && (!n || fold(route.id) === n) && !near.has(route.id)) near.set(route.id, { route, stop, far, dir });
  const list = [...near.values()].sort((a, b) => isOn(b.route, now) - isOn(a.route, now));
  if (!list.length) {
    const others = n ? [...new Set(nearest(bus, to, 12).filter((x) => x.far <= 400).flatMap((x) => routesAt(x.stop).map((r) => r.route.id)))] : [];
    if (n && others.length) return { answer: said(t('sen.data.busNotPass', { n: n.toUpperCase(), name: to.name, list: others.slice(0, 10).join(', ') }), [busCard()]), ride };
    return { answer: said(t('sen.data.noStop', { name: to.name }), [busCard()]), ride };
  }
  const best = [...list].sort((a, b) => a.far - b.far)[0];
  const on = list.filter((x) => isOn(x.route, now));
  const early = on.length ? '' : list.map((x) => runsWhen(x.route, now)?.first).filter(Boolean).sort((a, b) => (a < '04:00') - (b < '04:00') || (a < b ? -1 : 1))[0];
  const lines = [n ? t('sen.xe.offAt', { n: best.route.id, stop: named(best.stop), id: best.stop.id, name: to.name }) : t('sen.xe.toward2', { name: to.name, list: (on.length ? on : list).slice(0, 10).map((x) => x.route.id).join(', ') }),
    !n && time && on.length ? t('sen.xe.someAt', { time }) : '', !n && early ? t('sen.xe.noneAt', { time: time || now.clock, first: early }) : '',
    !n && ask.includes('off') ? t('sen.xe.nearOff', { stop: named(best.stop), id: best.stop.id, name: to.name }) : '', t(noGps ? 'sen.xe.noGps2' : 'sen.xe.askHere')];
  return { answer: said(lines, [busCard(), stopCard(best.stop)]), ride };
}
async function between(bus, { from, to, ask, n, wantN, now, time, rail, start, day, skip }) {
  if (skip) ask = ask.filter((x) => x !== 'other');
  const secret = from.here || to.here ? { private: true } : {};
  const rough = from.rough || to.rough ? { rough: true } : {}; // tên chỗ mới khớp một phần, có thể còn chữ gõ sai
  const ride = { from, to, n, wantN, rail, ask: ask.filter((x) => x !== 'other') };
  const done = (answer, more = {}) => answer && { ...rough, answer: { ...answer, ...secret }, ride: { ...ride, ...more } };
  const straight = metres(from, to);
  if (rail) {
    const way = railBetween(from, to);
    if (ask[0] === 'fare' && way) return done(said([t('sen.xe.railPrice', { a: way.from.name, b: way.to.name, fare: way.fare }), t('sen.xe.railHalf')], [{ href: RAIL_PAGE, title: t('sen.xe.openRail') }]));
    if (ask[0] === 'fare') return null;
    if (way) return done(said([t({ count: 'sen.xe.railCount', off: 'sen.xe.railOff', board: 'sen.xe.railOn' }[ask[0]] ?? 'sen.xe.rail', { a: way.from.name, b: way.to.name, k: way.count, min: way.minutes }), way.change.length ? t('sen.xe.railChange', { list: way.change.map((id) => STATIONS.find((s) => s.id === id).name).join(', ') }) : '', t('sen.xe.railFare', { fare: way.fare }), way.walkOff > 80 ? t('sen.xe.railWalk', { b: way.to.name, m: ROUND(way.walkOff) }) : '', railOn(now) ? '' : t('sen.xe.railShut')], [{ href: RAIL_PAGE, title: t('sen.xe.openRail') }]));
    if (!n) { const trips = tripsOf(bus, from, to, now); if (trips.length) { const a = tripAnswer({ ask: [], from, to, n: '', trips, now, time, others: trips }); return done({ ...a, content: `${t('sen.xe.railNone', { from: from.name, to: to.name })}\n${goOnWith(a.content)}` }); } }
  }
  if (straight < 30) return null;
  let all = tripsOf(bus, from, to, now);
  if (skip) { const others = (list) => list.filter((x) => fold(x.route.id) !== skip); all = others(all); if (!all.length) all = others(tripsOf(bus, from, to, now, '', { change: true })); } // "ngoài xe 25 còn xe nào"
  const lonely = !all.length && straight > 900 && tripsOf(bus, from, to, now, '', { walk: [from, to].map((p) => (nearest(bus, p, 1)[0].far > WALK ? FAR_WALK : WALK)) }); // làng A-Ma không có trạm nào ở sát bên
  if (lonely) all = lonely;
  // Khuya, mọi xe gần đó đều nghỉ: đi bộ xa hơn một chút mà có xe đêm thì vẫn hơn.
  if (all.length && !n && all.every((x) => x.idle)) all = [...tripsOf(bus, from, to, now, '', { walk: [NIGHT_WALK, NIGHT_WALK] }).filter((x) => !x.idle), ...all];
  if (ask[0] === 'walk') { const walk = await walkAnswer(from, to, all); if (walk) return done(walk); }
  let trips = n ? tripsOf(bus, from, to, now, n) : ask[0] === 'other' || start >= all.length ? tripsOf(bus, from, to, now, '', { change: true }) : all; // hết xe đi thẳng thì kể tiếp cách đổi xe
  // "xe 25 đi Cotai": tâm khu rộng có thể xa trạm của xe đó, thì tính tới trạm của xe nằm trong khu.
  for (const [side, spot] of [['to', to], ['from', from]]) if (n && !trips.length && isZone(spot)) { const stop = inZone(bus, spot, n); if (stop) trips = tripsOf(bus, side === 'from' ? stop : from, side === 'to' ? stop : to, now, n); }
  let note = '';
  if (n && !trips.length) {
    if (!bus.routes.some((r) => fold(r.id) === n)) return done(said(t('sen.data.noBus', { n: n.toUpperCase() }), [busCard()]));
    note = t('sen.xe.notStraight', { n: n.toUpperCase(), from: from.name, to: to.name });
    trips = all; ride.n = '';
  }
  if (!n && straight < 420 && ask[0] !== 'other' && !(ask[0] === 'count' || ask[0] === 'side')) { const walk = await walkAnswer(from, to, []); if (walk && !/km/.test(walk.content)) return done(walk); }
  if (!trips.length) {
    const walk = straight < 1500 && await walkAnswer(from, to, []);
    if (walk) return done(walk);
    const list = [...new Set(nearest(bus, to, 12).filter((x) => x.far <= 400).flatMap((x) => routesAt(x.stop).map((r) => r.route.id)))].slice(0, 10);
    return done(said(list.length ? t('sen.data.noRide', { from: from.name, to: to.name, list: list.join(', ') }) : t('sen.data.noStop', { name: to.name }), [busCard()]));
  }
  const pick = ask[0] === 'other' ? start + 1 : n ? 0 : Math.min(start, trips.length - 1);
  if (!trips[pick]) return done(said(t('sen.xe.noOther', { from: from.name, to: to.name }), [busCard()]), { at: start });
  if (ask[0] === 'last') { const found = lastAnswer(from, to, trips, now); if (found) return done(found); }
  if (ask[0] === 'live') return done(said([t('sen.xe.live'), hourLine(trips[0].route, now)], [routeCard(trips[0].route, trips[0].dir)]));
  if (ask[0] === 'long') trips[pick].km = await kmOf(trips[pick]);
  const answer = tripAnswer({ ask, from, to, n, trips, at: pick, now, time, others: all, day });
  if (from.stop && !trips[pick].next && trips[pick].on !== from.stop) answer.content += `\n${t('sen.xe.notHere', { id: from.stop.id })}`;
  if (lonely) answer.content += `\n${t('sen.xe.farWalk')}`;
  return done(note ? { ...answer, content: `${note}\n${goOnWith(answer.content)}` } : answer, { stops: [trips[pick].on.id], at: all.indexOf(trips[pick]) < 0 ? pick : all.indexOf(trips[pick]), n: trips[pick].next ? '' : fold(trips[pick].route.id) });
}
