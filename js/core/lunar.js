// Lịch âm tính từ thiên văn: ngày sóc (trăng mới) và trung khí, theo Jean Meeus, "Astronomical Algorithms".
//   'vi' lịch âm Việt Nam, tính theo giờ UTC+7.   'zh' lịch âm Trung Quốc, tính theo giờ UTC+8.
// Hai lịch dùng chung quy tắc nhưng khác múi giờ, nên có năm lệch nhau một ngày hoặc một tháng (Tết 2007, Tết 2030).
// Quy tắc: tháng 11 là tháng chứa Đông chí; giữa hai tháng 11 có 13 tháng thì tháng đầu tiên không có trung khí là tháng nhuận.
// Đã đối chiếu từng ngày trong khoảng FIRST_YEAR–LAST_YEAR; ngoài khoảng này ứng dụng không hiện.
const ZONE = { vi: 7, zh: 8 };
export const FIRST_YEAR = 2000;
export const LAST_YEAR = 2050;

const DAY = 86400000;
const RAD = Math.PI / 180;
const JD_1970 = 2440587.5;
const sin = (deg) => Math.sin(deg * RAD);
const cos = (deg) => Math.cos(deg * RAD);

/* Ngày dương là số ngày kể từ 1/1/1970, để cộng trừ không dính tới giờ và múi giờ của máy. */
export const dayNumber = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / DAY);
export const fromDay = (day) => { const x = new Date(day * DAY); return { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate(), weekday: x.getUTCDay() }; };
export const isoOf = (day) => new Date(day * DAY).toISOString().slice(0, 10);
export const dayOf = (iso) => { const [y, m, d] = iso.split('-').map(Number); return dayNumber(y, m, d); };
/** Hôm nay theo giờ Macao, dù máy đặt múi giờ nào. Macao và Trung Quốc cùng UTC+8, không có giờ mùa hè. */
export const todayInMacao = (now = Date.now()) => Math.floor((now + 8 * 3600000) / DAY);

// Chênh lệch giữa giờ thiên văn và giờ quốc tế, tính bằng ngày. Đủ dùng cho 1990–2060.
const deltaT = (jd) => { const t = (jd - 2451545) / 365.25; return (62.92 + 0.32217 * t + 0.005589 * t * t) / 86400; };
const civilDay = (jd, zone) => Math.floor(jd - deltaT(jd) - JD_1970 + zone / 24);

const MOON = [[-0.4072, 0, 1, 0], [0.17241, 1, 0, 0], [0.01608, 0, 2, 0], [0.01039, 0, 0, 2], [0.00739, -1, 1, 0], [-0.00514, 1, 1, 0], [0.00208, 2, 0, 0], [-0.00111, 0, 1, -2], [-0.00057, 0, 1, 2], [0.00056, 1, 2, 0], [-0.00042, 0, 3, 0], [0.00042, 1, 0, 2], [0.00038, 1, 0, -2], [-0.00024, -1, 2, 0], [-0.00007, 2, 1, 0], [0.00004, 0, 2, -2], [0.00004, 3, 0, 0], [0.00003, 1, 1, -2], [0.00003, 0, 2, 2], [-0.00003, 1, 1, 2], [0.00003, -1, 1, 2], [-0.00002, -1, 1, -2], [-0.00002, 1, 3, 0], [0.00002, 0, 4, 0]];
const PLANETS = [[0.000325, 299.77, 0.107408], [0.000165, 251.88, 0.016321], [0.000164, 251.83, 26.651886], [0.000126, 349.42, 36.412478], [0.00011, 84.66, 18.206239], [0.000062, 141.74, 53.303771], [0.00006, 207.14, 2.453732], [0.000056, 154.84, 7.30686], [0.000047, 34.52, 27.261239], [0.000042, 207.19, 0.121824], [0.00004, 291.34, 1.844379], [0.000037, 161.72, 24.198154], [0.000035, 239.56, 25.513099], [0.000023, 331.55, 3.592518]];
/** Thời điểm trăng mới thứ k kể từ 6/1/2000. */
export function newMoon(k) {
  const T = k / 1236.85;
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  const sun = 2.5534 + 29.1053567 * k - 0.0000014 * T * T;
  const moon = 201.5643 + 385.81693528 * k + 0.0107582 * T * T + 0.00001238 * T ** 3;
  const node = 160.7108 + 390.67050284 * k - 0.0016118 * T * T - 0.00000227 * T ** 3;
  let jd = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T - 0.00000015 * T ** 3 - 0.00017 * sin(124.7746 - 1.56375588 * k);
  for (const [size, s, m, f] of MOON) jd += size * E ** Math.abs(s) * sin(s * sun + m * moon + f * node);
  for (const [size, start, speed] of PLANETS) jd += size * sin(start + speed * k);
  return jd;
}

