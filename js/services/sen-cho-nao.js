// Sen nhận ra chỗ người ta nhắc tới: khu theo cách gọi của bà con, mốc quen, và mọi nơi đang có trên bản đồ. Nói lệch vẫn hiểu (core/gan-am.js).
import { fold } from '../core/format.js';
import { ZONES } from '../data/khu-vuc.js';
import { OFFICES } from '../data/gov-places.js';
import { LANDMARKS } from '../data/moc-macao.js';
import { allPlaces, zoneOf, findZone } from './vn-map.js';
import { loadDirectory, isShown } from './noi.js';
import { listStores } from './marketplace.js';
import { listPlaces } from './places.js';
import { namesIn } from './sen-noi-xe.js';
import { mayRide } from '../core/sen-xe.js';
import { bestName, readyName } from '../core/gan-am.js';
import { tidy, nameWords } from '../core/sen-noi-thuong.js';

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
const CALLED = { 'cua-khau-quan-ap': ['Cửa khẩu Củng Bắc', 'Cửa khẩu Công Bắc', 'Cửa khẩu Gongbei'], 'benh-vien-kinh-ho': ['Bệnh viện Kiến Giang', 'Bệnh viện Kính Hồ', 'Kiến Giang'], 'benh-vien-nhan-ba-tuoc': ['Bệnh viện công', 'Bệnh viện Nhân Bá Tước', 'Bệnh viện Sơn Đỉnh', 'Bệnh viện Núi'], 'tan-tich-thanh-phaolo': ['Nhà thờ Đổ', 'Nhà thờ Đổ Nát', 'Nhà thờ Thánh Phaolô', 'Nhà thờ St Paul', 'Đại Tam Ba', 'Nhà thờ Đại Tam Ba', 'Ruins of St Paul'], 'quang-truong-senado': ['Tân Mã Lộ', 'San Ma Lou'], 'thap-macao': ['Macau Tower'], 'ben-ngu-phu': ['Fishermans Wharf'], 'nha-taipa': ['Khu nhà Taipa', 'Dãy nhà Taipa', 'Taipa Houses'] };

