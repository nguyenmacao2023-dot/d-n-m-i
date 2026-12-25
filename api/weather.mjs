// Hàm nhỏ chạy trên Vercel: đọc dữ liệu công khai của Cục Khí tượng và Địa vật lý Macao (DSMG, https://xml.dsmg.gov.mo/)
// rồi trả JSON gọn cho ứng dụng. Cần hàm này vì nguồn không cho trình duyệt của trang khác đọc trực tiếp (không có CORS).
// Không dùng khóa, không đụng tới Supabase, không nhận dữ liệu người dùng. Không đọc được số nào thì báo lỗi, không tự điền.
import { moved } from './_nguon.mjs';

const BASE = 'https://xml.dsmg.gov.mo';
const TIMEOUT = 7000;
const STATIONS = ['TG', 'FM']; // Taipa Grande là trạm trùng số với bản tin của Cục; Fortaleza do Monte dùng khi trạm đầu thiếu số
export const WARNINGS = ['typhoon', 'rainstorm', 'monsoon', 'thunderstorm', 'stormsurge', 'tsunami'];

const decode = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const tag = (xml, name) => { const m = xml?.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`)); return m ? m[1] : ''; };
const text = (xml, name) => decode(tag(xml, name)).slice(0, 1200);
const number = (value, min, max) => { const n = value === '' ? NaN : Number(value); return Number.isFinite(n) && n >= min && n <= max ? n : null; };
/** "2026-12-23 21:25" giờ Macao → ISO có múi giờ. */
const time = (value) => { const m = value.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/); return m && Number.isFinite(Date.parse(`${m[1]}T${m[2]}:00+08:00`)) ? `${m[1]}T${m[2]}:00+08:00` : null; };

/** Số đo mới nhất của một trạm, hoặc null nếu thiếu nhiệt độ, độ ẩm hay giờ đo. */
export function readStation(xml) {
  const blocks = [...xml.matchAll(/<station code="(\w+)">([\s\S]*?)<\/station>/g)];
  for (const code of STATIONS) {
    const block = blocks.find((b) => b[1] === code)?.[2];
    if (!block) continue;
    const at = (name) => tag(block, name);
    const value = { station: text(block, 'stationname'), observedAt: time(text(block, 'RecordTime')),
      temp: number(text(at('Temperature'), 'dValue'), -10, 50), humidity: number(text(at('Humidity'), 'dValue'), 0, 100),
      wind: number(text(at('WindSpeed'), 'dValue'), 0, 350), gust: number(text(at('WindGust'), 'dValue'), 0, 450), windDir: /^[NESW]{1,3}$/.test(text(at('WindDirection'), 'Value')) ? text(at('WindDirection'), 'Value') : null,
      feels: number(text(at('FeelsLike'), 'FeelsLikeLevel'), 1, 9) };
    if (value.temp !== null && value.humidity !== null && value.observedAt) return value;
  }
  return null;
}
/** Mô tả bầu trời trong bản tin mỗi giờ, kèm giờ của bản tin. */
export function readSky(en, zh) {
  const at = time(text(en, 'ValidFor'));
  const words = { en: text(en, 'IconDescription'), zh: text(zh ?? '', 'IconDescription') };
  return at && (words.en || words.zh) ? { ...words, at } : null;
}
/** Cảnh báo đang có hiệu lực, null nếu không có. Ném lỗi khi không đọc được, để không báo nhầm là "không có cảnh báo". */
export function readWarning(kind, xml) {
  const status = text(xml, 'Status');
  if (!/^-?\d+$/.test(status)) throw new Error(`Không đọc được cảnh báo ${kind}`);
  const on = (v) => v !== '' && v !== '0' && v !== '-' && v !== 'NIL';
  const code = [text(xml, 'Warncode'), text(xml, 'Inforce')].find(on) ?? null;
  return Number(status) > 0 || code ? { kind, code, issuedAt: time(text(xml, 'IssuedAt')), text: { en: text(xml, 'Description') } } : null;
}

/** Dự báo 7 ngày: mỗi ngày cần đủ ngày, nhiệt độ cao nhất và thấp nhất. Nguồn không có xác suất mưa nên không trả mục đó. */
export function readForecast(en, zh = '') {
  const issuedAt = time(text(en, 'IssuedTime')) ?? time(text(en, 'SysPubdate'));
  const blocks = (xml) => [...xml.matchAll(/<WeatherForecast>([\s\S]*?)<\/WeatherForecast>/g)].map((m) => m[1]);
  // Type 1 là số cao nhất, Type 2 là số thấp nhất.
  const range = (xml, name, min, max) => { const of = (type) => number(text([...xml.matchAll(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`, 'g'))].map((m) => m[1]).find((x) => text(x, 'Type') === type), 'Value'), min, max); const [high, low] = [of('1'), of('2')]; return high !== null && low !== null && low <= high ? { high, low } : null; };
  const chinese = new Map(blocks(zh).map((x) => [text(x, 'ValidFor'), text(x, 'WeatherDescription')]));
  const days = blocks(en).map((x) => ({ date: text(x, 'ValidFor'), temp: range(x, 'Temperature', -10, 50), humidity: range(x, 'Humidity', 0, 100), code: /^\d{1,2}$/.test(text(x, 'WeatherStatus')) ? text(x, 'WeatherStatus').padStart(2, '0') : null, en: text(x, 'WeatherDescription'), zh: chinese.get(text(x, 'ValidFor')) ?? '' }))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.date) && d.temp);
  if (!issuedAt || !days.length) throw new Error('Dự báo 7 ngày không đúng dạng');
  return { issuedAt, days: days.slice(0, 7) };
}

