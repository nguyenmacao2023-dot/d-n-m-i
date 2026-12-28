// Sen trả lời bằng dữ liệu thật của ứng dụng: thời tiết, lễ tết, quán ăn, phòng trọ, việc làm. Đáp ngay, không qua AI.
// Chỉ tải tệp này (và các dữ liệu nặng nó dùng) khi có người trò chuyện.
import { t, lang } from '../core/i18n.js';
import { dataKind, parseMoney, filtersOf, pageToOpen, pickNumber, isEmergency, inDespair, phraseAsked, itemWanted, busAsked, officeAsked, taskAsked, refine, countdownTo, sum, paperAsked, briefAsked, inboxAsked, teaseAsked, suggestAsked, saidYes } from '../core/sen-nhanh.js';
import { getRates, refreshRates, vndPer } from './rates.js';
import { clockIn, macaoToday as isoToday } from '../core/format.js';
import { areaName } from '../core/config.js';
import { toLunar, todayInMacao } from '../core/lunar.js';
import { eventsFrom } from '../data/holidays.js';
import { getWeather, refreshWeather, getForecast } from './weather.js';
import { describe, warningName, degrees, weatherTime } from '../ui/today.js';
import { lunarText, untilText, say } from '../ui/lunar-text.js';
import { allNight, filterNight, stateOf } from './night.js';
import { searchListings, countUnread } from './marketplace.js';
import { countMessages } from './chat.js';
import { inMacao, metres, loadBus, signName } from './bus.js';
import { PHRASES } from '../data/phrases.js';
import { SOS_LINES, officesNamed, getOffice } from '../data/gov-places.js';
import { TASKS } from '../data/gov-tasks.js';
import { nearVi } from '../core/jyutping.js';
import { findSpot, placeAsked, spotNear, zoneAround, loadSpots } from './sen-cho-nao.js';
import { zoneName } from './vn-map.js';
import { fold } from '../core/format.js';
import { readPapers } from '../core/mine.js';
import { paperState } from '../core/papers.js';
import { paperName, paperLeft } from '../ui/papers.js';

// Số viết theo ngôn ngữ đang dùng: giọng tiếng Việt đọc "2,000" thành "hai phẩy không".
const number = new Intl.NumberFormat(lang === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 2 });
const formatNumber = (n) => number.format(n);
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
  return [t('sen.data.now', { temp: degrees(data.temp), sky: d.both.toLowerCase(), time: weatherTime(data.observedAt) }).replace(/[,，]\s*(?=[.。]|$)/, ''), // không rõ trời thì bỏ luôn dấu phẩy
    alerts?.warnings.length ? `${t('weather.warning')}: ${alerts.warnings.map(warningName).join('; ')}` : '',
    tomorrow ? t('sen.data.tomorrow', { low: degrees(tomorrow.temp.low), high: degrees(tomorrow.temp.high) }) : ''].filter(Boolean);
}
const reply = (intro, items, more) => ({ content: [intro, ...items.map((x, i) => `${i + 1}. ${x.title}${x.sub ? ` · ${x.sub}` : ''}`)].join('\n'), topic: '', cards: [...items.map(({ href, title }) => ({ href, title })), more] });

// Danh sách vừa đưa ra, để hỏi tiếp "còn nữa không" hay "cái thứ hai".
let last = null; // { intro, items, more, from }
const text_ = (content, cards = []) => ({ content, topic: '', cards });
function list(intro, items, more, onDevice = false) {
  last = { intro, items, more, from: 0, onDevice };
  return page();
}
// Gợi ý câu hỏi nối: chỉ đưa câu mà lúc này Sen làm được.
const chips = (...names) => names.filter(Boolean).map((name) => t(`sen.chip.${name}`));
function page() {
  const found = last.items.length > last.from;
  const listing = /#\/danh-muc\//.test(last.more.href);
  return { ...reply(last.intro, last.items.slice(last.from, last.from + 3), last.more), ...(last.onDevice && { onDevice: true }),
    next: chips(found && last.items.length > last.from + 3 && 'more', found && 'first', listing && 'cheaper', listing && 'taipa') };
}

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

