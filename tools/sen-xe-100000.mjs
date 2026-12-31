// Hỏi Sen khoảng 100.000 câu về xe buýt, tàu điện, đi bộ rồi chấm từng câu trả lời bằng dữ liệu gốc (assets/data/bus.json), KHÔNG dùng lại phép tính của Sen.
//   node tools/sen-xe-100000.mjs              hỏi hết (vài phút, bốn phần cùng lúc)
//   node tools/sen-xe-100000.mjs --mau 20 3   chỉ hỏi 1/20, lấy phần thứ 3 (bỏ trống là phần 0)
//   node tools/sen-xe-100000.mjs --xem "đi từ A tới B" sai 20
import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { availableParallelism, tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { mock } from 'node:test';
import { boot } from './sen-10000.mjs';

const FILE = fileURLToPath(import.meta.url);
const KEEP = `${process.env.TMPDIR ?? tmpdir()}/sen-xe.json`;
const RAW = JSON.parse(readFileSync(new URL('../assets/data/bus.json', import.meta.url)));
const metres = (a, b) => { const r = Math.PI / 180; const x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r); return Math.hypot(x, (b.lat - a.lat) * r) * 6371000; };
// Bến lớn có nhiều chỗ đỗ (M1/11, M1/13…): người đi xe chỉ cần biết trạm M1.
const STOPS = RAW.stops.map(([id, zh, lat, lng]) => ({ id: id.split('/')[0], zh, lat, lng }));
const BY_ID = Map.groupBy(STOPS, (s) => s.id);
const DIRS = RAW.routes.flatMap((r) => r.dirs.map((d) => ({ n: r.id.toLowerCase(), stops: d.stops })));
const NUMBERS = RAW.routes.map((r) => r.id);