async function get(name, timeout = TIMEOUT) {
  const response = await fetch(`${BASE}/${name}.xml`, { signal: AbortSignal.timeout(timeout), headers: { Accept: 'text/xml' } });
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  return response.text();
}

// Dự báo chỉ ra vài bản mỗi ngày nên hàm giữ lại 15 phút, không hỏi nguồn theo nhịp 3 phút của số đo.
let kept = null;
async function forecast(now = Date.now()) {
  if (kept && now - kept.at < 15 * 60000) return kept.value;
  const [en, zh] = await Promise.allSettled([get('e_7daysforecast'), get('c_7daysforecast')]);
  try {
    if (en.status === 'rejected') throw en.reason;
    kept = { at: now, value: readForecast(en.value, zh.value) };
  } catch (error) { if (!kept) throw error; } // còn bản trước thì trả bản đó, kèm giờ phát thật của nó
  return kept.value;
}

export async function readWeather() {
  const ahead = forecast().catch(() => null); // hỏng dự báo thì số đo vẫn hiện, và ngược lại
  const [stations, en, zh, ...alerts] = await Promise.allSettled([get('e_actualweather'), get('e_actual_brief'), get('c_actual_brief'), ...WARNINGS.map((k) => get(`e_${k}`))]);
  const now = stations.status === 'fulfilled' ? readStation(stations.value) : null;
  const next = await ahead;
  const warnings = [];
  const unread = [];
  alerts.forEach((r, i) => { try { if (r.status === 'rejected') throw r.reason; const w = readWarning(WARNINGS[i], r.value); if (w) warnings.push(w); } catch { unread.push(WARNINGS[i]); } });
  await Promise.all(warnings.map(async (w) => { try { w.text.zh = text(await get(`c_${w.kind}`, 3000), 'Description'); } catch { /* còn bản tiếng Anh */ } }));
  // Trạm đo hay hỏng đúng lúc có bão: cảnh báo đọc được thì luôn trả về, dù không có số đo.
  const part = { warnings, unread, forecast: next, readAt: new Date().toISOString() };
  if (!now) return next || unread.length < WARNINGS.length ? part : null;
  const sky = en.status === 'fulfilled' ? readSky(en.value, zh.value) : null;
  // Bản tin cách giờ đo quá 3 tiếng thì không dùng để mô tả bầu trời hiện tại.
  const fits = sky && Math.abs(Date.parse(sky.at) - Date.parse(now.observedAt)) <= 3 * 3600000;
  return { ...now, sky: fits ? sky : null, ...part };
}

export default async function handler(request, response) {
  if (request.method !== 'GET' && request.method !== 'HEAD') { response.statusCode = 405; response.setHeader('Allow', 'GET'); response.end(); return; }
  if (moved(request, response, '/api/weather')) return;
  const data = await readWeather().catch(() => null);
  response.statusCode = data ? 200 : 502;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  // Vercel giữ bản trả lời 3 phút cho mọi người dùng, nên nguồn chỉ bị hỏi tối đa khoảng 20 lượt mỗi giờ.
  const whole = data?.observedAt && data.forecast; // thiếu một nửa thì chỉ giữ 1 phút để sớm đọc lại
  response.setHeader('Cache-Control', data ? `public, max-age=0, s-maxage=${whole ? 180 : 60}, stale-while-revalidate=300` : 'no-store');
  response.end(JSON.stringify(data ?? { error: 'source_unavailable' }));
}
