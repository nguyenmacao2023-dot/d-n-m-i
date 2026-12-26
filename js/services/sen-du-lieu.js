// Sen trả lời bằng dữ liệu thật của ứng dụng: thời tiết, lễ tết, quán ăn, phòng trọ, việc làm. Đáp ngay, không qua AI.
// Chỉ tải tệp này (và các dữ liệu nặng nó dùng) khi có người trò chuyện.
import { t } from '../core/i18n.js';
import { dataKind, parseMoney, filtersOf, pageToOpen, pickNumber } from '../core/sen-nhanh.js';
import { getRates, refreshRates, vndPer } from './rates.js';
import { formatNumber, clockIn } from '../core/format.js';
import { areaName } from '../core/config.js';
import { toLunar, todayInMacao } from '../core/lunar.js';
import { eventsFrom } from '../data/holidays.js';
import { getWeather, refreshWeather, getForecast } from './weather.js';
import { describe, warningName, degrees, weatherTime } from '../ui/today.js';
import { lunarText, untilText, say } from '../ui/lunar-text.js';
import { allNight, filterNight } from './night.js';
import { searchListings } from './marketplace.js';
import { inMacao, metres } from './bus.js';

function position() {
  return new Promise((done) => {
    if (!navigator.geolocation) return done(null);
    navigator.geolocation.getCurrentPosition(({ coords }) => done({ lat: coords.latitude, lng: coords.longitude }), () => done(null), { timeout: 6000, maximumAge: 120000 });
  });
}
const dayText = (day) => say(day, { weekday: 'long', day: 'numeric', month: 'numeric' });
const holidayLines = (today, n) => eventsFrom(today).slice(0, n).map((e) => `${e.name}: ${dayText(e.day)} (${untilText(e.day, today).toLowerCase()})`);
function weatherLines() {
  const { data, alerts } = getWeather();
  if (!data) return [];
  const d = describe(data);
  const { tomorrow } = getForecast();
  return [t('sen.data.now', { temp: degrees(data.temp), sky: d.both.toLowerCase(), time: weatherTime(data.observedAt) }),
    alerts?.warnings.length ? `${t('weather.warning')}: ${alerts.warnings.map(warningName).join('; ')}` : '',
    tomorrow ? t('sen.data.tomorrow', { low: degrees(tomorrow.temp.low), high: degrees(tomorrow.temp.high) }) : ''].filter(Boolean);
}
const reply = (intro, items, more) => ({ content: [intro, ...items.map((x, i) => `${i + 1}. ${x.title}${x.sub ? ` · ${x.sub}` : ''}`)].join('\n'), topic: '', cards: [...items.map(({ href, title }) => ({ href, title })), more] });

// Danh sách vừa đưa ra, để hỏi tiếp "còn nữa không" hay "cái thứ hai".
let last = null; // { intro, items, more, from }
const text_ = (content, cards = []) => ({ content, topic: '', cards });
function list(intro, items, more) {
  last = { intro, items, more, from: 0 };
  return page();
}
const page = () => reply(last.intro, last.items.slice(last.from, last.from + 3), last.more);

async function money({ amount, from, to }) {
  if (!getRates().data) await refreshRates().catch(() => {});
  const { data } = getRates();
  const card = { href: '#/ty-gia', title: t('sen.data.openRates') };
  if (!data) return text_(t('sen.data.noRates'), [card]);
  const per = (code) => (code === 'VND' ? 1 : vndPer(data, code));
  const value = (amount * per(from)) / per(to);
  const show = (n, code) => `${formatNumber(code === 'VND' ? Math.round(n / 1000) * 1000 : Math.round(n * 100) / 100)} ${code}`;
  return text_(t('sen.data.money', { from: show(amount, from), to: show(value, to) }), [card]);
}
function goTo(href) {
  setTimeout(() => { location.hash = href; }, 900); // để kịp đọc câu Sen nói
  return text_(t('sen.data.opening'), [{ href, title: t('sen.data.openNow') }]);
}

