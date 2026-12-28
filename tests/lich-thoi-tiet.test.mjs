// Kiểm thử lịch âm, ngày lễ và thời tiết. Chạy: node --test tests/lich-thoi-tiet.test.mjs   (không cần cài gì, không gọi mạng)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)) };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
const L = await import('../js/core/lunar.js');
const H = await import('../js/data/holidays.js');
const W = await import('../js/services/weather.js');
const api = await import('../api/weather.mjs');
const { isoOf, todayInMacao } = L;
const D = (iso) => L.dayOf(iso);
const lunar = (iso, kind) => { const { day, month, year, isLeap } = L.toLunar(D(iso), kind); return `${day}/${month}${isLeap ? 'n' : ''}/${year}`; };

test('mùng 1 Tết: Việt Nam lệch Trung Quốc năm 2007 và 2030, các năm khác trùng', () => {
  // Ngày Trung Quốc: bảng của Đài thiên văn Hồng Kông và lịch nghỉ Macao. Ngày Việt Nam 2007: lịch nhà nước Việt Nam.
  for (const [iso, y] of [['2012-01-23', 2012], ['2018-02-16', 2018], ['2026-02-17', 2026], ['2027-02-06', 2027], ['2028-01-26', 2028]]) {
    assert.equal(lunar(iso, 'zh'), `1/1/${y}`); assert.equal(lunar(iso, 'vi'), `1/1/${y}`);
  }
  assert.deepEqual([lunar('2007-02-17', 'vi'), lunar('2007-02-18', 'zh')], ['1/1/2007', '1/1/2007']);
  assert.deepEqual([lunar('2030-02-02', 'vi'), lunar('2030-02-03', 'zh')], ['1/1/2030', '1/1/2030']);
});
test('ngày cuối tháng, ngày cuối năm âm và ranh giới năm dương', () => {
  assert.equal(lunar('2026-02-16'), '29/12/2025');
  assert.equal(lunar('2026-12-08'), '30/10/2026');
  assert.equal(lunar('2026-12-09'), '1/11/2026');
  assert.equal(lunar('2026-12-23'), '15/11/2026');
  assert.equal(L.fromDay(D('2026-12-23')).weekday, 3, 'thứ Tư');
  assert.deepEqual([lunar('2026-12-31'), lunar('2027-01-01')], ['23/11/2026', '24/11/2026']);
  assert.match(lunar('2025-07-25'), /^1\/6n\/2025$/, 'tháng 6 nhuận 2025');
  assert.deepEqual(L.yearCycle(2026), { stem: 2, branch: 6 });
});
test('mỗi ngày nối tiếp đúng ngày trước, đi và về khớp nhau suốt 2000–2050', () => {
  for (const kind of ['vi', 'zh']) {
    let before = null;
    for (let day = L.dayNumber(2000, 3, 1); day <= L.dayNumber(2050, 12, 31); day++) {
      const now = L.toLunar(day, kind);
      if (before) assert.ok(now.day === before.day + 1 || (now.day === 1 && before.day === before.length), `${kind} ${L.isoOf(day)}`);
      assert.ok(now.length === 29 || now.length === 30);
      if (now.day === 1) assert.equal(L.fromLunar(now.year, now.month, 1, kind, now.isLeap), day);
      before = now;
    }
  }
});
test('hôm nay tính theo giờ Macao, không theo múi giờ của máy', () => {
  assert.equal(L.isoOf(L.todayInMacao(Date.parse('2026-12-31T15:59:59Z'))), '2026-12-31');
  assert.equal(L.isoOf(L.todayInMacao(Date.parse('2026-12-31T16:00:00Z'))), '2027-01-01');
});

