// Dữ liệu của Bản đồ Macao (#/ban-do). CHỈ ĐỌC, mỗi nơi chỉ có một bản ghi ở nguồn của nó và có thể thuộc nhiều nhóm:
// danh mục địa điểm từ js/services/noi.js (đã tải trước bằng loadDirectory), nơi về đêm từ js/data/night-places.js,
// cửa hàng qua listStores, nơi cộng đồng đề xuất qua places.js, cơ quan từ js/data/gov-places.js, điểm tham quan từ js/data/places.js.
// Tin trọ và tin việc làm chỉ có SỐ TIN THEO KHU VỰC (areaAds), không bao giờ thành địa điểm và không đọc tọa độ. Xem docs/BAN-DO.md.
import { fold } from '../core/format.js';
import { t, term, dataLang as lang } from '../core/i18n.js'; // dataLang: dữ liệu chưa có bản tiếng Indonesia, người đọc tiếng Indonesia xem bản tiếng Anh
import { AREAS, areaName, isDemo, canTryDemo, hasFeature } from '../core/config.js';
import { OFFICES, officeWords } from '../data/gov-places.js';
import { PLACES } from '../data/places.js';
import { TYPES as TOUR_TYPES } from '../data/place-more.js';
import { DEMO_PLACES } from '../data/map-demo.js';
import { ZONES } from '../data/khu-vuc.js';
import { NIGHT } from '../data/night-places.js';
import { SAUNAS } from '../data/saunas.js';
import { metres, inMacao } from './bus.js';
import { directory, toMap } from './noi.js';
import { synonymAreaFor, expandPhrase } from '../data/tu-dong-nghia.js';

export const hasSauna = hasFeature('sauna');
/** Các nhóm bật/tắt, theo thứ tự hiện. Mã nằm trong ?lop= trên địa chỉ. Một nơi thuộc nhiều nhóm thì ghim lấy màu của nhóm đang bật đứng trước. */
export const GROUPS = [['viet', 'users'], ['du-lich', 'camera'], ['an-uong', 'utensils'], ['mua-sam', 'shopping-bag'], ['luu-tru', 'bed-double'], ['giai-tri', 'sparkles'], ...(hasSauna ? [['sauna', 'droplet']] : []), ['di-chuyen', 'bus'], ['co-quan', 'landmark'], ['cua-hang', 'store'], ['dich-vu', 'settings'], ['nha-tro', 'house'], ['viec-lam', 'briefcase-business']];
export const GROUP_IDS = GROUPS.map(([id]) => id);
export const DEFAULT_GROUPS = ['viet', 'du-lich', 'an-uong', 'mua-sam', 'luu-tru', 'giai-tri', 'co-quan', 'cua-hang', 'nha-tro'];
/** Nhóm tin đăng → danh mục. */
export const AD_GROUPS = { 'nha-tro': 'tim-tro', 'viec-lam': 'viec-lam' };
const KIND_ICON = { sauna: 'droplet', 'nha-lam': 'gift', 'banh-co': 'gift', 've-bay': 'plane', 've-xe': 'bus', sim: 'phone', 'giay-to': 'file-text', 'chuyen-tien': 'arrow-left-right', 'sua-do': 'settings', 'cho-do': 'package', 'trong-tre': 'users', 'day-hoc': 'file-text', khac: 'sparkles', 'cong-vien': 'compass', 'the-thao': 'sparkles', 'tam-linh': 'landmark', 'quan-an': 'utensils', 'cho-viet': 'shopping-bag', 'cua-hang': 'store', 'dich-vu': 'settings', 'cong-dong': 'users', 'rau-thit': 'shopping-bag', 'do-san': 'utensils', 'lam-dep': 'sparkles', 'sua-chua': 'settings', 'gui-do': 'package', 'tham-quan': 'camera', 'co-quan': 'landmark', 'y-te': 'heart-pulse', 'di-lai': 'bus', 'nha-tro': 'house', 'viec-lam': 'briefcase-business', an: 'utensils', vui: 'sparkles', bar: 'martini', club: 'music', 'du-lich': 'camera', 'gia-dinh': 'users', 'su-kien': 'ticket',
  resort: 'bed-double', hotel: 'bed-double', mall: 'shopping-bag', street: 'store', market: 'shopping-bag', restaurant: 'utensils', localfood: 'utensils', vietnamese: 'utensils', cafe: 'smile', dessert: 'gift', lounge: 'martini', venue: 'ticket', family: 'users', show: 'ticket', attraction: 'sparkles',
  heritage: 'landmark', museum: 'landmark', gallery: 'camera', church: 'landmark', temple: 'landmark', square: 'users', park: 'compass', viewpoint: 'camera', trail: 'footprints', library: 'file-text', lrt: 'bus', busstation: 'bus', airport: 'plane', border: 'id-card', bridge: 'arrow-left-right' };
