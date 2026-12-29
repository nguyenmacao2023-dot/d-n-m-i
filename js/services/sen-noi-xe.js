// Sen tìm một loại nơi chốn (quán phở, chùa, rạp phim…) và đường đi xe buýt, từ dữ liệu có sẵn trong ứng dụng.
import { t } from '../core/i18n.js';
import { fold, clockIn } from '../core/format.js';
import { areaName } from '../core/config.js';
import { ZONES } from '../data/khu-vuc.js';
import { getOffice, officesNamed } from '../data/gov-places.js';
import { PLACES } from '../data/places.js';
import { loadBus, directRoutes, transferRoutes, timetable, runsAt, nearest, routesAt, readable, signName, metres } from './bus.js';
import { kindName } from './vn-map.js';
import { knownPlaces, findSpot } from './sen-cho-nao.js';

/* Loại người ta hỏi (wantedPlace trong core/sen-nhanh.js) → các loại nơi trên bản đồ, loại hợp nhất đứng trước; `name`: nhận thêm theo tên; `guide`: loại của nơi có bài giới thiệu trong ứng dụng (đứng trước hết). */
const KINDS = {
  grocer: { kinds: ['cho-viet', 'cua-hang', 'rau-thit'] }, viet: { kinds: ['quan-an', 'vietnamese'] }, cafe: { kinds: ['cafe'] },
  temple: { kinds: ['temple'], guide: 'worship', name: /\b(chua|mieu|den) / }, church: { kinds: ['church'], guide: 'worship', name: /\bnha tho\b/ }, museum: { kinds: ['museum'], guide: 'museum', name: /\bbao tang\b/ }, library: { kinds: ['library'], name: /\bthu vien\b/ },
  market: { kinds: ['cho-viet', 'market', 'mall'] }, mall: { kinds: ['mall'] }, hospital: { kinds: ['y-te'] }, park: { kinds: ['cong-vien', 'park'], name: /^(cong vien|vuon)\b/ },
  cinema: { kinds: [], name: /\b(cinemas?|cinematheque|cineteatro|rap)\b/ }, view: { kinds: ['viewpoint'], guide: 'photo' }, sunset: { kinds: [], name: /\btuong .*quan am\b|\b(miradouro|observatory|seawall|waterfront)\b/ }, family: { kinds: ['family', 'cong-vien'], guide: 'fun' },
  fun: { kinds: ['tham-quan'], guide: 'photo' }, hotel: { kinds: ['hotel', 'resort'] }, casino: { kinds: ['resort'] }, bar: { kinds: ['bar', 'lounge', 'club'] }, lrt: { kinds: ['lrt'] },
  beauty: { kinds: ['lam-dep'] }, sewing: { kinds: ['sua-do'] }, repair: { kinds: ['sua-chua'] }, ship: { kinds: ['gui-do'] }, sim: { kinds: ['sim'] }, remit: { kinds: ['chuyen-tien'] },
};
/** Các nơi thuộc loại đó; có `from` thì xếp gần trước. */
export function placesOf(id, { from = null, area = '' } = {}) {
  const { kinds, name, guide } = KINDS[id];
  const rank = (p) => {
    const named = !name || name.test(`${fold(p.name)} `);
    if (guide && named && p.source === 'tour' && PLACES.find((x) => x.id === p.id)?.types?.includes(guide)) return 0;
    const i = kinds.indexOf(p.kind);
    return i >= 0 ? i + 1 : name && named ? kinds.length + 1 : -1;
  };
  const found = knownPlaces().filter((p) => !['dong', 'demo'].includes(p.status) && (!area || p.area === area)).map((p) => ({ p, rank: rank(p), far: from && p.lat ? metres(from, p) : Infinity })).filter((x) => x.rank >= 0);
  return found.sort((a, b) => (from ? a.far - b.far : 0) || a.rank - b.rank).slice(0, 12).map(({ p, far }) => ({ href: p.href, title: p.name, type: kindName(p), area: p.area && areaName(p.area), far: Number.isFinite(far) ? far : null }));
}

