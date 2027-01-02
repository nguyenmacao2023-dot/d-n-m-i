// Sen trả lời bằng dữ liệu thật của ứng dụng: thời tiết, lễ tết, quán ăn, phòng trọ, việc làm. Đáp ngay, không qua AI.
// Chỉ tải tệp này (và các dữ liệu nặng nó dùng) khi có người trò chuyện.
import { t, lang } from '../core/i18n.js';
import { aboutApp, onlyHow, byCode } from '../core/sen-app.js';
import { factAsked } from '../core/sen-doi-song.js';
import { newsAbout, isSmallTalk, relativeDay, openAsked, tradeAsked, dataKind, parseMoney, ratesAsked, filtersOf, pageToOpen, pickNumber, isEmergency, isBeaten, inDespair, phraseAsked, itemWanted, busAsked, passAsked, twoBuses, nightBusAsked, officeAsked, taskAsked, refine, countdownTo, sum, paperAsked, briefAsked, inboxAsked, teaseAsked, suggestAsked, saidYes, isSure, jobWanted, wantedPlace, tripAsked, translateAsked, lunarAsked, spokenNumbers, busHoursAsked, weatherWhen, timeInVietnam, eventsAsked, newsAsked, strangeWords, postsAsked, aboutList } from '../core/sen-nhanh.js';
import { getRates, refreshRates, vndPer, rate } from './rates.js';
import { clockIn, macaoToday as isoToday } from '../core/format.js';
import { areaName } from '../core/config.js';
import { toLunar, fromLunar, todayInMacao, yearCycle } from '../core/lunar.js';
import { topicSteps } from '../data/guide.js';
import { eventsFrom } from '../data/holidays.js';
import { getArticle } from '../data/law.js';
import { getWeather, refreshWeather, getForecast } from './weather.js';
import { describe, warningName, degrees, weatherTime, span } from '../ui/today.js';
import { lunarText, untilText, say, yearName } from '../ui/lunar-text.js';
import { allNight, filterNight, stateOf, findNight, closesAt } from './night.js';
import { searchListings, countUnread } from './marketplace.js';
import { countMessages } from './chat.js';
import { inMacao, metres, loadBus } from './bus.js';
import { PHRASES } from '../data/phrases.js';
import { SOS_LINES, officesCalled, getOffice } from '../data/gov-places.js';
import { TASKS } from '../data/gov-tasks.js';
import { nearVi } from '../core/jyutping.js';
import { findSpot, placeAsked, spotNear, zoneAround, loadSpots, detailAsked, typedFor } from './sen-cho-nao.js';
import { aboutThere } from '../core/sen-noi-thuong.js';
export { hear } from './sen-cho-nao.js';
export { namesHeard } from './sen-noi-xe.js';
import { PLACES } from '../data/places.js';
import { macauNow } from '../core/hours.js';
import { zoneName } from './vn-map.js';
import { placesOf, rideEnd, rides, routesNear, busHours, passes, nightRoutes, endName, namesIn } from './sen-noi-xe.js';
import { rideAsked, guessAgain, mayRide, dashed, railAsked, dayOffAsked, signAsked, stopNameAsked, lineAsked, wideAsked, pairAsked, stationAsked, liveAsked, unwrap, errandPlace, stopAgain, wrongWay } from '../core/sen-xe.js';
import { rideAnswer, daysOff, signHelp, liveHelp, wideAnswer, stopsAt, railLines, walkToStop, wrongWayAnswer } from './sen-xe.js';
import { newsItems, eventItems } from './sen-tin.js';
import { readListing, readPlace, postItems, pressItems, bestFirst, ROWS_MAX } from './sen-doc-tin.js';
import { isWanted } from '../data/categories.js';
import { mineAsked, groupAsked, rememberAsked, recallAsked, forgetAsked } from '../core/sen-cua-toi.js';
import { mineAnswer, groupsAnswer, remember as keep, recall, forget, notesLine } from './sen-cua-toi.js';
import { doAsked } from '../core/sen-lam.js';
import { doAnswer } from './sen-lam.js';
import { marketAsked } from '../core/sen-gia.js';
import { marketAnswer } from './sen-gia.js';
import { fold, formatPrice as formatNumber } from '../core/format.js';
import { FACTS } from '../data/hoi-dap.js';
import { readPapers } from '../core/mine.js';
import { paperState } from '../core/papers.js';
import { paperName, paperLeft } from '../ui/papers.js';

// Số viết theo ngôn ngữ đang dùng (formatPrice, cùng một hàm với giá trên tin và thẻ tỷ giá): giọng tiếng Việt đọc "2,000" thành "hai phẩy không".
function position() {
  return new Promise((done) => {
    if (!navigator.geolocation) return done(null);
    navigator.geolocation.getCurrentPosition(({ coords }) => done({ lat: coords.latitude, lng: coords.longitude }), () => done(null), { timeout: 6000, maximumAge: 120000 });
  });
}
/* Chỉ lấy vị trí khi người dùng đã cho phép từ trước: không tự làm hiện hộp hỏi quyền. */
const quietPosition = async () => ((await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null))?.state === 'granted' ? position() : null);
/* Những chữ trong câu là tên một chỗ có thật. */
const placeWords = async (text, loose = false) => { const own = await namesIn(text, loose).catch(() => []); return about?.sure && !own.some(([a, b]) => about.from < b && about.to > a) ? [...own, [about.from, about.to]] : own; };
/** Câu hỏi gọn về một tuyến (lineAsked): { answer, ride }. */
async function lineAnswer({ n, ask, sure }) {
  if (ask === 'hours') return { answer: await rideInfo(n, true) };
  if (ask === 'fare') return sure && (await loadBus()).routes.some((r) => fold(r.id) === n) ? { answer: fact(FACTS.find((f) => f.id === 'gia-xe-buyt')), ride: { n } } : null;
  const time = { evening: '22:00', late: '00:30' }[ask] ?? '';
  return rideAnswer({ ask: [time ? 'now' : ask], n, ways: [], at: [], time, rail: false, strong: true, link: true }, { before: null, locate: position, quiet: quietPosition });
}
/** "xe 25 hay 26A đi Venetian": nói từng xe có tới không; nói cả nơi đi thì chỉ đường từng xe. */
async function pairAnswer({ list, from, to }) {
  const each = [];
  for (const n of list) each.push(from ? (await rideAnswer({ ask: ['which'], n, ways: [{ from, to }], at: [], time: '', rail: false, strong: false, link: true }, { before: null, locate: position, quiet: quietPosition }))?.answer : await busPasses({ number: n, to }));
  return each.every(Boolean) ? { answer: { ...each[0], content: each.map((x) => x.content).join('\n'), cards: each.flatMap((x) => x.cards).slice(0, 4) } } : null;
}
/** Câu hỏi về xe, về đường đi: { answer, ride }; không phải thì null. */
const rideFor = async (text, before = null) => {
  const sign = stopNameAsked(text);
  if (sign !== null) return rideAnswer({ ask: ['near', 'zh'], n: '', ways: [], at: [sign], time: '', rail: false, strong: true, link: true }, { before: null, locate: position, quiet: quietPosition });
  const line = phraseAsked(text) === null && lineAsked(text);
  const aboutLine = line && await lineAnswer(line);
  if (aboutLine) return aboutLine;
  const pair = line === false ? null : pairAsked(text);
  const both = pair && await pairAnswer(pair);
  if (both) return both;
  const passing = passAsked(text.replace(/ (?:được|đc|dc|duoc) (?=(?:không|ko|hông|khong)(?!\p{L}))/iu, ' ')); // "xe 701X đi Hoành Cầm được không" là hỏi xe, không phải hỏi visa
  const pass = passing && !/(?<![^ ])tu .+ (?:toi|den|qua|ve|ra|sang) /.test(fold(text)) && await busPasses(passing);
  if (pass) return { answer: pass };
  const station = stationAsked(text);
  if (station) { const at = await stopsAt(station); if (at) return at; }
  const wide = !before && wideAsked(text);
  if (wide) return { answer: await wideAnswer(wide) };
  if (phraseAsked(text) !== null) return null; // nhờ dịch câu "xe này có đi Quan Áp không", "tôi bị lạc đường"
  const oops = wrongWay(text);
  if (oops) return wrongWayAnswer(oops, before?.to);
  const whole = text;
  text = errandPlace(unwrap(text));
  const plain = mayRide(text);
  if (!before && !plain && !dashed(text)) return null;
  // Có câu trả lời soạn sẵn (giá vé, giờ tàu, luật đi đường): chỉ chỉ đường khi câu nói đủ đi từ đâu tới đâu, hay hỏi đúng chuyện trạm ("mấy bến", "bên nào").
  const known = factAsked(whole);
  const yields = (found) => (known && found && !found.whole ? null : found);
  const again = before?.stops && stopAgain(text); // "bến đấy", "trạm thứ hai" trong danh sách vừa kể
  const id = again && before.stops[again.at];
  if (id && again.walk) return walkToStop(before, (await loadBus()).stops.find((s) => s.id === id));
  if (id) text = again.code(id);
  let spot = null; // đọc lại mấy lần cũng chỉ hỏi định vị một lần
  const locate = () => (spot ??= position());
  const read = async (words, keep) => { const asked = rideAsked(words, { follow: Boolean(before), keep }); const found = asked && !(asked.wish && about?.sure) && await rideAnswer(asked, { before, locate, quiet: quietPosition }); if (found && ((asked.ways[0]?.from && asked.ways[0].to) || (asked.ways.length && asked.ask.some((x) => /^(?:count|side|board|off)$/.test(x) || (x === 'which' && !asked.rail))))) found.whole = !found.lost; else if (found && keep.length && asked.at.length && asked.ask.includes('near')) found.whole = clean(found); return found; };
  const clean = (found) => found && !found.lost && !found.rough;
  const keep = await (id || text !== whole ? namesIn(text).catch(() => []) : placeWords(text));
  const first = await read(text, keep);
  if (clean(first)) return yields(first);
  if (known) return yields(first);
  if (!before && !plain) return null; // "Cam Lùng - Venetian": chỉ nhận khi đúng hai tên chỗ
  // Không hiểu, có tên lạ, hay còn chữ thừa dính vào tên chỗ: thử lại câu gốc chưa sửa chữ, rồi đoán chữ gõ sai. Cách nào ra trọn tên chỗ thì lấy.
  const typed = errandPlace(unwrap(typedFor(id ? text : whole)));
  const loose = await placeWords(typed, true);
  let second = null;
  for (const words of [typed, ...guessAgain(typed, loose)].slice(0, 20)) {
    const again = words !== text && lineAsked(words); // "xe 26a chuyến cuố mấy giờ"
    const one = again && await lineAnswer(again);
    if (one) return one;
    if (words !== text && busAsked(words) && busHoursAsked(words)) return { answer: await rideInfo(busAsked(words), true) }; // "xe 5 cạy từ mấy giờ tới mấy giờ"
    const found = await read(words, loose);
    if (clean(found)) return yields(found);
    if (found && !found.lost) second ??= found;
  }
  return yields(first?.rough ? first : second ?? first);
};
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
export { aboutApp, factAsked };
/** Câu tán gẫu thì để AI tự nói. "ê sen mấy tuổi được vào casino" là hỏi thật, không phải hỏi tuổi Sen. `heard` là câu đã qua hear(). */
export const smallTalk = (text, heard) => !factAsked(heard) && (isSmallTalk(text) || isSmallTalk(heard));
function howTo(d) {
  const steps = d.steps.map((x, i) => (d.tell || d.steps.length < 2 ? x : `${i + 1}. ${x}`));
  const answer = text_([t(d.tell ? 'sen.tellIntro' : 'sen.quickIntro'), ...steps].join('\n'));
  return d.guide ? { ...answer, topic: d.guide } : { ...answer, cards: [{ href: d.href, title: t('sen.openPage', { name: d.go }) }] };
}
function list(intro, items, more, secret = false) {
  last = { intro, items, more, from: 0, secret };
  if (there && there.spot.kind !== 'zone' && about?.spot.id !== there.spot.id) there = null; // vừa kể nhiều chỗ: "chỗ đó" không còn rõ là chỗ nào
  return page();
}
/* Các mục AI đọc được của một danh sách: { items, more, note }. Không mục nào đọc được thì undefined. */
function rowsOf(items, more, note = '') {
  const read = items.filter((x) => x.read).slice(0, ROWS_MAX);
  return read.length || note ? { items: read, more, note } : undefined;
}
// Gợi ý câu hỏi nối: chỉ đưa câu mà lúc này Sen làm được.
const chips = (...names) => names.filter(Boolean).map((name) => t(`sen.chip.${name}`));
function page() {
  const found = last.items.length > last.from;
  const listing = /#\/danh-muc\//.test(last.more.href);
  return { ...reply(last.intro, last.items.slice(last.from, last.from + 3), last.more), ...(last.secret ? { private: true } : { rows: rowsOf(last.items.slice(last.from), last.more) }),
    next: chips(found && last.items.length > last.from + 3 && 'more', found && 'first', listing && 'cheaper', listing && 'taipa') };
}