export const kindIcon = (kind) => KIND_ICON[kind] ?? 'map-pin';
/** Người dùng thật không bao giờ thấy địa điểm mẫu. */
export const showDemo = isDemo || canTryDemo;

/* Trang cửa hàng theo nghề (merchant_pages.sql): mỗi nghề vào đúng nút lọc; đã xác minh tận nơi thì lên bản đồ người Việt. */
const shops = hasFeature('quanHang');
const STORE_KIND = { 'Nhà hàng Việt Nam': 'quan-an', 'Quán ăn': 'quan-an', 'Quán cà phê': 'quan-an', 'Dịch vụ tại nhà': 'dich-vu', 'Làm đẹp': 'dich-vu',
  ...(shops && { 'Làm đẹp': 'lam-dep', 'Nhà trọ': 'nha-tro', 'May vá': 'sua-do', 'Sửa chữa': 'sua-chua' }) };
/* Nhóm chủ đề của từng loại. "Địa điểm cộng đồng" chỉ nằm ở Cộng đồng Việt. */
const TOPIC = { 'nha-tro': 'nha-tro', 'quan-an': 'cua-hang', 'cho-viet': 'cua-hang', 'cua-hang': 'cua-hang', 'dich-vu': 'dich-vu', 'rau-thit': 'cua-hang', 'do-san': 'cua-hang', 'lam-dep': 'dich-vu', 'sua-chua': 'dich-vu', 'gui-do': 'dich-vu', 'nha-lam': 'cua-hang', 'banh-co': 'cua-hang', 've-bay': 'dich-vu', 've-xe': 'dich-vu', sim: 'dich-vu', 'giay-to': 'dich-vu', 'chuyen-tien': 'dich-vu', 'sua-do': 'dich-vu', 'cho-do': 'dich-vu', 'trong-tre': 'dich-vu', 'day-hoc': 'dich-vu', khac: 'dich-vu', 'cong-vien': 'du-lich', 'the-thao': 'giai-tri', 'tam-linh': 'du-lich', 'tham-quan': 'du-lich', 'co-quan': 'co-quan', 'y-te': 'co-quan', 'di-lai': 'di-chuyen' };
const groupsOf = (kind, isViet) => [...(isViet ? ['viet'] : []), ...(TOPIC[kind] ? [TOPIC[kind]] : [])];
/** Cửa hàng được lên bản đồ: quản trị viên đã xác minh và không bị ẩn. */
// "Dịch vụ tại nhà" tới nhà khách nên không có địa điểm để ghim; chủ tích "chỉ hiện theo khu" thì mới lên, và chỉ theo khu.
export const isMappable = (s) => Boolean(s.isVerified) && !s.isHidden && (s.storeType !== 'Dịch vụ tại nhà' || (shops && Boolean(s.areaOnly)));
/* Làm tại nhà thì bản đồ chỉ đặt theo khu: quanh điểm giữa khu, lệch theo mã để không chồng lên nhau. Không phải vị trí thật. */
const worksAtHome = (s) => shops && Boolean(s.areaOnly); // cùng một dấu với trang quán, để hai nơi không nói khác nhau
const spread = (text) => [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) / 997 - 0.5;
const nearCentre = (s) => (CENTRE[s.area] ? { lat: CENTRE[s.area][0] + spread(s.id) * 0.004, lng: CENTRE[s.area][1] + spread(`${s.id}~`) * 0.004 } : { lat: null, lng: null });
/** Đã rõ là phục vụ cộng đồng Việt. Hiện chỉ có một tiêu chí ghi sẵn trong dữ liệu; loại khác là "chờ xác định": vẫn hiện ở nhóm chủ đề, không đoán theo tên quán hay quốc tịch chủ. */
const servesVietnamese = (s) => s.storeType === 'Nhà hàng Việt Nam';
const point = (lat, lng) => { const p = { lat: Number(lat), lng: Number(lng) }; return lat != null && lng != null && inMacao(p) ? p : { lat: null, lng: null }; };

