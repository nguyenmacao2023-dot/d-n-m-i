// Dữ liệu chung của hai bản đồ: Bản đồ Macao (macao) và Bản đồ người Việt (viet). CHỈ ĐỌC, mỗi nơi chỉ có một bản ghi ở nguồn của nó:
// cửa hàng qua listStores, nơi cộng đồng đề xuất qua places.js, cơ quan từ js/data/gov-places.js, điểm tham quan từ js/data/places.js.
// Tin đăng, kể cả tin trọ, KHÔNG đi qua đây dù có tọa độ. Quy tắc hiển thị nằm trong allPlaces. Xem docs/BAN-DO.md.
import { fold } from '../core/format.js';
import { t, term } from '../core/i18n.js';
import { areaName, isDemo, canTryDemo } from '../core/config.js';
import { OFFICES } from '../data/gov-places.js';
import { PLACES } from '../data/places.js';
import { TYPES as TOUR_TYPES } from '../data/place-more.js';
import { DEMO_PLACES } from '../data/map-demo.js';
import { metres, inMacao } from './bus.js';

/** Thứ tự của hàng lọc. Mã cũng là giá trị ?loai= trên địa chỉ. */
export const KINDS = {
  viet: [['quan-an', 'utensils'], ['cho-viet', 'shopping-bag'], ['ho-tro', 'landmark'], ['cua-hang', 'store'], ['dich-vu', 'settings'], ['cong-dong', 'users']],
  macao: [['tham-quan', 'camera'], ['co-quan', 'landmark'], ['y-te', 'heart-pulse'], ['di-lai', 'bus'], ['quan-an', 'utensils'], ['cua-hang', 'store'], ['dich-vu', 'settings'], ['cong-dong', 'users']],
};
const ICONS = Object.fromEntries([...KINDS.macao, ...KINDS.viet]);
export const kindIcon = (kind) => ICONS[kind] ?? 'map-pin';
/** Người dùng thật không bao giờ thấy địa điểm mẫu. */
export const showDemo = isDemo || canTryDemo;

const STORE_KIND = { 'Nhà hàng Việt Nam': 'quan-an', 'Quán ăn': 'quan-an', 'Quán cà phê': 'quan-an', 'Dịch vụ tại nhà': 'dich-vu', 'Làm đẹp': 'dich-vu' };
/** Cửa hàng được lên bản đồ: quản trị viên đã xác minh, không bị ẩn, có chỗ cố định. "Dịch vụ tại nhà" tới nhà khách nên không có địa điểm để ghim. */
export const isMappable = (s) => Boolean(s.isVerified) && !s.isHidden && s.storeType !== 'Dịch vụ tại nhà';
/** Đã rõ là phục vụ cộng đồng Việt. Hiện chỉ có một tiêu chí ghi sẵn trong dữ liệu; loại khác là "chờ xác định", không đoán theo tên quán hay quốc tịch chủ. */
export const servesVietnamese = (s) => s.storeType === 'Nhà hàng Việt Nam';
const point = (lat, lng) => { const p = { lat: Number(lat), lng: Number(lng) }; return lat != null && lng != null && inMacao(p) ? p : { lat: null, lng: null }; };

/* Trạng thái không bao giờ gộp chung: 'owner' chủ đã được quản trị viên xác minh, 'checked' ban biên tập đã đối chiếu nguồn chính thức,
   'listed' chủ tự khai và chưa ai kiểm tra, 'community' thành viên đề xuất và quản trị viên cho hiện nhưng chưa kiểm tra, 'demo' địa điểm mẫu. */
export const fromStore = (s) => ({ id: s.id, source: 'store', kind: STORE_KIND[s.storeType] ?? 'cua-hang', name: s.name, type: term(s.storeType), about: s.description, area: s.area, address: s.address, ...point(s.latitude, s.longitude),
  photo: s.cover || s.logo, openingHours: s.openingHours, isOpen: s.isOpen, status: isDemo ? 'demo' : s.isVerified ? 'owner' : 'listed', href: `#/ban-do/${s.id}`, ownerId: s.ownerId });
