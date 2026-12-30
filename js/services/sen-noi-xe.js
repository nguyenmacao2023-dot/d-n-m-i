// Sen tìm một loại nơi chốn (quán phở, chùa, rạp phim…) và đường đi xe buýt, từ dữ liệu có sẵn trong ứng dụng.
import { t } from '../core/i18n.js';
import { fold, clockIn } from '../core/format.js';
import { areaName } from '../core/config.js';
import { ZONES } from '../data/khu-vuc.js';
import { getOffice, officesNamed } from '../data/gov-places.js';
import { PLACES } from '../data/places.js';
import { loadBus, directRoutes, transferRoutes, timetable, runsAt, nearest, routesAt, readable, signName, metres } from './bus.js';
import { kindName } from './vn-map.js';
import { knownPlaces, findSpot, fullNames, offMapNames, notToiSan } from './sen-cho-nao.js';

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
  return found.sort((a, b) => (from ? a.far - b.far : 0) || a.rank - b.rank).slice(0, 12).map(({ p, far }) => ({ href: p.href, title: p.name, type: kindName(p), area: p.area && areaName(p.area), place: p, far: Number.isFinite(far) ? far : null }));
}

/* Tên quá chung để dò trên bản đồ, nhưng hỏi đường đi thì ai cũng hiểu là đâu. */
const HUBS = { dao: 'tt-taipa', 'ben dao': 'tt-taipa', 'dat lien': 'trung-tam', 'dat lien macao': 'trung-tam', 'dat lien macau': 'trung-tam', macao: 'trung-tam', macau: 'trung-tam', 'dao macao': 'trung-tam', 'dao macau': 'trung-tam', 'ban dao': 'trung-tam', 'ben ban dao': 'trung-tam', 'phia ban dao': 'trung-tam', 'ban dao macao': 'trung-tam', 'ban dao macau': 'trung-tam', 'ben macao': 'trung-tam', 'ben macau': 'trung-tam', taipa: 'tt-taipa', 'dao taipa': 'tt-taipa', cotai: 'cotai', coloane: 'lo-hoan', 'san bay': 'san-bay', 'ben pha': 'ben-pha-ngoai-cang', 'cua khau': 'cua-khau-quan-ap', pha: 'ben-pha-ngoai-cang', 'pha ngoai cang': 'ben-pha-ngoai-cang', 'pha taipa': 'ben-pha-taipa', 'pha noi cang': 'ben-pha-noi-cang', 'san bay macau': 'san-bay', 'san bay macao': 'san-bay', 'cau hzmb': 'cua-khau-hzmb', hzmb: 'cua-khau-hzmb', 'cau hong kong': 'cua-khau-hzmb', 'cua khau hong kong': 'cua-khau-hzmb', 'cau hong kong chu hai macao': 'cua-khau-hzmb', 'cong bac': 'cua-khau-quan-ap', gongbei: 'cua-khau-quan-ap', 'cung bac': 'cua-khau-quan-ap', 'hoanh cam': 'cua-khau-hoanh-cam', hengqin: 'cua-khau-hoanh-cam', 'thanh mau': 'cua-khau-thanh-mau' };
/* Tên bà con hay gọi → tên trên bản đồ (không dấu). Có nhiều tên thì lấy tên đầu tiên tìm thấy. */
const NICK = { MongHa: 'mong ha', 'Đường 1 tháng 5': 'dai lo 1 thang 5', 'Đường Mùng 1 tháng 5': 'dai lo 1 thang 5', Amaral: 'quang truong amaral', 'Ferreira do Amaral': 'quang truong amaral', 'Nam Van': 'ho nam van', 'Wynn Cotai': 'wynn palace', 'Wynn Taipa': 'wynn palace',
  'Nhà thờ Lớn': 'cathedral', 'Nhà thờ Chính tòa': 'cathedral', 'Nhà thờ Chánh tòa': 'cathedral', 'Nhà thờ Thánh Dominic': 'nha tho thanh da minh', 'Nhà thờ St Dominic': 'nha tho thanh da minh', 'Nhà thờ Dominic': 'nha tho thanh da minh', 'Nhà thờ Fatima': 'our lady of fatima church', 'Nhà thờ Đức Mẹ Fatima': 'our lady of fatima church', 'Nhà thờ Thánh Antôn': 'st anthony s church', 'Nhà thờ Thánh Anthony': 'st anthony s church', 'Nhà thờ St Anthony': 'st anthony s church', 'Nhà thờ Penha': 'nha nguyen tren doi penha', 'Nhà thờ đồi Penha': 'nha nguyen tren doi penha', 'Đồi Penha': 'nha nguyen tren doi penha', 'Nhà thờ Carmo': 'nha tho duc me camelo', 'Nhà thờ Taipa': 'nha tho duc me camelo', 'Nhà thờ Sao Lourenco': 'nha tho thanh lorenso', 'Nhà thờ Lazarus': 'nha tho thanh ladaro', 'Chùa Na Tra': 'mieu na tra', 'Chùa Đàm Công': 'mieu dam cong', 'Chùa Lin Fung': 'mieu lin fung', 'Chùa Liên Phong': 'mieu lin fung',
  'Máy bay': 'san bay quoc te macao', Ruins: 'di tich thanh phaolo', 'Chợ Hồng Cai Sỉ': 'cho do', 'Chùa A Ma': 'mieu a ma', 'Chùa Bà A Ma': 'mieu a ma', 'Đền A Ma': 'mieu a ma', 'Chùa Ma Các': 'mieu a ma', Senado: 'quang truong senado', 'Nhà thờ đổ': 'di tich thanh phaolo', 'Nhà thờ sập': 'di tich thanh phaolo', 'Nhà thờ cháy': 'di tich thanh phaolo',
  'Cục Di trú': 'toa nha xuat nhap canh', 'Sở Di trú': 'toa nha xuat nhap canh', 'Nha Di dân': 'toa nha xuat nhap canh', 'Sở Di dân': 'toa nha xuat nhap canh', 'Cục Di dân': 'toa nha xuat nhap canh', 'Cục Di trú Pac On': 'toa nha xuat nhap canh', 'Sở Di trú Pac On': 'toa nha xuat nhap canh', 'Cục Xuất nhập cảnh': 'toa nha xuat nhap canh', 'Sở Xuất nhập cảnh': 'toa nha xuat nhap canh', 'Phòng Xuất nhập cảnh': 'toa nha xuat nhap canh', 'Xuất nhập cảnh': 'toa nha xuat nhap canh',
  'Bảo tàng Khoa học': 'trung tam khoa hoc macao', 'Gấu trúc': 'nha gau truc lon', 'Nhà gấu trúc': 'nha gau truc lon', 'Vườn gấu trúc': 'nha gau truc lon', 'Khu gấu trúc': 'nha gau truc lon', 'Công viên gấu trúc': 'nha gau truc lon', MGM: ['mgm macau', 'mgm'], COD: ['city of dreams macau', 'city of dreams'], 'Trường Đại học Macao': 'dai hoc macao', 'Trường Đại học Macau': 'dai hoc macao', 'Đại học Macau': 'dai hoc macao', 'Bến xe Barra': 'tram trung chuyen barra', 'Tòa án': 'toa an so cap', 'Khu tòa án': 'toa an so cap', 'Bệnh viện đảo': ['benh vien hiep hoa macao', 'benh vien cac dao'], 'Bệnh viện Các đảo': ['benh vien hiep hoa macao', 'benh vien cac dao'], 'Bến phà Hồng Kông': 'ben pha ngoai cang', 'Bến phà đi Hồng Kông': 'ben pha ngoai cang', 'Phà đi Hồng Kông': 'ben pha ngoai cang', 'Biển Đen': 'bai bien hac sa',
  'Four Seasons': ['four seasons hotel macao', 'shoppes at four seasons'], 'Sands Cotai': 'the londoner macao', 'Sands Cotai Central': 'the londoner macao', 'St Regis': 'the londoner macao',
  'Grand Lapa': 'artyzen grand lapa macau', Artyzen: 'artyzen grand lapa macau', Sofitel: ['sofitel macau at ponte 16', 'ponte 16'], Sheraton: 'sheraton grand macao hotel', 'JW Marriott': 'jw marriott hotel macau',
  Marriott: 'jw marriott hotel macau', Nuwa: ['city of dreams macau', 'city of dreams'], 'Hard Rock': ['city of dreams macau', 'city of dreams'], 'Legend Palace': ['legend palace hotel', 'ben ngu phu'],
  Oceanus: 'khach san jai alai', 'Casino Oceanus': 'khach san jai alai', 'Jai Alai': 'khach san jai alai', Waldo: 'waldo hotel', 'Casino Waldo': 'waldo hotel', Landmark: 'new orient landmark hotel',
  'Macau Landmark': 'new orient landmark hotel', Grandview: 'grandview hotel macau', Zipline: ['zipcity macau', 'lisboeta macau'], 'Macau Polytechnic': 'dai hoc bach khoa macao', 'Trường Macau Polytechnic': 'dai hoc bach khoa macao', 'Macao Polytechnic': 'dai hoc bach khoa macao',
  Polytechnic: 'dai hoc bach khoa macao', MPU: 'dai hoc bach khoa macao', 'Đại học Bách khoa': 'dai hoc bach khoa macao', 'Trường Bách khoa': 'dai hoc bach khoa macao', 'Đại học Thành phố': 'dai hoc thanh pho macao',
  'Vườn hoa Lou Lim Ieoc': 'vuon lou lim ieoc', 'Công viên Lou Lim Ieoc': 'vuon lou lim ieoc', 'Vườn Lư Liêm Nhược': 'vuon lou lim ieoc', 'Công viên Lư Liêm Nhược': 'vuon lou lim ieoc', 'Tam Trản Đăng': 'vong xoay ba ngon den',
  'Chợ Tam Trản Đăng': 'vong xoay ba ngon den', 'Khu Tam Trản Đăng': 'vong xoay ba ngon den', 'Pháo đài Guia': 'phao dai va hai dang guia', 'Hải đăng Guia': 'phao dai va hai dang guia',
  'Ngọn hải đăng': 'phao dai va hai dang guia', 'Đồi Guia': 'phao dai va hai dang guia', 'Núi Guia': 'phao dai va hai dang guia', 'Trường đua chó': 'truong dua cho cu', 'Hồ đua ngựa': 'truong dua ngua',
  'Khu đua ngựa': 'truong dua ngua', 'Cục Xã hội': 'cuc cong tac xa hoi', 'Sở Xã hội': 'cuc cong tac xa hoi', 'Sở Lao động': 'cuc lao dong', 'Cục Lao công': 'cuc lao dong', 'Fisherman Wharf': 'ben ngu phu',
  'Fishermans Wharf': 'ben ngu phu', 'Taipa Village': 'pho co taipa', 'Làng Taipa': 'pho co taipa', 'Chợ Taipa': 'taipa market', Olympic: 'olympic sports centre', 'Sân vận động Olympic': 'olympic sports centre',
  'Trung tâm thể thao Đông Á': 'nha thi dau dong a' };