/* ----- câu hỏi ----- */
const TRIP = {
  which: ['nhà mình ở A, làm ở B thì đi xe gì', 'em ở A đi làm ở B bắt xe nào', 'mới tan ca ở A muốn về B đi xe số mấy', 'vừa xuống xe ở A giờ muốn qua B thì đi xe nào', 'từ A tới B đi xe gì', 'từ A qua B bằng xe nào', 'xe nào từ A đi B', 'từ A ra B đi xe số mấy', 'mình ở A muốn đi B thì bắt xe mấy', 'đang ở A, đi B xe nào', 'xe buýt từ A đến B số mấy', 'đi B từ A bắt xe nào', 'có xe nào đi từ A về B không', 'từ A về B có xe buýt không', 'đi từ A sang B bằng xe buýt số mấy', 'A tới B đi xe gì'],
  how: ['mình đang ở A giờ muốn ra B đi sao', 'chỉ đường từ A ra B với', 'từ A tới B đi sao', 'đi từ A tới B kiểu gì', 'chỉ mình đường đi từ A qua B', 'từ A đến B đi thế nào', 'làm sao đi từ A tới B', 'em ở A mà muốn qua B thì đi kiểu gì', 'cách đi từ A tới B', 'từ A muốn qua B đi làm sao cho nhanh'],
  count: ['từ A tới B mấy bến', 'từ A đến B bao nhiêu trạm', 'đi xe từ A tới B qua mấy trạm', 'từ A qua B ngồi mấy bến thì xuống', 'xe buýt từ A tới B đi hết mấy trạm'],
  off: ['từ A đi B xuống trạm nào', 'đi từ A tới B thì xuống ở đâu', 'đi xe buýt từ A qua B xuống bến nào', 'từ A tới B xuống xe chỗ nào'],
  board: ['từ A đi B bắt xe ở đâu', 'từ A tới B đón xe ở trạm nào', 'đi từ A qua B thì lên xe ở đâu', 'bắt xe từ A đi B ở bến nào'],
  side: ['từ A đi B đứng bên nào đường', 'từ A tới B bắt xe bên nào', 'từ A qua B thì đón xe phía nào', 'đi từ A về B phải đứng bên nào để bắt xe'],
  change: ['từ A tới B có phải đổi xe không', 'từ A đi B có xe đi thẳng không', 'từ A qua B phải chuyển xe ở đâu', 'từ A tới B đi một chuyến xe được không'],
  long: ['từ A tới B đi mất bao lâu', 'từ A đến B đi xe buýt mấy phút', 'đi từ A qua B hết bao lâu', 'từ A tới B đi xe bus lâu không'],
  every: ['từ A tới B mấy phút có một chuyến', 'xe từ A đi B bao lâu một chuyến'],
  now: ['giờ này từ A về B còn xe không', 'bây giờ từ A tới B còn xe buýt không', 'từ A tới B giờ này có xe không', 'từ A về B lúc 11 giờ đêm còn xe không', '2 giờ sáng từ A tới B có xe không', 'từ A tới B 5 giờ sáng có xe chưa', 'nửa đêm từ A về B đi xe gì'],
  last: ['chuyến cuối từ A về B mấy giờ', 'từ A tới B mấy giờ hết xe', 'xe từ A tới B chạy tới mấy giờ'],
  walk: ['đi bộ từ A tới B bao xa', 'từ A tới B đi bộ mất bao lâu', 'từ A qua B đi bộ được không'],
};
const ONLY = { which: ['đi B bằng xe gì', 'xe nào đi B', 'muốn qua B thì đi xe nào', 'B đi xe số mấy', 'xe buýt nào tới B'], how: ['đi B kiểu gì', 'đi tới B làm sao', 'đi B sao'], off: ['tới B xuống trạm nào', 'đi B xuống ở đâu'], board: ['bắt xe đi B ở đâu'], side: ['muốn tới B phải bắt xe bên nào'], count: ['đi B mấy bến'] };
const IAM = ['mình đang ở A', 'A', 'ở A', 'từ A', 'đang đứng ở A nè', 'em ở A'];
const HERE = { which: ['từ đây tới B đi xe gì', 'ở đây đi B bắt xe nào', 'đi từ đây tới B bằng xe gì'], how: ['từ chỗ mình tới B đi sao', 'đang đứng ở đây muốn qua B đi kiểu gì', 'từ chỗ hiện tại tới B đi thế nào'], count: ['từ đây tới B mấy bến', 'từ chỗ mình qua B bao nhiêu trạm'], side: ['từ đây đi B đứng bên nào bắt xe', 'từ chỗ mình tới B bắt xe bên nào'], off: ['từ đây đi B xuống trạm nào', 'chỗ mình đang đứng đi B xuống ở đâu'], board: ['từ đây đi B bắt xe ở đâu'], walk: ['từ đây tới B đi bộ bao xa'] };
const NEAR_ME = ['gần đây có trạm xe buýt nào', 'trạm xe buýt gần nhất ở đâu', 'chỗ mình có xe gì', 'quanh đây bắt xe ở đâu', 'bến xe gần nhất', 'trạm gần chỗ mình nhất có xe gì', 'ở đây có xe buýt nào chạy qua', 'gần chỗ em đang đứng có bến xe nào không', 'mình đang đứng đây thì bắt xe ở đâu', 'gần chỗ hiện tại có trạm nào'];
const NEAR = ['gần A có trạm xe buýt nào', 'trạm xe gần A nhất', 'A có xe gì đi qua', 'ở A bắt xe ở đâu', 'quanh A có bến xe nào không', 'trạm nào gần A', 'gần A có xe buýt gì', 'mình đang ở A thì trạm gần nhất ở đâu'];
const STOP = ['trạm A có xe gì', 'trạm A có những xe nào', 'bến A có xe nào chạy qua', 'ở trạm A bắt được xe gì'];
const ROUTE = {
  stops: ['xe N đi qua những trạm nào', 'xe N ghé những đâu', 'xe N đi đâu', 'xe N từ đâu tới đâu', 'xe N đi ngang sòng nào', 'xe N là xe đi đâu', 'lộ trình xe N', 'tuyến N chạy qua đâu', 'xe buýt N dừng ở những trạm nào'], total: ['xe N có bao nhiêu trạm', 'tuyến N mấy trạm', 'xe N đi mấy bến'], fare: ['xe N giá bao nhiêu', 'đi xe N hết bao nhiêu tiền', 'xe N mấy đồng'], bridge: ['xe N có qua cầu không', 'xe N có chạy qua cầu không'], ends: ['xe N bến đầu ở đâu', 'xe N bắt đầu từ đâu', 'xe N có chạy vòng không', 'bến cuối xe N ở đâu', 'xe N xuất phát từ đâu', 'trạm cuối của xe N là trạm nào'],
  back: ['xe N chiều về đi đâu', 'xe N chiều ngược lại chạy sao', 'chiều về của xe N đi thế nào'], every: ['xe N mấy phút một chuyến', 'xe N bao lâu có chuyến', 'bao nhiêu phút có một chuyến xe N', 'xe N có nhiều chuyến không'], now: ['xe N còn chạy không', 'giờ này xe N còn không', 'xe N giờ này có chạy không', 'xe N 11 giờ đêm còn chạy không', '5 giờ sáng có xe N chưa', 'xe N chạy lúc 3 giờ sáng không'],
  hours: ['xe N mấy giờ hết', 'xe N chạy tới mấy giờ', 'chuyến cuối xe N mấy giờ', 'xe N chuyến cuối mấy giờ', 'xe N chuyến đầu mấy giờ', 'xe N chuyến cuối cùng lúc nào', 'xe N hoạt động tới mấy giờ', 'xe N khi nào hết', 'xe N mấy giờ bắt đầu chạy', 'xe N chạy từ mấy giờ tới mấy giờ'], live: ['xe N còn mấy phút nữa tới', 'xe N sắp tới chưa', 'xe N đang ở đâu', 'khi nào xe N tới', 'xe N sao không thấy tới', 'chờ xe N hoài không thấy'],
};
const LINE = { count: ['xe N từ A tới B mấy trạm', 'đi xe N từ A tới B mấy bến'], off: ['xe N đi từ A tới B xuống ở đâu'], which: ['đi xe N từ A tới B được không', 'xe N có đi từ A tới B không'], board: ['bắt xe N từ A đi B ở đâu'], side: ['đứng bên nào để bắt xe N từ A đi B', 'xe N từ A đi B đón bên nào'], every: ['xe N từ A tới B mấy phút một chuyến'] };
const NEXT = ['sau trạm A xe N tới trạm nào', 'trạm kế tiếp sau A của xe N là gì', 'xe N qua khỏi A là tới trạm nào', 'trước trạm A xe N ghé trạm nào'];
const RAIL = { long: ['tàu điện từ ga A tới ga B mấy phút', 'đi tàu điện từ A tới B bao lâu'], count: ['đi tàu điện từ A tới B mấy ga'], off: ['đi lrt từ A đến B xuống ga nào'], change: ['đi tàu điện từ A tới B có phải đổi tàu không'], fare: ['vé tàu điện từ A tới B bao nhiêu tiền', 'đi tàu điện từ ga A tới ga B hết bao nhiêu tiền'] };
const THEN = { off: ['xuống ở đâu', 'vậy xuống trạm nào'], count: ['mấy bến', 'đi mấy trạm vậy'], side: ['đứng bên nào', 'bắt bên nào đường'], board: ['bắt xe ở đâu'], long: ['đi bao lâu', 'mất mấy phút'], other: ['còn xe nào khác không'], now: ['giờ này còn xe không'], every: ['mấy phút một chuyến'], change: ['có phải đổi xe không'], last: ['mấy giờ hết xe'], walk: ['đi bộ được không'], back: ['chiều về thì sao', 'lúc về đi xe gì'], from: ['còn từ C thì sao'], to: ['còn tới C thì sao', 'thế đi C thì sao'] };
const TRAPS = ['đi xe buýt có được ăn uống không', 'giá vé xe buýt bao nhiêu', 'xe buýt có thối tiền không', 'để quên điện thoại trên xe buýt', 'taxi từ sân bay về cotai bao nhiêu tiền', 'xe ôm macao có không', 'mua xe máy cũ', 'thuê phòng gần trạm xe buýt', 'phòng nào gần trạm xe', 'tìm việc lái xe', 'làm tài xế xe buýt cần gì', 'chợ đỏ mở cửa mấy giờ', 'đi khám bệnh ở đâu', 'đi làm giấy tờ ở đâu', 'gửi tiền về việt nam kiểu gì', 'đổi chủ kiểu gì', 'mấy giờ rồi', 'hôm nay thứ mấy', 'đi hong kong bằng gì', 'nạp thẻ macau pass ở đâu', 'xe đạp điện có được lên xe buýt không', 'người già đi xe buýt có miễn phí không', 'bị đuổi việc phải đi đâu', 'đi vệ sinh ở đâu', 'quán phở gần đây', 'gần đây có gì ăn', 'mang bầu mấy tháng thì được nghỉ', 'đăng tin kiểu gì', 'xe cứu thương gọi số mấy', 'tới tháng chưa lãnh lương thì sao', 'đi chợ ở đâu rẻ', 'ra ngoài chơi có gì vui', 'về nước cần giấy gì', 'đổi hộ chiếu mất bao lâu', 'từ chối tăng ca được không', 'nghỉ từ mùng 1 tới mùng 5 có lương không', 'bên nào bán sim rẻ', 'cách nấu phở', 'ở đây có ai người nghệ an không', 'sau khi nghỉ việc mấy ngày phải về'];