async function money({ amount, from, to }) {
  if (!getRates().data) await refreshRates().catch(() => {});
  const { data } = getRates();
  const card = { href: '#/ty-gia', title: t('sen.data.openRates') };
  if (!data) return text_(t('sen.data.noRates'), [card]);
  const one = rate(data, from, to); // peso, rupiah có thể chưa có trong bản tỷ giá đang lưu
  if (!one) return text_(t('sen.data.noRates'), [card]);
  const value = amount * one;
  const show = (n, code) => `${formatNumber(code === 'VND' ? Math.round(n / 1000) * 1000 : code === 'IDR' ? (n >= 100000 ? Math.round(n / 100) * 100 : Math.round(n)) : Math.round(n * 100) / 100)} ${code}`;
  return text_(t('sen.data.money', { from: show(amount, from), to: show(value, to) }), [card]);
}
/** Một MOP ra peso Philippines, rupiah Indonesia, khi nguồn có. */
const homeRates = (data) => [['PHP', 100], ['IDR', 1]].filter(([code]) => rate(data, 'MOP', code)).map(([code, k]) => `1 MOP = ${formatNumber(Math.round(rate(data, 'MOP', code) * k) / k)} ${code}`);
/** "tỷ giá hôm nay": một đồng của từng loại tiền ra tiền Việt. */
async function rates() {
  if (!getRates().data) await refreshRates().catch(() => {});
  const { data } = getRates();
  const card = [{ href: '#/ty-gia', title: t('sen.data.openRates') }];
  if (!data) return text_(t('sen.data.noRates'), card);
  return text_([t('sen.data.ratesToday'), ...['MOP', 'HKD', 'CNY', 'USD'].map((code) => `1 ${code} = ${formatNumber(Math.round(vndPer(data, code)))} VND`), ...homeRates(data), t('sen.data.ratesNote')].join('\n'), card);
}
/** Bài pháp luật do AI chọn trong mục lục (tools/sen-kien-thuc.mjs): hiện đúng chữ đã viết trong ứng dụng. */
function law(id) {
  const a = getArticle(id, isoToday());
  if (!a) return null;
  const head = [t('sen.data.task', { title: a.title }), a.change];
  return { ...text_([...head, ...a.todo.map((x, i) => (a.todo.length > 1 ? `${i + 1}. ${x}` : x)), t('sen.data.lawSource', { date: a.checked.split('-').reverse().join('/') })].join('\n'), [{ href: `#/phap-luat/${id}`, title: t('sen.data.openTask') }]), say: [...head, t('sen.data.taskSay')].join(' \n') };
}
/** Chuyện bà con hay hỏi (js/data/hoi-dap.js): đáp ngay bằng một hai câu, kèm nút đọc đủ. */
function fact(f) {
  return { ...text_(`${f.a}\n${t('sen.data.factFrom', { date: f.checked.split('-').reverse().join('/') })}`, [{ href: f.law ? `#/phap-luat/${f.law}` : f.href, title: f.go ?? t('sen.data.readMore') }]), say: f.a, fact: f.id };
}
function goTo(href) {
  setTimeout(() => { location.hash = href; }, 900); // để kịp đọc câu Sen nói
  return text_(t('sen.data.opening'), [{ href, title: t('sen.data.openNow') }]);
}

/** Khẩn cấp: ba số gọi ngay. Hỏi giấy tờ, chi phí cấp cứu hay nhờ dịch câu gọi xe thì thêm phần đó, số vẫn nằm trên cùng. */
function emergency(text) {
  const said = fold(text);
  // "Cục Cứu hỏa ở đâu": hỏi cơ quan, nhưng số 119 vẫn đứng đầu cho chắc.
  const fire = /\bcuc cuu hoa\b/.test(said) && !/\b(chay|goi|keu)\b/.test(said) && office(getOffice('cuu-hoa'), detailAsked(text));
  if (fire) return { ...sos(), content: `${t('sen.data.sos')}\n${fire.content}`, cards: [...sos().cards, ...fire.cards] };
  const more = /\btieng (quang|hoa|macao)\b|\bvoi nguoi (ban xu|macao|macau|quang|hoa)\b/.test(said) ? phrase(phraseAsked(text) ?? '', false, text)
    : /\bcap cuu\b/.test(said) && /\b(giay to|thu tuc|(ton|mat|het|bao) (bao )?(nhieu|lau)|o dau|cach|huong dan|can gi)\b/.test(said) ? task('cap-cuu')
    : factAsked(text, true)?.id === 'tai-nan-lao-dong' ? fact(factAsked(text, true)) : null; // bị thương khi làm việc: số gọi ngay, rồi mới tới chuyện báo chủ, tiền thuốc
  if (isBeaten(text)) { // đưa số gọi ngay, kèm trang chỉ nơi giúp và chỗ tạm lánh
    const help = TASKS.find((x) => x.id === 'gap-kho-khan');
    return help ? { ...sos(), cards: [...sos().cards, { href: `#/co-quan?viec=${help.id}`, title: help.title }] } : sos();
  }
  return more ? { ...sos(), content: `${t('sen.data.sos')}\n${more.content}`, cards: [...sos().cards, ...(more.fact ? more.cards : [])], ...(more.yue && { yue: more.yue }) } : sos();
}
const sos = () => text_(t('sen.data.sos'), SOS_LINES.slice(0, 3).map(([number]) => ({ href: `tel:${number}`, title: t('sen.data.call', { n: number }) })));

