// Hàm nhỏ chạy trên Vercel: đọc lịch sự kiện của Cục Du lịch Macao (MGTO, macaotourism.gov.mo) và Cổng Chính phủ Macao (gov.mo).
// Chỉ lấy dữ kiện: tên, ngày, giờ, nơi, giá vé, đơn vị tổ chức, liên kết. Không chép bài giới thiệu, không lấy ảnh của nguồn.
// Không dùng khóa, không đụng tới Supabase, không nhận dữ liệu người dùng. Không đọc được thì báo lỗi, không tự điền.
//   /api/events             tháng này và tháng sau
//   /api/events?part=past   tháng trước
//   /api/events?id=14264    chi tiết một sự kiện của MGTO
import { ASK, why, report, moved } from './_nguon.mjs';

const MGTO = 'https://www.macaotourism.gov.mo';
const GOV = 'https://www.gov.mo/en';
const TIMEOUT = 8500;
const BUDGET = 9000; // cả lượt đọc, để hàm trả lời kịp trước giới hạn 10 giây của Vercel
const LANGS = { zh: 'zh-hant', cn: 'zh-hans', en: 'en' };
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', bull: '•', middot: '·', ndash: '–', mdash: '—', hellip: '…', rarr: '→', times: '×', eacute: 'é', iacute: 'í', oacute: 'ó', aacute: 'á', uacute: 'ú', atilde: 'ã', otilde: 'õ', ccedil: 'ç', ecirc: 'ê', acirc: 'â', ocirc: 'ô', Oacute: 'Ó', Eacute: 'É', trade: '™', reg: '®' };
const charOf = (n) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ' '); // mã sai trong một tiêu đề không được làm hỏng cả nguồn
const decode = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, n) => charOf(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => charOf(Number(n))).replace(/&([a-z]+);/gi, (all, n) => NAMED[n] ?? all);
const TAG = /<\/?(?:p|br|a|b|i|u|s|em|strong|span|div|font|small|big|sup|sub|ul|ol|li|h[1-6]|img|table|thead|tbody|tr|td|th|hr|section|article|figure|figcaption|iframe|blockquote|center|time|label|button|svg|path|input|nav|main|header|footer|script|style)(?:\s[^<>]*)?\/?>/gi;
export const clean = (s) => decode(decode(String(s ?? '').replace(TAG, ' '))).replace(/\s+/g, ' ').trim(); // chỉ bỏ thẻ HTML; tên sự kiện có thể chứa <…>

async function get(url, as = 'json') {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT), headers: { ...ASK, Accept: as === 'json' ? 'application/json' : 'text/html' } });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response[as]();
}

/* Tên đã bỏ dấu câu, dùng để nhận ra cùng một sự kiện ở hai tháng (MGTO cấp mã mới mỗi tháng). */
export const plain = (name) => name.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
/** Mã cố định của sự kiện trong ứng dụng, tính từ tên chữ Hán. */
export function keyOf(name) {
  let h = 0x811c9dc5;
  for (const c of new TextEncoder().encode(plain(name))) h = Math.imul(h ^ c, 0x01000193) >>> 0;
  return h.toString(36);
}

const TYPE = { 1: 'festival', 2: 'show', 3: 'sport', 14: 'expo', 5: 'other' };
/* Nhãn phụ: chỉ gắn khi chính chữ của nguồn nói tới. Mẫu thứ nhất xét tên, mẫu thứ hai xét cả đoạn mô tả. */
const TAGS = [
  ['tradition', /春節|農曆|新春|元宵|中秋|端午|龍舟|媽祖|天后誕|土地誕|佛誕|醉龍|哪吒|花燈|廟會|觀音誕|關帝|北帝|朱大仙|聖像出遊/, /慶祝(春節|中秋|端午|元宵)/],
  ['season', /光影|煙花|除夕|倒數|聖誕|新年|冬|Christmas/, /聖誕|光影節|新春|除夕/],
  ['food', /市集|夜市|美食|小食|嘉年華|展銷|啤酒|年貨|消費節/, /市集|夜市|美食節/],
  ['family', /親子|兒童|小童|小朋友|家庭/, /親子|兒童|小童|小朋友|家庭|一家大小/],
];
const CHANGED = [['cancelled', /取消|停辦|cancel/i], ['postponed', /延期|改期|順延|postpone|reschedul/i], ['moved', /更改地點|改於.{0,12}舉行|場地更改/]];

