// Sáng nay ở Macao (#/sang-nay): luật chọn thẻ và soạn câu. Thuần logic: không đọc ghi, không gọi mạng, không dùng AI, không chứa chữ hiển thị.
// Mỗi câu trả về dạng [khóa i18n, tham số]; trang (js/pages/sang-nay.js) chỉ việc dịch. Dữ liệu đầu vào do js/ui/sang-nay.js gom từ những trang đã có.
// Nguyên tắc: thẻ nào không có gì chắc chắn để nói thì không có thẻ đó. Không điền số mẫu, không so sánh khi thiếu số để so.
const HOUR = 3600000;
const DAY = 24 * HOUR;
export const MAX_CARDS = 5;
export const PAPER_DAYS = 60; // hạn giấy tờ trong chừng này ngày thì nhắc
export const PAPER_PAST = 30; // quá hạn hơn chừng này ngày thì thôi nhắc ở đây, như trang Chợ
export const HOLIDAY_DAYS = 7;
export const RATE_KEEP = 20; // số ngày tỷ giá giữ trên máy
export const RATE_RUN = 7; // phải có ít nhất chừng này ngày LIỀN NHAU mới được nói "cao nhất/thấp nhất N ngày"
export const RATE_STALE = 2 * DAY; // bản tỷ giá cũ hơn hai ngày thì không gọi là "hôm nay"