test('ngày nghỉ Macao: đủ 20 ngày, 10 ngày bắt buộc, và khớp phép tính lịch', () => {
  for (const year of [2026, 2027]) {
    const events = H.eventsOf(year);
    assert.equal(events.filter((e) => e.official).length, 20);
    assert.equal(events.filter((e) => e.must).length, 10);
    assert.equal(events.filter((e) => e.civil).length, 8);
    // Lễ trong bảng chính phủ phải rơi đúng ngày mà lịch âm, tiết khí và lễ Phục sinh tính ra: không có dòng nào đứng riêng.
    for (const e of events.filter((x) => x.official && !['after-mid-autumn', 'cn-national-2'].includes(x.id))) {
      assert.equal(events.filter((x) => x.id === e.id).length, 1, `${year} ${e.id}`);
      assert.ok(e.kinds.length > 1, `${year} ${e.id}`);
    }
    const autumn = events.find((e) => e.id === 'after-mid-autumn');
    assert.equal(L.toLunar(autumn.day, 'zh').day, 16);
  }
});
test('không gắn nhãn nghỉ Macao cho lễ Việt Nam hay cho năm chưa có lịch chính phủ', () => {
  for (const id of ['hung-kings', 'reunification', 'vn-national', 'vn-culture', 'ong-tao']) for (const e of H.eventsOf(2027).filter((x) => x.id === id)) assert.deepEqual(e.kinds, ['vietnam']);
  for (const id of ['lantern', 'qixi', 'zhongyuan', 'mid-autumn']) for (const e of H.eventsOf(2027).filter((x) => x.id === id)) assert.ok(!e.kinds.includes('macao'));
  assert.equal(H.hasMacaoTable(2028), false);
  assert.equal(H.eventsOf(2028).filter((e) => e.kinds.includes('macao') || e.official || e.civil).length, 0);
  assert.equal(H.eventsOf(1999).length, 0);
});
test('năm hai nước ăn Tết lệch ngày thì tách hai dòng, mỗi dòng đúng một nước', () => {
  const rows = H.eventsOf(2030).filter((e) => e.id === 'lny-1').map((e) => [L.isoOf(e.day), ...e.kinds]);
  assert.deepEqual(rows, [['2030-02-02', 'vietnam'], ['2030-02-03', 'chinese']]);
});
test('mỗi sự kiện có đủ tên bốn thứ chữ và thuộc ít nhất một loại', () => {
  for (const e of H.eventsOf(2027)) { assert.ok(Object.values(e.names).every((n) => n?.trim()), e.id); assert.ok(e.kinds.length && e.kinds.every((k) => H.KINDS.includes(k)), e.id); }
});

