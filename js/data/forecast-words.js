// Dịch câu dự báo của Cục Khí tượng Macao (bản tiếng Anh) sang tiếng Việt và tiếng Trung giản thể.
// Chỉ dịch câu khớp hoàn toàn với các từ trong bảng "Glossary of Weather Terms" của Cục (đọc ngày 24/12/2026). Câu lạ trả null để trang hiện nguyên văn, không dịch đoán.
const L = { vi: 0, 'zh-CN': 1 };
const SKY = {
  fine: ['trời quang', '天晴'], 'mainly fine': ['phần lớn trời quang', '大致天晴'], sunny: ['trời nắng', '有阳光'], 'sunny periods': ['có lúc nắng', '间中有阳光'],
  'fine apart from cloudy periods': ['trời quang, có lúc nhiều mây', '天晴，间中多云'], 'cloudy apart from sunny periods': ['nhiều mây, nhiều lúc có nắng', '多云，部分时间有阳光'],
  'cloudy apart from sunny intervals': ['nhiều mây, đôi lúc hửng nắng', '多云，短暂时间有阳光'], 'mainly cloudy': ['phần lớn nhiều mây', '大致多云'], cloudy: ['nhiều mây', '多云'], overcast: ['trời âm u', '密云'],
  mist: ['sương mù nhẹ', '薄雾'], fog: ['sương mù', '雾'], haze: ['mù khô', '烟霞'],
  'temperature falling': ['nhiệt độ giảm', '气温下降'], 'temperature rising': ['nhiệt độ tăng', '气温上升'],
  'slight drop in temperature': ['nhiệt độ giảm nhẹ', '气温轻微下降'], 'moderate drop in temperature': ['nhiệt độ giảm vừa', '气温中度下降'], 'significant drop in temperature': ['nhiệt độ giảm rõ rệt', '气温显著下降'], 'substantial drop in temperature': ['nhiệt độ giảm mạnh', '气温大幅下降'],
};
const FEEL = { hot: ['nóng', '炎热'], warm: ['ấm', '温暖'], mild: ['dịu', '和暖'], cool: ['mát', '清凉'], cold: ['lạnh', '寒冷'], dry: ['khô', '干燥'], humid: ['ẩm', '潮湿'] };
const DEGREE = { very: [(w) => `rất ${w}`, (w) => `非常${w}`], extremely: [(w) => `cực kỳ ${w}`, (w) => `极为${w}`] };
const RAIN = {
  'light rain': ['mưa nhỏ', '微雨'], drizzle: ['mưa phùn', '毛毛雨'], rain: ['mưa', '雨'], 'heavy rain': ['mưa to', '大雨'], showers: ['mưa rào', '骤雨'], shower: ['mưa rào', '骤雨'], 'heavy showers': ['mưa rào to', '大骤雨'], 'light showers': ['mưa rào nhẹ', '小骤雨'],
  'thundery showers': ['mưa dông', '雷雨'], thundershowers: ['mưa dông', '雷雨'], thunderstorms: ['dông sét', '雷暴'],
  'light rain patches': ['đợt mưa nhỏ', '阵微雨'], 'rain patches': ['đợt mưa', '阵雨'],
};
const HOW_OFTEN = [['one or two ', (w) => `một, hai ${/^đợt/.test(w) ? '' : 'đợt '}${w}`, (w) => `一两${w.startsWith('阵') ? '' : '阵'}${w}`], ['a few ', (w) => `vài ${/^đợt/.test(w) ? '' : 'đợt '}${w}`, (w) => `有几${w.startsWith('阵') ? '' : '阵'}${w}`],
  ['periods of ', (w) => `có lúc ${w}`, (w) => `间中有${w}`], ['occasional ', (w) => `thỉnh thoảng ${w}`, (w) => `间中有${w}`], ['isolated ', (w) => `${w} ở vài nơi`, (w) => `局部地区有${w}`], ['', (w) => `có ${w}`, (w) => `有${w}`]];
const WHEN = [[' at first', 'lúc đầu', '初时'], [' later', 'về sau', '稍后'], [' by the end of the day', 'vào cuối ngày', '当日后期'], [' in the morning', 'vào buổi sáng', '早上'], [' in the afternoon', 'vào buổi chiều', '下午'], [' at night', 'vào ban đêm', '晚上'], [' overnight', 'trong đêm', '夜间']];
const COMPASS = { north: ['bắc', '北'], northeast: ['đông bắc', '东北'], east: ['đông', '东'], southeast: ['đông nam', '东南'], south: ['nam', '南'], southwest: ['tây nam', '西南'], west: ['tây', '西'], northwest: ['tây bắc', '西北'] };
const SIDE = '(?:north|south)?(?:east|west)?(?:north|south)?(?:erly)?';

