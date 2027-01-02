// Sáng nay ở Macao: gom dữ liệu từ những trang đã có rồi đưa cho luật soạn câu (js/core/sang-nay.js), và vẽ thẻ lối vào ở đầu trang Đời sống.
// Không có dịch vụ riêng: thời tiết (services/weather.js), tỷ giá (services/rates.js), tin đăng (services/marketplace.js, có cả bản thật và bản xem thử), Lịch (data/holidays.js).
// Hạn giấy tờ và lịch ca chỉ đọc từ máy này (core/mine.js, khóa 'lich-ca') và không gửi đi đâu.
import { t, lang } from '../core/i18n.js';
import { html } from '../core/html.js';
import { readStore, writeStore } from '../core/storage.js';
import { formatPrice, formatDate, clockIn } from '../core/format.js';
import { todayInMacao, isoOf, dayOf, fromDay } from '../core/lunar.js';
import { readPapers } from '../core/mine.js';
import { cleanBook } from '../core/ca.js';
import { buildMorning, keepRateDay, cleanRateDays, macaoDay, addDays, HOLIDAY_DAYS } from '../core/sang-nay.js';
import { areaName, isDemo, hasFeature } from '../core/config.js';
import { isSeeking } from '../data/goi-y.js';
import { eventsFrom } from '../data/holidays.js';
import { getWeather, getForecast, checkWeather, onWeather, codeOf, skyOf } from '../services/weather.js';
import { FOREIGN, getRates, checkRates, onRates, homeCode } from '../services/rates.js';
import { searchListings } from '../services/marketplace.js';
import { getUser } from '../services/session.js';
import { getArea } from './actions.js';
import { warningName } from './today.js';
import { paperName } from './papers.js';
import { say } from './lunar-text.js';
import { icon } from './icons.js';

const RATE_DAYS = 'sangNayRates'; // sổ tỷ giá mỗi ngày một bản, chỉ trên máy này
const NEW_FOR = 24 * 3600000;
const NEW_KEEP = 10 * 60000; // trong 10 phút không hỏi lại danh sách tin
const NEW_MAX = 40;
const low = (text) => (text ? text.toLocaleLowerCase() : '');
const two = (n) => String(n).padStart(2, '0');

const TOOLS = {
  money: (n, code) => (code === 'VND' && lang === 'vi' ? `${formatPrice(n)} đ` : `${formatPrice(n)} ${code}`),
  date: (iso) => formatDate(iso),
  dayLong: (iso) => { const day = dayOf(iso); const { d, m } = fromDay(day); return `${say(day, { weekday: 'long' })} ${two(d)}/${two(m)}`; },
  hours: (n) => formatPrice(n),
};

/* ---- Tin mới trong 24 giờ: một lượt gọi danh sách sẵn có, theo khu vực đã chọn ---- */
let fresh = null; // { area, at, data }
let asking = null;
let friendFresh = null; // { uid, at, data }
let friendAsking = null;
const listeners = new Set();
const tell = () => listeners.forEach((fn) => fn());
/** Hỏi số lời mời kết bạn và bạn bè đang bật Quanh đây (chỉ khi cờ banBe bật và đã đăng nhập). */
export function checkFriends(now = Date.now()) {
  const uid = getUser()?.id ?? '';
  if (!hasFeature('banBe') || isDemo || !uid) return;
  if (friendAsking || (friendFresh && friendFresh.uid === uid && now - friendFresh.at < 300000 && now >= friendFresh.at)) return;
  friendAsking = Promise.all([
    import('../services/friends.js').then((m) => m.countIncomingRequests()).catch(() => 0),
    hasFeature('quanhDay') ? import('../services/near.js').then((m) => m.listNear()).then((r) => r.items.filter((n) => !n.isMine && n.isFriend).length).catch(() => 0) : 0,
  ]).then(([requests, near]) => {
    friendFresh = { uid, at: now, data: { requests, near } };
  }).finally(() => { friendAsking = null; tell(); });
}
/** Hỏi danh sách tin một lần (nếu bản đang giữ đã cũ hoặc khác khu vực). Hỏng thì coi như không có gì để nói, không báo lỗi. */
export function checkNew(now = Date.now()) {
  const area = getArea();
  if (asking || (fresh && fresh.area === area && now - fresh.at < NEW_KEEP && now >= fresh.at)) return;
  const me = getUser()?.id;
  asking = searchListings({ area, since: new Date(now - NEW_FOR).toISOString(), pageSize: NEW_MAX }).then(({ items }) => {
    const mine = (l) => Boolean(me) && l.ownerId === me;
    const pick = (slug) => items.filter((l) => l.category === slug && !isSeeking(l) && !mine(l));
    const jobs = pick('viec-lam');
    const pays = jobs.filter((l) => l.price > 0 && l.currency === 'MOP' && l.attributes?.payPer === 'tháng').map((l) => l.price);
    fresh = { area, at: now, data: { area: area ? areaName(area) : '', jobs: jobs.length, rooms: pick('tim-tro').length, payFrom: pays.length ? Math.min(...pays) : null } };
  }).catch((error) => { console.warn('Sáng nay: không đọc được tin mới:', error?.message); fresh = { area, at: now, data: null }; })
    .finally(() => { asking = null; tell(); });
}