/* Trạng thái không bao giờ gộp chung: 'owner' chủ đã được quản trị viên xác minh, 'checked' ban biên tập đã đối chiếu nguồn chính thức,
   'community' thành viên đề xuất và quản trị viên cho hiện nhưng chưa kiểm tra, 'demo' địa điểm mẫu. */
export const fromStore = (s) => { const kind = STORE_KIND[s.storeType] ?? 'cua-hang'; const isHome = worksAtHome(s); return { id: s.id, source: 'store', kind, groups: groupsOf(kind, shops || servesVietnamese(s)), name: s.name, type: term(s.storeType), about: s.description, area: s.area, address: isHome ? '' : s.address, ...(isHome ? nearCentre(s) : point(s.latitude, s.longitude)), isHome, boost: shops && Boolean(s.boostUntil), today: shops ? s.today ?? '' : '', prices: shops ? s.prices ?? [] : [],
  photo: s.cover || s.logo, openingHours: s.openingHours, isOpen: s.isOpen, status: isDemo ? 'demo' : 'owner', href: `#/ban-do/${s.id}`, ownerId: s.ownerId }; };
const OFFICE_KIND = { hospital: 'y-te', clinic: 'y-te', transport: 'di-lai', park: 'tham-quan' };
/* Nơi người lao động Việt hay phải tới: cũng thuộc nhóm Cộng đồng Việt. Danh sách đầy đủ vẫn ở trang Cơ quan & Dịch vụ công. */
const USEFUL = ['papers', 'work', 'hospital'];
const isUseful = (p) => p.types.some((x) => USEFUL.includes(x));
const fromOffice = (p) => { const kind = OFFICE_KIND[p.types[0]] ?? 'co-quan'; return { id: p.id, source: 'office', kind, groups: groupsOf(kind, isUseful(p)), name: p.name, type: t(`gov.type.${p.types[0]}`), about: '', area: p.area, address: p.addr?.[0] ?? '', zh: p.zh, also: officeWords(p), ...point(p.lat, p.lng), photo: p.photo?.small ?? null, openingHours: null, isOpen: null, status: 'checked', href: p.href }; };
const fromTour = (p) => ({ id: p.id, source: 'tour', kind: 'tham-quan', groups: groupsOf('tham-quan'), name: p.name, type: p.types?.length ? t(`place.type.${TOUR_TYPES.find((x) => p.types.includes(x)) ?? p.types[0]}`) : '', about: '', area: p.area, address: p.address?.[0] ?? '', zh: p.names.zh, also: Object.values(p.names).join(' '), ...point(p.lat, p.lng), photo: p.photo?.small ?? null, openingHours: null, isOpen: null, status: 'checked', href: `#/dia-diem/${p.id}` });
/* Nơi đã có ở "Macao về đêm": vẫn một bản ghi, bản đồ chung chỉ dẫn tới trang của nó. */
const NIGHT_GROUP = { cafe: 'an-uong', restaurant: 'an-uong' };
const fromNight = (v) => ({ id: v.id, source: 'night', kind: v.kind, groups: [NIGHT_GROUP[v.kind] ?? 'giai-tri'], name: lang === 'zh-CN' && v.zh ? v.zh : v.name, type: t(`nv.cat.${v.cats[0]}`), about: '', area: v.area, address: v.address.find(Boolean) ?? '', zh: v.zh, also: v.name, ...point(v.lat, v.lng), near: v.near, photo: null, openingHours: null, isOpen: null, status: 'ref', href: `#/macao-ve-dem/${v.id}` });
/** Tên loại. Nơi trong danh mục và nơi về đêm có tên loại riêng ở `type`, không dùng bảng vm.kind. */
export const kindName = (p) => (['dir', 'night'].includes(p.source) || (p.kind === 'khac' && p.type) ? p.type : t(`vm.kind.${p.kind}`));
/* Sauna: chỉ hiện khi người xem tự chọn, không nằm trong "Tất cả" của người Việt và không nằm trong nhóm mặc định. */
const fromSauna = (s) => { const l = lang === 'zh-CN' ? 'zh' : lang === 'en' ? 'en' : 'vi'; return { id: s.id, source: 'sauna', kind: 'sauna', groups: ['sauna'], name: s.name[l], type: '', about: '', area: s.area, address: s.address[l], sign: s.sign, zh: s.name.zh, also: `sauna spa xông hơi 桑拿 水療 ${s.sign} ${Object.values(s.name).join(' ')}`, lat: s.lat, lng: s.lng, near: true, photo: null, openingHours: null, isOpen: null, status: 'chua', isLabelled: true, href: `#/ban-do/${s.id}` }; };
export const saunaPlaces = () => SAUNAS.map(fromSauna);
const fromDemo = (p) => ({ source: 'demo', type: '', groups: groupsOf(p.kind, true), photo: null, openingHours: null, isOpen: null, status: 'demo', href: `#/ban-do/${p.id}`, ...p });