const sos = () => text_(t('sen.data.sos'), SOS_LINES.slice(0, 3).map(([number]) => ({ href: `tel:${number}`, title: t('sen.data.call', { n: number }) })));

// Chọn câu có nghĩa gần nhất với lời hỏi: chung nhiều chữ nhất, câu ngắn hơn thắng.
function phrase(wanted) {
  const words = wanted.split(' ').filter(Boolean);
  const all = [{ href: '#/cau-noi', title: t('sen.data.openPhrases') }];
  if (!words.length) return text_(t('sen.data.phraseAsk'), all);
  const best = PHRASES.flatMap((g) => g.list).map((p) => {
    const meaning = fold(p[2]).replace(/[^a-z0-9]+/g, ' ').trim().split(' ');
    const hit = words.filter((w) => meaning.includes(w)).length;
    return { p, hit, score: hit / words.length + hit / meaning.length };
  }).sort((a, b) => b.score - a.score)[0];
  if (best.hit / words.length < 0.6) return text_(t('sen.data.noPhrase'), all);
  const [zh, sound, vi] = best.p;
  // `say`: bản đọc bằng giọng tiếng Việt, bỏ chữ Hán. `yue`: phần đọc bằng giọng Quảng Đông.
  const near = nearVi(sound);
  return { ...text_(t('sen.data.phrase', { vi, zh, sound: near }), all), say: t('sen.data.phraseSay', { vi, sound: near }), yue: zh };
}

// Thủ tục chép từ gov.mo (data/gov-tasks.js): Sen chỉ đọc lại, không thêm lời khuyên.
function task(id) {
  const x = TASKS.find((one) => one.id === id);
  if (!x) return null;
  const place = x.at.map(getOffice).find(Boolean);
  const phone = place?.tel?.[0]?.[0];
  const head = [t('sen.data.task', { title: x.title }), x.who, x.docs.length ? t('sen.data.taskDocs', { docs: x.docs.join('; ') }) : '', x.fee ? t('sen.data.taskFee', { fee: x.fee }) : '', place ? t('sen.data.taskPlace', { name: place.name }) : ''].filter(Boolean);
  const checked = x.checked.split('-').reverse().join('/');
  return { ...text_([...head, ...x.steps.map((step, i) => `${i + 1}. ${step}`), t('sen.data.taskSource', { date: checked })].join('\n'),
    [{ href: `#/co-quan?viec=${id}`, title: t('sen.data.openTask') }, ...(phone ? [{ href: `tel:${phone.replace(/[^\d+]/g, '')}`, title: t('sen.data.call', { n: phone }) }] : [])]),
  say: [...head, t('sen.data.taskSay')].join(' \n') }; // các bước dài: để người nghe tự xem trên màn hình
}

async function selling(q) {
  const { items } = await searchListings({ q, available: true, pageSize: 12 });
  const found = items.map((x) => ({ href: `#/tin/${x.id}`, title: x.title, sub: areaName(x.area) }));
  const more = { href: `#/kham-pha?q=${encodeURIComponent(q)}`, title: t('sen.data.more') };
  return list(t(found.length ? 'sen.data.selling' : 'sen.data.noneSelling', { q }), found, more);
}

async function bus(number) {
  const { routes } = await loadBus();
  const route = routes.find((r) => fold(r.id) === number);
  if (!route) return text_(t('sen.data.noBus', { n: number.toUpperCase() }), [{ href: '#/xe-buyt', title: t('sen.data.openBus') }]);
  const { from, to } = route.dirs[0];
  const name = (zh) => signName(zh) || zh;
  return text_(t(route.loop ? 'sen.data.busLoop' : 'sen.data.bus', { n: route.id, from: name(from), to: name(to) }), [{ href: `#/xe-buyt/tuyen/${encodeURIComponent(route.id)}`, title: t('sen.data.openRoute') }]);
}

function office(first) {
  if (!first) return null;
  const phone = first.tel?.[0]?.[0];
  const cards = [{ href: first.href, title: t('sen.data.openOffice') }, ...(phone ? [{ href: `tel:${phone.replace(/[^\d+]/g, '')}`, title: t('sen.data.call', { n: phone }) }] : [])];
  return text_(t('sen.data.office', { name: first.name, address: [first.addr?.[0]].flat()[0] ?? '' }), cards);
}