const ANSWERS = {
  async weather() {
    if (!getWeather().data) await refreshWeather().catch(() => {});
    const lines = weatherLines();
    return { content: lines.length ? [t('sen.data.weather'), ...lines].join('\n') : t('sen.data.noWeather'), topic: '', cards: [{ href: '#/thoi-tiet', title: t('sen.data.openWeather') }] };
  },
  async holiday() {
    const today = todayInMacao();
    return { content: [t('sen.data.today', { day: dayText(today), lunar: lunarText(toLunar(today, 'vi')) }), ...holidayLines(today, 3)].join('\n'), topic: '', cards: [{ href: '#/lich', title: t('sen.data.openCalendar') }] };
  },
  hello: () => text_(t('sen.data.hello')),
  thanks: () => text_(t('sen.data.thanks')),
  who: () => text_(t('sen.data.who')),
  date: () => {
    const today = todayInMacao();
    return text_(t('sen.data.date', { time: clockIn('Asia/Macau', new Date()), day: dayText(today), lunar: lunarText(toLunar(today, 'vi')) }), [{ href: '#/lich', title: t('sen.data.openCalendar') }]);
  },
  more: () => {
    if (!last) return null;
    if (last.from + 3 >= last.items.length) return text_(t('sen.data.noMore'), [last.more]);
    last.from += 3;
    return page();
  },
  async food(text) {
    const near = /gần|gan |quanh đây|ở đây/i.test(`${text} `);
    const found = near ? await position() : null;
    const here = found && inMacao(found) ? found : null;
    const places = filterNight(allNight(), { nhom: 'an', xep: here ? 'gan' : '' }, here).slice(0, 12)
      .map((v) => ({ href: v.href, title: v.title, sub: [areaName(v.area), here && v.lat ? t('sen.data.metres', { n: Math.round(metres(here, v) / 10) * 10 }) : ''].filter(Boolean).join(', ') }));
    return list(t(here ? 'sen.data.foodNear' : near ? 'sen.data.foodNoPlace' : 'sen.data.food'), places, { href: '#/macao-ve-dem?nhom=an', title: t('sen.data.more') });
  },
  room: (text) => listings('tim-tro', 'sen.data.room', filtersOf(text)),
  job: (text) => listings('viec-lam', 'sen.data.job', filtersOf(text)),
};
async function listings(category, key, filters) {
  const { items } = await searchListings({ category, available: true, pageSize: 12, ...filters });
  const found = items.map((l) => ({ href: `#/tin/${l.id}`, title: l.title, sub: [areaName(l.area), l.price ? `${l.price} ${l.currency}` : ''].filter(Boolean).join(', ') }));
  const none = Object.keys(filters).length ? 'sen.data.noneMatch' : 'sen.data.none';
  return list(t(found.length ? key : none), found, { href: `#/danh-muc/${category}`, title: t('sen.data.more') });
}

/** Trả lời từ dữ liệu, hoặc null để AI lo (cũng null khi tải dữ liệu hỏng). */
export async function dataAnswer(text) {
  try {
    const pick = last && pickNumber(text);
    if (pick) { const item = last.items[last.from + pick - 1]; if (item) return goTo(item.href); }
    const href = pageToOpen(text);
    if (href) return goTo(href);
    const exchange = parseMoney(text);
    if (exchange) return await money(exchange);
    const kind = dataKind(text);
    return kind ? await ANSWERS[kind](text) : null;
  } catch {
    return null;
  }
}

/** Vài dòng về hôm nay gửi kèm cho AI, để AI trò chuyện đúng ngày giờ, thời tiết. */
export function todayFacts() {
  const today = todayInMacao();
  return [`Hôm nay ${dayText(today)}, âm lịch ${lunarText(toLunar(today, 'vi'))}.`, ...weatherLines(), `Sắp tới: ${holidayLines(today, 3).join('; ')}.`].join(' ').slice(0, 600);
}
