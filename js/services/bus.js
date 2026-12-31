// Tuyến và trạm xe buýt Macao: tải assets/data/bus.json một lần khi mở trang, rồi tìm ngay trên máy.
// Đây là giờ THEO LỊCH. Không có vị trí xe hay phút chờ thật, nên không hàm nào ở đây được tính "còn mấy phút".
import { dataLang as lang } from '../core/i18n.js'; // dataLang: dữ liệu chưa có bản tiếng Indonesia, người đọc tiếng Indonesia xem bản tiếng Anh
import { fold } from '../core/format.js';
import { NAMES } from '../data/bus-names.js';
import { PERIODS, CHANGES, toTraditional } from '../data/bus-text.js';

const FILE = 'assets/data/bus.json';
export const OFFICIAL = 'https://www.dsat.gov.mo/bus/site/busstopwaiting.aspx?lang=tc';
export const DATASET = 'https://github.com/OneDirect-Macau/Macau-Public-Transport-Data';
const NAME = lang === 'en' ? 1 : 0;
const TERMINUS = { vi: ' (bến cuối)', en: ' (terminus)' }[lang] ?? '';
const pick3 = (list) => list[{ vi: 0, 'zh-CN': 1, en: 2 }[lang] ?? 0];

/** Từng phần của tên trạm, bỏ chữ "總站" và phần trong ngoặc để tra bảng tên. */
const partsOf = (zh) => zh.replace(/（.*?）/g, '').split('／').map((p) => p.replace(/總站$|\s*[-－]\s*\d+$/, '').trim());
const namesOf = (zh) => partsOf(zh).map((p) => NAMES[p]).filter(Boolean);
/** Số bến ("-1", "-2") và bến cuối ghi trên biển: giữ lại để phân biệt các trạm cùng tên. */
const suffix = (zh) => { const bare = zh.replace(/（.*?）/g, '').trim(); return /總站$/.test(bare) ? TERMINUS : bare.match(/[-－]\s*(\d+)$/)?.[1].replace(/^/, ' – ') ?? ''; };
const nameIn = (zh, col) => { const list = [...new Set(namesOf(zh).map((n) => n[col]))]; return list.length ? list.join(' · ') + suffix(zh) : ''; };
/** Tên đọc được bằng chữ Latinh, rỗng nếu chưa có trong bảng. Bản tiếng Trung chỉ cần chữ trên biển trạm. */
export const readable = (zh) => (lang === 'zh-CN' ? '' : nameIn(zh, NAME));
/** Tên Bồ hoặc Anh, để đối chiếu với biển trạm. */
export const signName = (zh) => namesOf(zh).map((n) => n[1]).join(' / ');

let ready = null;
export function parseBus(raw) {
  if (!Array.isArray(raw?.stops) || !Array.isArray(raw.routes) || !raw.routes.length || !/^\d{4}\.\d{2}\.\d{2}$/.test(raw.version)) throw new Error('Dữ liệu xe buýt không hợp lệ');
  // Bến xe lớn có nhiều chỗ đỗ (M1/1, M1/2...): gộp thành một trạm, mỗi tuyến ghi rõ mã chỗ đỗ của mình.
  const byId = new Map();
  const stops = raw.stops.map(([bay, name, lat, lng]) => {
    const id = bay.split('/')[0];
    const zh = name.replace(/（.*?）/g, '').trim();
    if (!byId.has(id)) byId.set(id, { id, zh, lat, lng, name: readable(zh), key: '', routes: [], bays: [] });
    const stop = byId.get(id);
    stop.bays.push(bay);
    stop.key += ` ${fold([bay, zh, ...namesOf(zh).flat()].join(' ')).replace(/[^\p{L}\p{N}]+/gu, ' ')}`;
    return { stop, bay };
  });
  const routes = raw.routes.map((r) => ({ ...r, dirs: r.dirs.map((d) => ({ ...d, stops: d.stops.map((i) => stops[i].stop), bays: d.stops.map((i) => stops[i].bay) })) }));
  routes.forEach((r) => r.dirs.forEach((d, dir) => d.stops.forEach((s, seq) => s.routes.push({ route: r, dir, seq, bay: d.bays[seq] }))));
  return { date: raw.version.replaceAll('.', '-'), stops: [...byId.values()], routes };
}
export function loadBus() {
  ready ??= fetch(FILE, { signal: AbortSignal.timeout(20000) }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }).then(parseBus)
    .catch((error) => { ready = null; throw error; });
  return ready;
}

/* Chữ Latinh phải khớp từ đầu một từ ("hac" không tìm ra "khách"); chữ Hán khớp ở đâu cũng được. */
const wordsOf = (q) => fold(toTraditional(q)).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => (/^[a-z0-9]/.test(w) ? ` ${w}` : w));
const hasAll = (stop, words) => words.every((w) => stop.key.includes(w));