/* Chỗ được nhắc trong câu đang trả lời (kết quả của findSpot), để tìm quán, tìm phòng quanh đó và để AI hiểu đúng tên. */
let about = null;
loadSpots().catch(() => {}); // nạp trước, lúc hỏi khỏi chờ
/* Chữ Hán chỉ để nhìn đối chiếu với biển đường, giọng đọc tiếng Việt không đọc được. */
const unread = (text) => text.replace(/[\p{Script=Han}・]+/gu, '').replace(/\(\s*\)/g, '').replace(/ +(?=[.,)])|(?<=\() +/g, '').replace(/ {2,}/g, ' ');
const mapCard = (spot) => ({ href: spot.kind === 'zone' ? `#/ban-do?vung=${spot.id}` : spot.href ?? `#/ban-do?vung=${zoneAround(spot)?.id ?? ''}`, title: t(spot.kind === 'zone' || !spot.href ? 'sen.data.openZone' : 'sen.data.openSpot', { name: spot.name }) });
const noYes = (line) => { const rest = line.replace(/^Dạ,? /, ''); return rest[0].toUpperCase() + rest.slice(1); };
/** Chỗ này ở đâu. Nghe không chắc thì nói là đang đoán; giống hai chỗ thì đưa cả hai cho người ta chọn. */
function place({ spot, sure, rival }) {
  if (rival) return text_(t('sen.data.guessTwo', { a: spot.name, b: rival.name }), [mapCard(spot), mapCard(rival)]);
  // Đã mở đầu bằng câu đoán hay lời báo thì bỏ chữ "Dạ" của câu sau cho khỏi lặp.
  const after = (line) => (sure ? line : `${t('sen.data.guess', { name: spot.name })} ${noYes(line)}`);
  if (spot.kind === 'office') { const found = office(getOffice(spot.id)); if (found) return { ...found, content: after(found.content) }; }
  const zone = zoneAround(spot);
  const line = spot.kind === 'zone' ? t('sen.data.zone', { name: spot.name, area: areaName(spot.area), real: `${spot.pt} (${spot.zh})` })
    : t('sen.data.spot', { name: spot.name, where: [spot.address, zone && zoneName(zone), spot.area && areaName(spot.area)].filter(Boolean).join(', ') || 'Macao' });
  return { ...text_(after(line), [mapCard(spot)]), say: unread(after(line)) };
}

async function tomorrowWeather() {
  if (!getForecast().tomorrow) await refreshWeather().catch(() => {});
  const { tomorrow } = getForecast();
  const card = [{ href: '#/thoi-tiet', title: t('sen.data.openWeather') }];
  if (!tomorrow) return text_(t('sen.data.noWeather'), card);
  return text_(t('sen.data.tomorrow', { low: degrees(tomorrow.temp.low), high: degrees(tomorrow.temp.high) }), card);
}

function countdown(id) {
  const today = todayInMacao();
  const event = eventsFrom(today).find((e) => e.id === id);
  if (!event) return null;
  return text_(t('sen.data.countdown', { name: event.name, day: dayText(event.day), left: untilText(event.day, today).toLowerCase() }), [{ href: '#/lich', title: t('sen.data.openCalendar') }]);
}

// Hạn giấy tờ chỉ nằm trên máy này: câu trả lời mang dấu `private` để không bao giờ gửi kèm cho AI.
const paperLine = (p) => `${paperName(p)}: ${paperLeft(p).toLowerCase()}`;
function papers({ kind }) {
  const mine = readPapers().filter((p) => !kind || p.kind === kind);
  const card = [{ href: '#/giay-to', title: t('sen.data.openPapers') }];
  if (!mine.length) return text_(t('sen.data.noPapers'), card);
  return { ...text_([t('sen.data.papers'), ...mine.slice(0, 5).map(paperLine)].join('\n'), card), private: true };
}
async function brief() {
  await Promise.all([getWeather().data ? null : refreshWeather().catch(() => {}), getRates().data ? null : refreshRates().catch(() => {})]);
  const today = todayInMacao();
  const { data } = getRates();
  const due = readPapers().filter((p) => paperState(p, isoToday()) !== 'ok').slice(0, 2);
  const lines = [t('sen.data.briefHead', { day: dayText(today), lunar: lunarText(toLunar(today, 'vi')) }), ...weatherLines(), ...holidayLines(today, 1).map((name) => t('sen.data.soon', { name })),
    data ? t('sen.data.money', { from: '1 MOP', to: `${formatNumber(Math.round(vndPer(data, 'MOP')))} VND` }).split('~')[0] : '', ...due.map(paperLine)];
  return { ...text_(lines.filter(Boolean).join('\n'), [{ href: '#/thoi-tiet', title: t('sen.data.openWeather') }, { href: '#/giay-to', title: t('sen.data.openPapers') }]), private: due.length > 0, next: chips('tomorrow', 'tet') };
}