// Chọn câu có nghĩa gần nhất với lời hỏi: chung nhiều chữ nhất, câu ngắn hơn thắng.
const PHRASE_LIST = PHRASES.flatMap((g) => g.list);
const bareWords = (text) => fold(text).replace(/[^a-z0-9]+/g, ' ').trim();
/* "Cảm ơn (khi được giúp), làm ơn" → "cam on", "lam on". */
const headsOf = (vi) => { const own = vi.replace(/\(.*?\)/g, ' '); return [...new Set([bareWords(own), ...own.split(/, (?=\D)/).map(bareWords)])].filter(Boolean); };
const HEADS = PHRASE_LIST.map((p) => ({ p, heads: headsOf(p[2]) }));
/** Câu trong sổ đúng y câu được hỏi. Hai cách nói cùng nghĩa ("cảm ơn" khi được giúp, khi nhận quà) thì trả cả hai. */
function samePhrases(wanted, text) {
  const said = ` ${bareWords(text)} `;
  const size = (heads) => Math.max(0, ...heads.filter((h) => h.split(' ').length > 2 && said.includes(` ${h} `)).map((h) => h.length));
  const best = HEADS.map((x) => ({ p: x.p, n: size(x.heads) })).sort((a, b) => b.n - a.n)[0];
  if (best.n > wanted.length) return [best.p]; // "làm ơn chỉ cho tôi" chứ không phải "làm ơn"
  const same = HEADS.filter(({ heads }) => heads.includes(wanted)).map((x) => x.p);
  return same.length || !best.n ? same : [best.p];
}
function phrase(wanted, loose, text = wanted) {
  const words = wanted.split(' ').filter(Boolean);
  const all = [{ href: '#/cau-noi', title: t('sen.data.openPhrases') }];
  if (!words.length) return text_(t('sen.data.phraseAsk'), all);
  const same = samePhrases(wanted, text).slice(0, 3);
  const best = PHRASE_LIST.map((p) => {
    const meaning = bareWords(p[2]).split(' ');
    const hit = words.filter((w) => meaning.includes(w)).length;
    return { p, hit, score: hit / words.length + hit / meaning.length };
  }).sort((a, b) => b.score - a.score)[0];
  if (!same.length && best.hit / words.length < 0.6) return loose ? text_(t('sen.data.noPhrase'), all) : null; // chưa có câu này: để AI dịch thử
  const found = same.length ? same : [best.p];
  // `say`: bản đọc bằng giọng tiếng Việt, bỏ chữ Hán. `yue`: phần đọc bằng giọng Quảng Đông.
  const lines = (key) => found.map(([zh, sound, vi], i) => { const line = t(key, { vi, zh, sound: nearVi(sound) }); return i ? noYes(line) : line; });
  return { ...text_(lines('sen.data.phrase').join('\n'), all), say: lines('sen.data.phraseSay').join('. '), yue: found.map(([zh]) => zh).join('，') };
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
  const found = items.map((x) => ({ href: `#/tin/${x.id}`, title: x.title, sub: areaName(x.area), read: readListing(x) }));
  const more = { href: `#/kham-pha?q=${encodeURIComponent(q)}`, title: t('sen.data.more') };
  return list(t(found.length ? 'sen.data.selling' : 'sen.data.noneSelling', { q }), found, more);
}

async function bus(number) {
  const { routes } = await loadBus();
  const route = routes.find((r) => fold(r.id) === number);
  if (!route) return text_(t('sen.data.noBus', { n: number.toUpperCase() }), [{ href: '#/xe-buyt', title: t('sen.data.openBus') }]);
  const { from, to } = route.dirs[0];
  return text_(t(route.loop ? 'sen.data.busLoop' : 'sen.data.bus', { n: route.id, from: endName(from), to: endName(to) }), [{ href: `#/xe-buyt/tuyen/${encodeURIComponent(route.id)}`, title: t('sen.data.openRoute') }]);
}

/** Giờ chuyến đầu, chuyến cuối của một tuyến. */
async function hours(number) {
  const found = await busHours(number);
  if (!found?.lines.length) return bus(number);
  return text_([t('sen.data.hours', { n: found.route.id }), ...found.lines, t('sen.data.hoursNote')].join('\n'), [{ href: `#/xe-buyt/tuyen/${encodeURIComponent(found.route.id)}`, title: t('sen.data.openRoute') }]);
}
/** "xe 26a có qua chợ đỏ không". Không rõ chỗ đó là đâu thì null. */
async function busPasses({ number, to }) {
  const spot = await rideEnd(to);
  const found = spot && await passes(number, spot);
  if (!found) return null;
  const others = found.stop ? [] : await routesNear(spot);
  const said = { n: found.route.id, name: spot.name, stop: found.stop, far: Math.max(10, Math.round(found.far / 10) * 10), list: others.join(', ') };
  return text_(t(found.stop ? 'sen.data.busPasses' : others.length ? 'sen.data.busNotPass' : 'sen.data.busNotNear', said), [{ href: `#/xe-buyt/tuyen/${encodeURIComponent(found.route.id)}`, title: t('sen.data.openRoute') }]);
}
async function nightBus() {
  const lines = await nightRoutes();
  return lines.length ? text_([t('sen.data.nightBus'), ...lines].join('\n'), [{ href: '#/xe-buyt', title: t('sen.data.openBus') }]) : null;
}
/** "từ cam lùng tới venetian bằng xe gì". Không rõ một trong hai chỗ là đâu thì null, để AI hỏi lại. */
async function trip({ from, to }) {
  const [a, b] = await Promise.all([from && rideEnd(from), rideEnd(to)]);
  if (!b || (from && !a)) return null;
  const more = { href: '#/xe-buyt', title: t('sen.data.openBus') };
  if (a?.name === b.name) return null;
  const found = a ? await rides(a, b) : [];
  if (found.length) return list(t('sen.data.rides', { from: a.name, to: b.name }), found, more);
  const near = await routesNear(b);
  if (!near.length) return text_(t('sen.data.noStop', { name: b.name }), [more, ...(b.href ? [mapCard(b)] : [])]);
  return text_(t(a ? 'sen.data.noRide' : 'sen.data.routesNear', { from: a?.name ?? '', to: b.name, name: b.name, list: near.join(', ') }), [more]);
}
/** Quán phở, chùa, rạp phim…: đúng loại người ta hỏi. App chưa có nơi nào loại đó thì null, để AI nói thật. */
/* `named`: khoảng cách tính từ chỗ người ta gọi tên, nên gửi cho AI được; tính từ vị trí của họ thì không. */
const readSpot = (p, named = false) => readPlace({ ...p.place, type: p.type }, { more: known(p.place.source === 'office' ? { ...p.place, kind: 'office' } : p.place), far: named && p.far !== null ? `${Math.round(p.far / 10) * 10} m` : '' });
async function placeList({ id }, text) {
  await loadSpots();
  const spot = spotNear(text, about);
  const near = !spot && /\b(gan|quanh day)\b/.test(fold(text));
  const found = spot?.lat ? spot : near ? await position() : null;
  const from = found && inMacao(found) ? found : null;
  const items = placesOf(id, { from, area: filtersOf(text).area }).filter((p) => !spot || p.title !== spot.name).map((p) => ({ href: p.href, title: p.title, sub: [p.type, p.area, from && p.far !== null && t('sen.data.metres', { n: Math.round(p.far / 10) * 10 })].filter(Boolean).join(', '), read: readSpot(p, Boolean(spot)) }));
  // Bản đồ chưa có chỗ nào loại đó: món Việt thì còn tin bà con đăng, thứ khác thì nói thật.
  if (!items.length && id === 'remit') { const how = howTo(byCode('cách: so-gui-tien')); return { ...how, content: [t('sen.data.noRemit'), ...how.content.split('\n').slice(1)].join('\n') }; } // chưa có danh sách tiệm chuyển tiền, nhưng có trang so chỗ nào lợi hơn
  if (!items.length) return id === 'viet' ? listings('am-thuc', 'sen.data.foodPosts', withSpot(text)) : text_(t(/sieu thi/.test(fold(text)) ? 'sen.data.noSupermarket' : 'sen.data.nonePlaces'), [{ href: '#/ban-do', title: t('sen.data.openMap') }]);
  const intro = id === 'sunset' ? t('sen.data.sunset') : from ? (spot ? t('sen.data.placesAt', { name: spot.name }) : t('sen.data.placesNear')) : t(near ? 'sen.data.placesNoSpot' : 'sen.data.places');
  // Ứng dụng chỉ có chợ, chưa có danh sách siêu thị: nói trước cho khỏi tưởng nhầm.
  return list(/sieu thi/.test(fold(text)) ? `${t('sen.data.noSupermarket')} ${noYes(intro)}` : intro, items, { href: '#/ban-do', title: t('sen.data.openMap') }, Boolean(from && !spot));
}
const eventList = async () => { const items = await eventItems(); return items.length ? list(t('sen.data.events'), items, { href: '#/su-kien', title: t('sen.data.openEvents') }) : null; };
const newsList = async () => { const items = await newsItems(); return items.length ? list(t('sen.data.news'), items, { href: '#/kham-pha?tab=cong-dong&loai=bao-meo', title: t('sen.data.openNews') }) : null; };

