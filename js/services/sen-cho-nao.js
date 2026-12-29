// Sen nhận ra chỗ người ta nhắc tới: khu theo cách gọi của bà con, mốc quen, và mọi nơi đang có trên bản đồ. Nói lệch vẫn hiểu (core/gan-am.js).
import { fold } from '../core/format.js';
import { ZONES } from '../data/khu-vuc.js';
import { LANDMARKS } from '../data/moc-macao.js';
import { allPlaces, zoneOf, findZone } from './vn-map.js';
import { loadDirectory, isShown } from './noi.js';
import { listStores } from './marketplace.js';
import { listPlaces } from './places.js';
import { bestName, readyName } from '../core/gan-am.js';

/* Chữ chỉ loại đứng đầu hay cuối tên, người nói hay bỏ: "Khu Cam Lùng" → "Cam Lùng", "Grand Lisboa Hotel" → "Grand Lisboa". */
const HEAD = /^(khu|khach san|nha hang|quan|tiem|casino|vong xoay|the|di tich|hotel) /;
const TAIL = / (hotel|resort|macao|macau|casino|restaurant)$/;
const aliasesOf = (name) => {
  const out = [name];
  for (const cut of [(s) => s.replace(HEAD, ''), (s) => s.replace(TAIL, ''), (s) => s.replace(HEAD, '').replace(TAIL, '')]) {
    const short = cut(fold(name).trim());
    if (short !== fold(name).trim()) out.push(name.trim().split(/\s+/).slice(...slice(name, short)).join(' '));
  }
  return [...new Set(out)];
};
/* Lấy lại đúng đoạn chữ có dấu tương ứng với phần không dấu còn lại. */
const slice = (name, short) => { const all = fold(name).trim().split(/\s+/); const n = short.split(/\s+/).length; const at = all.findIndex((_, i) => all.slice(i, i + n).join(' ') === short); return [at, at + n]; };
/* Tên quá chung thì không dùng để đoán: hỏi "công viên ở đâu" không phải hỏi một công viên nào. */
const COMMON = new Set(['cua khau', 'san bay', 'trung tam', 'nha hang', 'khach san', 'cong vien', 'quan an', 'sieu thi', 'benh vien', 'thu vien', 'buu dien', 'nha tho', 'bao tang', 'nha tro', 'phong tro', 'tiem toc', 'cua hang',
  // Không ở Macao: "đi hồng kông bằng gì" không phải hỏi cây cầu Hồng Kông – Chu Hải – Macao.
  'hong kong', 'zhuhai', 'chu hai']);

/* Tên khu đọc theo âm Hán Việt, có người gọi vậy; trên bản đồ thì vẫn hiện tên quen. */
const READ = { 'quan-ap': 'Quan Áp', 'khoai-tu-co': 'Khoái Tử Cơ', 'huu-han': 'Hựu Hán', 'hac-sa-hoan': 'Hắc Sa Hoàn', 'tan-kieu': 'Tân Kiều', 'sa-le-dau': 'Sa Lê Đầu', 'thap-thach': 'Tháp Thạch', 'tan-khau-ngan': 'Tân Khẩu Ngạn', 'lo-hoan': 'Lộ Hoàn' };

/* Tên bà con gọi theo tai nghe hay theo chữ Hán, khác tên ghi trên bản đồ. */
const CALLED = { 'benh-vien-kinh-ho': ['Bệnh viện Kiến Giang', 'Bệnh viện Kính Hồ', 'Kiến Giang'] };