async function inbox() {
  const [messages, notices] = await Promise.all([countMessages(), countUnread()]);
  const cards = [{ href: '#/tai-khoan/tin-nhan', title: t('sen.data.openInbox') }, { href: '#/thong-bao', title: t('sen.data.openNotices') }];
  return text_(t(messages || notices ? 'sen.data.inbox' : 'sen.data.noInbox', { messages, notices }), cards);
}

/* ----- trêu qua trêu lại, rồi khéo rủ dùng thử ứng dụng ----- */
const turn = {};
/** Các câu `key0`, `key1`… lần lượt, để hỏi lại không nghe y một câu. */
const vary = (key, n) => { turn[key] = ((turn[key] ?? Math.floor(Math.random() * n)) + 1) % n; return t(`${key}${turn[key]}`); };
// Lời rủ đang chờ trả lời: người ta "ừ" thì Sen làm luôn. Chỉ có hiệu lực cho đúng câu kế tiếp.
let offer = null;
function nextOffer() {
  const hour = Number(clockIn('Asia/Macau', new Date()).slice(0, 2));
  const { data } = getWeather();
  const meal = (hour >= 10 && hour < 13) || (hour >= 17 && hour < 22);
  const names = [meal && 'food', data && (data.temp < 15 || data.temp > 31) && 'weather', 'suggest', 'tet', 'room', !meal && 'food'].filter(Boolean);
  turn.offer = ((turn.offer ?? -1) + 1) % names.length;
  return names[turn.offer];
}
function invite() {
  const name = nextOffer();
  offer = t(`sen.chip.${name}`);
  return { line: t(`sen.offer.${name}`), next: chips(name, name !== 'suggest' && 'suggest', name !== 'brief' && 'brief') };
}
function banter(line) {
  const { line: ask, next } = invite();
  return { ...text_(`${line} ${ask}`), next };
}
/** Câu vừa rồi đi thẳng tới AI: lời rủ và chỗ nhắc tới trước đó hết hiệu lực. */
export const forgetOffer = () => { offer = null; about = null; };
/** AI vừa rủ một việc: nhớ lại để "ừ" là làm, và đưa thành nút. Không phải câu tra cứu thì bỏ. */
export function propose(text) {
  if (!text || pageToOpen(text) || pickNumber(text)) return [];
  offer = text;
  return [text[0].toUpperCase() + text.slice(1), ...chips('suggest')];
}
/** Gợi ý từ dữ liệu thật lúc này: một quán ăn, vài tin mới, một dịp sắp tới. */
async function suggest() {
  const [fresh] = await Promise.all([searchListings({ available: true, pageSize: 2 }).catch(() => ({ items: [] })), getWeather().data ? null : refreshWeather().catch(() => {})]);
  const eats = filterNight(allNight(), { nhom: 'an' }, null).filter((v) => !['shut', 'closed'].includes(stateOf(v))); // đừng rủ tới quán đang đóng
  const places = eats.length ? [eats[(turn.eat = ((turn.eat ?? Math.floor(Math.random() * eats.length)) + 1) % eats.length)]] : [];
  const items = [...places.map((v) => ({ href: v.href, title: v.title, sub: [t('sen.data.tryEat'), areaName(v.area)].filter(Boolean).join(', ') })),
    ...fresh.items.map((l) => ({ href: `#/tin/${l.id}`, title: l.title, sub: [t('sen.data.justIn'), l.price ? `${formatNumber(l.price)} ${l.currency}` : ''].filter(Boolean).join(', ') }))];
  const { data } = getWeather();
  const mood = !data ? 'any' : data.temp < 15 ? 'cold' : data.temp > 31 ? 'hot' : 'any';
  const found = list(t(`sen.data.suggest.${mood}`, { temp: data ? degrees(data.temp) : '' }), items, { href: '#/kham-pha', title: t('sen.data.more') });
  return { ...found, next: chips('suggest', 'food', 'brief') };
}

