// Tìm đường ngay trên máy người dùng: đi bộ, ô tô, và đường xe buýt chạy giữa các trạm. Không gửi điểm đi, điểm đến cho ai.
// Mạng đường: assets/data/duong-di.json, dựng từ OpenStreetMap (qua Overture Maps) bằng tools/duong-di.py; giữ luật một chiều, cấm người đi bộ, cấm rẽ.
import { metres } from './bus.js';

const FILE = 'assets/data/duong-di.json';
/* Bit quyền đi, theo chiều xuôi và chiều ngược của cạnh. */
const MODES = { walking: [1, 1], driving: [2, 4], bus: [8, 16] };
const STEPS = 32;
const PACE = [18, 26, 34, 60].map((kmh) => 3.6 / kmh); // giây cho mỗi mét, theo cỡ đường; chỉ để so các đường với nhau, không dùng làm giờ tới nơi
const WALK_PACE = 75; // mét mỗi phút

let ready = null;
export const loadRoads = () => { ready ??= fetch(FILE, { signal: AbortSignal.timeout(30000) }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }).then(parseRoads).catch((error) => { ready = null; throw error; }); return ready; };

export function parseRoads(raw) {
  if (!Array.isArray(raw?.nodes) || !Array.isArray(raw.edges) || !raw.edges.length || !Array.isArray(raw.names)) throw new Error('Dữ liệu đường không hợp lệ');
  const nodes = [];
  let lat = 0;
  let lng = 0;
  for (let i = 0; i < raw.nodes.length; i += 2) { lat += raw.nodes[i]; lng += raw.nodes[i + 1]; nodes.push({ lat: lat / 1e5, lng: lng / 1e5, out: [] }); }
  const edges = raw.edges.map(([a, b, flag, name, long, ...bends], n) => {
    const points = [nodes[a]];
    let y = Math.round(nodes[a].lat * 1e5);
    let x = Math.round(nodes[a].lng * 1e5);
    for (let i = 0; i < bends.length; i += 2) { y += bends[i]; x += bends[i + 1]; points.push({ lat: y / 1e5, lng: x / 1e5 }); }
    points.push(nodes[b]);
    nodes[a].out.push(n * 2);
    nodes[b].out.push(n * 2 + 1);
    const lats = points.map((p) => p.lat);
    const lngs = points.map((p) => p.lng);
    return { a, b, flag: flag & 63, pace: PACE[flag >> 6], name: raw.names[name], long, points, box: [Math.min(...lats), Math.min(...lngs), Math.max(...lats), Math.max(...lngs)] };
  });
  const bans = new Set();
  for (let i = 0; i < raw.bans.length; i += 2) bans.add(`${raw.bans[i]}>${raw.bans[i + 1]}`);
  return { version: raw.version, nodes, edges, bans };
}

const LAT = 111195;
const LNG = 111195 * Math.cos(22.16 * Math.PI / 180);
const canGo = (edge, back, mode) => Boolean(edge.flag & MODES[mode][back]);
const weight = (edge, mode) => (mode === 'walking' ? (edge.flag & STEPS ? 1.8 : 1) : edge.pace);

/** Những chỗ gần nhất trên đường mà cách đi này dùng được. along: số mét tính từ đầu cạnh. side: điểm nằm bên trái (1) hay bên phải (-1) của chiều xuôi. */
export function snap(roads, spot, mode, { max = 400, count = 6 } = {}) {
  const [go, back] = MODES[mode];
  const dy = max / LAT;
  const dx = max / LNG;
  const hits = [];
  roads.edges.forEach((edge, n) => {
    if (!(edge.flag & (go | back)) || spot.lat < edge.box[0] - dy || spot.lat > edge.box[2] + dy || spot.lng < edge.box[1] - dx || spot.lng > edge.box[3] + dx) return;
    let best = null;
    let run = 0;
    for (let i = 1; i < edge.points.length; i += 1) {
      const p = edge.points[i - 1];
      const q = edge.points[i];
      const ux = (q.lng - p.lng) * LNG;
      const uy = (q.lat - p.lat) * LAT;
      const vx = (spot.lng - p.lng) * LNG;
      const vy = (spot.lat - p.lat) * LAT;
      const long = Math.hypot(ux, uy);
      const at = long ? Math.max(0, Math.min(1, (ux * vx + uy * vy) / (long * long))) : 0;
      const far = Math.hypot(vx - ux * at, vy - uy * at);
      if (!best || far < best.far) best = { edge: n, far, along: run + long * at, side: Math.sign(ux * vy - uy * vx), lat: p.lat + (q.lat - p.lat) * at, lng: p.lng + (q.lng - p.lng) * at };
      run += long;
    }
    if (best.far <= max) hits.push({ ...best, along: Math.min(edge.long, best.along * edge.long / (run || 1)) });
  });
  return hits.sort((x, y) => x.far - y.far).slice(0, count);
}

