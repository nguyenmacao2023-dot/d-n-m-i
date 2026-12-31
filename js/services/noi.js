// Danh mục địa điểm (js/data/dia-diem.js): chỉ tải khi mở Bản đồ, Macao theo buổi, Macao về đêm hoặc trang của một nơi.
// Một nơi một bản ghi và có thể thuộc nhiều nhóm. Trạng thái và cách thu thập: docs/DU-LIEU-DIA-DIEM.md.
import { t, dataLang as lang } from '../core/i18n.js'; // dataLang: dữ liệu chưa có bản tiếng Indonesia, người đọc tiếng Indonesia xem bản tiếng Anh
import { ENVIRONMENT, hasFeature, isDemo } from '../core/config.js';

/** Loại → nhóm trên Bản đồ Macao (thứ tự trong GROUPS của vn-map.js quyết định màu ghim). */
export const GROUPS_OF = {
  resort: ['luu-tru', 'giai-tri'], hotel: ['luu-tru'], mall: ['mua-sam'], street: ['mua-sam'], market: ['mua-sam'],
  restaurant: ['an-uong'], localfood: ['an-uong'], cafe: ['an-uong'], dessert: ['an-uong'], vietnamese: ['viet', 'an-uong'],
  bar: ['giai-tri'], club: ['giai-tri'], venue: ['giai-tri'], family: ['giai-tri'],
  heritage: ['du-lich'], museum: ['du-lich'], gallery: ['du-lich'], church: ['du-lich'], temple: ['du-lich'], square: ['du-lich'], park: ['du-lich'], viewpoint: ['du-lich'], trail: ['du-lich'],
  library: ['co-quan'], lrt: ['di-chuyen'], busstation: ['di-chuyen'], airport: ['di-chuyen'], border: ['di-chuyen'], bridge: ['di-chuyen'],
};
/** Loại → nhóm của "Macao về đêm". Loại không có ở đây thì không vào mục đó (khách sạn, chùa, bảo tàng...). */
const NIGHT_OF = { restaurant: ['an'], localfood: ['an'], vietnamese: ['an'], cafe: ['an'], dessert: ['an'], bar: ['bar'], club: ['club'], resort: ['vui'], venue: ['vui'], family: ['gia-dinh', 'vui'], viewpoint: ['du-lich'], bridge: ['du-lich'], square: ['du-lich'] };
const uniq = (list) => [...new Set(list)];

let loaded = [];
let loading = null;
/** Các nơi đã tải; rỗng khi chưa gọi loadDirectory. */
export const directory = () => loaded;
export const inDirectory = (id) => loaded.find((p) => p.id === id) ?? null;
/** Tải danh mục một lần (hỏng thì lần sau thử lại được), rồi gắn ảnh bà con gửi đã duyệt. */
export async function loadDirectory() {
  await loadRows();
  /* Ảnh bà con gửi thay ảnh sẵn có. Mạng chậm thì không chờ: danh mục hiện trước, lần mở sau có ảnh. */
  const shots = !isDemo && ENVIRONMENT && hasFeature('anhNoi') ? await Promise.race([readShots(), new Promise((r) => { setTimeout(r, 2500, null); })]) : null;
  if (shots) for (const p of loaded) p.photo = shots.has(p.id) ? { src: shots.get(p.id), small: shots.get(p.id), by: '', license: '', page: '' } : p.own;
  return loaded;
}
/* places.js nối máy chủ nên chỉ tải khi có database: bộ kiểm thử dùng danh mục mà không cần trình duyệt. */
const readShots = () => import('./places.js').then((m) => m.listShots()).catch((error) => { console.warn(error); return null; });
function loadRows() {
  loading ??= Promise.all([import('../data/dia-diem.js'), import('../data/noi-photos.js')]).then(([{ ROWS, AREA_IDS, CHECKED }, { noiPhoto }]) => {
    // Khu nghỉ dưỡng lớn và trung tâm thương mại đứng trước trong danh sách chưa lọc.
    const weight = (p) => ({ resort: 0, mall: 1, venue: 1 }[p.cats[0]] ?? 2);
    loaded = ROWS.map((r) => toPlace(r, AREA_IDS, CHECKED)).map((p) => ({ ...p, photo: noiPhoto(p.id), own: noiPhoto(p.id) })).map((p, i) => [p, i]).sort((a, b) => weight(a[0]) - weight(b[0]) || a[1] - b[1]).map(([p]) => p);
    return loaded;
  }).catch((error) => { loading = null; throw error; });
  return loading;
}

function toPlace([id, en, zh = '', pt = '', cats = '', area = 4, address = '', lat = 0, lng = 0, near = 0, status = 'ref', urls = '', refs = '', inside = '', dish = '', award = '', note = ''], areas, checked) {
  const list = cats.split(' ');
  return { id, en, zh, pt, cats: list, area: areas[area], address, lat: lat || null, lng: lng || null, near: Boolean(near), street: near === 2, status, urls: urls.split(' ').filter(Boolean), refs: refs.split(' ').filter(Boolean), inside, dish, award, note, checked,
    name: lang === 'zh-CN' && zh ? zh : en, groups: uniq(list.flatMap((c) => GROUPS_OF[c] ?? [])), href: `#/dia-diem/${id}` };
}