/* ---- Gom dữ liệu ---- */
function weatherNow(now) {
  const { data, alerts, old } = getWeather(now);
  const { days, today } = getForecast(now);
  const d = days.find((x) => x.date === today);
  const code = d && codeOf(d);
  const sky = data && !old ? skyOf(data.sky) : null;
  return {
    warnings: (alerts?.warnings ?? []).map((w) => ({ name: warningName(w), kind: w.kind, level: Number(/^\d+/.exec(w.code ?? '')?.[0] ?? 0) })),
    warningsOld: Boolean(alerts?.old), warningsAt: alerts ? clockIn('Asia/Macau', new Date(alerts.readAt)) : '',
    today: d ? { low: d.temp.low, high: d.temp.high, art: code.art, sky: code.key ? low(t(`weather.sky.${code.key}`)) : '' } : null,
    now: data && !old ? { temp: data.temp, humidity: data.humidity, sky: sky?.key ? low(t(`weather.sky.${sky.key}`)) : '' } : null,
  };
}
function ratesNow() {
  const { data, status } = getRates();
  if (!data || status === 'none' || status === 'unverified') return null;
  const before = cleanRateDays(readStore(RATE_DAYS, []));
  const history = keepRateDay(before, data);
  if (JSON.stringify(history) !== JSON.stringify(before)) writeStore(RATE_DAYS, history);
  const view = readStore('ratesView', {}); // đồng tiền người dùng đã chọn ở trang Tỷ giá (ui/rates.js)
  const home = homeCode();
  return { code: FOREIGN.includes(view?.code) ? view.code : 'MOP', to: data.rates[home] > 0 ? home : 'VND', today: { d: macaoDay(data.updatedAt), r: data.rates }, updatedAt: data.updatedAt, history };
}
function shiftNow(today) {
  const days = cleanBook(readStore('lich-ca', null)?.days);
  return { today: days[today] ?? null, tomorrow: days[addDays(today, 1)] ?? null };
}
const pinsNow = () => {
  if (!hasFeature('banDoCaNhan')) return [];
  const uid = getUser()?.id;
  if (uid && hasFeature('banDoDongBo')) {
    const cloud = readStore('my-pins-cloud-cache', null);
    if (cloud?.userId === uid && Array.isArray(cloud.pins)) return cloud.pins;
  }
  const saved = readStore('my-pins', null);
  return Array.isArray(saved) ? saved : [];
};
const rateAlertsNow = () => {
  const saved = readStore('rate-alerts-v1', null);
  return Array.isArray(saved) ? saved : [];
};
const eventsNow = (now) => { const day = todayInMacao(now); return eventsFrom(day).filter((e) => e.day <= day + HOLIDAY_DAYS).map((e) => ({ day: isoOf(e.day), name: e.name, official: Boolean(e.official), must: Boolean(e.must), civil: Boolean(e.civil) })); };

/** Bản tin lúc này, từ những gì đang có trên máy và trong bộ nhớ; không gọi mạng. Gọi checkMorning() để các nguồn tự làm mới. */
export function morning(now = Date.now()) {
  const today = macaoDay(now);
  const uid = getUser()?.id ?? '';
  return buildMorning({
    now, weather: weatherNow(now), rates: ratesNow(), rateAlerts: rateAlertsNow(), papers: readPapers().map((p) => ({ name: paperName(p), kind: p.kind, date: p.date })),
    pins: pinsNow(),
    shift: shiftNow(today), listings: fresh && fresh.area === getArea() ? fresh.data : null, events: eventsNow(now),
    friends: hasFeature('banBe') && friendFresh && friendFresh.uid === uid ? friendFresh.data : null,
  }, TOOLS);
}
export function checkMorning() { checkWeather(); checkRates(); checkNew(); checkFriends(); }

/* ---- Vẽ lại khi nguồn nào có số mới. Mỗi nơi hiện (trang Sáng nay, thẻ ở Đời sống) đăng ký một hàm vẽ; nơi đã rời trang thì tự gỡ. ---- */
const painters = new Set();
let watching = false;
export function watchMorning(isShown, paint) {
  painters.add([isShown, paint]);
  if (watching) return;
  watching = true;
  const run = () => painters.forEach((p) => { if (p[0]()) p[1](); else painters.delete(p); });
  onWeather(run);
  onRates(run);
  listeners.add(run);
}

/* ---- Thẻ lối vào ở đầu trang Đời sống: "Sáng nay ở Macao · N điều nên biết", câu đầu tiên làm dòng phụ. Không có gì thì không vẽ. ---- */
function entry() {
  const { cards } = morning();
  if (!cards.length) return '';
  return html`<a class="sn-entry" href="#/sang-nay" data-sn-link><img src="assets/brand/sen-chao.svg" alt="" width="44" height="44"><span><b>${t('sn.entry', { n: cards.length })}</b><small>${t(...cards[0].main)}</small></span>${icon('chevron-right')}</a>`;
}
export const morningEntry = () => html`<div class="sn-entry-box" data-sn-entry>${entry()}</div>`;
export function mountMorningEntry(root) {
  const box = root.querySelector('[data-sn-entry]');
  if (!box) return;
  let last = box.innerHTML;
  const paint = () => { const next = String(entry()); if (next !== last) { box.innerHTML = last = next; } };
  watchMorning(() => box.isConnected, paint);
  checkMorning();
  paint();
}