const LABEL = { 時間及地點: 'both', 时间及地点: 'both', 時間: 'time', 时间: 'time', 地點: 'place', 地点: 'place', 票價: 'price', 票价: 'price', 時長: 'length', 时长: 'length', 語言: 'language', 语言: 'language', 主辦機構: 'by', 主办机构: 'by', 查詢電話: 'phone', 查询电话: 'phone', 網址: 'site', 网址: 'site', Email: 'mail', Facebook: 'skip', Instagram: 'skip', WeChat: 'skip' };
const TOKEN = new RegExp(`(?:^|[\\s。）])(${Object.keys(LABEL).join('|')})｜`, 'g');
/** Các mục có nhãn trong đoạn tóm tắt của MGTO, theo thứ tự. */
export function readLabels(text) {
  const marks = [...text.matchAll(TOKEN)];
  return marks.map((m, i) => ({ k: LABEL[m[1]], v: text.slice(m.index + m[0].length, marks[i + 1]?.index ?? text.length).trim() })).filter((x) => x.k !== 'skip' && x.v);
}
const only = (list, k) => { const all = [...new Set(list.filter((x) => x.k === k).map((x) => x.v))]; return all.length === 1 ? all[0] : null; };
const lastOf = (list, k) => list.filter((x) => x.k === k).at(-1)?.v ?? null;
const drop = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== false && !(Array.isArray(v) && !v.length)));

/* Gộp các khoảng ngày chồng hoặc liền nhau. */
const next = (d) => new Date(Date.parse(d) + 86400000).toISOString().slice(0, 10);
export function joinRanges(list) {
  const out = [];
  for (const [a, b] of list.filter(([a, b]) => DATE.test(a) && DATE.test(b) && a <= b).sort((x, y) => (x[0] < y[0] ? -1 : 1))) {
    const last = out.at(-1);
    if (last && a <= next(last[1])) last[1] = b > last[1] ? b : last[1]; else out.push([a, b]);
  }
  return out;
}