function office(first, want = 'where') {
  if (!first) return null;
  const phone = first.tel?.[0]?.[0];
  const cards = [{ href: first.href, title: t('sen.data.openOffice') }, ...(phone ? [{ href: `tel:${phone.replace(/[^\d+]/g, '')}`, title: t('sen.data.call', { n: phone }) }] : [])];
  if (want === 'phone') return text_(phone ? t('sen.data.phone', { name: first.name, phone: first.tel.map(([n]) => n).join(', ') }) : t('sen.data.noPhone', { name: first.name }), cards);
  if (want === 'hours') return text_(first.hours ? t('sen.data.openHours', { name: first.name, hours: first.hours }) : t('sen.data.noHours', { name: first.name }), cards);
  if (want === 'what' && first.does?.length) return text_(t('sen.data.does', { name: first.name, does: first.does.join('; ') }), cards);
  // Tên đường tiếng Bồ thì bà con đọc được, chữ Hán để đưa tài xế xem. Chưa có địa chỉ thì nói khu.
  const [zh, pt] = first.addr ?? [];
  const zone = zoneAround(first);
  const line = zh || pt ? t('sen.data.office', { name: first.name, address: pt && zh ? `${pt} (${zh})` : pt || zh }) : t('sen.data.spot', { name: first.name, where: [zone && zoneName(zone), first.area && areaName(first.area)].filter(Boolean).join(', ') || 'Macao' });
  return { ...text_(line, cards), say: unread(line) };
}

/* Chỗ được nhắc trong câu đang trả lời (kết quả của findSpot), để tìm quán, tìm phòng quanh đó và để AI hiểu đúng tên. */
let about = null;
// Nơi vừa nói tới, để hiểu "chỗ đó mấy giờ mở cửa". Quá bốn câu không nhắc lại thì thôi.
let there = null; // { spot, left }
// Chuyện vừa đáp, để hiểu câu nối "mấy giờ hết xe", "tốn bao nhiêu", "còn mùng 1": { bus, hours } | { task } | { moon } | { want }.
let topic = null;
const goBy = (spot) => { there = { spot, left: 4 }; };
/* Tên để đặt vào câu hỏi: bỏ phần chú thích trong ngoặc. */
const shortName = (spot) => spot.name.replace(/\s*\(.*?\)/g, '').trim() || spot.name;
loadSpots().catch(() => {}); // nạp trước, lúc hỏi khỏi chờ
/* Chữ Hán chỉ để nhìn đối chiếu với biển đường, giọng đọc tiếng Việt không đọc được. */
const unread = (text) => text.replace(/[\p{Script=Han}・]+/gu, '').replace(/\(\s*\)/g, '').replace(/ +(?=[.,)])|(?<=\() +/g, '').replace(/ {2,}/g, ' ');
const mapCard = (spot) => ({ href: spot.kind === 'zone' ? `#/ban-do?vung=${spot.id}` : spot.href ?? `#/ban-do?vung=${zoneAround(spot)?.id ?? ''}`, title: t(spot.kind === 'zone' || !spot.href ? 'sen.data.openZone' : 'sen.data.openSpot', { name: spot.name }) });
const noYes = (line) => { const rest = line.replace(/^Dạ,? /, ''); return rest[0].toUpperCase() + rest.slice(1); };
const whereIs = (spot) => { const zone = zoneAround(spot); return [spot.address, zone && zoneName(zone), spot.area && areaName(spot.area)].filter(Boolean).join(', ') || 'Macao'; };
/* "Nhà hàng · món Myanmar" → "nhà hàng, món Myanmar". */
const typeOf = (spot) => (spot.type ? `${spot.type[0].toLowerCase()}${spot.type.slice(1)}`.replaceAll(' · ', ', ') : '');
/** Điều ứng dụng biết thêm về một nơi: { phone, hours, about }, `today` là các khung giờ hôm nay (quán có giờ từng ngày). */
function known(spot) {
  const tour = PLACES.find((p) => p.id === spot.id);
  if (tour) return { hours: tour.hours ?? '', about: tour.about };
  const office_ = spot.kind === 'office' && getOffice(spot.id);
  if (office_) return { phone: phoneText(office_), hours: office_.hours ?? '', about: office_.does?.join('; ') };
  const night = findNight(spot.id);
  return night ? { phone: night.phone, hours: night.hoursText ?? '', today: night.hours?.[macauNow(new Date()).day], about: night.text } : {};
}
const phoneText = (o) => (o.tel ?? []).map(([n]) => n).join(', ');
/** Hỏi số điện thoại, giờ mở cửa, "là chỗ gì". Không phải ba điều đó thì null. */
function detail(place_, want) {
  const spot = place_.twin ? { ...place_, id: place_.twin, kind: 'place', href: `#/dia-diem/${place_.twin}`, type: '' } : place_;
  if (want === 'where' || spot.kind === 'zone' || spot.kind === 'mark') return null;
  if (spot.kind === 'office' && (want !== 'what' || getOffice(spot.id).does?.length)) return office(getOffice(spot.id), want);
  const { phone, hours, today, about: story } = known(spot);
  const cards = [mapCard(spot), ...(phone ? [{ href: `tel:${phone.replace(/[^\d+]/g, '')}`, title: t('sen.data.call', { n: phone }) }] : [])];
  if (want === 'phone') return text_(t(phone ? 'sen.data.phone' : 'sen.data.noPhone', { name: spot.name, phone }), cards);
  if (want === 'what') { const line = t(spot.type ? 'sen.data.isA' : 'sen.data.spot', { name: spot.name, type: typeOf(spot), where: whereIs(spot) }); return { ...text_([line, story].filter(Boolean).join(' '), cards), say: unread([line, story].filter(Boolean).join(' ')) }; }
  if (today) return text_(today.length ? t('sen.data.openToday', { name: spot.name, hours: today.map((x) => x.join(' – ')).join(', ') }) : t('sen.data.shutToday', { name: spot.name }), cards);
  return text_(t(hours ? 'sen.data.openHours' : 'sen.data.noHours', { name: spot.name, hours }), cards);
}
/** Chỗ này ở đâu. Nghe không chắc thì nói là đang đoán; giống hai chỗ thì đưa cả hai cho người ta chọn. */
function place({ spot, sure, rival }) {
  if (rival) return text_(t('sen.data.guessTwo', { a: spot.name, b: rival.name }), [mapCard(spot), mapCard(rival)]);
  // Đã mở đầu bằng câu đoán hay lời báo thì bỏ chữ "Dạ" của câu sau cho khỏi lặp.
  const after = (line) => (sure ? line : `${t('sen.data.guess', { name: spot.name })} ${noYes(line)}`);
  if (spot.kind === 'office') { const found = office(getOffice(spot.id)); if (found) return { ...found, content: after(found.content), say: unread(after(found.content)) }; }
  const line = spot.kind === 'zone' ? t('sen.data.zone', { name: spot.name, area: areaName(spot.area), real: `${spot.pt} (${spot.zh})` })
    : t('sen.data.spot', { name: spot.name, where: whereIs(spot) });
  return { ...text_(after(line), [mapCard(spot)]), say: unread(after(line)) };
}

/* "mình muốn đi Venetian": kể chỗ đó ở đâu rồi hỏi đang đứng đâu, để câu sau "mình ở Cam Lùng" là chỉ được đường. */
async function heading(text, answer) {
  if (!about?.sure || !/\b(muon|can|dinh|tinh|phai)( \w+)? (di|toi|den|ra|qua|ve|sang) /.test(fold(text))) return answer;
  const to = await rideEnd(about.spot.name, { whole: true });
  if (!to?.lat || to.rough) return answer;
  topic = { ...topic, ride: { to, n: '', wantN: '', need: 'from', ask: [] } };
  const more = `\n${t('sen.xe.askHere')}`;
  return { ...answer, content: answer.content + more, ...(answer.say && { say: answer.say + more }) };
}
async function tomorrowWeather() {
  if (!getForecast().tomorrow) await refreshWeather().catch(() => {});
  const { tomorrow } = getForecast();
  const card = [{ href: '#/thoi-tiet', title: t('sen.data.openWeather') }];
  if (!tomorrow) return text_(t('sen.data.noWeather'), card);
  return text_(t('sen.data.tomorrow', { low: degrees(tomorrow.temp.low), high: degrees(tomorrow.temp.high) }), card);
}