const offices = () => OFFICES.filter((p) => !p.reused && p.lat);
export const usefulOffices = () => offices().filter(isUseful).map(fromOffice);
export const demoPlaces = () => (showDemo ? DEMO_PLACES.map(fromDemo) : []);
/* Nơi thành viên đề xuất và quản trị viên đã duyệt là nơi có ích cho người Việt. checked_at: đã kiểm tra thông tin, lúc đó mới vào thêm nhóm chủ đề. */
export const fromPlace = (p) => ({ id: p.id, source: 'place', kind: p.kind, groups: p.checked_at ? groupsOf(p.kind, true) : ['viet'], name: p.name, type: (p.kind === 'khac' && p.kind_text) || '', about: p.about, area: p.area, address: p.address, also: [p.about, p.price].filter(Boolean).join(' '), price: p.price ?? '', hours: p.hours ?? '', owner: p.owner ?? null, isHome: Boolean(p.is_home), ...point(p.latitude, p.longitude), photo: p.photo ?? null, openingHours: null, isOpen: null, status: p.checked_at ? 'checked' : 'community', href: `#/ban-do/${p.id}` });
/* Cùng tên và cách nhau dưới 80 m là một nơi: chủ đã có cửa hàng thì không hiện thêm bản cộng đồng đề xuất. */
const isSame = (a, b) => fold(a.name) === fold(b.name) && a.lat !== null && b.lat !== null && metres(a, b) < 80;
/** Mọi nơi đủ điều kiện lên bản đồ, mỗi nơi một lần, kèm các nhóm của nó. */
export function allPlaces(stores, places = []) {
  const shops = stores.filter(isMappable).map(fromStore);
  const own = [...shops, ...places.map(fromPlace).filter((p) => !shops.some((s) => isSame(s, p)))];
  const listed = [...NIGHT.map(fromNight), ...directory().map(toMap)].filter((p) => !own.some((s) => isSame(s, p)));
  return [...own, ...demoPlaces(), ...PLACES.map(fromTour), ...offices().map(fromOffice), ...listed, ...(hasSauna ? saunaPlaces() : [])];
}