const feel = (text, i) => { const parts = text.split(' and ').map((p) => { const m = /^(?:(very|extremely) )?(\w+)$/.exec(p); const word = m && Object.hasOwn(FEEL, m[2]) ? FEEL[m[2]][i] : null; return word && m[1] ? DEGREE[m[1]][i](word) : word; }); return parts.every(Boolean) ? (i ? `天气${parts.join('及')}` : `trời ${parts.join(' và ')}`) : null; };
const rain = (text, i) => {
  for (const [en, ...say] of HOW_OFTEN) {
    if (!text.startsWith(en)) continue;
    const parts = text.slice(en.length).split(' and ').map((p) => (Object.hasOwn(RAIN, p) ? RAIN[p][i] : null));
    if (parts.every(Boolean)) return say[i](parts.join(i ? '及' : ' và '));
  }
  return null;
};
function phrase(text, i) {
  for (const [en, ...say] of WHEN) if (text.endsWith(en)) { const main = phrase(text.slice(0, -en.length), i); return main && (i ? `${say[i]}${main}` : `${say[i]} ${main}`); }
  if (text.endsWith(', heavy at times')) { const main = rain(text.slice(0, -16), i); return main && `${main}${i ? '，有时较大' : ', có lúc mưa to'}`; }
  return Object.hasOwn(SKY, text) ? SKY[text][i] : feel(text, i) ?? rain(text, i);
}
const side = (text, i) => { const parts = text.split(' to ').map((p) => COMPASS[p.replace(/erly$/, '')]?.[i]); return parts.every(Boolean) ? parts.join(i ? '至' : ' đến ') : null; };
const CLAUSE = new RegExp(`^(?:force (\\d+)(?: to (\\d+))?)?(?: ?(${SIDE}(?: to ${SIDE})?))?(?: winds?)?( with gusts)?$`);
function wind(text, i) {
  if (!/^force \d/.test(text) || !/ winds?\b/.test(text)) return null;
  const parts = text.split(', becoming ').map((clause) => {
    const m = CLAUSE.exec(clause);
    const from = m?.[3] ? side(m[3], i) : '';
    if (!m || from === null || !(m[1] || m[3] || m[4])) return null;
    const force = m[1] && (i ? `${m[1]}${m[2] ? `至${m[2]}` : ''}级` : `cấp ${m[1]}${m[2] ? `–${m[2]}` : ''}`);
    return [i ? `${from ? `${from}风` : ''}${force ?? ''}` : [from && `gió ${from}`, force].filter(Boolean).join(' '), m[4] && (i ? '有阵风' : 'có gió giật')].filter(Boolean).join(i ? '，' : ', ');
  });
  return parts.every(Boolean) ? parts.join(i ? '，后转' : ', sau chuyển ') : null;
}
/** Ngập ở Cảng Trong do triều cường: "from 7 ~ 11 pm" → 19 giờ đến 23 giờ. */
function flood(text, i) {
  const m = /^(slight |moderate |severe )?flooding will occur in inner harbour area from (\d{1,2}) ?(am|pm)? ?~ ?(\d{1,2}) ?(am|pm) due to astronomical tide$/.exec(text);
  if (!m) return null;
  const hour = (n, half) => (Number(n) % 12) + (half === 'pm' ? 12 : 0);
  const [from, to] = [hour(m[2], m[3] ?? m[5]), hour(m[4], m[5])];
  if (!m[3] && from >= to) return null; // không rõ buổi thì giữ nguyên văn
  const level = { slight: ['ngập nhẹ', '轻微水浸'], moderate: ['ngập vừa', '中度水浸'], severe: ['ngập nặng', '严重水浸'] }[m[1]?.trim()] ?? ['bị ngập', '水浸'];
  return i ? `${from}时至${to}时内港一带会因天文潮出现${level[1]}` : `Khu Cảng Trong (Inner Harbour) sẽ ${level[0]} từ ${from} giờ đến ${to} giờ do triều cường`;
}
const upper = (s) => s.charAt(0).toLocaleUpperCase() + s.slice(1);
const translate = (text, i) => flood(text, i) ?? (() => { const parts = text.split(', becoming ').map((p) => phrase(p, i)); return parts.every(Boolean) ? parts.join(i ? '，后转' : ', sau chuyển ') : null; })();

/** @returns {{lines: {text: string, lang?: string}[], wind: string}} lines có lang là câu giữ nguyên văn. */
export function forecastText({ en = '', zh = '' }, lang) {
  const sentences = en.replace(/\s+/g, ' ').split(/\.\s+|\.\s*$/).map((s) => s.trim()).filter(Boolean);
  const i = L[lang];
  const isWind = (s) => wind(s.toLowerCase(), i ?? 0);
  if (!sentences.length) return { lines: zh ? [{ text: zh, lang: 'zh-Hant' }] : [], wind: '' };
  if (i === undefined) return { lines: sentences.filter((s) => !isWind(s)).map((text) => ({ text: `${text}.` })), wind: sentences.filter(isWind).join('. ') };
  const done = sentences.map((s) => ({ s, wind: isWind(s), text: translate(s.toLowerCase(), i) }));
  if (i === 1 && zh && done.some((d) => !d.wind && !d.text)) return { lines: [{ text: zh, lang: 'zh-Hant' }], wind: '' };
  return { lines: done.filter((d) => !d.wind).map((d) => (d.text ? { text: `${upper(d.text)}${i ? '。' : '.'}` } : { text: `${d.s}.`, lang: 'en' })), wind: upper(done.filter((d) => d.wind).map((d) => d.wind).join(i ? '。' : '. ')) };
}