const weekday = (iso) => new Date(iso).getUTCDay();
const rainy = (d) => /rain|shower|thunder|drizzle/i.test(d.en);
/** Cuối tuần, mấy ngày tới: dự báo từng ngày của Cục Khí tượng. Chưa có dự báo tới ngày đó thì null. */
async function daysWeather(when) {
  if (!getForecast().days.length) await refreshWeather().catch(() => {});
  const { days, today } = getForecast();
  const asked = when === 'weekend' ? days.filter((d) => [0, 6].includes(weekday(d.date))) : days.filter((d) => d.date > today).slice(0, 5);
  if (!asked.length) return null;
  const line = (d) => `${dayText(Date.parse(d.date) / 86400000)}: ${span(d.temp).replace(/(\d+)–(\d+)°C/, '$1°C – $2°C')}${rainy(d) ? `, ${t('sen.data.rainy')}` : ''}`;
  return text_([t('sen.data.forecast'), ...asked.map(line)].join('\n'), [{ href: '#/thoi-tiet', title: t('sen.data.openWeather') }]);
}
async function stormWeather() {
  await refreshWeather().catch(() => {});
  const { alerts } = getWeather();
  const known = alerts && !alerts.old && !alerts.unread.length;
  const first = !known ? t('weather.noAlerts') : alerts.warnings.length ? `${t('weather.warning')}: ${alerts.warnings.map(warningName).join('; ')}` : t('sen.data.noStorm');
  return text_([first, ...(known && !alerts.warnings.length ? weatherLines().slice(0, 1) : [])].join('\n'), [{ href: '#/thoi-tiet', title: t('sen.data.openWeather') }]);
}

const dayOff = (e) => t(e.must ? 'sen.data.offMust' : e.official ? 'sen.data.offGov' : 'sen.data.offNone');
function countdown(id, off = false, easter = false) {
  const today = todayInMacao();
  const event = eventsFrom(today).find((e) => e.id === id);
  if (!event) return null;
  const line = t('sen.data.countdown', { name: easter ? t('sen.data.easter', { name: event.name }) : event.name, day: dayText(event.day), left: untilText(event.day, today).toLowerCase() });
  return text_(off ? `${line} ${dayOff(event)}` : line, [{ href: '#/lich', title: t('sen.data.openCalendar') }]);
}
/** "Tết này em được nghỉ mấy ngày": ba ngày mùng 1, 2, 3 trong bảng nghỉ của Macao. */
const tetOffAsked = (text) => { const said = fold(text); return /\btet\b(?! (tay|duong|trung thu|doan ngo|nguyen tieu|trung duong))/.test(said) && /\bnghi\b/.test(said) && /\b(may ngay|bao nhieu ngay|bao lau|ngay nao|hom nao|tu ngay|den ngay)\b/.test(said) && !/\b(viet nam|phep|ve que|xin)\b/.test(said); };
function tetOff() {
  const first = eventsFrom(todayInMacao()).filter((e) => e.must && /^lny-\d$/.test(e.id)).slice(0, 3);
  return first.length < 3 ? null : text_(t('sen.data.tetOff', { n: first.length, days: first.map((e) => dayText(e.day)).join('; ') }), [{ href: '#/lich', title: t('sen.data.openCalendar') }]);
}
const plainName = (name) => fold(name).replace(/\(.*?\)/g, ' ').replace(/ \d+\/\d+ *$/, '').replace(/[^a-z0-9]+/g, ' ').trim();
const DAY_WORDS = new Set('sen oi cho minh em toi hoi da vay nhi a ta nha la ngay may hom nao thu roi vao bao gio khi toi den con nhieu lau nua nam nay sau co duoc nghi khong ko lam le mung tet macao macau o day thi the chu'.split(' '));
/** "Thanh minh rơi vào thứ mấy", "Tết Đoan Ngọ có được nghỉ không": gọi đúng tên một ngày trong lịch, không kèm chuyện khác. */
function dayAsked(text) {
  const said = ` ${plainName(text)} `;
  const off = /\bnghi\b/.test(said);
  if (!off && !/\b(ngay (may|nao)|hom nao|thu may|bao gio|khi nao|bao nhieu ngay|may ngay|bao lau)\b/.test(said)) return null;
  const named = eventsFrom(todayInMacao()).filter((e) => !e.civil).map((e) => ({ e, name: plainName(e.name) })).flatMap(({ e, name }) => [{ e, name }, ...(e.id === 'good-friday' ? [{ e, name: 'phuc sinh', easter: true }] : []), ...(/ nguyen dan$/.test(name) ? [{ e, name: name.replace(/ nguyen dan$/, '') }] : []), ...(/^(le|ngay|tet) /.test(name) ? [{ e, name: name.replace(/^(le|ngay|tet) /, '') }] : [])])
    .filter(({ name }) => said.includes(` ${name} `)).sort((a, b) => b.name.length - a.name.length)[0];
  return named && said.replace(` ${named.name} `, ' ').split(' ').every((w) => !w || DAY_WORDS.has(w)) ? { id: named.e.id, off, easter: named.easter } : null;
}

/** "rằm tháng này hôm nào": ngày dương của rằm hay mùng 1, tháng âm này và tháng âm sau (hoặc đúng tháng người ta hỏi). */
export function lunarDays({ day, month }, today = todayInMacao()) {
  const now = toLunar(today, 'vi');
  const asked = month && [now.year, now.year + 1].map((y) => fromLunar(y, month, day)).filter((d) => d !== null);
  const next = today - now.day + 1 + now.length; // mùng 1 tháng âm sau
  const days = asked ? [asked.find((d) => d >= today) ?? asked.at(-1)] : [today - now.day + day, next + day - 1];
  return text_(days.map((d) => t('sen.data.lunarDay', { lunar: lunarText(toLunar(d, 'vi')), day: dayText(d), left: d < today ? t('sen.data.lunarPast') : untilText(d, today).toLowerCase() })).join('\n'), [{ href: '#/lich', title: t('sen.data.openCalendar') }]);
}

// Hạn giấy tờ chỉ nằm trên máy này (khoảng cách tới quán cũng vậy): câu trả lời mang dấu `private` để không bao giờ gửi kèm cho AI.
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
export const forgetPlace = () => { there = null; topic = null; };
/** AI vừa rủ một việc: nhớ lại để "ừ" là làm, và đưa thành nút. Không phải câu tra cứu thì bỏ. */
export function propose(text) {
  if (!text || pageToOpen(text) || pickNumber(text)) return [];
  offer = text;
  return [text[0].toUpperCase() + text.slice(1), ...chips('suggest')];
}
/** Gợi ý từ dữ liệu thật lúc này: một quán ăn, vài tin mới, một dịp sắp tới. */
const relDay = (off) => { const day = todayInMacao() + off; return text_(t('sen.data.dayAt', { when: t(`sen.data.rel.${off}`), day: dayText(day), lunar: lunarText(toLunar(day, 'vi')) }), [{ href: '#/lich', title: t('sen.data.openCalendar') }]); };
/** Quán đang mở, quán mở khuya: chỉ tính quán có ghi giờ mở cửa. */
function openPlaces(kind) {
  const more = { href: '#/macao-ve-dem', title: t('sen.data.more') };
  const eats = filterNight(allNight(), { nhom: 'an', khuya: kind === 'late', mo: kind === 'now' });
  const items = eats.map((v) => ({ href: v.href, title: v.title, sub: [closesAt(v, Date.now()) && t('sen.data.openTill', { time: closesAt(v, Date.now()) }), areaName(v.area)].filter(Boolean).join(', ') }));
  return items.length ? list(t(kind === 'late' ? 'sen.data.openLate' : 'sen.data.openNow'), items, more) : text_(t('sen.data.openNone'), [more]);
}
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
    const when = weatherWhen(text);
    if (when === 'storm') return stormWeather();
    if (when === 'tomorrow') return tomorrowWeather();
    const later = when !== 'now' && await daysWeather(when);
    if (later) return later;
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
  okay: () => text_(t('sen.data.okay')),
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
    return list(here && spot ? t('sen.data.foodAt', { name: spot.name }) : t(here ? 'sen.data.foodNear' : near ? 'sen.data.foodNoPlace' : 'sen.data.food'), places, { href: '#/macao-ve-dem?nhom=an', title: t('sen.data.more') }, Boolean(here && !spot)); // "cách bạn … m" là vị trí của người dùng: không gửi cho AI, không gửi đi tạo tiếng
  },
  room: (text) => listings('tim-tro', 'sen.data.room', withSpot(text)),
  async job(text) {
    // Nói rõ nghề ("phụ bếp") thì tìm đúng nghề đó trước; không có thì nói thật rồi mới đưa tin khác.
    const q = about ? '' : jobWanted(text);
    if (!q) return listings('viec-lam', 'sen.data.job', withSpot(text));
    const { items } = await searchListings({ category: 'viec-lam', available: true, pageSize: 1, q });
    const found = await listings('viec-lam', 'sen.data.job', { ...withSpot(text), ...(items.length && { q }) });
    if (items.length) return found;
    const note = t('sen.data.noneJob', { q });
    last.intro = `${note} ${noYes(last.intro)}`;
    return { ...page(), note };
  },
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
  const found = items.map((l) => ({ href: `#/tin/${l.id}`, title: l.title, sub: [areaName(l.area), l.price ? `${formatNumber(l.price)} ${l.currency}` : ''].filter(Boolean).join(', '), read: readListing(l) }));
  const none = filters.area || filters.max ? 'sen.data.noneMatch' : 'sen.data.none';
  const intro = t(found.length ? key : none);
  return list(spot && spot.name !== areaName(spot.area) ? `${t('sen.data.areaNote', { name: spot.name, area: areaName(spot.area) })} ${noYes(intro)}` : intro, found, { href: `#/danh-muc/${category}`, title: t('sen.data.more') });
}