const F = await import('../js/data/forecast-words.js');
/* Thời tiết: mẫu rút gọn theo đúng cấu trúc của xml.dsmg.gov.mo */
const station = (code, at, temp, extra = '') => `<WeatherReport><station code="${code}"><stationname>Trạm ${code}</stationname><RecordTime>${at}</RecordTime><Temperature_daily_max><Value>23</Value><dValue>23.2</dValue></Temperature_daily_max><Temperature><MeasureUnit>°C</MeasureUnit><Value>19</Value><dValue>${temp}</dValue></Temperature><Humidity><Value>78</Value><dValue>78</dValue></Humidity><WindGust><dValue>6.1</dValue></WindGust><WindSpeed><dValue>4.7</dValue></WindSpeed><WindDirection><Value>NW</Value></WindDirection><FeelsLike><FeelsLikeLevel>5</FeelsLikeLevel></FeelsLike>${extra}</station></WeatherReport>`;
const alert = (status, code, text) => `<Warning><Custom><X><Warncode>${code}</Warncode><IssuedAt>2026-09-03 23:00</IssuedAt><Inforce>${status === '0' ? 0 : code}</Inforce><Status>${status}</Status><Description>${text}</Description></X></Custom></Warning>`;
test('đọc số đo: đúng trạm, đúng giờ Macao, không lấy nhầm nhiệt độ cao nhất ngày', () => {
  const now = api.readStation(station('FM', '2026-12-23 21:25', 19.8) + station('TG', '2026-12-23 21:25', 19.1));
  assert.deepEqual([now.station, now.temp, now.humidity, now.wind, now.windDir, now.feels, now.observedAt], ['Trạm TG', 19.1, 78, 4.7, 'NW', 5, '2026-12-23T21:25:00+08:00']);
});
test('trạm chính thiếu số thì dùng trạm dự phòng, cả hai thiếu thì trả null chứ không bịa', () => {
  assert.equal(api.readStation(station('TG', '2026-12-23 21:25', '') + station('FM', '2026-12-23 21:25', 19.8)).station, 'Trạm FM');
  assert.equal(api.readStation(station('TG', '2026-12-23 21:25', '-999') + station('PV', '2026-12-23 21:25', 20)), null);
  assert.equal(api.readStation('<html>404</html>'), null);
});
test('cảnh báo: có hiệu lực, không có, và không đọc được là ba chuyện khác nhau', () => {
  assert.equal(api.readWarning('typhoon', alert('0', 'NIL', 'There is no tropical cyclone signal.')), null);
  const on = api.readWarning('typhoon', alert('1', '8NW', 'Signal No. 8 &amp; strong wind'));
  assert.deepEqual([on.kind, on.code, on.text.en], ['typhoon', '8NW', 'Signal No. 8 & strong wind']);
  assert.throws(() => api.readWarning('typhoon', '<html>Lỗi</html>'));
});
const NOW = Date.parse('2026-12-23T13:35:00Z');
const good = { temp: 19.1, humidity: 78, wind: 4.7, feels: 5, station: 'Taipa Grande', sky: { zh: '多雲', en: 'Cloudy' }, warnings: [], unread: [], observedAt: '2026-12-23T21:30:00+08:00' };
test('từ chối phản hồi hỏng hoặc có giờ trong tương lai', () => {
  assert.equal(W.parseWeather(good, NOW).temp, 19.1);
  for (const bad of [null, {}, { error: 'x' }, { ...good, temp: '19' }, { ...good, temp: 99 }, { ...good, humidity: null }, { ...good, observedAt: 'x' }, { ...good, observedAt: '2026-12-24T21:30:00+08:00' }]) assert.equal(W.parseWeather(bad, NOW), null);
});
test('mô tả bầu trời: từ quen thì dịch, từ lạ thì giữ nguyên văn', () => {
  assert.equal(W.skyOf({ zh: '天晴夜', en: 'Fine' }).key, 'clear');
  assert.equal(W.skyOf({ zh: '間晴驟雨', en: '' }).key, 'sunShowers');
  assert.deepEqual(W.skyOf({ zh: '沙塵', en: 'Dust' }), { key: null, art: 'cloudy', words: { zh: '沙塵', en: 'Dust' } });
  assert.equal(W.skyOf(null), null);
});
const ahead = (now = Date.now(), first = 0) => ({ issuedAt: new Date(now - 3600000).toISOString(), days: Array.from({ length: 7 }, (_, i) => ({ date: isoOf(todayInMacao(now) + i + first), temp: { low: 10 + i, high: 15 + i }, humidity: { low: 40, high: 80 }, code: '03', en: 'Cloudy.', zh: '' })) });
test('tải, lưu, báo số cũ, giữ số cũ khi lỗi và bỏ số quá một ngày', async () => {
  let calls = 0; let answer = () => ({ ok: true, json: async () => ({ ...good, forecast: ahead(), observedAt: new Date(Date.now() - 5 * 60000).toISOString() }) });
  globalThis.fetch = async () => { calls++; return answer(); };
  console.warn = () => {};
  assert.equal(W.getWeather().status, 'loading');
  assert.equal((await W.refreshWeather()).key, 'weather.refreshed');
  assert.equal(W.getWeather().status, 'ok');
  assert.equal((await W.refreshWeather()).key, 'weather.justChecked');
  W.checkWeather(); assert.equal(calls, 1, 'chưa tới giờ thì không gọi mạng');
  assert.deepEqual([W.getWeather(Date.now() + 50 * 60000).status, W.getWeather(Date.now() + 50 * 60000).old], ['late', true]);
  assert.equal(W.getWeather(Date.now() + 25 * 3600000).data, null);
  answer = () => ({ ok: false, status: 502 });
  assert.equal((await W.refreshWeather(Date.now() + 2 * 60000)).key, 'weather.failed');
  assert.deepEqual([W.getWeather().status, W.getWeather().data.temp], ['failed', 19.1]);
  W.checkWeather(); assert.equal(calls, 2, 'vừa lỗi thì chờ, không gọi dồn');
  assert.ok(saved.get('ctm17:weather'));
});

