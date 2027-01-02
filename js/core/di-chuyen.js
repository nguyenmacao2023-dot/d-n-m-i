// So sánh phương án đi lại đa phương thức tại Macao: đi bộ, xe buýt, tàu điện (LRT), và kết hợp xe buýt + LRT.
// Thuần tính toán trên dữ liệu có sẵn; dùng giờ theo lịch (không phải vị trí xe thật).
import { metres, inMacao, directRoutes, transferRoutes, runsAt } from '../services/bus.js';
import { STATIONS, railTrip } from '../services/tau-dien.js';
import { runsWhen } from '../services/xe-gio.js';
import { fromDay } from './lunar.js';

export const WALK_PACE = 75; // mét/phút trên đường phố Macao
export const ROAD_FACTOR = 1.32; // hệ số quy đường chim bay sang đường đi bộ thực tế
export const BUS_STOP_MIN = 2.2; // phút trung bình mỗi trạm xe buýt
export const PEAK_FACTOR = 1.25; // giờ cao điểm xe buýt đi chậm hơn ~25%
export const LRT_WAIT_MIN = 5; // chờ tàu điện trung bình ~5 phút
export const LRT_HUBS = ['barra', 'ocean', 'pai-kok', 'lotus', 'cotai-east', 'taipa-ferry-terminal'];

const MAX_WALK_DIRECT_M = 2500;
const MAX_LRT_END_M = 900;
const MAX_BUS_LRT_NEAR_M = 700;

const parseClockMin = (clock) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(clock ?? '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min) || h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
};

/** Giờ cao điểm ở Macao: sáng 07:30–09:30, chiều 17:30–19:30. */
export function isPeakClock(clock) {
  const m = parseClockMin(clock);
  if (m === null) return false;
  return (m >= 7 * 60 + 30 && m <= 9 * 60 + 30) || (m >= 17 * 60 + 30 && m <= 19 * 60 + 30);
}

/** Tàu điện LRT chạy 06:30–23:15 ngày thường; thứ Sáu–Chủ nhật / ngày lễ kéo dài tới 23:59. */
export function isLrtOpen(clock, extended = false) {
  const m = parseClockMin(clock);
  if (m === null) return true;
  const open = 6 * 60 + 30;
  const close = extended ? 23 * 60 + 59 : 23 * 60 + 15;
  return m >= open && m <= close;
}

const isNightClock = (clock) => {
  const m = parseClockMin(clock);
  return m !== null && (m >= 23 * 60 || m < 6 * 60);
};

const isExtendedDay = (when) => {
  if (when?.extended) return true;
  if (Number.isFinite(when?.day)) {
    const { weekday } = fromDay(when.day);
    return weekday === 0 || weekday === 5 || weekday === 6;
  }
  return false;
};

const busPassFare = (route) => (/X$/i.test(String(route?.id ?? '')) ? 4 : 3);
const isBusRouteRunning = (route, when) => {
  const clock = when?.clock ?? '';
  if (!clock) return { running: true, waitMin: 8 };
  if (when && Number.isFinite(when.day)) {
    const info = runsWhen(route, when);
    if (info) {
      if (info.on) {
        const avg = (Number(info.on.min) + Number(info.on.max)) / 2;
        return { running: true, waitMin: Math.max(2, Math.round(avg / 2)) };
      }
      return { running: false, waitMin: 15 };
    }
  }
  return { running: runsAt(route, clock), waitMin: 8 };
};

const nearestStations = (point) => STATIONS
  .map((station) => ({ station, air: metres(point, station) }))
  .sort((a, b) => a.air - b.air);

const optionScore = (opt) => opt.minutes + opt.transfers * 5 + opt.walkMeters / 250;

const tagBadges = (list, { peak, night }) => {
  if (!list.length) return list;
  const minTime = Math.min(...list.map((o) => o.minutes));
  const minCost = Math.min(...list.map((o) => o.cost.mop));
  const minWalk = Math.min(...list.map((o) => o.walkMeters));
  let taggedFast = false;
  let taggedCheap = false;
  let taggedWalk = false;
  return list.map((o) => {
    const badges = [];
    if (!taggedFast && o.minutes === minTime) { badges.push('fastest'); taggedFast = true; }
    if (!taggedCheap && o.cost.mop === minCost) { badges.push('cheapest'); taggedCheap = true; }
    if (!taggedWalk && o.walkMeters === minWalk) { badges.push('least_walk'); taggedWalk = true; }
    if (peak && (o.mode === 'bus' || o.mode === 'bus_lrt')) badges.push('peak');
    if (night) badges.push('night');
    return { ...o, badges };
  });
};