/* Bản đồ người Việt: nhóm Cộng đồng Việt, thêm các chợ lớn của Macao. Các loại chia năm nhóm, nhóm cuối là Về đêm. */
/* [mã trên địa chỉ ?muc=, biểu tượng, các loại]. Công viên, chùa, bệnh viện… lấy cả nơi ngoài nhóm Cộng đồng Việt (WIDE). nha-tro: danh sách phòng theo khu. */
export const KIND_GROUPS = [
  ['an', [['quan', '🍜', ['quan-an', 'vietnamese']], ['tap-hoa', '🧺', ['cho-viet', 'cua-hang']], ['rau', '🥬', ['rau-thit', 'market']], ['an-san', '🍱', ['do-san']], ['nha-lam', '🫙', ['nha-lam']], ['banh-co', '🎂', ['banh-co']]]],
  ['dich-vu', [['gui-do', '📦', ['gui-do']], ['ve-bay', '✈️', ['ve-bay']], ['ve-xe', '🚌', ['ve-xe']], ['sim', '📱', ['sim']], ['giay-to', '📄', ['giay-to', 'co-quan']], ['chuyen-tien', '💵', ['chuyen-tien']]]],
  ['nghe', [['sua-do', '🧵', ['sua-do']], ['lam-dep', '💇', ['lam-dep']], ['sua-chua', '🔧', ['sua-chua', 'dich-vu']], ['cho-do', '🚚', ['cho-do']], ['trong-tre', '👶', ['trong-tre']], ['day-hoc', '📚', ['day-hoc']]]],
  ['choi', [['nha-tro', '🏠', shops ? ['nha-tro'] : []], ['viec-lam', '💼', []], ['cong-vien', '🌳', ['cong-vien', 'park', 'trail', 'viewpoint']], ['the-thao', '⚽', ['the-thao']], ['tam-linh', '⛪', ['tam-linh', 'church', 'temple']], ['y-te', '🏥', ['y-te']]]],
  ['dem', [...(hasSauna ? [['sauna', '♨️', ['sauna']]] : []), ['bar', '🍸', ['bar', 'lounge']], ['club', '🎵', ['club']]]],
];
const WIDE = ['cong-vien', 'tam-linh', 'y-te', 'sauna', 'bar', 'club'];
const TILES = KIND_GROUPS.flatMap(([, tiles]) => tiles);
/** Nút lọc nhanh trên bản đồ; đủ loại thì nằm trong bảng "Bạn tìm gì?". */
export const VIET_CHIPS = [['', '✨'], ['an-uong', '🍜'], ['nha-tro', '🏠'], ['nghe', '🧵']];
const MIXED = { 'an-uong': ['quan-an', 'vietnamese', 'do-san', 'nha-lam', 'banh-co'], nghe: ['sua-do', 'lam-dep', 'sua-chua', 'dich-vu', 'cho-do', 'trong-tre', 'day-hoc', 'khac'] };
const CHIP_KINDS = new Map([...Object.entries(MIXED), ...TILES.map(([id, , kinds]) => [id, kinds])]);
export const isVietChip = (id) => CHIP_KINDS.has(id);
export const chipFace = (id) => [...VIET_CHIPS, ...TILES].find(([x]) => x === id)?.[1];
/** Biểu tượng của một loại nơi, dùng trên ghim và ở form thêm chỗ. */
export const kindFace = (kind) => ({ khac: '✨', 'cong-dong': '👥', sauna: '♨️' })[kind] ?? TILES.find(([, , kinds]) => kinds.includes(kind))?.[1] ?? '📍';
export const isViet = (p) => p.groups.includes('viet') || p.kind === 'market';
export const inVietChip = (p, chip) => (chip ? CHIP_KINDS.get(chip)?.includes(p.kind) && (WIDE.includes(chip) || isViet(p)) : isViet(p));
/** Khu chưa có nơi nào của người Việt: Thổ địa nhắc để mời bà con mách thêm. */
export const emptyZones = (places) => { const has = new Set(places.filter((p) => p.groups.includes('viet') && p.source !== 'office' && p.lat !== null).map(zoneOf)); return ZONES.filter((z) => !has.has(z.id)); };