test('trạm đo hỏng lúc có bão: máy chủ vẫn trả cảnh báo; hỏng hết thì báo lỗi', async () => {
  const real = globalThis.fetch; const none = alert('0', 'NIL', '');
  const serve = (table) => { globalThis.fetch = async (url) => { const name = /\/(\w+)\.xml/.exec(url)[1]; return table[name] ? { ok: true, text: async () => table[name] } : { ok: false, status: 503 }; }; };
  try {
    serve({ e_typhoon: alert('1', '8NW', 'Signal No. 8'), e_rainstorm: none, e_monsoon: none, e_thunderstorm: none, e_stormsurge: none });
    const got = await api.readWeather();
    assert.deepEqual([got.temp, got.warnings.map((w) => w.code), got.unread], [undefined, ['8NW'], ['tsunami']]);
    serve({});
    const nothing = await api.readWeather(); // còn bản dự báo đọc từ trước hoặc không có gì: không được có vẻ "không có cảnh báo"
    if (nothing) assert.deepEqual([nothing.warnings, nothing.unread], [[], api.WARNINGS]);
  } finally { globalThis.fetch = real; }
});
test('cảnh báo trên máy: giữ riêng với số đo, tải hỏng hoặc mất mạng thì không còn được coi là mới', async () => {
  const typhoon = { kind: 'typhoon', code: '8NW', text: { en: 'Signal No. 8' } };
  const at = Date.now() + 3600000; // qua khoảng chờ sau các lần lỗi của bài trước
  let answer = { ok: true, json: async () => ({ warnings: [typhoon], unread: [], readAt: new Date().toISOString(), forecast: ahead() }) };
  globalThis.fetch = async () => answer;
  await W.refreshWeather(at);
  assert.deepEqual([W.getWeather().status, W.getWeather().alerts.warnings.map((w) => w.kind), W.getWeather().alerts.old], ['failed', ['typhoon'], false]);
  answer = { ok: true, json: async () => ({ ...good, observedAt: new Date().toISOString(), forecast: ahead(), readAt: new Date().toISOString() }) };
  await W.refreshWeather(at);
  assert.deepEqual([W.getWeather().alerts.warnings, W.getWeather().alerts.old], [[], false]);
  answer = { ok: false, status: 502 };
  await W.refreshWeather(at);
  assert.equal(W.getWeather().alerts.old, true, 'tải hỏng thì không dám nói "hiện không có"');
  assert.equal(W.getWeather(Date.now() + 25 * 3600000).alerts, null);
  assert.equal(W.parseAlerts({ forecast: {} }), null, 'phản hồi không nói gì về cảnh báo');
});

test('ba ngôn ngữ có cùng bộ khóa', async () => {
  const keys = await Promise.all(['vi', 'zh-CN', 'en'].map(async (l) => [...readFileSync(new URL(`../js/i18n/${l}.js`, import.meta.url), 'utf8').matchAll(/^ {2}'((?:weather|cal|lunar|today|forecast)\.[\w.]+)':/gm)].map((m) => m[1]).sort()));
  assert.ok(keys[0].length > 90);
  assert.deepEqual(keys[0], keys[1]); assert.deepEqual(keys[0], keys[2]);
});

