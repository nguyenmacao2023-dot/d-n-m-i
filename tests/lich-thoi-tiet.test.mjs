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
test('tải, lưu, báo số cũ, giữ số cũ khi lỗi và bỏ số quá một ngày', async () => {
  let calls = 0; let answer = () => ({ ok: true, json: async () => ({ ...good, observedAt: new Date(Date.now() - 5 * 60000).toISOString() }) });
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

test('ba ngôn ngữ có cùng bộ khóa', async () => {
  const keys = await Promise.all(['vi', 'zh-CN', 'en'].map(async (l) => [...readFileSync(new URL(`../js/i18n/${l}.js`, import.meta.url), 'utf8').matchAll(/^ {2}'((?:weather|cal|lunar|today)\.[\w.]+)':/gm)].map((m) => m[1]).sort()));
  assert.ok(keys[0].length > 90);
  assert.deepEqual(keys[0], keys[1]); assert.deepEqual(keys[0], keys[2]);
});