/* Điểm giữa của khu vực, chỉ để đặt con số lên bản đồ; không phải vị trí của tin nào. */
const CENTRE = { peninsula: [22.199, 113.543], taipa: [22.158, 113.557], cotai: [22.137, 113.563], coloane: [22.116, 113.561] };
/** counts: { 'tim-tro': { taipa: 3, '': 1 }, ... } từ countAdsByArea. */
export const areaAds = (counts) => Object.entries(AD_GROUPS).flatMap(([group, slug]) => AREAS.filter((a) => counts?.[slug]?.[a.id]).map((a) => ({
  id: `${group}:${a.id}`, source: 'ads', kind: group, groups: [group], tone: group, count: counts[slug][a.id], area: a.id, name: t(`vm.ads.${group}`, { area: a.name }), lat: CENTRE[a.id][0], lng: CENTRE[a.id][1], href: `#/danh-muc/${slug}?khu=${a.id}` })));

/** Phòng trọ gộp theo khu: số phòng và giá thấp nhất, đặt ở giữa khu chứ không ở chỗ của tin nào. Tin không ghi vị trí thì gộp vào khu vực lớn. */
export function roomSpots(rooms) {
  const groups = new Map();
  for (const r of rooms) {
    const z = r.at && findZone(zoneOf(r.at));
    const key = z?.id ?? (CENTRE[r.area] ? r.area : '');
    if (!key) continue; // không rõ ở đâu: vẫn có trong danh mục Tìm trọ
    if (!groups.has(key)) groups.set(key, { id: `phong:${key}`, source: 'ads', kind: 'nha-tro', groups: ['nha-tro'], tone: 'nha-tro', area: r.area, lat: z ? z.at[0] : CENTRE[key][0], lng: z ? z.at[1] : CENTRE[key][1], name: t('vm.ads.nha-tro', { area: z ? zoneName(z) : areaName(key) }), href: `#/danh-muc/tim-tro?khu=${r.area}`, rooms: [] });
    groups.get(key).rooms.push(r);
  }
  return [...groups.values()].map((g) => { const prices = g.rooms.map((r) => r.price).filter((n) => n > 0); return { ...g, count: g.rooms.length, from: prices.length ? Math.min(...prices) : null }; }).sort((a, b) => b.count - a.count);
}

/** Phòng còn trống của từng chủ trọ: số phòng và giá thấp nhất. */
export function vacancies(rooms) {
  const out = new Map();
  for (const r of rooms) {
    if (!r.storeId) continue;
    const old = out.get(r.storeId) ?? { n: 0, from: null };
    out.set(r.storeId, { n: old.n + 1, from: r.price > 0 ? Math.min(r.price, old.from ?? r.price) : old.from });
  }
  return out;
}