/** Tìm tuyến theo số, tìm trạm và điểm đến theo chữ Hán, giản thể, chữ Latinh hoặc mã trạm. */
export function findBus({ stops, routes }, q) {
  const words = wordsOf(q);
  if (!words.length) return { routes: [], stops: [] };
  const number = words.join('').replaceAll(' ', '');
  return {
    routes: routes.filter((r) => fold(r.id).startsWith(number)),
    // Chữ số đứng một mình là số tuyến, không phải mã trạm.
    stops: /^\d{1,3}[a-z]{0,2}$/.test(number) ? [] : stops.filter((s) => hasAll(s, words)).sort((a, b) => b.routes.length - a.routes.length),
  };
}

const RAD = Math.PI / 180;
/** Khoảng cách đường chim bay, mét. */
export function metres(a, b) {
  const h = Math.sin((b.lat - a.lat) * RAD / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin((b.lng - a.lng) * RAD / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}
export const nearest = ({ stops }, here, count = 10) => stops.map((stop) => ({ stop, far: metres(here, stop) })).sort((a, b) => a.far - b.far).slice(0, count);

/** Các tuyến đi qua một trạm; `to` lọc những tuyến sau trạm này còn đi tới nơi cần đến. */
export function routesAt(stop, to = '') {
  const words = wordsOf(to);
  const seen = new Set();
  return stop.routes.map((r) => {
    const rest = r.route.dirs[r.dir].stops.slice(r.seq + 1);
    const hit = words.length ? rest.findIndex((s) => hasAll(s, words)) : -1;
    return { ...r, rest: rest.length, target: hit >= 0 ? rest[hit] : null, count: hit + 1 };
  }).filter((r) => { const key = `${r.route.id}/${r.dir}`; if (!r.rest || (words.length && !r.target) || seen.has(key)) return false; seen.add(key); return true; });
}

/* Chuyến sau nửa đêm thuộc về đêm hôm trước, nên xếp sau 23:59. */
const late = (time) => { const [h, m] = time.split(':').map(Number); return (h < 4 ? h + 24 : h) * 60 + m; };
/** Bảng giờ theo từng kỳ. Nguồn không ghi dòng nào của chiều nào, nên tuyến hai chiều dùng chung một bảng. */
export function timetable(route) {
  const groups = new Map();
  route.times.forEach(([period, start, end, min, max]) => { if (!groups.has(period)) groups.set(period, []); if (start) groups.get(period).push({ start, end, min, max }); });
  return [...groups].map(([period, rows]) => {
    const night = rows.length > 0 && rows.every((r) => late(r.start) >= 23 * 60);
    rows.sort((a, b) => late(a.start) - late(b.start) || late(a.end) - late(b.end));
    return { period: PERIODS[period] ? pick3(PERIODS[period]) : period, rows, night, first: rows[0]?.start ?? null, last: rows.reduce((x, r) => (x === null || late(r.end) > late(x) ? r.end : x), null) };
  });
}

/* Khoảng giờ chạy của tuyến, gộp mọi kỳ, tính bằng phút. Chuyến qua nửa đêm có giờ cuối lớn hơn 24 giờ. */
const spans = (route) => route.times.filter(([, start, end]) => start && end).map(([, start, end]) => { const a = late(start); const b = late(end); return [a, b < a ? b + 1440 : b]; });
/** Tuyến có chạy vào giờ này ('HH:MM', giờ Macao) ở ít nhất một kỳ không. Nguồn không ghi giờ thì coi như có. */
export function runsAt(route, clock) {
  const list = spans(route);
  const now = late(clock);
  return !list.length || list.some(([a, b]) => [now, now + 1440].some((m) => m >= a && m <= b));
}
/* Hai tuyến có cùng chạy ít nhất một giờ không: tuyến đêm không nối được với tuyến ngày. */
function meet(one, two) {
  const a = spans(one);
  const b = spans(two);
  return !a.length || !b.length || a.some(([x, y]) => b.some(([p, q]) => [-1440, 0, 1440].some((day) => Math.min(y, q + day) - Math.max(x, p + day) >= 60)));
}
/** Thay đổi đang có hiệu lực cho một tuyến (today: YYYY-MM-DD ở Macao). */
export const changesFor = (id, today) => CHANGES.filter((c) => c.routes.includes(id) && (!c.until || today <= c.until)).map((c) => ({ ...c, text: pick3(c.text) }));
/** Tiêu đề thông báo có nhắc đúng số tuyến này không; bỏ qua số chỉ ngày, giờ, số lượng. */
export const mentions = (title, id) => new RegExp(`(^|[^0-9A-Za-z])${id}(?![0-9A-Za-z]|\\s*(月|日|時|年|條|至|分|個|處|名|萬|期))`).test(title);

export const WALK = 550; // đi bộ tối đa tới trạm, mét đường chim bay
const NEAR = 40; // trong tầm đi bộ có thể có hơn chục trạm (khu Horta e Costa)
/* Tuyến đang chạy trước, rồi mới tới ít phải đi bộ và ít trạm. idle: có chặng ngoài giờ chạy. */
const byHours = (trips, clock) => trips.map((x) => ({ ...x, idle: Boolean(clock) && ![x.route, x.next?.route].filter(Boolean).every((one) => runsAt(one, clock)) })).sort((a, b) => a.idle - b.idle || a.cost - b.cost);
/** Tuyến đi thẳng, không chuyển xe: từ các trạm quanh điểm đi tới các trạm quanh điểm đến, đúng chiều, theo thứ tự trạm. clock ('HH:MM'): tuyến đang chạy lúc đó xếp trước. walk: đi bộ tối đa quanh nơi đi, quanh nơi đến (mét). */
export function directRoutes(bus, from, to, count = 5, clock = '', walk = [WALK, WALK]) {
  const around = (p, most) => nearest(bus, p, NEAR).filter((x) => x.far <= most);
  const goals = new Map(around(to, walk[1]).map((x) => [x.stop, x.far]));
  const best = new Map();
  around(from, walk[0]).forEach(({ stop, far }) => stop.routes.forEach(({ route, dir, seq, bay }) => {
    route.dirs[dir].stops.forEach((s, i) => {
      if (i <= seq || !goals.has(s)) return;
      const trip = { route, dir, bay, seq, on: stop, off: s, walkOn: far, walkOff: goals.get(s), stops: i - seq };
      trip.cost = trip.walkOn + trip.walkOff + trip.stops * 90; // đi bộ là phần mệt nhất; mỗi trạm ngồi xe tính như 90 m đi bộ
      if (!(best.get(route.id)?.cost <= trip.cost)) best.set(route.id, trip);
    });
  }));
  return byHours([...best.values()], clock).slice(0, count);
}
const CHANGE = 150; // đi bộ tối đa giữa hai trạm khi đổi xe, mét
/** Đi hai tuyến, đổi xe một lần: dùng khi không có tuyến đi thẳng. Mỗi cặp tuyến chỉ giữ cách ít phải đi bộ và ít trạm nhất. */
export function transferRoutes(bus, from, to, count = 3, clock = '', walk = [WALK, WALK]) {
  const around = (p, most) => nearest(bus, p, NEAR).filter((x) => x.far <= most);
  // Chặng hai: từ mỗi trạm, những tuyến còn đi tới trạm gần nơi đến.
  const onward = new Map();
  around(to, walk[1]).forEach(({ stop: off, far }) => off.routes.forEach(({ route, dir, seq }) => {
    route.dirs[dir].stops.slice(0, seq).forEach((s, i) => {
      if (!onward.has(s)) onward.set(s, new Map());
      const cost = (seq - i) * 90 + far;
      if (!(onward.get(s).get(route.id)?.cost <= cost)) onward.get(s).set(route.id, { route, dir, seq: i, on: s, off, stops: seq - i, walkOff: far, cost });
    });
  }));
  const near = new Map(); // trạm đổi xe: chính nó, hoặc trạm bên kia đường
  const changes = (s) => { if (!near.has(s)) near.set(s, [...onward.keys()].map((x) => [x, metres(s, x)]).filter(([, m]) => m <= CHANGE)); return near.get(s); };
  const known = new Map();
  const meets = (a, b) => { const key = `${a.id}>${b.id}`; if (!known.has(key)) known.set(key, meet(a, b)); return known.get(key); };
  const best = new Map();
  around(from, walk[0]).forEach(({ stop, far }) => stop.routes.forEach(({ route, dir, seq, bay }) => route.dirs[dir].stops.forEach((s, i) => {
    if (i <= seq) return;
    changes(s).forEach(([x, m]) => onward.get(x).forEach((next) => {
      if (next.route === route || !meets(route, next.route)) return;
      const cost = far + (i - seq) * 90 + 600 + m * 2 + next.cost;
      const key = `${route.id}>${next.route.id}`;
      if (!(best.get(key)?.cost <= cost)) best.set(key, { route, dir, bay, seq, on: stop, off: s, stops: i - seq, walkOn: far, walkChange: m, next, walkOff: next.walkOff, cost });
    }));
  })));
  const list = byHours([...best.values()], clock);
  return list.filter((x, i) => list.findIndex((y) => y.route === x.route) === i).slice(0, count); // tuyến đầu khác nhau, để có lựa chọn thật
}
/** Cách Macao quá xa thì không coi là đang ở Macao. */
/** Tâm của ô khoảng 250 m chứa điểm này. Trùng cách làm tròn ở máy chủ (near_put, guard_spot). */
export const blur = ({ lat, lng }) => ({ lat: Math.round(lat / 0.0023) * 0.0023, lng: Math.round(lng / 0.0025) * 0.0025 });
export const inMacao = ({ lat, lng }) => Number.isFinite(lat) && Number.isFinite(lng) && lat > 22.105 && lat < 22.222 && lng > 113.525 && lng < 113.605;