/* "macao" nói trống không là phía bán đảo Macao; chỉ có nghĩa khi đi từ hay tới một chỗ khác ("từ Hoành Cầm về Macao"). */
const VAGUE = /^(?:(?:(?:dao|ben|ban dao|dat lien) )?maca[ou]|dat lien|(?:(?:ben|phia) )?ban dao)$/;
/* ----- mọi tên chỗ có tọa độ ----- */
const wordsIn = (text) => text.normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/* Tên nghe như chữ dùng để hỏi hay để nối câu thì không tự nhận giữa câu. */
const PLAIN_TALK = /^(?:cho (?:do|nay|minh)|tram (?:xe|dung)|ben (?:xe|nay|kia)|xe buyt|di (?:bo|xe)|o dau|khu (?:nay|do|vuc)|gan (?:day|nhat)|duong (?:di|nao)|trung tam|quang truong|cong vien|benh vien|nha tho|khach san|truong hoc|bai do xe|bai bien|thu vien|tram y te|chung cu)$/;
const GOES = /^(?:toi|den|tu|ve|di|ra|qua|o|gan|sang) /;
const NEXT_TO = 500; // các trạm cùng tên cách nhau hơn vậy thì là tên một con đường dài
let index = null;
/** Tên không dấu → { spot, marked }. Mốc, khu, cơ quan, nơi trên bản đồ trước; rồi tới tên trạm xe. */
export async function placeIndex() {
  const [{ stops }, full] = await Promise.all([loadBus(), fullNames()]);
  if (index?.full === full) return index;
  const byName = new Map();
  const put = (key, spot, marked) => { if ((key.length > 3 || (marked === 'MGM' || marked === 'COD')) && !byName.has(key)) byName.set(key, { spot, marked }); };
  for (const [key, spot] of full) if (spot.lat) put(key, spot, spot.name);
  for (const z of ZONES) for (const name of z.id === 'khu-a' ? ['Khu A', z.vi] : [z.vi, z.find, z.khac, z.pt].filter(Boolean).flatMap((x) => x.split(/\s*[/·(),]\s*/))) put(flat(name), { id: z.id, kind: 'zone', name: z.vi, area: z.area, lat: z.at[0], lng: z.at[1] }, name);
  const same = new Map();
  // Tên chính của trạm đứng trước tên mốc ở cạnh: "Trường Thánh Tâm" là trạm mang tên đó, không phải trạm "Ouvidor Arriaga, chỗ Trường Thánh Tâm".
  for (const main of [true, false]) for (const stop of stops) for (const [i, part] of signs(stop).entries()) { const key = flat(part); if ((i === 0) !== main || (!main && same.get(key)?.main)) continue; if (!same.has(key)) same.set(key, Object.assign([], { main })); same.get(key).push({ stop, part }); }
  for (const [key, list] of same) {
    // Đường dài có nhiều trạm: lấy trạm nằm giữa.
    const middle = list.length < 3 ? list[0] : list.map((x) => ({ ...x, sum: list.reduce((n, y) => n + metres(x.stop, y.stop), 0) })).sort((a, b) => a.sum - b.sum)[0];
    put(key, { name: middle.part, lat: middle.stop.lat, lng: middle.stop.lng, ...(list.some((x) => metres(x.stop, middle.stop) > NEXT_TO) && { street: true }) }, middle.part);
  }
  for (const [name, spot] of offMapNames()) put(flat(name), spot, name);
  for (const [nick, names] of Object.entries(NICK)) { const own = [names].flat().map((x) => byName.get(x)).find(Boolean); if (own) put(flat(nick), own.spot, nick); }
  index = { full, byName, longest: Math.min(9, Math.max(...[...byName.keys()].map((k) => k.split(' ').length))) };
  return index;
}
/* Người ta gõ có dấu thì dấu phải khớp: "tới sân" không phải khu Toi San. */
const marksFit = (typed, marked) => { const own = new Map(wordsIn(marked).map((w) => [fold(w), w])); return typed.every((w) => { const plain = fold(w); if (w === plain) return true; return own.has(plain) ? own.get(plain) === w || own.get(plain) === plain : !/^(?:tới|đến|từ|về|đi|ra|qua|ở|gần|mấy|trạm|chỗ|đâu|nào)$/.test(w); }); };
/** Vị trí [từ, tới] của những tên chỗ gọi đủ, dài từ hai chữ: các chữ này là tên, không phải chữ hỏi ("Bãi đỗ xe Pak Kong", "Miếu A-Ma"). */
export async function namesIn(text, loose = false) {
  const { byName, longest } = await placeIndex();
  const typed = wordsIn(notToiSan(text));
  const plain = typed.map(fold);
  const found = [];
  // "tới San Kio": tên không mở đầu bằng chữ "tới" được xét trước, kẻo thành khu Toi San.
  for (let n = Math.min(longest, typed.length); n > 1; n--) for (const first of [false, true]) for (let at = 0; at + n <= typed.length; at++) {
    if (GOES.test(`${plain[at]} `) !== first || found.some(([a, b]) => at < b && at + n > a)) continue;
    const key = plain.slice(at, at + n).join(' ');
    const hit = byName.get(key) ?? (loose && n > 2 && nearly(key, byName) ? { marked: '' } : null);
    const red = key === 'cho do' && !typed.some((w) => fold(w) !== w) && !/^(?:xe|dau|gi)$/.test(plain[at + n] ?? ''); // cả câu không dấu: "tu cho do di taipa" là Chợ Đỏ
    if (hit && (red || !PLAIN_TALK.test(key)) && marksFit(typed.slice(at, at + n), hit.marked)) found.push([at, at + n]);
  }
  return found;
}
/** Để chọn giữa vài cách máy nghe: câu có bao nhiêu chữ là tên chỗ, chỉ tính tên đứng sau "đi", "tới", "ở"…, kẻo "đổi tiền ở đâu" thua "Đài Sơn ở đâu". */
export async function namesHeard(text) {
  const { byName } = await placeIndex();
  const typed = wordsIn(text);
  const names = await namesIn(text);
  for (const [i, w] of typed.entries()) if (!names.some(([a, b]) => i >= a && i < b) && byName.has(fold(w)) && marksFit([w], byName.get(fold(w)).marked)) names.push([i, i + 1]);
  return names.filter(([from]) => GOES.test(`${fold(typed[from - 1] ?? '')} `)).reduce((n, [from, to]) => n + to - from, 0);
}
/* Sai một hai chữ cái so với đúng một tên dài. */
function nearly(key, byName) {
  const most = key.length >= 14 ? 2 : key.length >= 7 ? 1 : 0;
  if (!most) return null;
  let best = null;
  for (const [name, { spot }] of byName) if (Math.abs(name.length - key.length) <= most) {
    const off = editsBetween(name, key, most);
    if (off <= most && (!best || off < best.off)) best = { off, spot, twin: false }; else if (best && off === best.off && spot !== best.spot) best.twin = true;
  }
  return best && !best.twin ? best.spot : null;
}
/* Khu ai cũng hỏi mà tên ngắn: gõ thừa, thiếu hay lặp một chữ cái vẫn hiểu ("taiipa", "cota", "nappe"). */
const FAMOUS = ['taipa', 'cotai', 'coloane', 'nape', 'zape', 'barra', 'patane', 'venetian', 'lisboa', 'quan ap', 'nam van', 'san bay', 'cua khau'];
const close = (key, name) => key.length > 3 && Math.abs(key.length - name.length) <= 1 && editsBetween(name, key, 1) <= 1 && (name.length > 4 || key.length > 4);
function editsBetween(a, b, most) {
  let above = [];
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]), i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? above[j - 2] + 1 : 99); // đảo hai chữ kề nhau là một lần gõ sai
    if (Math.min(...next) > most) return most + 1;
    above = row; row = next;
  }
  return row[b.length];
}