/* Hàng đợi ưu tiên nhỏ gọn: [chi phí ước tính, mã]. */
class Heap {
  list = [];
  push(item) { const l = this.list; l.push(item); let i = l.length - 1; while (i) { const up = (i - 1) >> 1; if (l[up][0] <= l[i][0]) break; [l[up], l[i]] = [l[i], l[up]]; i = up; } }
  pop() {
    const l = this.list;
    const top = l[0];
    const end = l.pop();
    if (l.length) { l[0] = end; let i = 0; for (;;) { let k = 2 * i + 1; if (k >= l.length) break; if (k + 1 < l.length && l[k + 1][0] < l[k][0]) k += 1; if (l[i][0] <= l[k][0]) break; [l[k], l[i]] = [l[i], l[k]]; i = k; } }
    return top;
  }
}

/** Đường ngắn nhất từ một trong các `starts` tới một trong các `goals` (kết quả của snap). Đi theo từng cạnh có chiều để giữ được lệnh cấm rẽ. */
function search(roads, starts, goals, mode, offRoad) {
  const { nodes, edges, bans } = roads;
  const aims = new Map();
  goals.forEach((g) => { if (!aims.has(g.edge)) aims.set(g.edge, []); aims.get(g.edge).push(g); });
  const mid = goals[0];
  const spread = Math.max(...goals.map((g) => metres(g, mid)));
  const least = mode === 'walking' ? 1 : PACE.at(-1);
  const guess = (n) => Math.max(0, metres(nodes[n], mid) - spread) * least;
  const cost = new Map();
  const from = new Map();
  const heap = new Heap();
  let best = null;
  const finish = (total, goal, back, last, start = null) => { if (!best || total < best.total) best = { total, goal, back, last, start }; };
  const enter = (id, base, last, start) => { // bắt đầu đi vào cạnh có chiều `id`
    const edge = edges[id >> 1];
    const back = id & 1;
    const begin = start ? (back ? edge.long - start.along : start.along) : 0;
    for (const g of aims.get(id >> 1) ?? []) {
      const stop = back ? edge.long - g.along : g.along;
      if (stop >= begin && (g.back === undefined || g.back === back)) finish(base + (stop - begin) * weight(edge, mode) + offRoad(g, back), g, back, last, start);
    }
    const total = base + (edge.long - begin) * weight(edge, mode);
    if (total >= (cost.get(id) ?? Infinity)) return;
    cost.set(id, total);
    from.set(id, { last, start });
    heap.push([total + guess(back ? edge.a : edge.b), id, total]);
  };
  starts.forEach((s) => [0, 1].forEach((back) => { if (canGo(edges[s.edge], back, mode) && (s.back === undefined || s.back === back)) enter(s.edge * 2 + back, offRoad(s, back), null, s); }));
  while (heap.list.length) {
    const [hope, id, total] = heap.pop();
    if (best && hope >= best.total) break;
    if (total > cost.get(id)) continue;
    const out = nodes[id & 1 ? edges[id >> 1].a : edges[id >> 1].b].out.filter((next) => canGo(edges[next >> 1], next & 1, mode));
    for (const next of out) {
      if (mode !== 'walking' && ((next >> 1 === id >> 1 && out.length > 1) || bans.has(`${id}>${next}`))) continue; // xe chỉ quay đầu ở ngõ cụt
      enter(next, total, id, null);
    }
  }
  if (!best) return null;
  const path = [{ id: best.goal.edge * 2 + best.back, to: best.goal, from: best.start }];
  let start = best.start;
  for (let id = best.last; id !== null && !start;) { const step = from.get(id); path.unshift({ id, from: step.start }); start = step.start; id = step.last; }
  return { path, start, goal: { ...best.goal, back: best.back } };
}

/* Phần của một cạnh từ mét x tới mét y theo chiều đi. */
function cut(edge, back, x, y) {
  const list = back ? [...edge.points].reverse() : edge.points;
  const long = list.slice(1).map((p, i) => metres(list[i], p));
  const scale = long.reduce((n, m) => n + m, 0) / (edge.long || 1);
  const at = (m) => { let left = m * scale; for (let i = 0; i < long.length; i += 1) { if (left <= long[i] || i === long.length - 1) { const f = long[i] ? Math.min(1, left / long[i]) : 0; return [i, { lat: list[i].lat + (list[i + 1].lat - list[i].lat) * f, lng: list[i].lng + (list[i + 1].lng - list[i].lng) * f }]; } left -= long[i]; } return [0, list[0]]; };
  const [i, first] = at(x);
  const [j, last] = at(y);
  return [first, ...list.slice(i + 1, j + 1), last];
}
function trace(roads, found) {
  const legs = found.path.map(({ id, from, to }) => {
    const edge = roads.edges[id >> 1];
    const back = id & 1;
    const x = from ? (back ? edge.long - from.along : from.along) : 0;
    const y = to ? (back ? edge.long - to.along : to.along) : edge.long;
    return { name: edge.name, metres: Math.max(0, y - x), points: cut(edge, back, x, y), isSteps: Boolean(edge.flag & STEPS) };
  });
  return { legs, points: legs.flatMap((l) => l.points).filter((p, i, all) => !i || p.lat !== all[i - 1].lat || p.lng !== all[i - 1].lng), metres: Math.round(legs.reduce((n, l) => n + l.metres, 0)) };
}