const rideInfo = (number, timed) => { topic = { bus: number, timed }; return timed ? hours(number) : bus(number); };
/** Hỏi một ý của thủ tục vừa kể: làm ở đâu, tốn bao nhiêu, bao lâu, cần gì. */
function taskPart(id, said) {
  const x = TASKS.find((one) => one.id === id);
  if (/^(the |vay )?(lam|nop|xin|dang ky|toi|di|den)?( don| ho so)? ?(o dau|cho nao)$/.test(said)) { const at = x.at.map(getOffice).find(Boolean); return at ? office(at) : null; }
  if (/^(co )?(ton|het|mat|dong)?( tien| phi)? ?(bao nhieu|may)( tien| phi)?$|^(co )?(ton|mat|dong) (tien|phi)( khong| gi khong)?$|^le phi( bao nhieu| la bao nhieu)?$/.test(said)) return x.fee ? text_(`Dạ ${t('sen.data.taskFee', { fee: x.fee })}`, [{ href: `#/co-quan?viec=${id}`, title: t('sen.data.openTask') }]) : null;
  if (/^(mat |lam )?(bao lau|may ngay|may hom)( (thi )?(co|xong|lay|duoc))*( vay)?$|^(khi nao|bao gio) (thi )?(co|xong|lay duoc)$/.test(said)) return x.time ? text_(t('sen.data.taskTime', { time: x.time }), [{ href: `#/co-quan?viec=${id}`, title: t('sen.data.openTask') }]) : null;
  if (/^(can|mang|dem|nop|chuan bi)( (mang|dem|nop|chuan bi|theo|nhung|cac))* (giay to gi|giay gi|gi|nhung gi)( theo)?$/.test(said)) return x.docs.length ? text_(`Dạ ${t('sen.data.taskDocs', { docs: x.docs.join('; ') })}`, [{ href: `#/co-quan?viec=${id}`, title: t('sen.data.openTask') }]) : null;
  return null;
}
const riding = ({ answer, ride }) => { if (ride) topic = { ride, bus: ride.n || undefined }; return answer; }; // không có ride: rideInfo đã tự nhớ số xe
/** Câu nối với chuyện vừa đáp. Không phải thì null. */
async function goOn(text, before) {
  const said = fold(text).replace(/[^a-z0-9]+/g, ' ').trim().replace(/^sen oi /, '').replace(/ (vay|a|nhi|ha|sen)$/, '');
  const keep = (answer) => { if (answer) topic ??= before; return answer; };
  if (before.ride && /^(?:(?:the|vay|con|thi|di|xe) )*(?:gia ve|tien ve|ve xe|ve|gia|het|ton|mat|tra)?(?: (?:het|la|ton|xe))* ?(?:bao nhieu(?: tien)?|may (?:dong|tien|mop|pataca))$/.test(said)) return keep(fact(FACTS.find((f) => f.id === (before.ride.rail ? 'gia-tau-dien' : 'gia-xe-buyt'))));
  if (before.bus && before.ride && !before.ride.to) { const asked = passAsked(`xe ${before.bus} ${text}`); const pass = asked && await busPasses(asked); if (pass) return keep(pass); } // "xe 33 đi đâu" → "có qua Taipa không"
  if (before.ride?.to) { const found = await rideFor(text, before.ride); if (found) return riding(found); } // đang nói chuyện đi từ đâu tới đâu thì "mấy giờ hết xe" là hỏi chuyến đó
  if (before.bus) {
    if (/^(the |vay |no )?(may gio|luc nao|khi nao) (thi )?(het|co|chay)( (xe|chuyen))?$|^(chuyen|xe) (cuoi|dau)( cung| tien)?( (la )?(may gio|luc nao))?$|^gio chay( (sao|the nao))?$|^(con|het) (xe|chuyen) (khong|chua)$|^chay (tu|toi|den) may gio$/.test(said)) return rideInfo(before.bus, true);
    const other = said.match(/^(?:con |the |vay )+(?:xe |tuyen |so |buyt )*(\d{1,3}(?:ax|as|bs|xs|[a-z])?|mt\d|n\d[a-z]?|ap1|h\d)(?: thi)?(?: sao| the nao)?$/)?.[1];
    if (other) return rideInfo(other, before.timed);
  }
  if (before.ride && !before.ride.to) { const found = await rideFor(text, before.ride); if (found) return riding(found); }
  if (before.moon) { const day = said.match(/^(?:con |the |vay )+(?:ngay )?(?:(ram)|m[uo]ng (?:1|mot))(?: thi sao| thang nay)?$/); if (day) return keep(lunarDays({ ...before.moon, day: day[1] ? 15 : 1 })); }
  if (before.money) {
    const next = said.match(/^(?:con |the |vay )+(\d[\d ]*(?: ?(?:k|nghin|ngan|trieu|tr))?)(?: mop| dong)?(?: thi)?(?: sao| bao nhieu| duoc bao nhieu| la bao nhieu)?$/)?.[1];
    const same = next && parseMoney(`${text.match(/\d[\d.,]*\s*(?:k|nghìn|ngàn|triệu|tr)?/iu)[0]} ${before.money.from} bằng bao nhiêu ${before.money.to}`);
    if (same) return keep(await money(same));
  }
  if (before.task) return keep(taskPart(before.task, said));
  if (before.want && about?.sure && about.spot.kind !== 'zone' && /^(con|the|vay) .*?( thi)?( sao| the nao)?$/.test(said) && !detailWords(text)) { goBy(about.spot); return keep(detail(about.spot, before.want) ?? place(about)); }
  return null;
}
/* "còn bệnh viện núi thì sao": ngoài tên nơi chỉ còn chữ nối. */
const detailWords = (text) => text.split(/[^\p{L}\p{N}]+/u).filter(Boolean).some((w, i) => (i < about.from || i >= about.to) && !/^(sen|oi|con|the|vay|thi|sao|nao|o|cho|ben|a|nhi)$/.test(fold(w)));