const OFFICE_KIND = { hospital: 'y-te', clinic: 'y-te', transport: 'di-lai', park: 'tham-quan' };
export const fromOffice = (p) => ({ id: p.id, source: 'office', kind: OFFICE_KIND[p.types[0]] ?? 'co-quan', name: p.name, type: t(`gov.type.${p.types[0]}`), about: '', area: p.area, address: p.addr?.[0] ?? '', zh: p.zh, ...point(p.lat, p.lng), photo: p.photo?.small ?? null, openingHours: null, isOpen: null, status: 'checked', href: p.href });
const fromTour = (p) => ({ id: p.id, source: 'tour', kind: 'tham-quan', name: p.name, type: p.types?.length ? t(`place.type.${TOUR_TYPES.find((x) => p.types.includes(x)) ?? p.types[0]}`) : '', about: '', area: p.area, address: p.address?.[0] ?? '', zh: p.names.zh, ...point(p.lat, p.lng), photo: p.photo?.small ?? null, openingHours: null, isOpen: null, status: 'checked', href: `#/dia-diem/${p.id}` });
const fromDemo = (p) => ({ source: 'demo', type: '', photo: null, openingHours: null, isOpen: null, status: 'demo', href: `#/ban-do/${p.id}`, ...p });

/* Nơi người lao động Việt hay phải tới. Danh sách đầy đủ vẫn ở trang Cơ quan & Dịch vụ công. */
const USEFUL = ['papers', 'work', 'hospital'];
export const usefulOffices = () => OFFICES.filter((p) => !p.reused && p.lat && p.types.some((x) => USEFUL.includes(x))).map((p) => ({ ...fromOffice(p), kind: 'ho-tro' }));
export const demoPlaces = () => (showDemo ? DEMO_PLACES.map(fromDemo) : []);
/* Nơi thành viên đề xuất và quản trị viên đã duyệt. checked_at: quản trị viên đã kiểm tra thông tin. */
export const fromPlace = (p) => ({ id: p.id, source: 'place', kind: p.kind, name: p.name, type: '', about: p.about, area: p.area, address: p.address, ...point(p.latitude, p.longitude), photo: null, openingHours: null, isOpen: null, status: p.checked_at ? 'checked' : 'community', href: `#/ban-do/${p.id}` });
/* Cùng tên và cách nhau dưới 80 m là một nơi: chủ đã có cửa hàng thì không hiện thêm bản cộng đồng đề xuất. */
const isSame = (a, b) => fold(a.name) === fold(b.name) && a.lat !== null && b.lat !== null && metres(a, b) < 80;
/**
 * Mọi nơi được hiện trên một bản đồ. Hai bản đồ đọc cùng nguồn, chỉ khác điều kiện:
 * viet: cửa hàng đã xác minh và rõ phục vụ cộng đồng Việt, nơi cộng đồng đề xuất đã duyệt, cơ quan và bệnh viện hay cần.
 * macao: mọi cửa hàng đã xác minh, nơi đề xuất đã kiểm tra thông tin, điểm tham quan, mọi cơ quan có tọa độ.
 */
export function allPlaces(stores, places = [], map = 'viet') {
  const isMacao = map === 'macao';
  const shops = stores.filter((s) => isMappable(s) && (isMacao || servesVietnamese(s))).map(fromStore);
  const shared = [...places.filter((p) => !isMacao || p.checked_at).map(fromPlace).filter((p) => !shops.some((s) => isSame(s, p))), ...demoPlaces()];
  if (!isMacao) return [...shops, ...shared, ...usefulOffices()];
  return [...shops, ...shared.map((p) => (p.kind === 'cho-viet' ? { ...p, kind: 'cua-hang' } : p)), ...PLACES.map(fromTour), ...OFFICES.filter((p) => !p.reused && p.lat).map(fromOffice)]
    .map((p) => ({ ...p, href: p.href.startsWith('#/ban-do/') ? `${p.href}?tu=macao` : p.href }));
}
/** Cửa hàng đã xác minh nhưng chưa rõ có phục vụ cộng đồng Việt: chỉ ở Bản đồ Macao, Bản đồ người Việt nói rõ là đang chờ xác định. */
export const pendingShops = (stores) => stores.filter((s) => isMappable(s) && !servesVietnamese(s));

/** Lọc theo loại, khu vực và từ khóa (tên, loại, địa chỉ, khu vực; không cần gõ dấu). Có vị trí thì xếp gần trước, nơi chưa ghim ở cuối. */
export function findOnMap(places, { q = '', loai = '', khu = '' } = {}, from = null) {
  const words = fold(q).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const list = places.filter((p) => {
    if ((loai && p.kind !== loai) || (khu && p.area !== khu)) return false;
    const text = fold([p.name, p.zh, p.type, t(`vm.kind.${p.kind}`), p.address, p.area && areaName(p.area)].filter(Boolean).join(' '));
    return words.every((w) => text.includes(w));
  });
  if (!from) return list;
  return list.map((p) => ({ ...p, far: p.lat === null ? null : metres(from, p) })).sort((a, b) => (a.far ?? Infinity) - (b.far ?? Infinity));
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