/* Tên quá chung để dò trên bản đồ, nhưng hỏi đường đi thì ai cũng hiểu là đâu. */
const HUBS = { taipa: 'tt-taipa', 'dao taipa': 'tt-taipa', cotai: 'cotai', coloane: 'lo-hoan', 'san bay': 'san-bay', 'ben pha': 'ben-pha-ngoai-cang', 'cua khau': 'cua-khau-quan-ap', 'cho do': null, pha: 'ben-pha-ngoai-cang', 'pha ngoai cang': 'ben-pha-ngoai-cang', 'pha taipa': 'ben-pha-taipa', 'pha noi cang': 'ben-pha-noi-cang', 'san bay macau': 'san-bay', 'san bay macao': 'san-bay', 'cau hzmb': 'cua-khau-hzmb', hzmb: 'cua-khau-hzmb', 'cau hong kong': 'cua-khau-hzmb', 'cua khau hong kong': 'cua-khau-hzmb', 'cau hong kong chu hai macao': 'cua-khau-hzmb', 'cong bac': 'cua-khau-quan-ap', 'hoanh cam': 'cua-khau-hoanh-cam', hengqin: 'cua-khau-hoanh-cam', 'thanh mau': 'cua-khau-thanh-mau' };
/** Chỗ để tính đường: { name, lat, lng }, hoặc null khi không chắc là đâu. `whole`: tên người ta nói phải là trọn tên chỗ đó, không nhận một phần. */
export async function rideEnd(name, { whole: full = false } = {}) {
  if (/^(hong kong|hk|zhuhai|chu hai|chau hai|tham quyen|shenzhen|quang chau|trung quoc)$/.test(fold(name).trim())) return null; // không ở Macao: tên trạm "cầu Hồng Kông – Chu Hải" không phải nơi người ta muốn tới
  const id = HUBS[fold(name).trim()];
  if (id) {
    const office = getOffice(id);
    const zone = !office && ZONES.find((z) => z.id === id);
    return office ? { name: office.name, lat: office.lat, lng: office.lng } : { name: zone.vi, lat: zone.at[0], lng: zone.at[1], zone: true };
  }
  const said = await findSpot(name).catch(() => null);
  const whole = said && said.to - said.from === flat(name).split(' ').length;
  // Tâm "Khu Sân Bay" nằm giữa đường băng: tính từ nhà ga.
  const gate = said?.spot.kind === 'zone' && getOffice(said.spot.id === 'quan-ap' ? 'cua-khau-quan-ap' : said.spot.id);
  if (whole && said.sure && gate?.lat) return { name: gate.name, lat: gate.lat, lng: gate.lng };
  if (whole && said.sure && said.spot.lat) return said.spot;
  // "Trạm y tế Hắc Sa Hoàn" là một cơ quan, đừng hiểu thành cả khu Hắc Sao Bản.
  const sign = whole ? null : await stopNamed(name, true);
  if (sign) return sign;
  const offices = whole ? [] : officesNamed(fold(name)).filter((o) => o.lat);
  if (offices.length === 1) return { name: offices[0].name, lat: offices[0].lat, lng: offices[0].lng, href: offices[0].href };
  // "Chợ Patane" là tên trạm, đừng hiểu thành cả khu Patane.
  return await stopNamed(name, said?.sure || full) ?? (said?.spot.lat && !said.rival && (!full || whole) ? said.spot : null);
}
const stopName = (stop) => readable(stop.zh) || signName(stop.zh) || stop.zh;
const flat = (text) => fold(text).replace(/\(.*?\)/g, ' ').split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(' ');
/** Trạm xe gọi theo tên trên biển: "Ponte 16", "Công ty Điện lực CEM". Không có trạm nào tên vậy thì null. `only`: phải đúng cả tên. */
async function stopNamed(name, only = false) {
  const { stops } = await loadBus();
  const wanted = flat(name.replace(/^trạm (?=trạm )/i, ''));
  if (wanted.length < 4) return null;
  const partsOf = (stop) => [...stopName(stop).split(' · '), ...signName(stop.zh).split(' / '), stop.zh].map((part) => part.replace(/ \(bến cuối\)$| – \d+$/, '')).filter(Boolean);
  let near = null;
  for (const stop of stops) for (const part of partsOf(stop)) {
    const own = flat(part);
    if (own === wanted || flat(part.replace(/[()]/g, ' ')) === wanted) return { name: part, lat: stop.lat, lng: stop.lng };
    if (!only && !near && wanted.includes(' ') && ` ${own} `.includes(` ${wanted} `)) near = { name: part, lat: stop.lat, lng: stop.lng };
  }
  return near;
}
const routeHref = (route) => `#/xe-buyt/tuyen/${encodeURIComponent(route.id)}`;
const bare = (stop) => stopName(stop).split(' · ')[0];
/** Đi từ đâu tới đâu: đi thẳng trước, không có thì đổi xe một lần. Trả { items } hoặc null. */
export async function rides(from, to) {
  const bus = await loadBus();
  const clock = clockIn('Asia/Macau', new Date());
  const straight = directRoutes(bus, from, to, 5, clock);
  const trips = straight.length ? straight : transferRoutes(bus, from, to, 3, clock);
  return trips.map((x) => ({ href: routeHref(x.route), title: x.next ? t('sen.data.rideTwo', { a: x.route.id, b: x.next.route.id }) : t('sen.data.rideOne', { n: x.route.id }),
    sub: [t('sen.data.rideOn', { stop: bare(x.on) }), x.next && t('sen.data.rideChange', { stop: bare(x.next.on) }), t('sen.data.rideOff', { stop: bare(x.next ? x.next.off : x.off), n: x.stops + (x.next?.stops ?? 0) }), x.idle && t('sen.data.rideIdle')].filter(Boolean).join(', ') }));
}
/** Các tuyến dừng gần một chỗ (đi bộ tới 400 m), tuyến đang chạy trước. */
export async function routesNear(to) {
  const bus = await loadBus();
  const clock = clockIn('Asia/Macau', new Date());
  const found = new Map();
  for (const { stop, far } of nearest(bus, to, 12)) if (far <= 400) for (const { route } of routesAt(stop)) if (!found.has(route.id)) found.set(route.id, route);
  return [...found.values()].sort((a, b) => runsAt(b, clock) - runsAt(a, clock)).slice(0, 10).map((r) => r.id);
}
/** Tuyến này có trạm nào cách một chỗ không quá 400 m (như routesNear). Trả { route, stop, far }; không có trạm gần thì stop rỗng; không có tuyến đó thì null. */
export async function passes(number, to) {
  const { routes } = await loadBus();
  const route = routes.find((r) => fold(r.id) === number);
  if (!route) return null;
  const [{ stop, far }] = nearest({ stops: route.dirs.flatMap((d) => d.stops) }, to, 1);
  return { route, stop: far <= 400 ? bare(stop) : '', far };
}
/** Tên bến đầu, bến cuối: tên Việt trước, chưa có thì tên trên biển. */
export const endName = (zh) => (readable(zh) || signName(zh) || zh).replace(/ \(bến cuối\)$/, '');
/** Các tuyến chạy đêm (số bắt đầu bằng N): ["N1A: … – …, 00:00 – 06:00"]. */
export async function nightRoutes() {
  const { routes } = await loadBus();
  return routes.filter((r) => /^N\d/.test(r.id)).map((r) => { const x = timetable(r).find((y) => y.first); return `${r.id}: ${r.loop ? t('sen.data.nightLoop', { from: endName(r.dirs[0].from) }) : `${endName(r.dirs[0].from)} – ${endName(r.dirs[0].to)}`}${x ? `, ${x.first} – ${x.last}` : ''}`; });
}
/** Giờ chuyến đầu, chuyến cuối theo lịch: ["Mỗi ngày: 06:00 – 23:45"]. */
export async function busHours(number) {
  const { routes } = await loadBus();
  const route = routes.find((r) => fold(r.id) === number);
  return route && { route, lines: timetable(route).filter((x) => x.first).map((x) => t('sen.data.hoursLine', { period: x.period, first: x.first, last: x.last })) };
}
