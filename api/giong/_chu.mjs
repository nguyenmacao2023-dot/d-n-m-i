// Viết lại câu trả lời của Sen thành lời đọc được: bộ giọng không biết đọc số điện thoại, tiền, ngày giờ theo kiểu người Việt nói.
const ONES = 'không một hai ba bốn năm sáu bảy tám chín'.split(' ');
const each = (digits) => [...digits].map((d) => ONES[d]).join(' ');
const pair = (n) => {
  const [tens, one] = [Math.floor(n / 10), n % 10];
  if (!tens) return ONES[one];
  return `${tens === 1 ? 'mười' : `${ONES[tens]} mươi`}${one === 0 ? '' : ` ${one === 1 && tens > 1 ? 'mốt' : one === 5 ? 'lăm' : ONES[one]}`}`;
};
const triple = (n, full) => {
  const [hundreds, rest] = [Math.floor(n / 100), n % 100];
  if (!hundreds && !full) return pair(rest);
  return `${ONES[hundreds]} trăm${rest ? ` ${rest < 10 ? 'lẻ ' : ''}${pair(rest)}` : ''}`;
};
function whole(value) {
  let n = Number(value);
  const out = [];
  for (const [unit, name] of [[1e9, 'tỷ'], [1e6, 'triệu'], [1e3, 'nghìn'], [1, '']]) {
    const count = Math.floor(n / unit);
    n %= unit;
    if (count) out.push(`${triple(count, out.length > 0)} ${name}`.trim());
  }
  return out.join(' ') || 'không';
}
const month = (m) => (Number(m) === 4 ? 'tư' : whole(m));
const clock = (h, m) => `${whole(h)} giờ${Number(m) ? ` ${whole(m)}` : ''}`;
const phone = (a, b) => `${each(a)}, ${each(b)}`;
const UNITS = [[/MOP\$?|(?:MOP|patacas?)\b/, 'đồng Ma Cao'], [/HKD|HK\$/, 'đô Hồng Kông'], [/VNĐ|VND|₫|đ/, 'đồng'], [/RMB|CNY|¥/, 'nhân dân tệ'], [/USD|\$/, 'đô la'],
  [/km\/h/, 'ki lô mét một giờ'], [/km/, 'ki lô mét'], [/m²|m2/, 'mét vuông'], [/m/, 'mét'], [/kg/, 'ki lô'], [/°C|độ C|°/, 'độ'], [/%/, 'phần trăm'], [/k/, 'nghìn'], [/tr/, 'triệu']]
  .map(([re, words]) => [new RegExp(`(\\d) ?(?:${re.source})(?![\\p{L}\\d])`, 'gu'), `$1 ${words}`]);

export function toWords(input) {
  let s = String(input).normalize('NFC')
    .replace(/https?:\/\/\S+/g, 'đường link')
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D~*_#"“”]/gu, '')
    .replace(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}・，。、！？（）]+/gu, '')
    .replace(/\(\s*[,;]?\s*\)/g, '')
    .replace(/^ *(\d{1,2})[.)] +/gm, (_, n) => { const w = whole(n); return `${w[0].toUpperCase()}${w.slice(1)}, `; })
    .replace(/ *· */g, ', ');
  // Số điện thoại, số khẩn cấp: từng số một.
  s = s.replace(/\+(\d{2,3})(?=[ -]?\d)[ -]?/g, (_, code) => `cộng ${each(code)}, `)
    .replace(/(?<![\d.,])(\d{4})[ .-]?(\d{4})(?![\d.,]*\d)/g, (_, a, b) => phone(a, b))
    .replace(/(?<![\d.,/])(0\d{2,}|\d{9,})(?![\d.,]*\d)/g, (_, n) => each(n))
    .replace(/((?:^|[^\p{L}])(?:số|gọi|cấp cứu|cảnh sát|cứu hỏa|hotline)(?: điện thoại| ngay| là)*:? )(\d{3})(?![\d.,:/]*\d| ?(?:người|đồng|MOP|HKD|k\b|m\b|km))/giu, (_, lead, n) => lead + each(n));
  s = s.replace(/\b24\/7\b/g, 'hai mươi bốn trên bảy')
    .replace(/(\d|°C|%|[hg]) ?[–-] ?(?=\d)/g, '$1 đến ')
    .replace(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g, (_, d, m, y) => `${whole(d)} tháng ${month(m)} năm ${whole(y)}`)
    .replace(/\b(\d{1,2})\/(\d{1,2})\b/g, (all, d, m) => (d >= 1 && d <= 31 && m >= 1 && m <= 12 ? `${whole(d)} tháng ${month(m)}` : `${whole(d)} trên ${whole(m)}`))
    .replace(/\b(\d{1,2})(?::|h|g|giờ)(\d{2})\b/g, (_, h, m) => clock(h, m)).replace(/\b(\d{1,2})[hg](?![\p{L}\d])/gu, (_, h) => clock(h, 0));
  s = s.replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1');
  for (const [re, words] of UNITS) s = s.replace(re, words);
  s = s.replace(/ ?\/ ?(?=(tháng|ngày|đêm|giờ|tuần|năm|người|phòng|lần)(?!\p{L}))/gu, ' một ')
    .replace(/(\d+)[.,](\d{1,3})(?!\d)/g, (_, a, b) => `${whole(a)} phẩy ${b.startsWith('0') || b.length > 2 ? each(b) : whole(b)}`)
    .replace(/\d+/g, (n) => (n.length > 12 ? each(n) : whole(n)));
  return s.replace(/\bMOP\b/g, 'đồng Ma Cao').replace(/\bMaca[ou]\b/g, 'Ma Cao').replace(/\bAI\b/g, 'ây ai').replace(/&/g, ' và ')
    .replace(/[^\S\n]+/g, ' ').replace(/ +(?=[.,;:!?)\n])/g, '').replace(/,(?=[.,!?])/g, '').trim();
}