/** Tên khu để hiện: người Việt thấy cách gọi quen thuộc, ngôn ngữ khác thấy tên thật. */
export const zoneName = (z) => (lang === 'vi' ? z.vi : lang === 'zh-CN' ? z.cn : z.pt);
/** Tên thật ghi trên biển đường, để đối chiếu. */
export const zoneReal = (z) => (lang === 'zh-CN' ? `${z.zh} · ${z.pt}` : [z.zh, zoneName(z) === z.pt ? '' : z.pt].filter(Boolean).join(' · '));
export const findZone = (id) => ZONES.find((z) => z.id === id) ?? null;
const isInside = ({ lat, lng }, ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [a, b] = [ring[i], ring[j]];
    if ((a[0] > lat) !== (b[0] > lat) && lng < ((b[1] - a[1]) * (lat - a[0])) / (b[0] - a[0]) + a[1]) inside = !inside;
  }
  return inside;
};
/* Khoảng cách (mét) tới một cạnh của đường bao, không chỉ tới hai đầu cạnh. */
const toEdge = (p, a, b) => {
  const k = Math.cos((p.lat * Math.PI) / 180);
  const [dy, dx] = [b[0] - a[0], (b[1] - a[1]) * k];
  const at = Math.max(0, Math.min(1, ((p.lat - a[0]) * dy + (p.lng - a[1]) * k * dx) / (dx * dx + dy * dy || 1)));
  return metres(p, { lat: a[0] + at * (b[0] - a[0]), lng: a[1] + at * (b[1] - a[1]) });
};
const zoneMemory = new Map();
/** Mã khu của một điểm. Rơi vào khe giữa hai khu, hay sát bờ nước, thì lấy khu có đường bao gần nhất trong vòng 150 m; xa hơn (đảo cửa khẩu) thì không thuộc khu nào. */
export function zoneOf(p) {
  if (p.lat === null) return null;
  const key = `${p.lat},${p.lng}`;
  if (!zoneMemory.has(key)) {
    const near = () => ZONES.map((z) => [z.id, Math.min(...z.ring.map((b, i) => toEdge(p, z.ring.at(i - 1), b)))]).sort((a, b) => a[1] - b[1])[0];
    const inside = ZONES.find((z) => isInside(p, z.ring));
    const [id, far] = inside ? [inside.id, 0] : near();
    zoneMemory.set(key, far < 150 ? id : null);
  }
  return zoneMemory.get(key);
}
const phrase = (text) => fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(' ');
const wordsOf = (text) => String(text).normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const marksOf = (w) => w.normalize('NFD').match(/[\u0300-\u036fđ]/g) ?? [];
/* Chữ Latinh khớp từ đầu một từ, gõ có dấu thì phải đúng dấu ("phở" không ra "phòng", "quán" không ra "cơ quan"); chữ Hán khớp ở đâu cũng được. */
const fits = (word, w) => (/^[\p{Script=Latin}\d]/u.test(w) ? fold(word).startsWith(fold(w)) && marksOf(w).every((m) => marksOf(word).includes(m)) : word.includes(w));
/** Người mở quán hay viết tên không dấu ("Banh Mi 88"): tên không có dấu nào thì gõ có dấu vẫn ra, miễn trọn chữ. */
const plainName = (name) => (marksOf(name).length ? [] : wordsOf(name));
const hasAll = (text, words, plain) => words.every((w) => text.some((x) => fits(x, w)) || plain.includes(fold(w)));
const zonePhrases = (p) => { const z = findZone(zoneOf(p)); return z ? [z.vi, z.find ?? '', z.khac ?? '', z.zh, z.cn, z.pt].flatMap((x) => [x, ...x.split(/[–・/(]/)]).map(phrase).filter(Boolean) : []; };
/** Bỏ tên khu khỏi câu tìm. Chỉ nhận cả tên, hoặc tên thiếu chữ đầu ("già hòn", "công viên núi"): gõ "phở", "công viên", "trung tâm" không được ra mọi nơi trong khu có chữ đó. */
const withoutZone = (p, query) => zonePhrases(p).map((name) => (
  ` ${query} `.includes(` ${name} `) ? ` ${query} `.replace(` ${name} `, ' ').trim() : query.includes(' ') && name.slice(name.indexOf(' ') + 1) === query ? '' : null
)).filter((x) => x !== null);

/** 0 đúng tên, 1 tên bắt đầu bằng, 2 tên có chứa, 3 chỉ khớp ở loại, địa chỉ hay khu. */
const scoreName = (p, query) => {
  const names = [p.name, p.zh].filter(Boolean).map(phrase);
  return names.includes(query) ? 0 : names.some((n) => n.startsWith(query)) ? 1 : names.some((n) => n.includes(query)) ? 2 : 3;
};

/** Lọc theo nhóm đang bật (on: Set), khu vực, khu (vung) và từ khóa (tên ở cả ba ngôn ngữ, mã cơ quan, loại, địa chỉ, khu vực, tên khu cả hai cách gọi, từ đồng nghĩa 4 ngôn ngữ; không cần gõ dấu). Có vị trí thì xếp gần trước, nơi chưa ghim ở cuối. */
export function findOnMap(places, { q = '', khu = '', vung = '', on = null } = {}, from = null) {
  const query = phrase(q);
  const asked = wordsOf(q);
  const areaHits = query ? synonymAreaFor(q) : [];
  const hasMarks = asked.some((w) => marksOf(w).length > 0);
  const altPhrases = query && !hasMarks ? expandPhrase(query).slice(1) : query && areaHits.length ? [] : expandPhrase(query).slice(1).filter((alt) => /[\p{Script=Han}]/u.test(alt) || areaHits.length > 0);
  const list = places.filter((p) => {
    if (p.status === 'dong' && !query) return false; // nơi đã đóng cửa chỉ hiện khi tìm đúng tên
    if ((on && !p.groups.some((g) => on.has(g))) || (khu && p.area !== khu) || (vung && zoneOf(p) !== vung)) return false;
    const rawText = [p.name, p.zh, p.also, p.type, kindName(p), p.address, p.area && areaName(p.area)].filter(Boolean).join(' ');
    const text = wordsOf(rawText);
    const flat = ` ${phrase(rawText)} `;
    const plain = plainName(p.name);
    const hasAlt = (alt) => (/[\p{Script=Han}]/u.test(alt) ? rawText.includes(alt) : flat.includes(` ${alt} `));
    if (hasAll(text, asked, plain) || withoutZone(p, query).some((rest) => hasAll(text, wordsOf(rest), plain))) return true;
    if (areaHits.length && areaHits.includes(p.area)) return true;
    if (altPhrases.length && altPhrases.some((alt) => hasAlt(alt) || withoutZone(p, alt).some((rest) => !rest || hasAll(text, wordsOf(rest), plain)))) return true;
    return false;
  }).map((p) => ({ ...p, tone: GROUP_IDS.find((g) => p.groups.includes(g) && (!on || on.has(g))) }));
  // Gõ đúng tên nơi nào thì nơi đó đứng đầu, trước các nơi chỉ nhắc tới tên ấy.
  const score = new Map(query ? list.map((p) => [p, scoreName(p, query)]) : []);
  if (!from) return query ? list.sort((a, b) => score.get(a) - score.get(b)) : list;
  return list.map((p) => ({ ...p, far: p.lat === null ? null : metres(from, p) })).sort((a, b) => (a.far ?? Infinity) - (b.far ?? Infinity));
}

const TRUST_PTS = { owner: 10, checked: 6, community: 2 };
/** Xếp hạng đa tiêu chí cho bản đồ: khớp tên, khoảng cách thực tế, đang mở cửa, độ tin cậy, nổi bật và ngôn ngữ nói được. */
export function rankMapPlaces(places, { q = '', from = null, preferOpen = true, spokenLang = '' } = {}) {
  const query = phrase(q);
  const namePts = [40, 30, 20, 0];
  return (Array.isArray(places) ? places : []).map((p) => {
    const far = from && p.lat !== null && p.lng !== null ? metres(from, p) : null;
    let total = query ? namePts[scoreName(p, query)] : 0;
    if (far !== null) total += 40 * Math.exp(-far / 2500);
    if (preferOpen) total += p.isOpen === true ? 12 : p.isOpen === false ? -8 : 0;
    total += TRUST_PTS[p.status] ?? 0;
    if (p.boost) total += 8;
    const spoken = Array.isArray(p.tongues) ? p.tongues : Array.isArray(p.languages) ? p.languages : [];
    if (spokenLang && spoken.includes(spokenLang)) total += 10;
    return { ...p, ...(from && { far }), _rankScore: Math.round(total * 10) / 10 };
  }).sort((a, b) => b._rankScore - a._rankScore || (a.far ?? Infinity) - (b.far ?? Infinity));
}

/** Gộp các ghim nằm sát nhau trên màn hình. items: [{ x, y, ... }] tính bằng điểm ảnh. */
export function groupPins(items, size = 46) {
  const groups = [];
  for (const it of items) {
    const near = groups.find((g) => Math.hypot(g.x - it.x, g.y - it.y) < size);
    if (near) near.items.push(it); else groups.push({ x: it.x, y: it.y, items: [it] });
  }
  return groups;
}