const buildWalkOption = (from, to) => {
  const air = metres(from, to);
  if (air > MAX_WALK_DIRECT_M) return null;
  const walkMeters = Math.round(air * ROAD_FACTOR);
  return {
    mode: 'walk',
    minutes: Math.max(1, Math.round(walkMeters / WALK_PACE)),
    walkMeters,
    transfers: 0,
    cost: { mop: 0, cashMop: 0 },
    running: true,
    steps: [{ type: 'walk', meters: walkMeters }],
    badges: [],
  };
};

const buildLrtOption = (fromSt, fromAir, toSt, toAir, { clock, extended }) => {
  if (!fromSt || !toSt || fromSt.id === toSt.id) return null;
  if (fromAir > MAX_LRT_END_M || toAir > MAX_LRT_END_M) return null;
  const trip = railTrip(fromSt.id, toSt.id);
  const walkMeters = Math.round((fromAir + toAir) * ROAD_FACTOR);
  const walkMin = Math.round(walkMeters / WALK_PACE);
  const transfers = trip.change.length;
  const minutes = Math.max(1, walkMin + LRT_WAIT_MIN + trip.minutes + transfers * 4);
  return {
    mode: 'lrt',
    minutes,
    walkMeters,
    transfers,
    cost: { mop: trip.fare / 2, cashMop: trip.fare },
    running: isLrtOpen(clock, extended),
    steps: [
      { type: 'walk', meters: Math.round(fromAir * ROAD_FACTOR) },
      { type: 'lrt', from: fromSt.id, to: toSt.id, fromName: fromSt.name, toName: toSt.name, stops: trip.count, minutes: trip.minutes, change: trip.change },
      { type: 'walk', meters: Math.round(toAir * ROAD_FACTOR) },
    ],
    badges: [],
  };
};

const buildBusDirectOption = (trip, { when, peak }) => {
  const st = isBusRouteRunning(trip.route, when);
  const walkMeters = Math.round((trip.walkOn + trip.walkOff) * ROAD_FACTOR);
  const walkMin = Math.round(walkMeters / WALK_PACE);
  const rideMin = Math.round(trip.stops * BUS_STOP_MIN * (peak ? PEAK_FACTOR : 1));
  return {
    mode: 'bus',
    minutes: Math.max(1, walkMin + st.waitMin + rideMin),
    walkMeters,
    transfers: 0,
    cost: { mop: busPassFare(trip.route), cashMop: 6 },
    running: st.running && !trip.idle,
    steps: [
      { type: 'bus', route: trip.route.id, fromStop: trip.on.id, toStop: trip.off.id, stops: trip.stops, minutes: rideMin },
    ],
    badges: [],
  };
};

const buildBusTransferOption = (trip, { when, peak }) => {
  const leg1 = isBusRouteRunning(trip.route, when);
  const leg2 = isBusRouteRunning(trip.next.route, when);
  const walkMeters = Math.round((trip.walkOn + trip.walkChange + trip.walkOff) * ROAD_FACTOR);
  const walkMin = Math.round(walkMeters / WALK_PACE);
  const ride1 = Math.round(trip.stops * BUS_STOP_MIN * (peak ? PEAK_FACTOR : 1));
  const ride2 = Math.round(trip.next.stops * BUS_STOP_MIN * (peak ? PEAK_FACTOR : 1));
  return {
    mode: 'bus',
    minutes: Math.max(1, walkMin + leg1.waitMin + ride1 + Math.min(leg2.waitMin, 10) + ride2),
    walkMeters,
    transfers: 1,
    // Thẻ Macau Pass miễn phí chuyển xe buýt trong 45 phút (tính giá chặng cao hơn); tiền mặt trả từng chặng.
    cost: { mop: Math.max(busPassFare(trip.route), busPassFare(trip.next.route)), cashMop: 12 },
    running: leg1.running && leg2.running && !trip.idle,
    steps: [
      { type: 'bus', route: trip.route.id, fromStop: trip.on.id, toStop: trip.off.id, stops: trip.stops, minutes: ride1 },
      { type: 'bus', route: trip.next.route.id, fromStop: trip.next.on.id, toStop: trip.next.off.id, stops: trip.next.stops, minutes: ride2 },
    ],
    badges: [],
  };
};