/* ---- Giờ Macao (UTC+8, không đổi giờ mùa hè) ---- */
export const macaoHour = (now) => Math.floor((((now + 8 * HOUR) % DAY) + DAY) % DAY / HOUR);
export const macaoDay = (now) => new Date(now + 8 * HOUR).toISOString().slice(0, 10);
const at = (day) => Date.parse(`${day}T00:00:00Z`);
export const addDays = (day, n) => new Date(at(day) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (from, to) => Math.round((at(to) - at(from)) / DAY);
/** 'sang' 4:00–11:59, 'chieu' 12:00–17:59, 'toi' 18:00–3:59 (nửa đêm vẫn là buổi tối). */
export const partOfDay = (now) => { const h = macaoHour(now); return h >= 4 && h < 12 ? 'sang' : h >= 12 && h < 18 ? 'chieu' : 'toi'; };

/* ---- Tỷ giá: nguồn không cho lịch sử, nên máy tự nhớ mỗi ngày một bản để hôm sau có cái mà so ---- */
const CODES = ['VND', 'HKD', 'CNY', 'USD', 'PHP', 'IDR'];
const isDayText = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(at(d));
export const cleanRateDays = (list) => (Array.isArray(list) ? list : []).filter((x) => isDayText(x?.d) && x.r && Number.isFinite(x.r.VND) && x.r.VND > 0)
  .map((x) => ({ d: x.d, r: Object.fromEntries(CODES.filter((c) => Number.isFinite(x.r[c]) && x.r[c] > 0).map((c) => [c, x.r[c]])) }));
/** Ghi bản tỷ giá đang có vào sổ theo ngày Macao của lần nguồn cập nhật. Trả về sổ mới (ngày cũ trước), hoặc chính sổ cũ nếu không có gì đổi. data: bản của services/rates.js. */
export function keepRateDay(history, data) {
  const list = cleanRateDays(history);
  if (!data?.rates || !(data.updatedAt > 0)) return list;
  const [entry] = cleanRateDays([{ d: macaoDay(data.updatedAt), r: data.rates }]);
  if (!entry) return list;
  const old = list.find((x) => x.d === entry.d);
  if (old && CODES.every((c) => old.r[c] === entry.r[c])) return list;
  return [...list.filter((x) => x.d !== entry.d), entry].sort((a, b) => (a.d < b.d ? -1 : 1)).slice(-RATE_KEEP);
}
/** Một đơn vị `code` bằng bao nhiêu `to` (tính chéo qua MOP), làm tròn như lúc hiển thị: peso hai số lẻ, còn lại số nguyên. */
export function rateValue(r, code, to) {
  const base = code === 'MOP' ? 1 : r?.[code];
  if (!(base > 0) || !(r?.[to] > 0)) return null;
  const digits = to === 'PHP' ? 100 : 1;
  return Math.round((r[to] / base) * digits) / digits;
}
/** So tỷ giá hôm nay với sổ trên máy.
    @returns {{ value: number, before: number|null, trend: 'high'|'low'|'up'|'down'|'same'|null, days: number }|null}
    before: số của đúng ngày liền trước (không có thì null, không lấy ngày xa hơn thế vào chữ "hôm qua"). days: số ngày liền nhau tính tới hôm nay. */
export function rateStory(history, today, code, to) {
  const value = rateValue(today?.r, code, to);
  if (value === null || !isDayText(today.d)) return null;
  const byDay = new Map(cleanRateDays(history).map((x) => [x.d, rateValue(x.r, code, to)]));
  const run = [];
  for (let d = addDays(today.d, -1); byDay.get(d) != null && run.length < 13; d = addDays(d, -1)) run.push(byDay.get(d));
  const before = run[0] ?? null;
  const days = run.length + 1;
  const trend = before === null ? null
    : days >= RATE_RUN && value > Math.max(...run) ? 'high'
      : days >= RATE_RUN && value < Math.min(...run) ? 'low'
        : value > before ? 'up' : value < before ? 'down' : 'same';
  return { value, before, trend, days };
}

/* ---- Từng thẻ. Mỗi hàm trả về null khi không có gì đáng nói. ---- */
const range = ({ low, high }) => `${Math.round(low)}–${Math.round(high)}°C`;
const WET = ['rain', 'storm'];

/** weather: { warnings: [{ name, kind, level }], warningsOld, warningsAt, today: { low, high, art, sky }|null, now: { temp, humidity, sky }|null }. */
function weatherCard(w) {
  if (!w) return null;
  const base = { id: 'weather', icon: 'm-sun', href: '#/thoi-tiet' };
  if (w.warnings?.length) {
    const storm = Math.max(0, ...w.warnings.filter((x) => x.kind === 'typhoon').map((x) => Number(x.level) || 0));
    return { ...base, icon: 'm-storm', tone: 'warn', main: ['sn.wx.warn', { list: w.warnings.map((x) => x.name).join('; ') }],
      sub: w.warningsOld ? ['sn.wx.warnOld', { time: w.warningsAt }] : storm >= 8 ? ['sn.wx.warn8', {}] : ['sn.wx.warnSub', {}] };
  }
  const d = w.today;
  if (d) {
    const wet = WET.includes(d.art);
    const main = wet ? ['sn.wx.rain', { range: range(d) }] : d.sky ? ['sn.wx.sky', { sky: d.sky, range: range(d) }] : ['sn.wx.range', { range: range(d) }];
    const sub = wet ? ['sn.wx.umbrella', {}] : d.high >= 33 ? ['sn.wx.hot', {}] : d.low <= 12 ? ['sn.wx.cold', {}]
      : w.now ? ['sn.wx.now', { temp: Math.round(w.now.temp), n: Math.round(w.now.humidity) }] : ['sn.wx.source', {}];
    return { ...base, main, sub };
  }
  if (w.now) return { ...base, main: w.now.sky ? ['sn.wx.nowSky', { temp: Math.round(w.now.temp), sky: w.now.sky }] : ['sn.wx.nowMain', { temp: Math.round(w.now.temp) }], sub: ['sn.wx.humid', { n: Math.round(w.now.humidity) }] };
  return null;
}

/** rates: { code, to, today: { d, r }, updatedAt, history }. */
function ratesCard(r, now, f) {
  if (!r?.today || !(r.updatedAt > 0) || now - r.updatedAt > RATE_STALE) return null;
  const story = rateStory(r.history, r.today, r.code, r.to);
  if (!story) return null;
  const rate = `1 ${r.code} = ${f.money(story.value, r.to)}`;
  const base = { id: 'rates', icon: 'm-money', href: '#/ty-gia' };
  if (!story.trend) return { ...base, main: ['sn.fx.today', { rate }], sub: ['sn.fx.ref', {}] };
  const main = { high: ['sn.fx.high', { n: story.days }], low: ['sn.fx.low', { n: story.days }], up: ['sn.fx.up', {}], down: ['sn.fx.down', {}], same: ['sn.fx.same', {}] }[story.trend];
  return { ...base, ...(story.trend === 'high' && { tone: 'good' }), main, sub: story.trend === 'same' ? ['sn.fx.rate', { rate }] : ['sn.fx.vs', { rate, old: f.money(story.before, r.to) }] };
}

/** papers: [{ name, kind, date }]. Chỉ nêu cái gấp nhất; còn cái khác thì đếm. */
function papersCard(papers, today, f) {
  const due = (papers ?? []).map((p) => ({ ...p, n: daysBetween(today, p.date) })).filter((p) => p.n <= PAPER_DAYS && p.n >= -PAPER_PAST).sort((a, b) => a.n - b.n);
  const [p, ...rest] = due;
  if (!p) return null;
  const date = f.date(p.date);
  const main = p.n < 0 ? ['sn.pp.past', { name: p.name, n: -p.n }] : p.n === 0 ? ['sn.pp.today', { name: p.name }] : ['sn.pp.left', { name: p.name, n: p.n }];
  const sub = p.n < 0 ? ['sn.pp.pastSub', { date }] : p.kind === 'the-lao-dong' && p.n > 0 ? ['sn.pp.boss', { date }] : rest.length ? ['sn.pp.untilMore', { date, n: rest.length }] : ['sn.pp.until', { date }];
  return { id: 'papers', icon: 'id-card', href: '#/giay-to', ...(p.n <= 7 && { tone: 'warn' }), main, sub };
}

const SHIFT = { ngay: 'day', dem: 'night', gio: 'hours', nghi: 'off' };
/** shift: { today: { k, h }|null, tomorrow: { k, h }|null }. Chỉ có thẻ khi hôm nay đã ghi ca. Trang Lịch ca chưa có ô ngày lương nên không nói gì về ngày lương. */
function shiftCard(s, f) {
  const now = s?.today;
  if (!now || !SHIFT[now.k]) return null;
  const next = s.tomorrow && SHIFT[s.tomorrow.k] ? s.tomorrow : null;
  return { id: 'shift', icon: 'clock', href: '#/lich-ca', main: [`sn.ca.${SHIFT[now.k]}`, { h: f.hours(now.h) }], sub: next ? [`sn.ca.next.${SHIFT[next.k]}`, { h: f.hours(next.h) }] : ['sn.ca.noted', {}] };
}

/** listings: { area: tên khu vực hoặc '', jobs, rooms, payFrom: lương tháng thấp nhất (MOP) trong các việc đó hoặc null }. */
function listingsCard(l, f) {
  const jobs = l?.jobs > 0 ? l.jobs : 0;
  const rooms = l?.rooms > 0 ? l.rooms : 0;
  if (!jobs && !rooms) return null;
  const main = jobs && rooms ? ['sn.new.both', { jobs, rooms }] : jobs ? ['sn.new.jobs', { n: jobs }] : ['sn.new.rooms', { n: rooms }];
  const pay = jobs && l.payFrom > 0 ? f.money(l.payFrom, 'MOP') : '';
  const sub = pay ? (l.area ? ['sn.new.payArea', { area: l.area, pay }] : ['sn.new.pay', { pay }]) : l.area ? ['sn.new.subArea', { area: l.area }] : ['sn.new.sub', {}];
  const go = [jobs && { key: 'sn.new.goJobs', href: '#/danh-muc/viec-lam' }, rooms && { key: 'sn.new.goRooms', href: '#/danh-muc/tim-tro' }].filter(Boolean);
  return { id: 'listings', icon: 'm-work', href: go[0].href, main, sub, go };
}

/** events: [{ day, name, official, must, civil }] từ trang Lịch. Ngày chỉ dành cho công chức thì bỏ qua. */
function holidayCard(events, today, f) {
  const e = (events ?? []).map((x) => ({ ...x, n: daysBetween(today, x.day) })).filter((x) => !x.civil && x.name && x.n >= 0 && x.n <= HOLIDAY_DAYS).sort((a, b) => a.n - b.n || Number(Boolean(b.must)) - Number(Boolean(a.must)) || Number(Boolean(b.official)) - Number(Boolean(a.official)))[0];
  if (!e) return null;
  const date = f.dayLong(e.day);
  return { id: 'holiday', icon: 'm-star', href: `#/lich?ngay=${e.day}`, main: e.n === 0 ? ['sn.le.today', { name: e.name }] : e.n === 1 ? ['sn.le.tomorrow', { name: e.name }] : ['sn.le.in', { name: e.name, n: e.n }],
    sub: e.must ? ['sn.le.must', { date }] : e.official ? ['sn.le.macao', { date }] : ['sn.le.day', { date }] };
}

/** pins: [{ id, title, remindOn, area? }] từ Bản đồ cá nhân trên máy. Chỉ nhắc trong khoảng [-1, 7] ngày. */
function pinsCard(pins, today, f) {
  const due = (Array.isArray(pins) ? pins : [])
    .filter((p) => p?.id && p?.title && isDayText(p.remindOn))
    .map((p) => ({ ...p, n: daysBetween(today, p.remindOn) }))
    .filter((p) => p.n >= -1 && p.n <= HOLIDAY_DAYS)
    .sort((a, b) => a.n - b.n);
  const [p, ...rest] = due;
  if (!p) return null;
  const date = f.date(p.remindOn);
  const main = p.n < 0 ? ['sn.pin.past', { title: p.title }] : p.n === 0 ? ['sn.pin.today', { title: p.title }] : p.n === 1 ? ['sn.pin.tomorrow', { title: p.title }] : ['sn.pin.in', { title: p.title, n: p.n }];
  const sub = rest.length ? ['sn.pin.subMore', { date, n: rest.length }] : ['sn.pin.sub', { date }];
  return { id: 'pins', icon: 'map-pin', href: `#/ban-do-cua-toi?chon=${p.id}`, ...(p.n <= 1 && { tone: 'warn' }), main, sub };
}

/** rateAlerts: [{ id, code, to, direction: 'above'|'below', target }] do người dùng tự đặt trên máy. Chỉ hiện khi đã chạm mốc. */
function rateAlertCard(alerts, rates, f) {
  if (!Array.isArray(alerts) || !alerts.length || !rates?.today?.r) return null;
  const hit = [];
  for (const a of alerts) {
    if (!a || !['above', 'below'].includes(a.direction)) continue;
    const target = Number(a.target);
    if (!Number.isFinite(target) || target <= 0) continue;
    const cur = rateValue(rates.today.r, a.code, a.to);
    if (cur === null) continue;
    if (a.direction === 'above' ? cur >= target : cur <= target) hit.push({ ...a, target, cur });
  }
  const [first, ...rest] = hit;
  if (!first) return null;
  const curNum = first.to === 'VND' || first.to === 'IDR' ? Math.round(first.cur) : Number(first.cur.toFixed(2));
  const rate = `1 ${first.code} = ${f.money(curNum, first.to)}`;
  return {
    id: 'rateAlert', icon: 'm-money', href: '#/ty-gia', tone: 'good',
    main: [first.direction === 'above' ? 'sn.fxa.above' : 'sn.fxa.below', { code: first.code, target: f.money(first.target, first.to) }],
    sub: rest.length ? ['sn.fxa.subMore', { rate, n: rest.length }] : ['sn.fxa.sub', { rate }],
  };
}

/** friends: { requests: số lời mời kết bạn đang chờ, near: số bạn bè đang bật Quanh đây }. */
function friendsCard(fr) {
  const reqs = fr?.requests > 0 ? fr.requests : 0;
  const near = fr?.near > 0 ? fr.near : 0;
  if (!reqs && !near) return null;
  if (reqs) return { id: 'friends', icon: 'users', href: '#/ban-be?muc=loi-moi', main: ['sn.fr.req', { n: reqs }], sub: near ? ['sn.fr.nearMore', { n: near }] : ['sn.fr.reqSub', {}] };
  return { id: 'friends', icon: 'map-pin', href: '#/quanh-day', main: ['sn.fr.near', { n: near }], sub: ['sn.fr.nearSub', {}] };
}

const PLAIN = { money: (n, code) => `${n} ${code}`, date: (d) => d, dayLong: (d) => d, hours: (n) => String(n) };
/** Bản tin của một người vào một lúc.
    input: { now, weather, rates, rateAlerts, papers, pins, shift, listings, events, friends }; phần nào thiếu thì để null.
    tools: cách viết số và ngày theo ngôn ngữ giao diện { money(n, code), date(iso), dayLong(iso), hours(n) }.
    @returns {{ part: 'sang'|'chieu'|'toi', today: string, hello: [string, object], count: [string, object], cards: object[] }}
    Thứ tự là thứ tự quan trọng: thời tiết và bão, tỷ giá, cảnh báo tỷ giá, hạn giấy tờ, ghim nhắc hẹn, ca làm, tin mới, ngày lễ, bạn bè; tối đa MAX_CARDS thẻ. */
export function buildMorning(input, tools = {}) {
  const f = { ...PLAIN, ...tools };
  const now = input?.now ?? Date.now();
  const today = macaoDay(now);
  const part = partOfDay(now);
  const cards = [weatherCard(input?.weather), ratesCard(input?.rates, now, f), rateAlertCard(input?.rateAlerts, input?.rates, f), papersCard(input?.papers, today, f), pinsCard(input?.pins, today, f), shiftCard(input?.shift, f), listingsCard(input?.listings, f), holidayCard(input?.events, today, f), friendsCard(input?.friends)]
    .filter(Boolean).slice(0, MAX_CARDS);
  return { part, today, hello: [`sn.hi.${part}`, {}], count: cards.length ? ['sn.count', { n: cards.length }] : ['sn.none', {}], cards };
}