const spot = (c) => { const lng = Number(c?.[0]); const lat = Number(c?.[1]); return lat > 22.1 && lat < 22.23 && lng > 113.52 && lng < 113.6 ? { lat, lng } : {}; };
/** Một mục trong danh sách của MGTO, ghép ba ngôn ngữ. */
export function readItem(zh, cn, en, month) {
  const name = clean(zh.name);
  const text = clean(zh.shortDesc);
  const list = readLabels(text);
  const simple = readLabels(clean(cn?.shortDesc));
  const both = (k, f) => { const v = f(list, k); return v && { zh: v.slice(0, 400), cn: f(simple, k)?.slice(0, 400) || v.slice(0, 400) }; };
  const ranges = joinRanges(Array.isArray(zh.eventDateRange) ? zh.eventDateRange : []);
  const place = (zh.location ?? []).map((l, i) => ({ zh: clean(l.name), cn: clean(cn?.location?.[i]?.name) || clean(l.name), en: clean(en?.location?.[i]?.name) || clean(l.name), ...spot(l.coordinate) })).filter((l) => l.zh);
  if (!name || (!ranges.length && !place.some((l) => l.lat))) return null;
  const prices = list.filter((x) => x.k === 'price').map((x) => x.v);
  const intro = text.slice(0, text.search(TOKEN) < 0 ? 600 : text.search(TOKEN)); // đoạn trước các mục có nhãn
  return drop({
    key: keyOf(name), id: Number(zh.id), src: 'mgto', url: `${MGTO}/zh-hant/events/whatson/${Number(zh.id)}`, type: TYPE[zh.types?.[0]?.value] ?? 'other',
    name: { zh: name, cn: clean(cn?.name) || name, en: clean(en?.name) || name }, ranges, always: !ranges.length,
    early: ranges[0]?.[0] === `${month}-01`, // nguồn chỉ liệt kê theo tháng: bắt đầu ngày 1 có thể là đã mở từ trước
    tags: TAGS.filter(([, named, told]) => named.test(name) || told.test(intro)).map(([k]) => k),
    place, time: both('time', only), many: new Set(list.filter((x) => x.k === 'time' || x.k === 'both').map((x) => x.v)).size > 1, spot: both('place', only),
    price: both('price', only), prices: new Set(prices).size > 1,
    free: prices.some((x) => /免費/.test(x.split(/[（(]/)[0])), paid: prices.some((x) => /MOP|澳門幣|購票|售票|票務/.test(x)), book: /須提前|預約|報名|登記/.test(prices.join()), age: /\d+歲/.test(prices.join()), by: both('by', lastOf),
    changed: CHANGED.find(([, words]) => words.test(name) || words.test(intro.slice(0, 60)))?.[0],
  });
}

async function readMonth(month) {
  const [zh, cn, en] = await Promise.all(Object.values(LANGS).map((l) => get(`${MGTO}/api/enf/whatson?lang=${l}&type=&keyword=&m=${month.replace('-', '')}`)));
  if (!Array.isArray(zh?.results)) { if (zh?.resultCount === 0) return null; throw new Error('MGTO: dữ liệu không đúng dạng'); } // tháng chưa công bố
  const by = (d) => new Map((d?.results ?? []).map((x) => [x.id, x]));
  const [c, e] = [by(cn), by(en)];
  return zh.results.map((x) => readItem(x, c.get(x.id), e.get(x.id), month)).filter(Boolean);
}

/** Lịch sự kiện lớn của MGTO: có cả sự kiện chưa chốt ngày. */
export function readCalendar(d, today) {
  if (!Array.isArray(d?.enfs)) throw new Error('MGTO: lịch không đúng dạng');
  return d.enfs.filter((x) => x.isPublicHoliday !== true && x.isPublicHoliday !== 'yes' && x.isPublicHoliday !== '1').map((x) => {
    const days = String(x.eventDate ?? '').split(',').map((p) => p.trim().split('~')).filter(([a]) => DATE.test(a)).map(([a, b = a]) => [a, b]);
    const month = String(x.eventDate ?? '').match(/^\d{4}-\d{2}$/)?.[0];
    return { name: clean(x.name), ranges: joinRanges(days), month, sure: x.datesConfirmed === 'confirmed' };
  }).filter((x) => x.name && (x.ranges.length ? x.ranges.at(-1)[1] >= today : x.month && x.month >= today.slice(0, 7)));
}

/* ---- gov.mo: trang danh sách và trang từng hoạt động (chỉ có bản tiếng Anh) ---- */
export const readGovList = (page) => {
  if (!/class="filter-results/.test(page)) throw new Error('gov.mo: không đọc được danh sách hoạt động');
  return [...page.matchAll(/<li><a href="[^"]*\/event\/(\d+)\/">([\s\S]*?)<\/a><br \/>\s*<time[^>]*datetime="([^" ]*)[\s\S]*?<time[^>]*datetime="([^" ]*)[\s\S]*?<\/li>/g)]
    .map(([, id, name, from, to]) => ({ id: Number(id), name: clean(name), from, to })).filter((x) => x.name && DATE.test(x.from) && DATE.test(x.to) && x.from <= x.to); // có mục nguồn ghi ngày kết thúc trước ngày bắt đầu
};
/** Đoạn đầu trang hoạt động: "20/3/2027│Saturday│19:45", nơi tổ chức, giá vé. Phần giới thiệu bên dưới "From:" không lấy. */
export function readGovPage(page) {
  const body = page.slice(page.indexOf('id="main-content"'));
  const lines = decode(body.slice(0, 20000).replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]*>/g, '\n')).split('\n').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const head = lines.slice(2, Math.max(2, lines.findIndex((x) => x === 'From:')));
  const from = lines[lines.findIndex((x) => x === 'From:') + 1];
  const times = head.filter((x) => /│/.test(x)).map((x) => { const [d, , clock] = x.split('│').map((p) => p.trim()); const m = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); return m && { day: `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`, clock: /\d:\d\d/.test(clock ?? '') ? clock : null }; }).filter(Boolean);
  const rest = head.filter((x) => !/│/.test(x) && !/^\d.*\d{4}$/.test(x));
  const price = rest.find((x) => /^(Tickets?|Free)/i.test(x));
  return { times, price: price?.replace(/^Tickets?:\s*/i, '') ?? null, place: rest.find((x) => x !== price) ?? null, by: from && !/Published/.test(from) ? from : null };
}
/* Tọa độ các nhà hát, công viên mà gov.mo chỉ ghi tên: lấy từ OpenStreetMap. */
const VENUES = [[/Macao Cultural Centre/i, 22.188946, 113.555471, '澳門文化中心'], [/Vasco da Gama Garden/i, 22.196278, 113.546469, '華士古達嘉馬花園']];
const pages = new Map(); // trang đã đọc, giữ trong lúc hàm còn sống
async function readGov(today, now) {
  const until = new Date(now + 120 * 86400000).toISOString().slice(0, 10);
  const list = readGovList(await get(`${GOV}/event-list/?start_date=${today}&end_date=${until}`, 'text')).slice(0, 15);
  await Promise.all(list.map(async (x) => {
    const kept = pages.get(x.id);
    if (kept && now - kept.at < 6 * 3600000) return;
    try { pages.set(x.id, { at: now, data: readGovPage(await get(`${GOV}/event/${x.id}/`, 'text')) }); } catch { /* giữ bản cũ nếu có; không thì mục này chỉ có tên và ngày */ }
  }));
  return list.map((x) => {
    const p = pages.get(x.id)?.data;
    if (/^Schools in Macao/i.test(p?.place ?? '')) return null; // chỉ diễn trong trường học, không mở cho công chúng
    const venue = VENUES.find(([words]) => words.test(p?.place ?? ''));
    const same = (v) => ({ zh: v, cn: v, en: v });
    const text = `${x.name} ${p?.price ?? ''}`;
    return drop({
      key: `gov-${x.id}`, id: x.id, src: 'gov', url: `${GOV}/event/${x.id}/`, type: /concert|opera|play|music|dance|theatre|batik$/i.test(text) || p?.price?.startsWith('MOP') ? 'show' : /exhibition/i.test(text) ? 'expo' : 'other',
      name: same(x.name), ranges: joinRanges(p?.times.length ? p.times.map((s) => [s.day, s.day]) : [[x.from, x.to]]), tags: /famil|child|kid/i.test(text) ? ['family'] : [],
      place: p?.place ? [{ ...same(p.place), ...(venue && { lat: venue[1], lng: venue[2] }) }] : [], days: p?.times.filter((s) => s.clock).map((s) => [s.day, s.clock]),
      price: p?.price && same(p.price), free: /^free/i.test(p?.price ?? ''), paid: /MOP/.test(p?.price ?? ''), by: p?.by && same(p.by),
    });
  }).filter(Boolean);
}

/** Bỏ trùng: cùng tên chữ Hán ở hai tháng thì gộp ngày; mục gov.mo trùng tên tiếng Anh với MGTO thì giữ bản MGTO vì đủ ba ngôn ngữ. */
export function merge(months, gov = []) {
  const all = new Map();
  for (const item of months.flat()) {
    const had = all.get(item.key);
    all.set(item.key, had ? { ...had, ...item, ranges: joinRanges([...(had.ranges ?? []), ...(item.ranges ?? [])]), early: had.early, always: had.always && item.always } : item);
  }
  const names = [...all.values()].map((x) => plain(x.name.en));
  const extra = gov.filter((x) => { const n = plain(x.name.en); return !names.some((m) => m === n || (n.length > 12 && m.includes(n)) || (m.length > 12 && n.includes(m))); });
  return [...all.values(), ...extra].map(drop);
}

const macao = (now) => new Date(now + 8 * 3600000).toISOString().slice(0, 10);
const shift = (month, n) => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };
export async function readEvents(part = '', now = Date.now()) {
  const today = macao(now);
  const month = today.slice(0, 7);
  if (part === 'past') { const list = await readMonth(shift(month, -1)); return { items: merge([list ?? []]).filter((x) => !x.always), months: list ? [shift(month, -1)] : [], unread: [], readAt: new Date(now).toISOString() }; }
  const late = new Promise((_, no) => { setTimeout(() => no(new Error('gov.mo: quá giờ')), BUDGET).unref?.(); });
  const [now1, soon, calendar, gov] = await Promise.allSettled([readMonth(month), readMonth(shift(month, 1)), get(`${MGTO}/api/enf/calendar?lang=zh-hant`).then((d) => readCalendar(d, today)), Promise.race([readGov(today, now), late])]);
  report('sự kiện', Object.fromEntries(Object.entries({ thang: now1, sau: soon, lich: calendar, gov }).flatMap(([k, r]) => (r.status === 'rejected' ? [[k, why(r.reason)]] : []))));
  if (now1.status === 'rejected' && gov.status === 'rejected') return null;
  const items = merge([now1.value ?? [], soon.value ?? []], gov.value ?? []);
  // Sự kiện lớn chưa có trong danh sách tháng: chỉ biết tên và ngày dự kiến.
  const known = items.map((x) => plain(x.name.zh));
  const major = (calendar.value ?? []).filter((x) => !known.some((n) => n.includes(plain(x.name)) || plain(x.name).includes(n)))
    .map((x) => drop({ key: keyOf(x.name), src: 'mgto', url: `${MGTO}/zh-hant/events/calendar`, type: 'festival', name: { zh: x.name, cn: x.name, en: x.name }, ranges: x.ranges, month: x.month, unsure: !x.sure || !x.ranges.length }));
  const unread = [(now1.status === 'rejected' || soon.status === 'rejected' || calendar.status === 'rejected') && 'mgto', gov.status === 'rejected' && 'gov'].filter(Boolean);
  return { items: [...items, ...major], months: [now1.value && month, soon.value && shift(month, 1)].filter(Boolean), unread, readAt: new Date(now).toISOString() };
}

/* ---- Chi tiết một sự kiện: từng chặng, từng khung giờ ---- */
const safe = (url) => (/^https?:\/\/[^\s"'<>]+$/.test(url) ? url : null);
/** Trang chi tiết của MGTO chia khối bằng dòng trống. Dòng có nhãn là dữ kiện, dòng ngắn không nhãn là tên chặng; đoạn giới thiệu dài bỏ qua. */
export function readBlocks(text) {
  const lines = String(text ?? '').replace(/\r?\n/g, '').split(/<br\s*\/?>|<\/p>|<\/li>|<\/h\d>/i).map((raw) => ({ v: clean(raw), links: [...raw.matchAll(/href="([^"]+)"/g)].map((m) => safe(decode(m[1]))).filter(Boolean) }));
  const blocks = [];
  let block = null;
  let open = false;
  for (const { v, links } of lines) {
    if (!v) { open = false; continue; }
    const [hit] = readLabels(v);
    if (!hit && !/^[^｜]{1,12}｜/.test(v)) {
      if (v.length > 60 || /[。！？]$/.test(v)) { open = false; continue; }
      if (!open || block?.rows.length) { block = { head: [], rows: [] }; blocks.push(block); }
      block.head.push(v); open = true;
    } else if (hit) {
      if (!open || !block) { block = { head: [], rows: [] }; blocks.push(block); }
      block.rows.push({ ...hit, ...(links.length && { links: links.slice(0, 6) }) }); open = true;
    }
  }
  return blocks.filter((b) => b.rows.length || b.head.length > 0).slice(0, 30);
}
export async function readDetail(id) {
  const [zh, cn, en] = await Promise.all(Object.values(LANGS).map((l) => get(`${MGTO}/api/enf/whatson/${id}?lang=${l}`)));
  if (!zh?.name || String(zh.id) !== String(id)) throw new Error('MGTO: không có sự kiện này');
  const info = (d) => clean(d?.infos?.address).slice(0, 200);
  return { id: Number(id), key: keyOf(clean(zh.name)), zh: readBlocks(zh.description), cn: readBlocks(cn?.description), address: info(zh) ? { zh: info(zh), cn: info(cn) || info(zh), en: info(en) || info(zh) } : null, readAt: new Date().toISOString() };
}

export default async function handler(request, response) {
  if (request.method !== 'GET' && request.method !== 'HEAD') { response.statusCode = 405; response.setHeader('Allow', 'GET'); response.end(); return; }
  const query = new URL(request.url, 'http://x').searchParams;
  const id = query.get('id');
  const part = query.get('part') ?? '';
  const known = id === null ? ['', 'past'].includes(part) : /^\d{3,7}$/.test(id); // chỉ nhận mã số, không chuyển địa chỉ do người gọi đưa vào
  if (known && moved(request, response, '/api/events', id !== null ? `?id=${id}` : part && `?part=${part}`)) return;
  const data = known ? await (id === null ? readEvents(part) : readDetail(id)).catch(() => null) : null;
  response.statusCode = data ? 200 : known ? 502 : 400;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  // Vercel giữ bản trả lời cho mọi người dùng 30 phút (thiếu nguồn nào thì 3 phút, tháng trước 6 tiếng), nên các trang nguồn không bị hỏi dồn.
  const keep = part === 'past' ? 21600 : data?.unread?.length ? 180 : 1800;
  response.setHeader('Cache-Control', data ? `public, max-age=0, s-maxage=${keep}, stale-while-revalidate=3600` : 'no-store');
  response.end(JSON.stringify(data ?? { error: known ? 'source_unavailable' : 'unknown_request' }));
}