const HEAD = ['sen ơi ', 'cho em hỏi ', 'cho mình hỏi chút ', 'dạ cho con hỏi ', 'có ai biết ', 'ủa ', 'chị ơi ', 'bé sen, ', 'ê sen ', 'xin hỏi ', 'alo ', 'anh chị cho em hỏi ', 'giúp em với, '];
const TAIL = [' vậy', ' ạ', ' vậy sen', ' với ạ', ' nhỉ', ' ta', ' hả sen', ' giúp em với', ' em cảm ơn', ' vậy ạ', '?', ' ???', ' nha'];
const SHORT = [['không$', ['ko', 'k', 'hông', 'hong']], ['xe buýt', ['xe bus', 'bus', 'xe buyt', 'buýt']], ['gì', ['j', 'gì']], ['mấy(?! giờ)', ['mấy', 'bao nhiêu']], ['trạm', ['trạm', 'bến']], ['tới(?! mấy)', ['tới', 'đến', 'qua', 'sang']], ['mình', ['mk', 'em', 'tui']], ['được', ['dc', 'đc']], ['bao nhiêu', ['bn', 'nhiêu']]].map(([a, to]) => [new RegExp(`(?<![\\p{L}\\p{N}])${a}(?![\\p{L}\\p{N}])`, 'giu'), to]);
const bare = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