/** Danh sách tên để so. Khu và mốc đứng trước nơi thường; giống nhau thì khu thắng. */
export function spotNames(places) {
  const names = [];
  const add = (spot, list) => { for (const name of new Set(list.filter(Boolean).flatMap((x) => x.split(/\s*[/・–(),·]\s*/)).filter(Boolean).flatMap(aliasesOf))) {
    const ready = readyName(name);
    if (/\p{Script=Han}/u.test(name) || (COMMON.has(ready.plain) && fold(name) !== fold(spot.name)) || ready.sound.length < 4 || (ready.size < 2 && ready.sound.length < 6)) continue;
    names.push({ spot, ready });
  } };
  for (const [name, ways, area, [lat, lng]] of LANDMARKS) add({ id: ways[0].replace(/ /g, '-'), kind: 'mark', name, area, lat, lng }, [name, ...ways]);
  for (const z of ZONES) if (z.id !== 'khu-a') add({ id: z.id, kind: 'zone', name: z.vi, zh: z.zh, pt: z.pt, area: z.area, lat: z.at[0], lng: z.at[1] }, [z.vi, z.find, z.khac, READ[z.id], z.pt]);
  for (const p of places) if (!['dong', 'demo'].includes(p.status)) add({ id: p.id, kind: p.source === 'office' ? 'office' : 'place', name: p.name, area: p.area, address: p.address, lat: p.lat, lng: p.lng, href: p.href }, [p.name.replace(/\s*\(.*$/, ''), ...(CALLED[p.id] ?? [])]);
  return names;
}
/** Chỗ được nhắc trong câu, hoặc null. */
export function spotSaid(text, names) {
  const found = bestName(text, names, (a, b) => a.spot.id === b.spot.id);
  // "quán đó", "chỗ này" nghe na ná tên một nơi (Quan Áp), nhưng là nói về chỗ vừa nhắc.
  if (found && !found.sure && /^(quan|cho|tiem|noi|nha|khu|ben) (do|nay|kia|day|nao)$|^casino (cho|lon|nao|co|con|gan|moi|dong)$/.test(fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(found.from, found.to).join(' '))) return null;
  return found && { spot: found.hit.spot, sure: found.sure, from: found.from, to: found.to, rival: found.rival?.spot ?? null };
}

/* Bỏ tên chỗ ra, phần còn lại chỉ toàn những chữ này thì đúng là đang hỏi chỗ đó. Còn chữ khác thì là chuyện khác, để AI trả lời. */
const ASK = new Set('sen oi cho minh toi tui em anh chi co chu bac hoi biet la o dau nao khu vuc cho nam dia chi duong toi den ra ve qua di chi dan the lam sao cach muon can tim xem mo tren ban do vay nhi a ha nha nhe ne khong ko gi vui choi gan day xa bang xe buyt bus tuyen so may giup voi thi cai ben phia nay duoc va'.split(' '));
export function placeAsked(text, said) {
  if (!said) return false;
  const words = fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return words.every((w, i) => (i >= said.from && i < said.to) || ASK.has(w));
}

/** Câu có nói tới một nơi chốn ("phòng ở cam lùng", "quán gần hắc sao bản"): chỉ tin khi có chữ chỉ nơi đứng trước tên. */
export function spotNear(text, said) {
  if (!said || !(said.sure || said.spot.kind !== 'place')) return null;
  const before = fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean)[said.from - 1];
  return /^(o|gan|khu|toi|den|ra|qua|ve|tai|quanh|di|ben|vung|cho)$/.test(before ?? '') || /^khu /.test(fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(said.from).join(' ')) ? said.spot : null;
}

/** Khu mà một chỗ nằm trong đó, để nói cho dễ hình dung; chính nó là khu thì thôi. */
export const zoneAround = (spot) => (spot.kind === 'zone' || !spot.lat ? null : findZone(zoneOf(spot)));

let names = null;
let places = [];
let loading = null;
/** Mọi nơi đã nạp để dò tên, dùng lại khi tìm theo loại. */
export const knownPlaces = () => places;
const keep = (list) => { places = list; names = spotNames(list); };
/** Nạp tên mọi chỗ trên bản đồ: phần có sẵn trong app trước, cửa hàng và nơi bà con đề xuất (phải hỏi máy chủ) thêm vào sau. */
export function loadSpots() {
  loading ??= loadDirectory().then(() => {
    keep(allPlaces([], []).filter(isShown)); // chỉ nơi đang hiện trên bản đồ
    Promise.all([listStores(), listPlaces()]).then(([stores, spots]) => { keep(allPlaces(stores ?? [], spots ?? []).filter(isShown)); })
      .catch(() => { setTimeout(() => { loading = null; }, 30000); }); // mất mạng: vẫn dùng phần có sẵn, lát nữa thử lại
  }).catch((error) => { loading = null; throw error; });
  return loading;
}
export async function findSpot(text) {
  if (names) loadSpots().catch(() => {}); else await loadSpots();
  return spotSaid(text, names);
}