/** Ghim chính xác tới đâu: đúng nơi thì không nói gì, còn lại là tòa nhà hoặc con phố. */
export const pinNote = (p) => (p.near ? t(p.street ? 'nv.nearStreet' : 'nv.near') : '');
/** Tên phụ: người đọc tiếng Trung thấy tên quốc tế, người khác thấy chữ Hán ghi trên biển hiệu. */
export const otherName = (p) => [p.zh, p.en, p.pt].filter((n, i, all) => n && n !== p.name && all.indexOf(n) === i).join(' · ');
/** "Nhà hàng · Món Bồ Đào Nha" */
export const kindOf = (p) => [t(`noi.cat.${p.cats[0]}`), p.dish && p.cats[0] !== 'vietnamese' && t(`noi.dish.${p.dish}`)].filter(Boolean).join(' · ');
/* Bản đồ, "Macao theo buổi" và "Macao về đêm" chỉ hiện chỗ có ảnh, kể cả chưa xác minh (trạng thái vẫn ghi trên thẻ). Nơi đã đóng thì không.
    Không đòi ảnh: người làm tại nhà và cơ quan, bệnh viện đã xác minh. Địa điểm mẫu (chế độ thử) luôn hiện. */
export const isShown = (p) => p.status === 'demo' || (p.status !== 'dong' && (Boolean(p.photo) || (['ok', 'checked', 'owner'].includes(p.status) && Boolean(p.isHome || p.source === 'office'))));
/** Dạng dùng chung với Bản đồ Macao. */
export const toMap = (p) => ({ id: p.id, source: 'dir', kind: p.cats[0], groups: p.groups, name: p.name, type: kindOf(p), about: '', area: p.area, address: p.address, zh: p.zh, also: `${p.en} ${p.pt} ${p.cats.map((c) => t(`noi.cat.${c}`)).join(' ')}`,
  lat: p.lat, lng: p.lng, near: p.near, street: p.street, photo: p.photo?.small ?? null, openingHours: null, isOpen: null, status: p.status, href: p.href });
/** Dạng dùng chung với "Macao về đêm". Không có giờ mở cửa nên không bao giờ hiện là đang mở. */
export const toNight = (p) => { const cats = uniq(p.cats.flatMap((c) => NIGHT_OF[c] ?? [])); return cats.length && p.status !== 'dong' ? { id: p.id, shared: false, listed: true, cats, kind: p.cats[0], title: p.name, sub: otherName(p), name: p.en, zh: p.zh, area: p.area, lat: p.lat, lng: p.lng, near: p.near, street: p.street, award: p.award,
  text: aboutOf(p), address: [p.address, ''], hours: null, hoursText: '', price: '', phone: '', site: '', status: p.status, checked: p.checked, photo: p.photo?.small ?? null, shot: p.photo, href: `#/macao-ve-dem/${p.id}`, sources: sourcesOf(p) } : null; };

const OFFICIAL = /(^|\.)(gov\.mo|macaotourism\.gov\.mo|culturalheritage\.mo|galaxymacau\.com|wynnresortsmacau\.com|mgm\.mo|sandsresortsmacao\.com|londonermacao\.com|cityofdreamsmacau\.com|studiocity-macau\.com|grandlisboa\.com|grandlisboapalace\.com|melco-resorts\.com|mlm\.com\.mo|broadwaymacau\.com\.mo)$/;
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const OSM = { n: 'node', w: 'way', r: 'relation' };
/** Trang nhắc tới nơi này, rồi tới bản ghi vị trí trong dữ liệu mở. */
export const sourcesOf = (p) => [...p.urls.map((url) => ({ url, label: hostOf(url), official: OFFICIAL.test(hostOf(url)) })),
  ...p.refs.map((ref) => (/^[nwr]\d+$/.test(ref) ? { url: `https://www.openstreetmap.org/${OSM[ref[0]]}/${ref.slice(1)}`, label: 'OpenStreetMap', official: false }
    : /^[0-9a-f]{24}$/.test(ref) ? { url: `https://foursquare.com/placemakers/review-place/${ref}`, label: 'Foursquare OS Places', official: false } : { url: 'https://overturemaps.org/', label: `Overture Maps · ${ref.slice(0, 8)}`, official: false }))];
/** Câu giới thiệu chỉ ghép từ loại, món, khu và giải thưởng đã có nguồn; không tự viết thêm. */
export function aboutOf(p) {
  const at = inDirectory(p.inside);
  const parts = [p.area ? t('noi.about', { kind: kindOf(p), area: t(`area.${p.area}`) }) : kindOf(p)];
  if (at) parts.push(t('noi.inside', { name: at.name }));
  if (p.award) parts.push(t(`noi.award.${p.award}`));
  return `${parts.join('. ')}.`;
}