/** Nơi có thật để hỏi: { name, lat, lng, wide }. */
async function placesToAsk() {
  const { allPlaces } = await import('../js/services/vn-map.js'); const noi = await import('../js/services/noi.js');
  const { ZONES } = await import('../js/data/khu-vuc.js'); const { LANDMARKS } = await import('../js/data/moc-macao.js'); const { readable } = await import('../js/services/bus.js');
  await noi.loadDirectory();
  const out = [];
  const add = (full, p, wide = false) => { const name = full.replace(/\s*\(.*/, '').replace(/ – \d+$/, ''); if (/^cấp cứu/i.test(name)) return; if (p.lat && name && !/[\u4e00-\u9fff]/.test(name) && name.length > 3 && name.split(' ').length <= 7 && !out.some((x) => bare(x.name).toLowerCase() === bare(name).toLowerCase())) out.push({ name, lat: p.lat, lng: p.lng, wide }); };
  for (const z of ZONES) if (z.id !== 'khu-a') for (const name of [z.vi, ...z.pt.split(' / ')]) add(name, { lat: z.at[0], lng: z.at[1] }, true);
  for (const [name, , , [lat, lng]] of LANDMARKS) add(name.replace(/\s*\(.*/, ''), { lat, lng });
  const spoken = { taipa: [22.1553, 113.5570], coloane: [22.1177, 113.5510], cotai: [22.1450, 113.5630], 'sân bay': [22.1569, 113.5722], 'cửa khẩu': [22.2156, 113.5492], 'quan áp': [22.2156, 113.5492], 'bến phà': [22.1973, 113.5589], 'phà taipa': [22.1636, 113.5742], 'cầu hồng kông': [22.2050, 113.5790] };
  for (const [name, [lat, lng]] of Object.entries(spoken)) out.push({ name, lat, lng, wide: true });
  const all = allPlaces([], []).filter((p) => p.lat && !['dong', 'demo'].includes(p.status) && (noi.isShown?.(p) ?? true));
  for (const p of all) if (/tour|office/.test(p.source) || /khách sạn|bệnh viện|trường|bảo tàng|chùa|nhà thờ|công viên/i.test(`${p.type} ${p.name}`)) add(p.name.replace(/\s*\(.*/, ''), p);
  const byName = Map.groupBy(STOPS, (s) => readable(s.zh)); // tên trạm chỉ có ở một chỗ
  for (const [name, list] of byName) if (name && list.length <= 2 && !name.includes(' · ') && (list.length === 1 || metres(...list) < 300)) add(name, list[0]);
  return out;
}

/** Mọi câu hỏi: { loai, ask, turns: [câu…], a, b, n, gps, when, y }. */
export async function make() {
  const places = await placesToAsk();
  let seed = 20261229; const rnd = (n) => { seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) % n; }; const some = (l) => l[rnd(l.length)];
  const out = []; const asked = new Set();
  const typo = (s) => { const w = s.split(' '); const long = w.map((x, i) => [x, i]).filter(([x]) => x.length > 3 && !/\d/.test(x)); if (!long.length) return s; const [x, i] = some(long); const at = 1 + rnd(x.length - 1); return w.with(i, [x.slice(0, at) + x.slice(at + 1), x.slice(0, at) + x[at] + x.slice(at)][rnd(2)]).join(' '); };
  /* Kiểu nói: hỏi thẳng, rào đón, không dấu, viết hoa, viết tắt, gõ sai một chữ. */
  const teen = (s) => (rnd(10) ? s : SHORT.reduce((x, [re, to]) => (rnd(2) ? x : x.replace(re, () => some(to))), s)); // viết tắt chữ hỏi, không đụng tên chỗ
  const dress = (q) => { switch (rnd(9)) { case 0: case 1: case 2: return q; case 3: case 4: return `${some(HEAD)}${q}${some(TAIL)}`; case 5: return bare(q); case 6: return bare(`${some(HEAD)}${q}`); case 7: return q.toUpperCase(); default: return typo(q); } };
  const fill = (s, { a, b, n, c }) => s.replace(/\b[ABNC]\b/g, (x) => ({ A: a?.name ?? a, B: b?.name ?? b, N: n, C: c?.name ?? c })[x]);
  const put = (loai, ask, lines, x = {}) => { const turns = lines.map((s, i) => (i ? fill(s, x) : dress(fill(teen(s), x)))); const key = `${turns}|${x.gps ? `${x.a.lat}${x.a.lng}` : ''}`; if (asked.has(key)) return; asked.add(key); out.push({ loai, ask, when: rnd(8) < 5 ? 0 : 1 + rnd(3), ...x, turns }); };
  const pair = () => { for (;;) { const [a, b] = [some(places), some(places)]; if (metres(a, b) > (a.wide || b.wide ? 1300 : 60)) return { a, b }; } };
  const kinds = Object.keys(TRIP); const weight = kinds.flatMap((k) => Array(k === 'which' || k === 'how' ? 4 : ['count', 'off', 'board', 'side'].includes(k) ? 3 : 1).fill(k));
  for (let i = 0; i < 42000; i++) { const k = some(weight); put('đi từ A tới B', k, [some(TRIP[k])], pair()); }
  for (let i = 0; i < 9000; i++) { const k = some(Object.keys(ONLY)); put('chỉ nói nơi tới, rồi nói đang ở đâu', k, [some(ONLY[k]), some(IAM)], pair()); }
  const where = () => { const s = some(STOPS); return { name: 'đây', lat: s.lat + (rnd(400) - 200) / 111000, lng: s.lng + (rnd(400) - 200) / 103000 }; };
  for (let i = 0; i < 12000; i++) { const k = some(Object.keys(HERE)); let b; let a; do { b = some(places); a = where(); } while (metres(a, b) < (b.wide ? 1300 : 60)); put('từ chỗ đang đứng (định vị)', k, [some(HERE[k])], { a, b, gps: true }); }
  for (let i = 0; i < 4000; i++) put('trạm gần chỗ đang đứng (định vị)', 'near', [some(NEAR_ME)], { a: where(), gps: true });
  for (const a of places) for (const s of NEAR) put('trạm gần một nơi', 'near', [s], { a });
  for (const [s] of BY_ID.values()) for (const q of STOP) put('trạm có xe gì', 'at', [q], { a: { name: s.id, lat: s.lat, lng: s.lng, id: s.id } });
  for (const n of NUMBERS) for (const [k, list] of Object.entries(ROUTE)) for (const s of list) for (let i = 0; i < 2; i++) put('chuyện của một tuyến', k, [s], { n });
  for (let i = 0; i < 8000; i++) { const k = some(Object.keys(LINE)); const d = some(DIRS); const x = pair(); if (rnd(10)) { const at = rnd(d.stops.length - 2); const close = (j) => { const s = STOPS[d.stops[j]]; const near = places.filter((p) => !p.wide && metres(p, s) < 250); return near.length ? some(near) : { name: s.id, lat: s.lat, lng: s.lng, id: s.id }; }; x.a = close(at); x.b = close(at + 1 + rnd(d.stops.length - at - 1)); if (metres(x.a, x.b) < 450) continue; } put('một tuyến từ A tới B', k, [some(LINE[k])], { ...x, n: d.n }); }
  for (let i = 0; i < 4000; i++) { const d = some(DIRS); const at = 1 + rnd(d.stops.length - 2); const s = STOPS[d.stops[at]]; const q = some(NEXT); put('trạm kế tiếp', q.startsWith('trước') ? 'prev' : 'next', [q], { a: { name: s.id, id: s.id, lat: s.lat, lng: s.lng }, n: d.n }); }
  const { STATIONS } = await import('../js/services/tau-dien.js');
  for (const a of STATIONS) for (const b of STATIONS) if (a !== b) for (const [k, list] of Object.entries(RAIL)) for (const s of list) put('tàu điện', k, [s], { a, b });
  for (let i = 0; i < 9000; i++) { const k = some(Object.keys(THEN)); const x = pair(); const c = some(places); if (metres(c, x.a) < 1300 || metres(c, x.b) < 1300) continue; put('hỏi nối', k, [some(TRIP.which), some(THEN[k])], { ...x, c }); }
  for (const q of TRAPS) for (let i = 0; i < 20; i++) put('câu bẫy', '-', [q]);
  return out;
}

/* ----- chấm ----- */
const WHEN = ['2026-12-29T10:00:00+08:00', '2026-12-29T18:30:00+08:00', '2026-12-28T23:50:00+08:00', '2026-12-13T14:00:00+08:00'];
const mins = (c) => { const [h, m] = c.split(':').map(Number); return h * 60 + m; };
/* Tuyến có chạy lúc đó không, đọc thẳng bảng giờ: ngày thường (thứ Hai, thứ Ba) hay Chủ nhật. */
function running(id, when, at = null) {
  const r = RAW.routes.find((x) => x.id.toLowerCase() === id.toLowerCase()); const iso = WHEN[when]; let m = at === null ? mins(iso.slice(11, 16)) : at; let day = new Date(iso).getUTCDay(); if (at !== null && at < mins(iso.slice(11, 16))) day = (day + 1) % 7;
  const rows = (d) => r.times.filter(([p, from]) => from && (d === 0 ? /每日|日/ : d === 6 ? /每日|至六|六、日|^星期六/ : /每日|星期一至/).test(p.replace(/（.*）/, '')));
  const span = ([, a, b]) => { const s = mins(a); const e = mins(b); return [s, e <= s ? e + 1440 : e]; };
  if (!r.times.some((t) => t[1])) return true;
  return rows(day).some((t) => { const [s, e] = span(t); return m >= s && m <= e; }) || rows((day + 6) % 7).some((t) => { const [s, e] = span(t); return m + 1440 >= s && m + 1440 <= e; });
}
const legsIn = (text) => { const on = [...text.matchAll(/^\d\. (?:Đón|Đổi sang) xe (\w+) ở trạm .*?\(mã ([^)]+)\)/gm)]; const off = [...text.matchAll(/Ngồi (\d+) trạm, xuống ở .*?\(mã ([^)]+)\)/g)]; return on.map((m, i) => ({ n: m[1], on: m[2], k: Number(off[i]?.[1]), off: off[i]?.[2] })); };
const realLeg = ({ n, on, off, k }) => DIRS.some((d) => d.n === n.toLowerCase() && d.stops.some((s, i) => STOPS[s].id === on && STOPS[d.stops[i + k]]?.id === off));
/* Khoảng cách từ một chỗ tới trạm, tính theo chỗ đỗ gần nhất. */
const farTo = (id, p) => Math.min(...(BY_ID.get(id) ?? []).map((s) => metres(s, p)));
const stopAt = (id) => BY_ID.get(id)[0];
const closeTo = (p, far) => new Set(STOPS.map((s, i) => [i, metres(s, p)]).filter(([, m]) => m <= far).map(([i]) => i));
/* Có xe đi thẳng không: dò hết mọi tuyến trong dữ liệu gốc. */
function straightRide(a, b, far = 300, n = null) { const [from, to] = [closeTo(a, far), closeTo(b, far)]; return DIRS.filter((d) => (!n || d.n === n) && d.stops.some((s, i) => from.has(s) && i < d.stops.length - 1 && d.stops.slice(i + 1).some((x) => to.has(x)))).map((d) => d.n); }
const usual = (p) => (p.wide ? 1500 : !closeTo(p, 550).size ? 1100 : 760); // nơi không có trạm ở sát bên thì được đi bộ xa hơn
function trip(text, { a, b, ask, n, when, q }) {
  const legs = legsIn(text); const first = text.split('\n')[0]; const head = /không đi thẳng|không tiện đi tàu/.test(first) ? text.split('\n')[1] : first;
  if (!legs.length) {
    if (/đi bộ từ/i.test(text)) { const m = /khoảng ([\d,]+) (m|km)/.exec(text); const far = Number(m[1].replace(',', '.')) * (m[2] === 'km' ? 1000 : 1); return far + 400 * (a.wide || b.wide ? 3 : 1) < metres(a, b) * 0.95 ? 'đi bộ ngắn hơn đường chim bay' : ask === 'walk' || far < 1600 || (metres(a, b) < 900 && !straightRide(a, b, 550).length) ? '' : 'xa mà chỉ khuyên đi bộ'; }
    if (/không thấy xe|chỉ thấy bấy nhiêu|không có trạm|không có xe|chưa thấy/.test(text)) return !a.wide && !b.wide && straightRide(a, b, 250).length ? 'có xe đi thẳng mà nói không có' : '';
    return 'không chỉ được đường';
  }
  for (const l of legs) if (!realLeg(l)) return `sai dữ liệu ${JSON.stringify(l)}`;
  const late = ask === 'now' && /không còn|vẫn có xe N/.test(text); // khuya thì đi bộ xa hơn một chút để có xe đêm
  const reach = (p) => (late ? Math.max(1100, usual(p)) : usual(p));
  if (farTo(legs[0].on, a) > reach(a)) return `trạm đón cách ${Math.round(farTo(legs[0].on, a))} m`;
  if (farTo(legs.at(-1).off, b) > reach(b)) return `trạm xuống cách ${Math.round(farTo(legs.at(-1).off, b))} m`;
  if (legs[1] && metres(stopAt(legs[0].off), stopAt(legs[1].on)) > 350) return 'chỗ đổi xe quá xa';
  if (legs[1] && !a.wide && !b.wide && ask !== 'other') { const go = straightRide(a, b, 250).filter((x) => running(x, when)); if (go.length && legs.every((l) => running(l.n, when)) && !/lúc|đêm|sáng|\d giờ/i.test(q)) return `có xe đi thẳng: ${go}`; }
  const k = legs.reduce((s, l) => s + l.k, 0); const last = legs.at(-1);
  if (n && !/không đi thẳng/.test(first) && legs[0].n.toLowerCase() !== n) return 'chỉ sang xe khác mà không nói';
  if (n && /không đi thẳng/.test(first) && !a.wide && !b.wide && straightRide(a, b, 250, n).length) return `xe ${n} đi thẳng được mà nói không`;
  if (ask === 'count' && !head.includes(`là ${k} trạm`)) return 'câu đầu không nói số trạm';
  if (ask === 'off' && !head.includes(`(mã ${last.off})`)) return 'câu đầu không nói chỗ xuống';
  if (ask === 'board' && !head.includes(`(mã ${legs[0].on})`)) return 'câu đầu không nói chỗ đón';
  if (ask === 'side' && !(head.includes(`(mã ${legs[0].on})`) && /hướng về/.test(head) && /tay trái/.test(text))) return 'câu đầu không nói bên nào';
  if (ask === 'change' && (legs[1] ? !/đổi xe/.test(head) : !/khỏi đổi xe/.test(head))) return 'câu đầu không nói có đổi xe';
  if (ask === 'long' && !/khoảng [\d,]+ k?m/.test(head)) return 'không nói quãng đường';
  if (ask === 'last' && !/chuyến cuối \d/.test(head) && !legs[1]) return 'không nói chuyến cuối';
  if (ask === 'now') { const at = /11 giờ đêm|11 GIO DEM|11 GIỜ ĐÊM/i.test(q) || /11 gio dem/i.test(q) ? 1380 : /^\D*2 gi/i.test(q) ? 120 : /5 gi. s/i.test(q) ? 300 : /n[uử]a [dđ][eê]m/i.test(q) ? 30 : null; const on = legs.every((l) => running(l.n, when, at)); if (on !== !/không còn xe|không chạy|nghỉ/.test(text)) return `giờ chạy sai (${on ? 'có' : 'không'} chạy)`; }
  return '';
}
function near(text, { a, n }) {
  const rows = [...text.matchAll(/^\d\. .*?\(mã ([^)]+)\)(?:, cách khoảng (\d+) m)?(?:, có xe ([^\n]*?))?(?:, xe chạy hướng|$)/gm)];
  if (!rows.length) return 'không kể trạm nào';
  if (!a.wide && farTo(rows[0][1], a) > Math.min(...STOPS.filter((s, i) => DIRS.some((d) => (!n || d.n === n) && d.stops.indexOf(i) >= 0 && d.stops.indexOf(i) < d.stops.length - 1)).map((s) => metres(s, a))) + 90) return `trạm đầu ${rows[0][1]} không phải gần nhất`;
  for (const [, id, , lines] of rows) if (lines) {
    const real = new Set(DIRS.filter((d) => d.stops.some((s, i) => STOPS[s].id === id && i < d.stops.length - 1)).map((d) => d.n)); const [list, more] = lines.split(' và '); const said = list.split(', ').map((x) => x.toLowerCase());
    if (said.some((x) => !real.has(x)) || said.length + Number(more?.match(/\d+/)?.[0] ?? 0) !== real.size) return `xe ở trạm ${id} sai`;
  }
  return '';
}
function route(text, { ask, n, when, q }) {
  const r = RAW.routes.find((x) => x.id === n); const has = (x) => text.toLowerCase().includes(String(x).toLowerCase());
  if (ask === 'fare') return has('6 MOP') ? '' : 'sai giá';
  if (!new RegExp(`(?<![\\w])${n}(?![\\w])`, 'i').test(text)) return 'không nhắc tới tuyến';
  if (ask === 'bridge') { const on = new Set(r.dirs.flatMap((d) => d.stops.map((s) => STOPS[s].id[0]))); return (on.has('M') && on.size > 1) === /^Dạ có/.test(text) ? '' : 'sai chuyện qua cầu'; }
  if (ask === 'total') return r.dirs.every((d) => has(`${d.stops.length} trạm`)) ? '' : 'sai số trạm';
  if (ask === 'stops') return /^Dạ xe 701XS .*Hoành Cầm/.test(text) || (text.match(/,/g)?.length ?? 0) >= 4 ? '' : 'không kể trạm';
  if (ask === 'ends') return has(`mã ${STOPS[r.dirs[0].stops[0]].id}`) && (r.loop || has(`mã ${STOPS[r.dirs[0].stops.at(-1)].id}`)) ? '' : 'sai bến';
  if (ask === 'back') return /chiều ngược|chạy vòng|một chiều/.test(text) ? '' : 'không nói chiều về';
  if (ask === 'live') return /không có vị trí xe thật/.test(text) ? '' : 'không nói thật là không biết';
  if (ask === 'hours') return r.times.some((t) => t[2] && has(t[2])) || !r.times.some((t) => t[1]) ? '' : 'thiếu giờ';
  const at = /11 gi/i.test(q) ? 1380 : /5 gi. s/i.test(q) ? 300 : /3 gi. s/i.test(q) ? 180 : null; const on = running(n, when, at);
  if (!r.times.some((t) => t[1])) return '';
  return on === !/không chạy|nghỉ/.test(text.split('\n')[0]) ? '' : `giờ chạy sai (${on ? 'có' : 'không'} chạy)`;
}
function next(text, { ask, a, n }) {
  const want = DIRS.filter((d) => d.n === n).flatMap((d) => d.stops.map((s, i) => (STOPS[s].id === a.id ? STOPS[d.stops[ask === 'prev' ? i - 1 : i + 1]]?.id : null))).filter(Boolean);
  return want.some((id) => text.includes(`mã ${id}`)) ? '' : `phải là ${want}`;
}
let railTrip;
function rail(text, { ask, a, b }) {
  const x = railTrip(a.id, b.id); const has = (s) => text.includes(s);
  if (ask === 'fare') return has(`${x.fare} pataca`) ? '' : 'sai giá vé'; if (ask === 'count') return has(`${x.count} ga`) ? '' : 'sai số ga';
  if (ask === 'change') return Boolean(x.change.length) === /Đổi tàu/.test(text) ? '' : 'sai chỗ đổi tàu';
  return has(`${x.minutes} phút`) && has(b.name) ? '' : 'sai phút';
}
const RIDE = /^\d\. Đón xe|Dạ (?:trạm|ga tàu điện) gần|chưa lấy được vị trí|chưa biết "|Dạ các tuyến dừng gần|đi bộ từ/;
/** Hỏi và chấm các câu được chọn. */
export async function grade(all, pick) {
  ({ railTrip } = await import('../js/services/tau-dien.js'));
  mock.timers.enable({ apis: ['Date'], now: Date.parse(WHEN[0]) });
  let spot = null;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { geolocation: { getCurrentPosition: (ok, bad) => (spot ? ok({ coords: { latitude: spot.lat, longitude: spot.lng } }) : bad({ code: 1 })) }, permissions: { query: async () => ({ state: 'prompt' }) } } });
  const { dataAnswer, hear, forgetPlace, smallTalk } = await import('../js/services/sen-du-lieu.js');
  await (await import('../js/services/sen-cho-nao.js')).loadSpots();
  const res = [];
  for (const [i, x] of all.entries()) {
    if (!pick(i)) continue;
    mock.timers.setTime(Date.parse(WHEN[x.when])); spot = x.gps ? x.a : null; forgetPlace();
    let a = null; const said = [];
    for (const q of x.turns) { const h = await hear(q); a = smallTalk(q, h) ? { content: 'TÁN GẪU' } : await dataAnswer(h).catch((e) => ({ content: `LỖI ${e.stack.slice(0, 300)}` })); said.push(a?.content ?? null); if (a === null) break; }
    const text = a?.content ?? ''; const q = x.turns.join(' → '); let why = '';
    const x2 = { ...x, q };
    if (x.ask === 'back') [x2.a, x2.b] = [x.b, x.a]; if (x.loai === 'hỏi nối' && x.ask === 'from') x2.a = x.c; if (x.loai === 'hỏi nối' && x.ask === 'to') x2.b = x.c;
    if (/^LỖI/.test(text)) why = 'lỗi';
    else if (x.loai === 'câu bẫy') why = RIDE.test(text) ? 'cướp nhầm câu khác' : '';
    else if (a === null) why = 'AI'; else if (/chưa biết "/.test(text)) why = 'hỏi lại';
    else if (x.loai === 'chuyện của một tuyến') why = route(text, x2); else if (x.loai === 'trạm kế tiếp') why = next(text, x2); else if (x.loai === 'tàu điện') why = rail(text, x2);
    else if (/^trạm/.test(x.loai)) why = near(text, x2); else why = trip(text, x2);
    if (!why && x.gps && !a.private) why = 'câu có vị trí mà không giữ ở máy';
    res.push({ i, loai: x.loai, ask: x.ask, q, kq: ['AI', 'hỏi lại'].includes(why) ? why : why ? 'sai' : 'đúng', why, a: text.replace(/\n/g, ' / ').slice(0, 330) });
  }
  return res;
}