/** Kinh độ biểu kiến của mặt trời, tính bằng độ. */
export function sunLongitude(jd) {
  const T = (jd - 2415020) / 36525;
  const M = 358.47583 + 35999.04975 * T - 0.00015 * T * T;
  const center = (1.91946 - 0.004789 * T - 0.000014 * T * T) * sin(M) + (0.020094 - 0.0001 * T) * sin(2 * M) + 0.000293 * sin(3 * M);
  const pull = 0.00134 * cos(153.23 + 22518.7541 * T) + 0.00154 * cos(216.57 + 45037.5082 * T) + 0.002 * cos(312.69 + 32964.3577 * T) + 0.00179 * sin(350.74 + 445267.1142 * T) + 0.00178 * sin(231.19 + 20.2 * T);
  const seen = 279.69668 + 36000.76892 * T + 0.0003025 * T * T + center + pull - 0.00569 - 0.00479 * sin(259.18 - 1934.142 * T);
  return ((seen % 360) + 360) % 360;
}
/** Thời điểm mặt trời tới kinh độ cho trước trong năm dương y. 15 là Thanh minh, 270 là Đông chí. */
export function solarTerm(y, degree) {
  let jd = JD_1970 + dayNumber(y, 1, 1) + (((degree - 280 + 720) % 360) / 360) * 365.2422;
  for (let i = 0; i < 6; i++) jd += ((degree - sunLongitude(jd) + 540) % 360 - 180) / 360 * 365.2422;
  return jd;
}
export const termDay = (y, degree, kind) => civilDay(solarTerm(y, degree), ZONE[kind]);

const moonDay = (k, zone) => civilDay(newMoon(k), zone);
function moonBefore(day, zone) { // số thứ tự của trăng mới gần nhất không sau ngày này
  let k = Math.floor((day + JD_1970 - 2451550.1) / 29.530588861) + 1;
  while (moonDay(k, zone) > day) k--;
  return k;
}

/* Các tháng từ tháng 11 năm trước tới hết tháng 10 của năm y. */
const spans = new Map();
function monthsOf(y, kind) {
  const key = `${kind}${y}`;
  if (spans.has(key)) return spans.get(key);
  const zone = ZONE[kind];
  const from = moonBefore(termDay(y - 1, 270, kind), zone);
  const to = moonBefore(termDay(y, 270, kind), zone);
  const starts = Array.from({ length: to - from + 1 }, (_, i) => moonDay(from + i, zone));
  const middles = [y - 1, y].flatMap((n) => Array.from({ length: 12 }, (_, i) => termDay(n, i * 30, kind)));
  const leap = to - from === 13 ? starts.findIndex((s, i) => i > 0 && !middles.some((d) => d >= s && d < starts[i + 1])) : -1;
  const list = [];
  for (let i = 0, month = 11; i < to - from; i++) {
    const isLeap = i === leap;
    if (i && !isLeap) month = month % 12 + 1;
    list.push({ start: starts[i], length: starts[i + 1] - starts[i], month, isLeap, year: month >= 11 ? y - 1 : y });
  }
  spans.set(key, list);
  return list;
}

/** Ngày dương (số ngày) sang ngày âm. @returns {{day, month, year, isLeap, length}} length: tháng có 29 hay 30 ngày */
export function toLunar(day, kind = 'vi') {
  const { y } = fromDay(day);
  const m = [...monthsOf(y, kind), ...monthsOf(y + 1, kind)].find((x) => day >= x.start && day < x.start + x.length);
  return { day: day - m.start + 1, month: m.month, year: m.year, isLeap: m.isLeap, length: m.length };
}
/** Ngày âm sang ngày dương; null nếu tháng đó không có ngày này. */
export function fromLunar(year, month, d, kind = 'vi', isLeap = false) {
  const m = [...monthsOf(year, kind), ...monthsOf(year + 1, kind)].find((x) => x.year === year && x.month === month && x.isLeap === isLeap);
  return m && d >= 1 && d <= m.length ? m.start + d - 1 : null;
}
/** Vị trí can (0–9, 0 là Giáp) và chi (0–11, 0 là Tý) của năm âm. */
export const yearCycle = (year) => ({ stem: (year + 6) % 10, branch: (year + 8) % 12 });