const ANSWERS = {
  async weather(text) {
    if (/\b(ngày mai|mai)\b/i.test(text)) return tomorrowWeather();
    if (!getWeather().data) await refreshWeather().catch(() => {});
    const lines = weatherLines();
    return { content: lines.length ? [t('sen.data.weather'), ...lines].join('\n') : t('sen.data.noWeather'), topic: '', cards: [{ href: '#/thoi-tiet', title: t('sen.data.openWeather') }], next: chips('tomorrow') };
  },
  async holiday() {
    const today = todayInMacao();
    return { content: [t('sen.data.today', { day: dayText(today), lunar: lunarText(toLunar(today, 'vi')) }), ...holidayLines(today, 3)].join('\n'), topic: '', cards: [{ href: '#/lich', title: t('sen.data.openCalendar') }], next: chips('tet') };
  },
  hello: () => banter(vary('sen.data.hello', 3)),
  thanks: () => text_(t('sen.data.thanks')),
  who: () => text_(t('sen.data.who')),
  joke: () => banter(vary('sen.data.joke', 5)),
  sad: () => text_(t('sen.data.sad'), [{ href: '#/cong-dong', title: t('sen.data.openCommunity') }]),
  praise: () => banter(vary('sen.data.praise', 3)),
  eaten: () => banter(vary('sen.data.eaten', 2)),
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
    const spot = spotNear(text, about);
    const near = !spot && /gần|gan |quanh đây|ở đây/i.test(`${text} `);
    const found = spot?.lat ? spot : near ? await position() : null;
    const here = found && inMacao(found) ? found : null;
    const places = filterNight(allNight(), { nhom: 'an', xep: here ? 'gan' : '' }, here).slice(0, 12)
      .map((v) => ({ href: v.href, title: v.title, sub: [areaName(v.area), here && v.lat ? t('sen.data.metres', { n: Math.round(metres(here, v) / 10) * 10 }) : ''].filter(Boolean).join(', ') }));
    return list(here && spot ? t('sen.data.foodAt', { name: spot.name }) : t(here ? 'sen.data.foodNear' : near ? 'sen.data.foodNoPlace' : 'sen.data.food'), places, { href: '#/macao-ve-dem?nhom=an', title: t('sen.data.more') }, Boolean(here && !spot)); // khoảng cách tính từ chỗ đang đứng: đừng gửi đi tạo tiếng
  },
  room: (text) => listings('tim-tro', 'sen.data.room', withSpot(text)),
  job: (text) => listings('viec-lam', 'sen.data.job', withSpot(text)),
};
// Nhớ lần tìm gần nhất để hỏi nối: "còn ở Taipa thì sao", "rẻ hơn không".
let search = null; // { category, key, filters }
/* Tin chỉ ghi khu vực lớn: nói "ở Cam Lùng" thì tìm cả bán đảo, và nói rõ là vậy. */
function withSpot(text) {
  const filters = filtersOf(text);
  const spot = filters.area ? null : spotNear(text, about);
  return spot?.area ? { ...filters, area: spot.area, spot } : filters;
}
async function listings(category, key, { spot, ...filters }) {
  search = { category, key, filters };
  const { items } = await searchListings({ category, available: true, pageSize: 12, ...filters });
  const found = items.map((l) => ({ href: `#/tin/${l.id}`, title: l.title, sub: [areaName(l.area), l.price ? `${formatNumber(l.price)} ${l.currency}` : ''].filter(Boolean).join(', ') }));
  const none = filters.area || filters.max ? 'sen.data.noneMatch' : 'sen.data.none';
  const intro = t(found.length ? key : none);
  return list(spot && spot.name !== areaName(spot.area) ? `${t('sen.data.areaNote', { name: spot.name, area: areaName(spot.area) })} ${noYes(intro)}` : intro, found, { href: `#/danh-muc/${category}`, title: t('sen.data.more') });
}