/** Danh sách tên để so. Khu và mốc đứng trước nơi thường; giống nhau thì khu thắng. */
export function spotNames(places) {
  const names = [];
  const add = (spot, list) => { for (const name of new Set(list.filter(Boolean).flatMap((x) => x.split(/\s*[/・–(),·]\s*/)).filter(Boolean).flatMap(aliasesOf))) {
    const ready = readyName(name);
    if (/\p{Script=Han}/u.test(name) || (COMMON.has(ready.plain) && fold(name) !== fold(spot.name)) || ready.sound.length < 4 || (ready.size < 2 && ready.sound.length < 6)) continue;
    names.push({ spot, ready });
  } };
  // Mốc quen trùng với một điểm có bài giới thiệu (Vòng xoay Ba Ngọn Đèn) thì nhớ luôn bài đó.
  const twin = (name) => places.find((p) => p.source === 'tour' && fold(p.name) === fold(name))?.id ?? '';
  for (const [name, ways, area, [lat, lng]] of LANDMARKS) add({ id: ways[0].replace(/ /g, '-'), kind: 'mark', name, twin: twin(name), area, lat, lng }, [name, ...ways]);
  for (const z of ZONES) if (z.id !== 'khu-a') add({ id: z.id, kind: 'zone', name: z.vi, zh: z.zh, pt: z.pt, area: z.area, lat: z.at[0], lng: z.at[1] }, [z.vi, z.find, z.khac, READ[z.id], z.pt]);
  for (const p of places) if (!['dong', 'demo'].includes(p.status)) add({ id: p.id, kind: p.source === 'office' ? 'office' : 'place', name: p.name, type: p.type, area: p.area, address: p.address, lat: p.lat, lng: p.lng, href: p.href }, [p.name.replace(/\s*\(.*$/, ''), ...(CALLED[p.id] ?? [])]);
  return names;
}
const wordsOf = (text) => fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** Tên đầy đủ (không dấu, cả chữ Hán) → nơi đó. Tên quá ngắn để đoán theo âm ("M8", "Medan", "藥山寺") vẫn tìm được khi gọi đúng. */
export function exactNames(names, places) {
  const found = new Map();
  const add = (name, spot) => { const key = wordsOf(name ?? '').join(' '); if (key.length > 1 && !COMMON.has(key) && !/^(\d+|taipa|cotai|coloane|macao|macau|casino|cho|bar|cafe)$/.test(key) && !found.has(key)) found.set(key, spot); };
  const spots = new Map(names.map((n) => [n.spot.id, n.spot]));
  for (const [, ways] of LANDMARKS) for (const way of ways) add(way, spots.get(ways[0].replace(/ /g, '-')));
  for (const spot of spots.values()) if (spot.kind !== 'place' && spot.kind !== 'office') add(spot.name, spot);
  const listed = new Set(places.map((p) => p.id));
  // Cơ quan chưa có tọa độ thì không ở trên bản đồ, nhưng hỏi tên vẫn phải ra.
  for (const p of [...places, ...OFFICES.filter((o) => o.names && !listed.has(o.id)).map((o) => ({ ...o, source: 'office' }))]) if (!['dong', 'demo'].includes(p.status)) {
    const spot = spots.get(p.id) ?? { id: p.id, kind: p.source === 'office' ? 'office' : 'place', name: p.name, type: p.type, area: p.area, address: p.address, lat: p.lat, lng: p.lng, href: p.href };
    for (const name of [p.name, p.name.replace(/\s*\(.*$/, ''), p.name.replace(/\(.*?\)/g, ' '), p.zh]) add(name, spot);
  }
  return found;
}
/* "lần đầu" không phải nhà hàng Lan: tên một chữ thì dấu phải khớp. */
const sameMarks = (text, at, name) => { const w = text.normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)[at]; return fold(w) === w || fold(w) !== fold(name) || w === name.toLowerCase(); };
/* Bỏ dần chữ hỏi ở hai đầu ("… ở đâu", "số điện thoại …"); phần còn lại đúng y một tên thì chắc chắn là nơi đó. */
function spotExact(text, exact) {
  const said = wordsOf(text);
  const easy = (w) => ASK.has(w) || DETAIL.has(w);
  for (let n = said.length; n > 0; n--) for (let from = 0; from + n <= said.length; from++) {
    const spot = said.slice(0, from).every(easy) && said.slice(from + n).every(easy) && exact.get(said.slice(from, from + n).join(' '));
    if (spot && (n > 1 || sameMarks(text, from, spot.name))) return { spot, sure: true, from, to: from + n, rival: null };
  }
  return null;
}
function longerName(said, { from, to }, exact) {
  for (let n = Math.min(said.length, to - from + 6); n > to - from; n--) for (let at = Math.max(0, to - n); at <= from && at + n <= said.length; at++) {
    const spot = exact.get(said.slice(at, at + n).join(' '));
    if (spot) return { spot, sure: true, from: at, to: at + n, rival: null };
  }
  return null;
}
/* "chỗ đó" bỏ dấu ra trùng với "Chợ Đỏ", "nhà thờ đó" trùng với "Nhà thờ Đổ". */
const notRed = (text, { from, to }) => { const own = text.normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(from, to).join(' '); return (fold(own) === 'cho do' && own !== 'cho do' && own !== 'chợ đỏ') || own === 'nhà thờ đó'; };
/* "tới sân bay" bỏ dấu ra trùng với khu Toi San. Đổi sang "đến", vẫn một chữ nên vị trí các chữ khác không lệch. */
const TO_YARD = /(?<!\p{L})(?:tới(?= sân)|t[ớơo]i(?= san (?:bay|van dong|bong|truot|choi|banh)(?!\p{L}))) /giu;
/** Chỗ được nhắc trong câu, hoặc null. */
export function spotSaid(text, names, exact = new Map()) {
  text = notToiSan(text);
  const found = spotHeard(text, names, exact);
  return found && notRed(text, found) ? null : found;
}
function spotHeard(text, names, exact) {
  const same = spotExact(text, exact);
  if (same) return same;
  const found = bestName(text, names, (a, b) => a.spot.id === b.spot.id);
  // "quán đó", "chỗ này" nghe na ná tên một nơi (Quan Áp), nhưng là nói về chỗ vừa nhắc.
  if (found && !found.sure && /^(quan|cho|tiem|noi|nha|khu|ben) (do|nay|kia|day|nao)$|^qua cau$|^casino (cho( nao)?|lon|nao|co|con|gan|moi|dong)$|^benh vien (gan|nao|o|dau|day|cho|co|tot|lon|nay|do|con|khong)$/.test(fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(found.from, found.to).join(' '))) return null;
  if (found && found.to - found.from === 1 && !sameMarks(text, found.from, found.hit.spot.name)) return null;
  // "Hắc Sa" mới là một nửa của "Hắc Sa – Trúc Loan": có tên đầy đủ dài hơn trùm lên thì lấy tên đó.
  const longer = found?.sure && longerName(wordsOf(text), found, exact);
  if (longer) return longer;
  return found && { spot: found.hit.spot, sure: found.sure, from: found.from, to: found.to, rival: found.rival?.spot ?? null };
}

/* Bỏ tên chỗ ra, phần còn lại chỉ toàn những chữ này thì đúng là đang hỏi chỗ đó. Còn chữ khác thì là chuyện khác, để AI trả lời. */
const ASK = new Set('sen oi cho minh toi tui em anh chi co chu bac hoi biet la o dau nao khu vuc cho nam dia chi duong toi den ra ve qua di chi dan the lam sao cach muon can tim xem mo tren ban do vay nhi a ha nha nhe ne khong ko gi vui choi gan day xa bang xe buyt bus tuyen so may giup voi thi cai ben phia nay duoc va'.split(' '));
export function placeAsked(text, said) {
  if (!said) return false;
  const more = said.sure && said.spot.kind !== 'zone' && (said.spot.kind !== 'mark' || said.spot.twin) && detailAsked(text) !== 'where' && !/đông|nhất/i.test(text.normalize('NFC')); // hỏi giờ, số điện thoại: chỉ khi gọi đúng tên; "mấy giờ đông nhất" thì khác
  return wordsOf(text).every((w, i) => (i >= said.from && i < said.to) || ASK.has(w) || (more && DETAIL.has(w)));
}
/* Hỏi điều gì về chỗ đó. */
const DETAIL = new Set('xin cua gio dong con nua hom bay thu chu nhat ngay le nghi lam viec luc tu dien thoai sdt goi lien he ban gioi thieu ve loai'.split(' '));
/** 'phone' | 'hours' | 'what' | 'where'. */
export function detailAsked(text) {
  const said = wordsOf(text).join(' ');
  if (/\b(dien thoai|sdt|lien he|goi (so|cho))\b/.test(said)) return 'phone';
  if (/\b(may gio|(mo|dong) cua|gio (mo|dong|lam)|con mo|lam viec (may|luc|tu|ngay|thu)|(thu bay|chu nhat) .*\b(mo|lam|nghi)|luc nao mo)\b/.test(said)) return 'hours';
  return /\b(la (cho|noi|cai|quan) gi|la gi|ban gi|co gi|lam gi|gioi thieu)\b/.test(said) ? 'what' : 'where';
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
let exact = null;
let spelling; // mọi chữ có trong tên một nơi, để sửa tên gõ sai
let places = [];
let lately = {};
let loading = null;
/** Mọi nơi đã nạp để dò tên, dùng lại khi tìm theo loại. */
export const knownPlaces = () => places;
const keep = (list) => { places = list; names = spotNames(list); exact = exactNames(names, list); spelling = nameWords([...list.map((p) => p.name), ...ZONES.flatMap((z) => [z.vi, z.pt]), ...LANDMARKS.map(([name]) => name)]); };
/** Nạp tên mọi chỗ trên bản đồ: phần có sẵn trong app trước, cửa hàng và nơi bà con đề xuất (phải hỏi máy chủ) thêm vào sau. */
export function loadSpots() {
  loading ??= loadDirectory().then(() => {
    keep(allPlaces([], []).filter(isShown)); // chỉ nơi đang hiện trên bản đồ
    Promise.all([listStores(), listPlaces()]).then(([stores, spots]) => { keep(allPlaces(stores ?? [], spots ?? []).filter(isShown)); })
      .catch(() => { setTimeout(() => { loading = null; }, 30000); }); // mất mạng: vẫn dùng phần có sẵn, lát nữa thử lại
  }).catch((error) => { loading = null; throw error; });
  return loading;
}
/** Tên đầy đủ (không dấu) → nơi đó, cho phần chỉ đường. Danh sách đổi khi nạp thêm quán, nơi mới. */
export async function fullNames() { if (names) loadSpots().catch(() => {}); else await loadSpots(); return exact; }
/** Nơi có thật mà bản đồ đang ẩn vì chưa có ảnh: [tên gọi, nơi]. Chỉ để chỉ đường tới đó, không kể và không dẫn tới trang của nơi đó. */
export const offMapNames = () => allPlaces([], []).filter((p) => p.lat && !['dong', 'demo'].includes(p.status) && !isShown(p))
  .flatMap((p) => { const spot = { id: p.id, name: p.name, area: p.area, lat: p.lat, lng: p.lng }; return [p.name, p.name.replace(/\s*\(.*$/, '')].flatMap(aliasesOf).map((name) => [name, spot]); });
/** "tới sân bay" → "đến sân bay", kẻo nghe thành khu Toi San. Số chữ giữ nguyên. */
export const notToiSan = (text) => text.replace(TO_YARD, 'đến ');
export async function findSpot(text) {
  if (names) loadSpots().catch(() => {}); else await loadSpots();
  if (lately.text !== text || lately.names !== names) lately = { text, names, found: spotSaid(text, names, exact) }; // một câu hay bị dò hai, ba lần liền
  return lately.found;
}
let typedAs = {};
/** Câu gốc của câu vừa được hear() sửa chữ. */
export const typedFor = (heard) => (typedAs.heard === heard ? typedAs.typed : heard);
/** Câu người ta gõ hay nói → câu gọn, chữ đủ để tra (core/sen-noi-thuong.js), không đụng tới tên chỗ. */
export async function hear(text) {
  const said = await findSpot(text).catch(() => null);
  const stops = mayRide(text) ? await namesIn(text).catch(() => []) : []; // "Chung cư Chun Leong" là tên trạm, đừng sửa thành "lương"
  typedAs = { typed: text, heard: tidy(text, said?.sure ? [...stops, [said.from, said.to]] : stops, spelling) };
  return typedAs.heard;
}
