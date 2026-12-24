// Dữ liệu của Bản đồ người Việt. CHỈ ĐỌC: cửa hàng qua listStores có sẵn, nơi cộng đồng đề xuất qua places.js, cơ quan từ js/data/gov-places.js.
import { fold } from '../core/format.js';
import { t, term } from '../core/i18n.js';
import { areaName, isDemo, canTryDemo } from '../core/config.js';
import { OFFICES } from '../data/gov-places.js';
import { DEMO_PLACES } from '../data/map-demo.js';
import { metres, inMacao } from './bus.js';

/** Thứ tự của hàng lọc. Mã cũng là giá trị ?loai= trên địa chỉ. */
export const KINDS = [['quan-an', 'utensils'], ['cho-viet', 'shopping-bag'], ['cua-hang', 'store'], ['nha-tro', 'house'], ['dich-vu', 'settings'], ['cong-dong', 'landmark']];
export const kindIcon = (kind) => KINDS.find(([id]) => id === kind)?.[1] ?? 'map-pin';
/** Người dùng thật không bao giờ thấy địa điểm mẫu. */
export const showDemo = isDemo || canTryDemo;

const STORE_KIND = { 'Nhà hàng Việt Nam': 'quan-an', 'Quán ăn': 'quan-an', 'Quán cà phê': 'quan-an', 'Cửa hàng tạp hóa': 'cho-viet', 'Dịch vụ tại nhà': 'dich-vu', 'Làm đẹp': 'dich-vu' };
const point = (lat, lng) => { const p = { lat: Number(lat), lng: Number(lng) }; return lat != null && lng != null && inMacao(p) ? p : { lat: null, lng: null }; };

/* Trạng thái không bao giờ gộp chung: 'owner' chủ đã được quản trị viên xác minh, 'checked' ban biên tập đã đối chiếu nguồn chính thức,
   'listed' chủ tự khai và chưa ai kiểm tra, 'community' thành viên đề xuất và quản trị viên cho hiện nhưng chưa kiểm tra, 'demo' địa điểm mẫu. */
export const fromStore = (s) => ({ id: s.id, source: 'store', kind: STORE_KIND[s.storeType] ?? 'cua-hang', name: s.name, type: term(s.storeType), about: s.description, area: s.area, address: s.address, ...point(s.latitude, s.longitude),
  photo: s.cover || s.logo, openingHours: s.openingHours, isOpen: s.isOpen, status: isDemo ? 'demo' : s.isVerified ? 'owner' : 'listed', href: `#/ban-do/${s.id}`, ownerId: s.ownerId });
export const fromOffice = (p) => ({ id: p.id, source: 'office', kind: 'cong-dong', name: p.name, type: t(`gov.type.${p.types[0]}`), about: '', area: p.area, address: p.addr?.[0] ?? '', zh: p.zh, ...point(p.lat, p.lng), photo: p.photo?.small ?? null, openingHours: null, isOpen: null, status: 'checked', href: p.href });
const fromDemo = (p) => ({ source: 'demo', type: '', photo: null, openingHours: null, isOpen: null, status: 'demo', href: `#/ban-do/${p.id}`, ...p });

/* Nơi người lao động Việt hay phải tới. Danh sách đầy đủ vẫn ở trang Cơ quan & Dịch vụ công. */
const USEFUL = ['papers', 'work', 'hospital'];
export const usefulOffices = () => OFFICES.filter((p) => !p.reused && p.lat && p.types.some((x) => USEFUL.includes(x))).map(fromOffice);
export const demoPlaces = () => (showDemo ? DEMO_PLACES.map(fromDemo) : []);
/* Nơi thành viên đề xuất và quản trị viên đã duyệt. checked_at: quản trị viên đã kiểm tra thông tin. */
export const fromPlace = (p) => ({ id: p.id, source: 'place', kind: p.kind, name: p.name, type: '', about: p.about, area: p.area, address: p.address, ...point(p.latitude, p.longitude), photo: null, openingHours: null, isOpen: null, status: p.checked_at ? 'checked' : 'community', href: `#/ban-do/${p.id}` });
export const allPlaces = (stores, places = []) => [...stores.filter((s) => !s.isHidden).map(fromStore), ...places.map(fromPlace), ...demoPlaces(), ...usefulOffices()];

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