/** Đường đi bộ hoặc ô tô giữa hai điểm, hoặc null khi không có đường nối. gaps: phần từ điểm thật ra tới đường, ở hai đầu. */
export function findRoute(roads, from, to, mode) {
  const starts = snap(roads, from, mode);
  const goals = snap(roads, to, mode);
  if (!starts.length || !goals.length) return null;
  const found = search(roads, starts, goals, mode, (s) => s.far * (mode === 'walking' ? 1.5 : 1));
  if (!found) return null;
  const route = trace(roads, found);
  const gaps = [found.start.far, found.goal.far].map(Math.round);
  const total = route.metres + gaps[0] + gaps[1];
  return { ...route, points: [from, ...route.points, to].map(({ lat, lng }) => ({ lat, lng })), gaps, total, minutes: mode === 'walking' ? Math.max(1, Math.round(total / WALK_PACE)) : null };
}

/** Đường xe buýt chạy qua lần lượt các trạm. Trạm nằm bên trái chiều đi (Macao đi bên trái). Đoạn nào không dò được thì nối thẳng và báo guessed. */
export function busLine(roads, stops) {
  const near = (s) => snap(roads, s, 'bus', { max: 70, count: 6 });
  const offRoad = (s, back) => s.far * 0.4 + ((back ? -s.side : s.side) < 0 ? 15 : 0);
  let at = near(stops[0]);
  let guessed = false;
  const points = [];
  for (let i = 1; i < stops.length; i += 1) {
    const goals = near(stops[i]);
    const straight = metres(stops[i - 1], stops[i]);
    const found = at.length && goals.length ? search(roads, at, goals, 'bus', offRoad) : null;
    const line = found && trace(roads, found);
    if (line && line.metres <= straight * 2.5 + 600) { points.push(...line.points); at = [found.goal]; } else { points.push(stops[i - 1], stops[i]); at = goals; guessed = true; }
  }
  return { points: points.map(({ lat, lng }) => ({ lat, lng })), guessed };
}

const heading = (a, b) => Math.atan2((b.lng - a.lng) * LNG, (b.lat - a.lat) * LAT) * 180 / Math.PI;
/** Hướng đi chung của `reach` mét đầu (hoặc cuối) một dải điểm: chỗ vát góc ngắn không làm sai hướng rẽ. */
function lean(points, atEnd, reach = 25) {
  const list = atEnd ? [...points].reverse() : points;
  let run = 0;
  let i = 1;
  for (; i < list.length - 1; i += 1) { run += metres(list[i - 1], list[i]); if (run >= reach) break; }
  return atEnd ? heading(list[i], list[0]) : heading(list[0], list[i]);
}
/** Lời chỉ đường theo tên đường: [{ name, metres, turn: '' | left | right | straight | back }]. Mẩu không tên ngắn (băng qua đường, góc phố) nhập vào chặng đang đi. */
export function stepsOf(route, { least = 60 } = {}) {
  const list = [];
  for (const leg of route.legs) {
    if (leg.metres < 0.5) continue;
    const last = list.at(-1);
    if (last && last.name === leg.name) { last.metres += leg.metres; last.points.push(...leg.points); } else list.push({ name: leg.name, metres: leg.metres, points: [...leg.points] });
  }
  for (let again = true; again;) { // mẩu ngắn: không tên, hoặc chỉ chạm qua một phố khác
    again = false;
    for (let i = 0; i < list.length; i += 1) {
      const s = list[i];
      if (list.length < 2 || s.metres >= (s.name ? 20 : least)) continue;
      const into = list[i - 1] ?? list[i + 1];
      into.metres += s.metres;
      into.points = i ? [...into.points, ...s.points] : [...s.points, ...into.points];
      list.splice(i, 1);
      const same = list.findIndex((x, k) => k && x.name === list[k - 1].name);
      if (same > 0) { list[same - 1].metres += list[same].metres; list[same - 1].points.push(...list[same].points); list.splice(same, 1); }
      again = true;
      break;
    }
  }
  return list.map((s, i) => {
    const bend = i ? ((lean(s.points, false) - lean(list[i - 1].points, true) + 540) % 360) - 180 : 0;
    const turn = !i ? '' : Math.abs(bend) < 35 ? 'straight' : Math.abs(bend) > 150 ? 'back' : bend > 0 ? 'right' : 'left';
    return { name: s.name, metres: Math.round(s.metres), turn };
  });
}