/** Trả lời từ dữ liệu, hoặc null để AI lo (cũng null khi tải dữ liệu hỏng). `loose`: AI đã hiểu ý hoặc AI đang nghỉ, câu lẫn chữ lạ cũng trả lời. */
export async function dataAnswer(text, { loose = false, spot = null } = {}) {
  text = text.replace(/((?:xe|tuyến|tuyen)(?: buýt| buyt| bus)?) (?:khuya|đêm|dem) (?=[nN]\d)/iu, '$1 '); // "xe khuya N1A"
  try {
    if (inDespair(text)) return { ...sos(), content: t('sen.data.despair') };
    if (isEmergency(text)) return emergency(text); // khẩn cấp đi trước mọi thứ
    const offered = offer;
    offer = null;
    about = spot ?? await findSpot(text).then((said) => said && { ...said, text }, () => null);
    if (offered && saidYes(text)) return await dataAnswer(offered, { loose: true });
    const same = !spot && there && there.left-- > 0 && !(topic?.ride?.stops && stopAgain(text)) && aboutThere(text, shortName(there.spot), there.spot.kind === 'zone');
    if (same) return await dataAnswer(same.text, { loose, spot: { spot: there.spot, sure: true, rival: null, from: same.from, to: same.from + shortName(there.spot).split(/[^\p{L}\p{N}]+/u).filter(Boolean).length, text: same.text } });
    const before = topic;
    topic = null;
    const next = !spot && before && await goOn(text, before);
    if (next) return next;
    if (about?.sure) goBy(about.spot);
    if (railAsked(text)) return railLines();
    if (signAsked(text)) return signHelp();
    if (liveAsked(text)) return liveHelp();
    const off_ = dayOffAsked(text);
    if (off_) return await daysOff(off_);
    const ride = await rideFor(text);
    if (ride) return riding(ride);
    const known = factAsked(text, loose);
    if (known) return fact(known);
    if (!loose && factAsked(text, true)) return null; // chuyện dài, có số liệu riêng: đừng đưa thủ tục chung chung, để AI đọc luật
    // Gọi đúng tên một nơi: "trạm y tế Fai Chi Kei" không phải hỏi chung chuyện khám bệnh, "số điện thoại Công viên Hà Hiền" không phải hỏi số trong tin.
    const exact = about?.sure && about.spot.kind !== 'zone' && !tripAsked(text) && placeAsked(text, about);
    if (exact) { topic = { want: detailAsked(text) }; return detail(about.spot, topic.want) ?? await heading(text, place(about)); }
    // Đồ của chính người hỏi và điều họ dặn Sen nhớ: đáp trên máy, không qua AI.
    const note = rememberAsked(text);
    if (note) return keep(note);
    if (recallAsked(text)) return recall();
    if (forgetAsked(text)) return forget();
    // Nhờ làm giùm (gia hạn tin, lưu tin, báo khi có tin mới…): soạn sẵn rồi đưa nút, bấm mới làm.
    const job_ = doAsked(text);
    const todo = job_ && await doAnswer(job_, last ? last.items.slice(last.from) : []);
    if (todo) return todo;
    const own = mineAsked(text);
    const mine = own && await mineAnswer(own);
    if (mine) return mine;
    const how = aboutApp(text); // hỏi cách dùng ứng dụng: đáp bằng các bước soạn sẵn, hoặc để AI đọc mục đó; đừng tra phòng, tra việc
    if (how) return loose || onlyHow(text, how) ? howTo(how) : null;
    const grp = groupAsked(text);
    const grpAns = grp && await groupsAnswer(grp);
    if (grpAns) return grpAns;
    const teased = teaseAsked(text);
    if (teased) return banter(vary(`sen.tease.${teased}`, 3));
    if (suggestAsked(text)) return await suggest();
    const off = relativeDay(text);
    if (off !== null) return off ? relDay(off) : ANSWERS.date();
    const open = openAsked(text);
    if (open) return openPlaces(open);
    const moon = lunarAsked(text);
    if (moon) { topic = { moon }; return lunarDays(moon); }
    const wanted = phraseAsked(text);
    if (wanted !== null) return phrase(wanted, loose, text);
    if (nightBusAsked(text)) return await nightBus();
    const passing = passAsked(text);
    const pass = passing && await busPasses(passing);
    if (pass) return pass;
    const two = twoBuses(text);
    if (two) { const [a, b] = await Promise.all(two.map(bus)); return { ...a, content: `${a.content}\n${b.content}`, cards: [...a.cards, ...b.cards].map((c, i) => ({ ...c, title: `${c.title} ${two[i].toUpperCase()}` })) }; }
    const number = busAsked(text);
    if (number) return await rideInfo(number, busHoursAsked(text));
    if (timeInVietnam(text)) return text_(t('sen.data.timeVn', { time: clockIn('Asia/Ho_Chi_Minh', new Date()), here: clockIn('Asia/Macau', new Date()) }));
    const going = tripAsked(text);
    if (going) return await trip(going);
    if (eventsAsked(text)) return await eventList();
    if (newsAsked(text)) return await newsList();
    if (inboxAsked(text)) return await inbox();
    if (briefAsked(text)) return await brief();
    const job = taskAsked(text);
    // "em bị lạc ở trạm y tế Fai Chi Kei": nhắc tới một trạm chứ không hỏi cách đi khám.
    if (job && !(job === 'kham-tram-y-te' && about?.sure && /^tram y te/.test(fold(about.spot.name)) && !/\b(kham|benh|dat lich|giay to|can gi|ton)\b/.test(fold(text)))) { topic = { task: job }; return task(job); }
    if (job) return null;
    const paper = paperAsked(text);
    if (paper) return papers(paper);
    const where = officeAsked(text);
    const sort = wantedPlace(text, about);
    // "công viên ở đâu" không phải "Bệnh viện công": hỏi cả loại nơi thì chỉ nhận cơ quan duy nhất có đúng cụm chữ đó trong tên.
    let offices = where && !dataKind(text) ? officesCalled(where) : [];
    if (sort) offices = offices.filter((p) => ` ${bareWords(p.name)} `.includes(` ${where} `));
    const found = offices.length && (!sort || offices.length === 1) && office(offices[0], detailAsked(text));
    if (found) return found;
    const moved = search && about && text.split(/\s+/).length < 10 && /\bthi sao\b|^(sen oi )?(con|the|vay) /.test(fold(text)) && withSpot(text); // đang xem phòng: "còn ở cam lùng thì sao"
    if (moved?.spot) return await listings(search.category, search.key, { ...search.filters, ...moved });
    if (placeAsked(text, about)) return heading(text, place(about));
    const item = itemWanted(text);
    // "tìm mua nước mắm": chưa có tiệm nào trên bản đồ thì tìm trong tin rao; "tìm mua cà phê" không phải tìm quán cà phê.
    if (sort && !(item && /\bmua\b/.test(fold(text)) && (sort.id !== 'grocer' || !placesOf('grocer').length))) return await placeList(sort, text);
    if (item && !['food', 'room', 'job'].includes(dataKind(text))) return await selling(item);
    if (tetOffAsked(text)) return tetOff();
    const named = dayAsked(text);
    const event = named?.id ?? countdownTo(text);
    const counted = event && countdown(event, named?.off, named?.easter);
    if (counted) return counted;
    const math = sum(text);
    if (math) return text_(t('sen.data.sum', { a: formatNumber(math.a), op: math.op, b: formatNumber(math.b), value: formatNumber(math.value) }));
    const narrowed = search && !dataKind(text) && refine(text);
    if (narrowed) return await listings(search.category, search.key, { ...search.filters, ...narrowed });
    const pick = last && pickNumber(text);
    if (pick) {
      const chosen = last.items[last.from + pick - 1];
      const want = detailAsked(text);
      const spot_ = chosen && ['phone', 'hours'].includes(want) && (await findSpot(chosen.title))?.spot; // "cái đầu tiên mấy giờ mở"
      if (spot_ && spot_.name === chosen.title) { goBy(spot_); return detail(spot_, want); }
      if (chosen) return goTo(chosen.href);
    }
    const href = pageToOpen(text);
    if (href) return goTo(href);
    if (ratesAsked(text)) return await rates();
    const exchange = parseMoney(text);
    if (exchange) { topic = { money: exchange }; return await money(exchange); }
    const mkt = marketAsked(text);
    const mktAns = mkt && await marketAnswer(mkt);
    if (mktAns) return mktAns;
    if (tradeAsked(text, about)) return await ANSWERS.job(text);
    const kind = dataKind(text);
    return kind && (loose || isSure(text, kind, about)) ? await ANSWERS[kind](text) : null;
  } catch {
    return null;
  }
}

const RENTING = /\b(chu (nha|tro|phong)|coc (nha|phong|tro)|(tien|tra|giu) coc|thue (nha|phong|tro))\b/; // chuyện thuê nhà: AI hay chọn nhầm bài khiếu nại lao động
const EAT = ['viet', 'cafe', 'bar', 'grocer', 'market'];
/** "bà con nói gì về gửi đồ": bài Cộng đồng có nhắc tới chuyện đó. */
async function posts(words) {
  const items = words.length ? await postItems(words) : [];
  return list(t(items.length ? 'sen.data.posts' : 'sen.data.nonePosts', { q: words.join(' ') }), items, { href: `#/kham-pha?tab=cong-dong${words.length ? `&q=${encodeURIComponent(words.join(' '))}` : ''}`, title: t('sen.data.openCommunity') });
}
const NEWS_MORE = () => ({ href: '#/kham-pha?tab=cong-dong&loai=bao-meo', title: t('sen.data.openNews') });
/** Bài Báo Mèo nói về một chuyện; không có thì nói thật và mời mở Báo Mèo. */
async function newsOn(words) {
  const items = words.length ? await pressItems(words) : [];
  return list(t(items.length ? 'sen.data.newsOn' : 'sen.data.noneNews', { q: words.join(' ') }), items, NEWS_MORE());
}
const SORTS = [['gia_tang', /\b(re|re nhat|re hon|gia re|gia mem|it tien)\b/], ['gia_giam', /\bluong (cao|kha|tot)\b/]];
const KINDS_OF = { room: ['tim-tro', 'phòng trọ'], job: ['viec-lam', 'việc làm'] };
/** Tra sẵn dữ liệu đúng chuyện câu hỏi để AI đọc rồi mới trả lời: { items, more, note }, `note` là kết quả tra nói gọn. Không phải hỏi dữ liệu thì null.
    Không đổi danh sách đang nhớ: AI dùng mục nào thì sen-chat.js gọi remember(). */
