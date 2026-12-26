// Sen trả lời bằng dữ liệu thật của ứng dụng: thời tiết, lễ tết, quán ăn, phòng trọ, việc làm. Đáp ngay, không qua AI.
// Chỉ tải tệp này (và các dữ liệu nặng nó dùng) khi có người trò chuyện.
import { t } from '../core/i18n.js';
import { dataKind } from '../core/sen-nhanh.js';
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
  async food(text) {
    const near = /gần|gan |quanh đây|ở đây/i.test(`${text} `);
    const found = near ? await position() : null;
    const here = found && inMacao(found) ? found : null;
    const list = filterNight(allNight(), { nhom: 'an', xep: here ? 'gan' : '' }, here).slice(0, 3)
      .map((v) => ({ href: v.href, title: v.title, sub: [areaName(v.area), here && v.lat ? t('sen.data.metres', { n: Math.round(metres(here, v) / 10) * 10 }) : ''].filter(Boolean).join(', ') }));
    return reply(t(here ? 'sen.data.foodNear' : near ? 'sen.data.foodNoPlace' : 'sen.data.food'), list, { href: '#/macao-ve-dem?nhom=an', title: t('sen.data.more') });
  },
  room: () => listings('tim-tro', 'sen.data.room'),
  job: () => listings('viec-lam', 'sen.data.job'),
};
async function listings(category, key) {
  const { items } = await searchListings({ category, available: true, pageSize: 3 });
  const list = items.slice(0, 3).map((l) => ({ href: `#/tin/${l.id}`, title: l.title, sub: [areaName(l.area), l.price ? `${l.price} ${l.currency}` : ''].filter(Boolean).join(', ') }));
  return reply(t(list.length ? key : 'sen.data.none'), list, { href: `#/danh-muc/${category}`, title: t('sen.data.more') });
}

/** Trả lời từ dữ liệu, hoặc null để AI lo (cũng null khi tải dữ liệu hỏng). */
export async function dataAnswer(text) {
  const kind = dataKind(text);
  return kind ? ANSWERS[kind](text).catch(() => null) : null;
}

/** Vài dòng về hôm nay gửi kèm cho AI, để AI trò chuyện đúng ngày giờ, thời tiết. */
export function todayFacts() {
  const today = todayInMacao();
  return [`Hôm nay ${dayText(today)}, âm lịch ${lunarText(toLunar(today, 'vi'))}.`, ...weatherLines(), `Sắp tới: ${holidayLines(today, 3).join('; ')}.`].join(' ').slice(0, 600);
}