/* Tâm "Khu Sân Bay" nằm giữa đường băng: tính từ nhà ga. */
function gateOf(spot) {
  const gate = spot.kind === 'zone' && getOffice(spot.id === 'quan-ap' ? 'cua-khau-quan-ap' : spot.id);
  return gate?.lat ? { name: gate.name, lat: gate.lat, lng: gate.lng } : spot;
}
/** Chỗ để tính đường: { name, lat, lng }, hoặc null khi không chắc là đâu. `whole`: tên người ta nói phải là trọn tên chỗ đó, không nhận một phần. */
export async function rideEnd(name, how = {}) {
  const found = await endOf(name, how);
  if (found) return found;
  // "Chinh cái Châu", "miếu ờ Na Tra": nói vấp ngay giữa tên.
  const words = name.normalize('NFC').split(/\s+/);
  const smooth = words.filter((w, i) => !i || !/^(?:cái|là|à|ờ|ừm|ừ|ơ|thì|mà|cai)$/iu.test(w));
  return smooth.length < words.length && smooth.length > 1 ? endOf(smooth.join(' '), how) : null;
}
async function endOf(name, { whole: full = false } = {}) {
  if (/^(hong kong|hk|zhuhai|chu hai|chau hai|tham quyen|shenzhen|quang chau|trung quoc)$/.test(fold(name).trim())) return null; // không ở Macao: tên trạm "cầu Hồng Kông – Chu Hải" không phải nơi người ta muốn tới
  if (/^chỗ đó$/i.test(name.trim()) || /^(?:khu|noi|ben|quan|tiem|nha|toa nha) (?:do|ay|nay|kia)$/.test(fold(name).trim())) return null; // không phải Chợ Đỏ, Khu đô thị mới
  const id = HUBS[fold(name).trim()];
  if (id) {
    const office = getOffice(id);
    const zone = !office && ZONES.find((z) => z.id === id);
    return office ? { name: office.name, lat: office.lat, lng: office.lng } : { name: zone.vi, lat: zone.at[0], lng: zone.at[1], zone: true, ...(VAGUE.test(fold(name).trim()) && { vague: true, name: areaName('peninsula') }) };
  }
  const { byName } = await placeIndex();
  const key = flat(name.replace(/^trạm (?=trạm )/i, ''));
  if (key.length < 4 && !byName.has(key)) return null; // "sán", "đng": gõ sai, đừng đoán thành một nơi
  const known = byName.get(key);
  const fits = known && marksFit(wordsIn(name), known.marked);
  if (fits && known.spot.id) return gateOf(known.spot);
  const typo = known ? null : nearly(key, byName);
  if (typo) return { ...gateOf(typo), rough: true };
  const near = known || FAMOUS.includes(key) ? null : FAMOUS.find((x) => close(key, x));
  if (near) return { ...await rideEnd(near), rough: true };
  const said = await findSpot(name).catch(() => null);
  const whole = said && said.to - said.from === flat(name).split(' ').length;
  if (whole && said.sure && said.spot.lat) return gateOf(said.spot); // "Venetian" là khách sạn, không phải cái trạm ghi chữ Venetian
  if (fits) return known.spot;
  // "khách sạn Grand Lisboa", "sòng Wynn": bỏ chữ chỉ loại ở đầu mà ra trọn một tên thì chắc.
  const short = whole ? '' : name.normalize('NFC').replace(/^(?:khách sạn|khach san|ks|sòng(?: bài)?|song bai|casino|siêu thị|sieu thi|nhà hàng|nha hang|tòa nhà|toa nha|chỗ|bên|đảo|biển|bảo tàng|(?:khu(?: vực)? |khu vuc )?(?:công viên|cong vien)|khu(?: vực)?|khu vuc|phía|vùng|gần|(?:con |ngoài )?(?:đường|duong)|đại lộ|dai lo|phố) /iu, '');
  const plainly = short && short !== name && await rideEnd(short, { whole: true });
  if (plainly && !plainly.rough) return plainly;
  // "Trạm y tế Hắc Sa Hoàn" là một cơ quan, đừng hiểu thành cả khu Hắc Sao Bản.
  const sign = whole ? null : await stopNamed(name, true);
  if (sign) return sign;
  const offices = whole || !key.includes(' ') ? [] : /* "phạt" không phải "Phát triển" */ officesNamed(fold(name)).filter((o) => o.lat && ` ${flat(o.name)}`.includes(` ${key}`)); // "tòa án" không phải "Tòa nhà … An ninh"
  if (offices.length === 1) return { name: offices[0].name, lat: offices[0].lat, lng: offices[0].lng, href: offices[0].href };
  // "Chợ Patane" là tên trạm, đừng hiểu thành cả khu Patane.
  const spot = await stopNamed(name, said?.sure || full) ?? (said?.spot.lat && !said.rival && (!full || whole) ? said.spot : null);
  if (!spot && !full && short && short !== name) { const inner = await rideEnd(short); return inner && { ...inner, rough: true }; } // "khu Nam Van", "phía Nam Van"
  return spot && !whole ? { ...spot, rough: true } : spot;
}
const stopName = (stop) => readable(stop.zh) || signName(stop.zh) || stop.zh;
/* Mọi tên ghi trên biển của một trạm. */
const signs = (stop) => [...stopName(stop).split(' · '), ...signName(stop.zh).split(' / '), stop.zh].map((part) => part.replace(/ \(bến cuối\)$| – \d+$/, '')).filter(Boolean);
const flat = (text) => fold(text).replace(/\(.*?\)/g, ' ').split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(' ');
/** Trạm xe gọi theo tên trên biển: "Ponte 16", "Công ty Điện lực CEM". Không có trạm nào tên vậy thì null. `only`: phải đúng cả tên. */
async function stopNamed(name, only = false) {
  const { stops } = await loadBus();
  const wanted = flat(name.replace(/^trạm (?=trạm )/i, ''));
  if (wanted.length < 4) return null;
  let near = null;
  for (const stop of stops) for (const part of signs(stop)) {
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