export async function rowsFor(text) {
  try {
    const asked = postsAsked(text);
    if (asked) {
      const items = await postItems(asked);
      return rowsOf(items, { href: '#/kham-pha?tab=cong-dong', title: t('sen.data.openCommunity') }, items.length ? `bài Cộng đồng có nhắc "${asked.join(' ')}"` : `không có bài Cộng đồng nào nhắc "${asked.join(' ')}"`);
    }
    const news = newsAbout(text);
    if (news) {
      const items = await pressItems(news);
      return rowsOf(items, NEWS_MORE(), items.length ? `bài Báo Mèo có nhắc "${news.join(' ')}"` : `Báo Mèo không có bài nào nhắc "${news.join(' ')}"`);
    }
    const kind = dataKind(text);
    if (KINDS_OF[kind]) return await adRows(kind, text);
    const sort = wantedPlace(text, about);
    const item = itemWanted(text);
    if (item && kind !== 'food') {
      const { items } = await searchListings({ q: item, available: true, pageSize: 24, sort: SORTS.find(([, re]) => re.test(fold(text)))?.[0] });
      const found = items.filter((l) => !isWanted(l)).map(adItem);
      return rowsOf(found, { href: `#/kham-pha?q=${encodeURIComponent(item)}`, title: t('sen.data.more') }, found.length ? `${found.length} tin có "${item}"` : `không có tin nào có "${item}"`);
    }
    if (!sort && kind !== 'food') return null;
    await loadSpots();
    const spot = spotNear(text, about);
    if (!spot && /\b(gan (day|minh|toi|em|nha)|quanh day)\b/.test(fold(text))) return null; // phải biết họ đang đứng đâu: để phần tra trên máy lo, vị trí không gửi đi
    const area = filtersOf(text).area ?? '';
    const places = placesOf(sort?.id ?? 'viet', { from: spot?.lat ? spot : null, area }).filter((p) => p.title !== spot?.name)
      .map((p) => ({ href: p.href, title: p.title, read: readSpot(p, Boolean(spot?.lat)) }));
    return rowsOf(spot?.lat ? places : bestFirst(places, strangeWords(text, 'food')), { href: '#/ban-do', title: t('sen.data.openMap') }, places.length ? `${places.length} nơi trên bản đồ${spot?.lat ? `, gần ${spot.name} đứng trước` : ''}` : 'bản đồ chưa có nơi nào loại này');
  } catch { return null; }
}
const adItem = (l) => ({ href: `#/tin/${l.id}`, title: l.title, read: readListing(l) });
async function adRows(kind, text) {
  const [category, name] = KINDS_OF[kind];
  const { spot, ...filters } = withSpot(text);
  const sort = SORTS.find(([, re]) => re.test(fold(text)))?.[0];
  const find = async (o) => (await searchListings({ category, available: true, pageSize: 30, ...(sort && { sort }), ...o })).items.filter((l) => !isWanted(l)).map(adItem);
  const job = kind === 'job' ? jobWanted(text) : '';
  const more = { href: `#/danh-muc/${category}`, title: t('sen.data.more') };
  const want = [job && `nghề "${job}"`, filters.area && `ở ${areaName(filters.area)}`, filters.max && `giá tối đa ${formatNumber(filters.max)} MOP`].filter(Boolean).join(', ');
  let found = await find({ ...filters, ...(job && { q: job }) });
  let note = `${found.length === 30 ? 'hơn 30' : found.length} tin ${name}${want && ` ${want}`}`;
  if (!found.length && want) {
    found = await find({});
    note = `KHÔNG có tin ${name} ${want}${found.length ? '; dưới đây là tin khác, không đúng điều họ hỏi' : ''}`;
  } else if (!found.length) note = `không có tin ${name} nào đang mở`;
  if (spot && spot.name !== areaName(spot.area)) note += `. ${spot.name} thuộc ${areaName(spot.area)}, tin chỉ ghi khu lớn nên không rõ cách đó bao xa`;
  return rowsOf(bestFirst(found, strangeWords(text, kind)), more, note);
}
/** AI vừa dựa vào các mục này: nhớ lại để "cái thứ hai", "mở cái đầu" ra đúng mục. */
export function remember(items, more) { last = { intro: '', items, more, from: 0, secret: false }; }
export { aboutList, postsAsked, newsAbout };
/** AI hiểu ý rồi nhờ tra (`look`): chỉ tìm và hiện, không cho AI tự mở trang của người dùng. `text` là câu người ta hỏi, `before` là vài câu trước đó. */
export async function lookUp(look, text = look, before = '') {
  const how = byCode(look);
  if (how) return howTo(how);
  const steps = topicSteps(look.match(/^cách: ?([a-z-]+)$/)?.[1]);
  if (steps) return steps;
  const page_ = look.match(/^bài: ?([\w:-]+)$/)?.[1];
  if (/^viec:.*lao-dong$/.test(page_) && RENTING.test(fold(text))) return law('thue-nha');
  if (page_ === 'viec:dua-gia-dinh' && /\b(choi|tham|du lich)\b/.test(fold(text))) return null; // qua chơi khác với xin ở cùng
  if (page_) return page_.startsWith('viec:') ? task(page_.slice(5)) : law(page_);
  const topic_ = look.match(/^bà con (?:nói gì|bàn gì) về (.+)$/iu)?.[1];
  if (topic_) return posts(topic_.split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 5)).catch(() => null);
  const news_ = look.match(/^tin về (.+)$/iu)?.[1];
  if (news_) return newsOn(news_.split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 5)).catch(() => null);
  if (pageToOpen(look) || pickNumber(look)) return null;
  // Số tuyến không ai nhắc tới là AI chép từ mẫu; hỏi công viên mà AI ghi quán ăn thì tin lời người hỏi.
  const bus_ = busAsked(look);
  const made = bus_ && !fold(spokenNumbers(`${before} ${text}`)).split(/[^a-z0-9]+/).includes(bus_);
  const own = wantedPlace(text);
  if (made || (own && !EAT.includes(own.id) && dataKind(look) === 'food')) return dataAnswer(text, { loose: true });
  // AI hay viết gọn "quán ăn" mà bỏ mất tên khu người ta vừa nói: thêm lại.
  const spot = about && spotNear(about.text, about);
  const lost = spot && ['food', 'room', 'job'].includes(dataKind(look)) && !filtersOf(look).area && !(await findSpot(look).catch(() => null));
  return dataAnswer(lost ? `${look} ở ${spot.name}` : look, { loose: true });
}

const TONGUE = { yue: 'tiếng Quảng Đông', cmn: 'tiếng Hoa phổ thông (chữ giản thể)', en: 'tiếng Anh', pt: 'tiếng Bồ Đào Nha', vi: 'tiếng Việt' };
const ANIMALS = 'Chuột,Trâu,Hổ,Mèo,Rồng,Rắn,Ngựa,Dê,Khỉ,Gà,Chó,Heo'.split(',');
/** Điều máy tính sẵn được thì đưa cho AI, để AI khỏi đoán: đang nhờ dịch câu nào, năm nào là con gì. */
function hints(text, today) {
  const say_ = translateAsked(text);
  const years = /\bcon gi\b|\bcam tinh\b|\btuoi (gi|ty|suu|dan|mao|thin|ngo|mui|than|dau|tuat|hoi)\b|\bnam (nay|sau|toi|\d{4})( la)?( nam)? gi\b/.test(fold(text)) && [...new Set([...(text.match(/\b(19|20)\d\d\b/g) ?? []).map(Number), toLunar(today, 'vi').year, toLunar(today, 'vi').year + 1])];
  return [say_ && `NGƯỜI HỎI NHỜ DỊCH SANG ${TONGUE[say_.to]}: "${say_.what.slice(0, 200)}".`,
    years && `NĂM ÂM LỊCH: ${years.map((y) => `${y} ${yearName(y).replace(/^Năm /, '')} (con ${ANIMALS[yearCycle(y).branch]})`).join(', ')}. Sinh trước Tết thì tính năm trước.`];
}
/** Vài dòng về hôm nay gửi kèm cho AI, để AI trò chuyện đúng ngày giờ, thời tiết. */
export function todayFacts(text = '', tongue = null) {
  const today = todayInMacao();
  // Người Philippines, Indonesia hỏi tiền: đưa sẵn tỷ giá tiền nước họ, khỏi phải tra thêm một lượt.
  const home = { tl: 'PHP', id: 'IDR' }[tongue];
  const { data: money_ } = getRates();
  const one = home && rate(money_, 'MOP', home);
  const spot = about && (spotNear(about.text, about) ?? (about.sure ? about.spot : null));
  const more = spot && spot.kind !== 'zone' ? known(spot) : {};
  const where = spot && [spot.kind === 'zone' && `trên bản đồ ghi ${spot.pt}`, typeOf(spot), spot.address, spot.area && `ở ${areaName(spot.area)}`, more.phone && `điện thoại ${more.phone}`, more.hours && `giờ mở cửa: ${more.hours}`].filter(Boolean).join(', ').slice(0, 260);
  return [one ? `TỶ GIÁ THAM KHẢO: 1 MOP = ${formatNumber(Math.round(one * 100) / 100)} ${home}.` : '', ...hints(text, today), notesLine(), spot ? `NGƯỜI HỎI ĐANG NÓI TỚI: ${spot.name}${where && ` (${where})`}. Chữ trong câu hỏi có thể sai vì máy nghe nhầm.` : '', `VIỆC NÊN RỦ: "${t(`sen.chip.${nextOffer()}`).toLowerCase()}".`, `Bây giờ ${clockIn('Asia/Macau', new Date())} ở Macao, ${clockIn('Asia/Ho_Chi_Minh', new Date())} ở Việt Nam.`, `Hôm nay ${dayText(today)}, âm lịch ${lunarText(toLunar(today, 'vi'))}.`, ...weatherLines(), `Sắp tới: ${holidayLines(today, 3).join('; ')}.`].filter(Boolean).join(' ').slice(0, 900);
}