/** Trả lời từ dữ liệu, hoặc null để AI lo (cũng null khi tải dữ liệu hỏng). */
export async function dataAnswer(text) {
  try {
    if (inDespair(text)) return { ...sos(), content: t('sen.data.despair') };
    if (isEmergency(text)) return sos(); // khẩn cấp đi trước mọi thứ
    const offered = offer;
    offer = null;
    about = await findSpot(text).then((said) => said && { ...said, text }, () => null);
    if (offered && saidYes(text)) return await dataAnswer(offered);
    const teased = teaseAsked(text);
    if (teased) return banter(vary(`sen.tease.${teased}`, 3));
    if (suggestAsked(text)) return await suggest();
    const wanted = phraseAsked(text);
    if (wanted !== null) return phrase(wanted);
    const number = busAsked(text);
    if (number) return await bus(number);
    if (inboxAsked(text)) return await inbox();
    if (briefAsked(text)) return await brief();
    const job = taskAsked(text);
    if (job) return task(job);
    const paper = paperAsked(text);
    if (paper) return papers(paper);
    const where = officeAsked(text);
    const found = where && !dataKind(text) && office(officesNamed(where)[0]);
    if (found) return found;
    const moved = search && about && /\bthi sao\b|^(sen oi )?(con|the|vay) /.test(fold(text)) && withSpot(text); // đang xem phòng: "còn ở cam lùng thì sao"
    if (moved?.spot) return await listings(search.category, search.key, { ...search.filters, ...moved });
    if (placeAsked(text, about)) return place(about);
    const item = itemWanted(text);
    if (item && !['food', 'room', 'job'].includes(dataKind(text))) return await selling(item);
    const event = countdownTo(text);
    const counted = event && countdown(event);
    if (counted) return counted;
    const math = sum(text);
    if (math) return text_(t('sen.data.sum', { a: formatNumber(math.a), op: math.op, b: formatNumber(math.b), value: formatNumber(math.value) }));
    const narrowed = search && !dataKind(text) && refine(text);
    if (narrowed) return await listings(search.category, search.key, { ...search.filters, ...narrowed });
    const pick = last && pickNumber(text);
    if (pick) { const chosen = last.items[last.from + pick - 1]; if (chosen) return goTo(chosen.href); }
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

/** AI hiểu ý rồi nhờ tra (`look`): chỉ tìm và hiện, không cho AI tự mở trang của người dùng. */
export async function lookUp(look) {
  if (pageToOpen(look) || pickNumber(look)) return null;
  // AI hay viết gọn "quán ăn" mà bỏ mất tên khu người ta vừa nói: thêm lại.
  const spot = about && spotNear(about.text, about);
  const lost = spot && ['food', 'room', 'job'].includes(dataKind(look)) && !filtersOf(look).area && !(await findSpot(look).catch(() => null));
  return dataAnswer(lost ? `${look} ở ${spot.name}` : look);
}

/** Vài dòng về hôm nay gửi kèm cho AI, để AI trò chuyện đúng ngày giờ, thời tiết. */
export function todayFacts() {
  const today = todayInMacao();
  const spot = about && (spotNear(about.text, about) ?? (about.sure ? about.spot : null));
  const where = spot && [spot.kind === 'zone' && `trên bản đồ ghi ${spot.pt}`, spot.area && `ở ${areaName(spot.area)}`].filter(Boolean).join(', ');
  return [spot ? `NGƯỜI HỎI ĐANG NÓI TỚI: ${spot.name}${where && ` (${where})`}. Chữ trong câu hỏi có thể sai vì máy nghe nhầm.` : '', `VIỆC NÊN RỦ: "${t(`sen.chip.${nextOffer()}`).toLowerCase()}".`, `Hôm nay ${dayText(today)}, âm lịch ${lunarText(toLunar(today, 'vi'))}.`, ...weatherLines(), `Sắp tới: ${holidayLines(today, 3).join('; ')}.`].filter(Boolean).join(' ').slice(0, 600);
}
