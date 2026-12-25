// Đổi phiên âm Việt bính (Jyutping) sang chữ đọc gần giống kiểu Việt, để người chưa học phiên âm cũng đọc theo được.
// Chỉ là gần đúng: tiếng Quảng Đông có âm và thanh mà chữ Việt không ghi được.
const START = { b: 'b', p: 'p', m: 'm', f: 'ph', d: 't', t: 'th', n: 'n', l: 'l', g: 'c', k: 'kh', ng: 'ng', h: 'h', gw: 'qu', kw: 'khu', w: 'w', z: 'ch', c: 'x', s: 's', j: 'y', '': '' };
const BODY = { aa: 'a', a: 'ă', e: 'e', i: 'i', o: 'o', oe: 'ơ', eo: 'ơ', u: 'u', yu: 'uy' };
const WHOLE = { ai: 'ay', au: 'au', ei: 'ây', ou: 'âu', aai: 'ai', aau: 'ao', eoi: 'ơi', yun: 'uyên', yut: 'uyêt', ing: 'inh', ik: 'ich', a: 'a', eu: 'eo' };
const CODA = { '': '', i: 'i', u: 'u', m: 'm', n: 'n', ng: 'ng', p: 'p', t: 't', k: 'c' };
const MARK = { 1: '\u0301', 2: '\u0309', 3: '', 4: '\u0300', 5: '\u0309', 6: '\u0323' }; // sắc, hỏi, ngang, huyền, hỏi, nặng
/** Đặt dấu thanh lên đúng nguyên âm: chữ có mũ hoặc móc trước; có phụ âm cuối thì nguyên âm cuối; còn lại nguyên âm đầu. */
function addMark(text, mark, from) {
  if (!mark) return text;
  const at = [...text.matchAll(/[aăâeêioôơuưy]/g)].map((m) => m.index).filter((i) => i >= from);
  const hat = at.findLast((i) => 'ăâêôơư'.includes(text[i]));
  const i = hat ?? (at.at(-1) < text.length - 1 ? at.at(-1) : at[0]);
  return (text.slice(0, i + 1) + mark + text.slice(i + 1)).normalize('NFC');
}
function syllable(s) {
  const m = /^(gw|kw|ng|[bpmfdtnlgkhwzcsj]?)((?:aa|a|eoi|eo|e|i|oe|o|yu|u)?)(ng|[iumnptk]?)([1-6])$/.exec(s);
  if (!m) return s;
  let [, start, body, coda, tone] = m;
  if (!body) return addMark({ m: 'ưm', ng: 'ưng' }[start || coda] ?? s, MARK[tone], 0); // 唔 m4, 五 ng5
  if (body === 'eoi') { body = 'eo'; coda = 'i'; }
  const rest = WHOLE[body + coda] ?? BODY[body] + CODA[coda];
  let head = START[start];
  if (start === 'g' && /^[eêi]/.test(rest)) head = 'k';
  if (start === 'ng' && /^[eêi]/.test(rest)) head = 'ngh';
  if (start === 'j' && rest.startsWith('uy')) head = '';
  const stop = /[ptkc]$|ch$/.test(rest); // âm tắc cuối chỉ mang được sắc hoặc nặng
  return addMark(head + rest, stop ? (tone === '6' ? '\u0323' : '\u0301') : MARK[tone], head.length);
}
export const nearVi = (jyutping) => jyutping.split(/(\s+|[,?!.])/).map((x) => (/^[a-z]+[1-6]$/.test(x) ? syllable(x) : x)).join('');