if (process.argv[1] === FILE) {
  const [mode, ...rest] = process.argv.slice(2);
  if (mode === '--phan') {
    boot(); console.warn = () => {};
    const [i, n, mau, lech = 0] = rest[0].split('/').map(Number);
    const all = await make(); const res = await grade(all, (k) => k % n === i && Math.floor(k / n) % mau === lech % mau);
    writeFileSync(`${KEEP}.${i}`, JSON.stringify(res)); process.exit(0);
  } else if (mode === '--xem') {
    const [loai, kq = 'sai', n = 20] = rest;
    const rows = JSON.parse(readFileSync(KEEP)).filter((r) => (loai === '*' || r.loai === loai || r.ask === loai) && r.kq === kq);
    console.log(`${loai} · ${kq}: ${rows.length} câu`); const step = Math.max(1, Math.floor(rows.length / n));
    for (let i = 0; i < rows.length && i < n * step; i += step) console.log(`• ${rows[i].q} ¦ ${rows[i].ask} ¦ ${rows[i].why}\n    ${rows[i].a.slice(0, 260)}`);
  } else {
    const mau = mode === '--mau' ? Number(rest[0]) : 1; const lech = Number(rest[1] ?? 0); const n = Math.min(4, availableParallelism());
    await Promise.all(Array.from({ length: n }, (_, i) => new Promise((done, fail) => spawn(process.execPath, ['--no-warnings', FILE, '--phan', `${i}/${n}/${mau}/${lech}`], { stdio: 'inherit' }).on('exit', (code) => (code ? fail(new Error(`phần ${i} hỏng`)) : done())))));
    const all = Array.from({ length: n }, (_, i) => JSON.parse(readFileSync(`${KEEP}.${i}`))).flat().sort((a, b) => a.i - b.i);
    writeFileSync(KEEP, JSON.stringify(all));
    const line = (name, rows) => console.log(name.padEnd(38), ...['đúng', 'hỏi lại', 'AI', 'sai'].map((kq) => `${kq} ${rows.filter((r) => r.kq === kq).length}`.padEnd(14)));
    for (const loai of new Set(all.map((r) => r.loai))) line(loai, all.filter((r) => r.loai === loai));
    line(`TỔNG ${all.length}`, all);
    console.log([...Map.groupBy(all.filter((r) => r.kq === 'sai'), (r) => r.why.replace(/[\d{].*/, ''))].sort((a, b) => b[1].length - a[1].length).slice(0, 14).map(([k, l]) => `  ${l.length} ${k}`).join('\n'));
  }
}
