// Tuyến và trạm xe buýt Macao: tải assets/data/bus.json một lần khi mở trang, rồi tìm ngay trên máy.
// Đây là giờ THEO LỊCH. Không có vị trí xe hay phút chờ thật, nên không hàm nào ở đây được tính "còn mấy phút".
import { lang } from '../core/i18n.js';
import { fold } from '../core/format.js';
import { NAMES, PERIODS, CHANGES, toTraditional } from '../data/bus-text.js';

const FILE = 'assets/data/bus.json';
export const OFFICIAL = 'https://www.dsat.gov.mo/bus/site/busstopwaiting.aspx?lang=tc';
export const DATASET = 'https://github.com/OneDirect-Macau/Macau-Public-Transport-Data';
const NAME = lang === 'en' ? 1 : 0;
const pick3 = (list) => list[{ vi: 0, 'zh-CN': 1, en: 2 }[lang] ?? 0];

/** Từng phần của tên trạm, bỏ chữ "總站" và phần trong ngoặc để tra bảng tên. */
const partsOf = (zh) => zh.replace(/（.*?）/g, '').split('／').map((p) => p.replace(/總站$|\s*[-－]\s*\d+$/, '').trim());
const namesOf = (zh) => partsOf(zh).map((p) => NAMES[p]).filter(Boolean);
/** Tên đọc được bằng chữ Latinh, rỗng nếu chưa có trong bảng. Bản tiếng Trung chỉ cần chữ trên biển trạm. */
export const readable = (zh) => (lang === 'zh-CN' ? '' : [...new Set(namesOf(zh).map((n) => n[NAME]))].join(' · '));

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
const wordsOf = (q) => fold(toTraditional(q)).split(/[\s,]+/).filter(Boolean).map((w) => (/^[a-z0-9]/.test(w) ? ` ${w}` : w));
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

/** Thay đổi đang có hiệu lực cho một tuyến (today: YYYY-MM-DD ở Macao). */
export const changesFor = (id, today) => CHANGES.filter((c) => c.routes.includes(id) && (!c.until || today <= c.until)).map((c) => ({ ...c, text: pick3(c.text) }));
/** Tiêu đề thông báo có nhắc đúng số tuyến này không; bỏ qua số chỉ ngày, giờ, số lượng. */
export const mentions = (title, id) => new RegExp(`(^|[^0-9A-Za-z])${id}(?![0-9A-Za-z]|\\s*(月|日|時|年|條|至|分|個|處|名|萬|期))`).test(title);