const buildBusLrtOptions = (bus, from, to, fromNear, toNear, { when, clock, extended, peak }) => {
  if (!bus) return [];
  const out = [];
  const hubs = STATIONS.filter((s) => LRT_HUBS.includes(s.id));
  const fromIsNear = fromNear.air <= MAX_BUS_LRT_NEAR_M && toNear.air > MAX_LRT_END_M;
  const toIsNear = toNear.air <= MAX_BUS_LRT_NEAR_M && fromNear.air > MAX_LRT_END_M;
  if (!fromIsNear && !toIsNear) return out;
  const lrtOpen = isLrtOpen(clock, extended);

  for (const hub of hubs) {
    if (toIsNear && hub.id !== toNear.station.id) {
      const buses = directRoutes(bus, from, hub, 1, clock);
      if (!buses.length) continue;
      const b = buses[0];
      const st = isBusRouteRunning(b.route, when);
      const rail = railTrip(hub.id, toNear.station.id);
      const walkMeters = Math.round((b.walkOn + b.walkOff + toNear.air) * ROAD_FACTOR);
      const walkMin = Math.round(walkMeters / WALK_PACE);
      const rideBus = Math.round(b.stops * BUS_STOP_MIN * (peak ? PEAK_FACTOR : 1));
      out.push({
        mode: 'bus_lrt',
        minutes: Math.max(1, walkMin + st.waitMin + rideBus + LRT_WAIT_MIN + rail.minutes + rail.change.length * 4),
        walkMeters,
        transfers: 1 + rail.change.length,
        cost: { mop: busPassFare(b.route) + rail.fare / 2, cashMop: 6 + rail.fare },
        running: st.running && !b.idle && lrtOpen,
        steps: [
          { type: 'bus', route: b.route.id, fromStop: b.on.id, toStop: b.off.id, stops: b.stops, minutes: rideBus },
          { type: 'lrt', from: hub.id, to: toNear.station.id, fromName: hub.name, toName: toNear.station.name, stops: rail.count, minutes: rail.minutes, change: rail.change },
        ],
        badges: [],
      });
    } else if (fromIsNear && hub.id !== fromNear.station.id) {
      const buses = directRoutes(bus, hub, to, 1, clock);
      if (!buses.length) continue;
      const b = buses[0];
      const st = isBusRouteRunning(b.route, when);
      const rail = railTrip(fromNear.station.id, hub.id);
      const walkMeters = Math.round((fromNear.air + b.walkOn + b.walkOff) * ROAD_FACTOR);
      const walkMin = Math.round(walkMeters / WALK_PACE);
      const rideBus = Math.round(b.stops * BUS_STOP_MIN * (peak ? PEAK_FACTOR : 1));
      out.push({
        mode: 'bus_lrt',
        minutes: Math.max(1, walkMin + LRT_WAIT_MIN + rail.minutes + rail.change.length * 4 + st.waitMin + rideBus),
        walkMeters,
        transfers: 1 + rail.change.length,
        cost: { mop: busPassFare(b.route) + rail.fare / 2, cashMop: 6 + rail.fare },
        running: st.running && !b.idle && lrtOpen,
        steps: [
          { type: 'lrt', from: fromNear.station.id, to: hub.id, fromName: fromNear.station.name, toName: hub.name, stops: rail.count, minutes: rail.minutes, change: rail.change },
          { type: 'bus', route: b.route.id, fromStop: b.on.id, toStop: b.off.id, stops: b.stops, minutes: rideBus },
        ],
        badges: [],
      });
    }
  }
  return out.sort((a, b) => (a.running ? 0 : 1) - (b.running ? 0 : 1) || optionScore(a) - optionScore(b)).slice(0, 2);
};

/** So sánh các cách đi giữa hai điểm ở Macao (trả về mảng rỗng nếu ngoài Macao). */
export function compareTransitOptions({ from, to, bus = null, when = null, maxOptions = 5 } = {}) {
  if (!from || !to || !inMacao(from) || !inMacao(to)) return [];
  const clock = when?.clock ?? '';
  const peak = isPeakClock(clock);
  const night = isNightClock(clock);
  const extended = isExtendedDay(when);
  const options = [];

  const walk = buildWalkOption(from, to);
  if (walk) options.push(walk);

  const fromNear = nearestStations(from)[0];
  const toNear = nearestStations(to)[0];
  const lrt = buildLrtOption(fromNear?.station, fromNear?.air ?? Infinity, toNear?.station, toNear?.air ?? Infinity, { clock, extended });
  if (lrt) options.push(lrt);

  if (bus) {
    directRoutes(bus, from, to, 3, clock).forEach((trip) => options.push(buildBusDirectOption(trip, { when, peak })));
    transferRoutes(bus, from, to, 2, clock).forEach((trip) => options.push(buildBusTransferOption(trip, { when, peak })));
    options.push(...buildBusLrtOptions(bus, from, to, fromNear, toNear, { when, clock, extended, peak }));
  }

  options.sort((a, b) => (a.running ? 0 : 1) - (b.running ? 0 : 1) || optionScore(a) - optionScore(b));
  const picked = options.slice(0, Math.max(1, maxOptions));
  return tagBadges(picked, { peak, night });
}