/* Dự báo 7 ngày: tests/mau là hai tệp thật của xml.dsmg.gov.mo, phát lúc 00:02 ngày 24/12/2026. */
const sample = (f) => readFileSync(new URL(`./mau/${f}_7daysforecast.xml`, import.meta.url), 'utf8');
test('dự báo phía máy chủ: đủ 7 ngày, đúng cao nhất và thấp nhất, đúng giờ phát, tệp hỏng thì báo lỗi', () => {
  const f = api.readForecast(sample('e'), sample('c'));
  assert.equal(f.issuedAt, '2026-12-24T00:02:00+08:00');
  assert.deepEqual(f.days.map((d) => [d.date.slice(5), d.temp.low, d.temp.high, d.humidity.low, d.humidity.high, d.code]), [['12-24', 15, 23, 60, 90, '02'], ['12-25', 13, 19, 55, 95, '10'], ['12-26', 10, 16, 35, 65, '02'], ['12-27', 8, 14, 30, 55, '01'], ['12-28', 10, 17, 45, 70, '02'], ['12-29', 14, 19, 60, 95, '10'], ['12-30', 15, 20, 65, 95, '10']]);
  assert.match(f.days[1].zh, /^氣溫下降/);
  assert.equal(api.readForecast(sample('e'), '<html>lỗi</html>').days.length, 7, 'thiếu bản tiếng Trung vẫn dùng được');
  for (const bad of ['', '<html>404</html>', sample('e').replace(/<ValidFor>.*?<\/ValidFor>/g, ''), sample('e').replace(/<IssuedTime>.*?<\/IssuedTime>|<SysPubdate>.*?<\/SysPubdate>/g, '')]) assert.throws(() => api.readForecast(bad));
  assert.equal(api.readForecast(sample('e').replace('<Value>23</Value>', '<Value></Value>')).days.length, 6, 'ngày thiếu số thì bỏ, không điền');
});
test('dự báo hỏng không kéo theo số đo hiện tại, và ngược lại', async () => {
  const real = globalThis.fetch; const now = station('TG', '2026-12-23 21:25', 19.1);
  const serve = (table) => { globalThis.fetch = async (url) => { const name = /\/(\w+)\.xml/.exec(url)[1]; return table[name] ? { ok: true, text: async () => table[name] } : { ok: false, status: 503 }; }; };
  try {
    serve({ e_actualweather: now });
    const only = await api.readWeather(); assert.deepEqual([only.temp, only.forecast], [19.1, null]);
    serve({ e_7daysforecast: sample('e') });
    const next = await api.readWeather(); assert.deepEqual([next.temp, next.forecast.days.length], [undefined, 7]);
    serve({ e_actualweather: now }); // nguồn dự báo hỏng lại: vẫn còn bản vừa đọc, kèm giờ phát thật
    assert.equal((await api.readWeather()).forecast.issuedAt, '2026-12-24T00:02:00+08:00');
  } finally { globalThis.fetch = real; }
});
test('dự báo phía trình duyệt: từ chối số sai, bỏ ngày trùng, xếp đúng thứ tự', () => {
  const f = api.readForecast(sample('e'), sample('c')); const at = Date.parse('2026-12-24T01:00:00+08:00');
  assert.equal(W.parseForecast(f, at).days.length, 7);
  for (const bad of [null, {}, { ...f, issuedAt: 'x' }, { ...f, issuedAt: '2026-12-26T00:00:00+08:00' }, { ...f, days: [] }, { ...f, days: [{ date: '2026-02-31', temp: { low: 1, high: 2 } }] }, { ...f, days: [{ date: '2026-12-24', temp: { low: 20, high: 10 } }] }, { ...f, days: [{ date: '2026-12-24', temp: { low: '1', high: '2' } }] }]) assert.equal(W.parseForecast(bad, at), null);
  assert.deepEqual(W.parseForecast({ ...f, days: [f.days[1], f.days[0], f.days[1]] }, at).days.map((d) => d.date), ['2026-12-24', '2026-12-25']);
  assert.deepEqual([W.codeOf({ code: '01', en: '' }).key, W.codeOf({ code: '77', en: 'Thunderstorms.' })], ['clear', { key: null, art: 'storm' }]);
});
test('dự báo: hôm nay và ngày mai theo ngày Macao, bản cũ có nhãn, lỗi thì giữ bản tốt, ngày đã qua thì bỏ', async () => {
  const midnight = Date.parse(`${isoOf(todayInMacao() + 1)}T00:00:00+08:00`); // nửa đêm Macao sắp tới, lúc Việt Nam mới 23 giờ
  let answer = { ...good, observedAt: new Date(Date.now() - 60000).toISOString(), forecast: ahead() };
  globalThis.fetch = async () => ({ ok: true, json: async () => answer });
  const later = Date.now() + 10 * 60000;
  assert.ok(['weather.refreshed', 'weather.noNewer'].includes((await W.refreshWeather(later)).key));
  assert.equal(W.getForecast(midnight - 1000).tomorrow.date, isoOf(todayInMacao() + 1));
  assert.equal(W.getForecast(midnight).tomorrow.date, isoOf(todayInMacao() + 2));
  assert.equal(W.getForecast(midnight).days.length, 6);
  assert.deepEqual([W.getForecast().old, W.getForecast(Date.now() + 24 * 3600000).old], [false, true]);
  const issued = W.getForecast().issuedAt;
  answer = { ...answer, forecast: null };
  assert.deepEqual(await W.refreshWeather(later), { error: true, key: 'forecast.failed' });
  assert.deepEqual([W.getForecast().failed, W.getForecast().issuedAt, W.getForecast().days.length], [true, issued, 7]);
  answer = { ...answer, forecast: { ...ahead(Date.now() - 86400000), issuedAt: new Date(Date.now() - 86400000).toISOString() } };
  await W.refreshWeather(later); assert.equal(W.getForecast().issuedAt, issued, 'bộ đệm trả bản cũ hơn thì không lùi');
  assert.equal(W.getForecast(Date.now() + 8 * 86400000).days.length, 0, 'hết ngày thì trống, không lấy số cũ thay');
  assert.ok(saved.get('ctm17:forecast'));
});
test('dịch câu dự báo: đúng số và hướng gió, câu lạ giữ nguyên văn', () => {
  const vi = (en, zh) => F.forecastText({ en, zh }, 'vi'); const say = (en) => { const r = vi(en); return [...r.lines.map((l) => (l.lang ? `[${l.lang}] ${l.text}` : l.text)), r.wind].filter(Boolean).join(' '); };
  assert.equal(say('Force 4 north to northeasterly winds, becoming force 5 to 6 with gusts.'), 'Gió bắc đến đông bắc cấp 4, sau chuyển cấp 5–6, có gió giật');
  assert.equal(say('Slight flooding will occur in Inner Harbour area from 7 ~ 11 pm due to astronomical tide.'), 'Khu Cảng Trong (Inner Harbour) sẽ ngập nhẹ từ 19 giờ đến 23 giờ do triều cường.');
  assert.equal(say('Slight flooding will occur in Inner Harbour area from 11 ~ 2 am due to astronomical tide.').slice(0, 4), '[en]', 'không rõ buổi thì không đoán');
  assert.equal(say('Very hot. A few showers and thunderstorms in the afternoon.'), 'Trời rất nóng. Vào buổi chiều vài đợt mưa rào và dông sét.');
  assert.equal(say('A tropical cyclone may approach.'), '[en] A tropical cyclone may approach.');
  assert.deepEqual(F.forecastText({ en: 'A tropical cyclone may approach. Fine.', zh: '熱帶氣旋可能靠近。天晴。' }, 'zh-CN').lines, [{ text: '熱帶氣旋可能靠近。天晴。', lang: 'zh-Hant' }]);
  for (const d of api.readForecast(sample('e')).days) for (const lang of ['vi', 'zh-CN']) { const r = F.forecastText(d, lang); assert.ok(r.wind && r.lines.length && r.lines.every((l) => !l.lang), `${d.date} ${lang}`); }
});
test('thời tiết: máy chạy chậm vài giờ vẫn nhận được dữ liệu', () => {
  assert.equal(W.parseWeather(good, NOW - 5 * 3600000).temp, 19.1);
});
