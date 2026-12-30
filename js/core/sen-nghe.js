// Câu người ta NÓI, do trình duyệt chép ra chữ: tên chỗ ở Macao và số xe hay bị chép theo âm tiếng Việt ("tay ba" là Taipa, "hai mươi sáu hoa" là 26A).
// Chỉ dùng cho câu nói; câu gõ tay thì js/core/sen-noi-thuong.js lo. Không chắc thì giữ nguyên chữ máy chép.
import { fold } from './format.js';

/* ----- tên chỗ ----- */
const GO = '(?:từ|đi|qua|tới|đến|ra|về|sang|xuống|ở|tại|gần|quanh|khu|vùng|đảo|làng|chợ|bến phà|phà|phố cổ|trung tâm|công viên|bên|ghé|vô|vào)';
const AFTER = new RegExp(`(?:^|[^\\p{L}])${GO} $`, 'u');
const RIDE = /(?<!\p{L})(?:xe|buýt|bus|trạm|phà)(?!\p{L})/u;
/* [tên đúng, cách chép sai (đã bỏ dấu), điều kiện]. `led`: phải đứng sau chữ chỉ nơi chốn; `not`: gặp kiểu này thì thôi. */
const PLACES = [
  ['Fai Chi Kei', '(?:ph|f|v)(?:ai|ay|ile) (?:chi|tri) (?:kei|key|ke|kay|cay|cai|ky|ki|khi)', { led: true }],
  ['Fai Chi Kei', '(?:phai|fai) chi(?= (?:toi|den|di|qua|ve|xe)\\b|$)', { led: true }],
  ['Iao Hon', '(?:(?:yeu|dieu|ieu|iu|diu|iao|yao|yeah|you|ear|ielts?|io|ia) (?:hon|hong|hoan|hun)|giao hon)', { led: true }],
  ['Coloane', '(?:co|ko) (?:lo |lu )?(?:loan|loang|luan|an|anh)|colon(?:e|a|el)?|colo(?:gne|an)', { led: true, not: /^(?:có|cô|cổ) anh?$/u }],
  ['Cotai', '(?:co|ko) (?:tai|tay|thai)|ko ?tai', { led: true }],
  ['Cotai', 'co ta(?= (?:xe|bang|di|bat|don|may|mat)\\b|$)', { led: true, ride: true }],
  ['Taipa', '(?:tay|tai|thai|dai) ?(?:pa|ba|pha)(?! (?:chu|ay|cu|con|noi|ngoai|gia)\\b)', { led: true }],
  ['Venetian', 'vene(?:tion|zia|zu\\w*|z|tia|tial|sian|xian|cian|ty in|ti an)|venice|v[eoi] n[eio] (?:xi|si|ti|di|zi|chi|tia|xia|sia)(?: ?(?:an|en|ang|anh))?', {}],
  ['Galaxy', 'ga la (?:xi|si|xy)|galax(?:i|ie|ies)', {}],
  ['Parisian', 'pa ri (?:xi|si) an|pa ri (?:xien|sien)|parisien', {}],
  ['Senado', '(?:se|xe) (?:na|no) do|sen ?ado', { not: /^xe/u }],
  ['Hắc Sao Bản', '(?:hac|hat|hack|hach|hap) (?:sao|sau|xao) ban', { not: /bạn$/u }],
  ['Quan Áp', '(?:quan|quang|wan|hoan) (?:app?|hap|ab)', { led: true }],
  ['Cam Lùng', '(?:cam|kem|cham) (?:lung|lun|lum)', { led: true }],
  ['Toi San', 'to(?:i|ai|il|ay) (?:san|xan)(?! (?:bay|van|bong|xuat|pham)\\b)', { led: true, not: /^t[ớôố]i /u }],
  ['nhà thờ đổ', 'nha tho do(?! so\\b)', { not: /đó$/u }],
  ['pataca', '(?:p?ta ?ka|pataka|pa ta (?:ca|ka)|ba ta ca|patacas|pata)', { not: /á$/u }],
].map(([name, heard, rule]) => ({ name, re: new RegExp(`(?<![\\p{L}\\p{N}])(?:${heard})(?![\\p{L}\\p{N}])`, 'gu'), ...rule }));
function places(text) {
  let s = text;
  for (const { name, re, led, ride, not } of PLACES) {
    const bare = fold(s);
    if (bare.length !== s.length) return s; // chữ lạ làm lệch vị trí: đừng đụng
    let out = '', at = 0;
    for (const m of bare.matchAll(re)) {
      const own = s.slice(m.index, m.index + m[0].length);
      if (own.toLowerCase() === name.toLowerCase() || not?.test(own.toLowerCase()) || (led && !AFTER.test(s.slice(0, m.index).toLowerCase())) || (ride && !RIDE.test(s.toLowerCase()))) continue;
      out += s.slice(at, m.index) + name;
      at = m.index + own.length;
    }
    s = out + s.slice(at);
  }
  return s;
}

/* ----- số xe ----- */
// Các tuyến có thật (assets/data/bus.json; tests/sen-nghe.test.mjs báo nếu lệch). Ghép ra số không có tuyến nào thì giữ nguyên chữ.
export const LINES = new Set('1 1A 2 2A 2AS 3 3A 3AX 3X 4 5 5X 6A 6B 7 8 8A 9 9A 10 10B 11 12 15 15T 16 16S 17 17S 18 18A 18B 19 21A 22 23 25 25AX 25B 25BS 26 26A 27 28A 28B 28C 29 30 30X 32 33 34 35 37 39 50 50B 51 51A 51B 52 55 56 59 60 61 65 71 71S 72 73 101 102 103 701X 701XS AP1 H1 H2 H3 MT1 MT2 MT3 MT4 MT5 N1A N1B N2 N3 N5 N6'.split(' '));
const DIGIT = { không: 0, một: 1, mốt: 1, hai: 2, ba: 3, bốn: 4, tư: 4, năm: 5, lăm: 5, nhăm: 5, sáu: 6, bảy: 7, bẩy: 7, tám: 8, chín: 9 };
const LETTER = { a: 'A', á: 'A', à: 'A', ạ: 'A', oa: 'A', hoa: 'A', qua: 'A', b: 'B', bê: 'B', bờ: 'B', bi: 'B', bế: 'B', bệ: 'B', c: 'C', xê: 'C', cê: 'C', s: 'S', ét: 'S', ết: 'S', sờ: 'S', x: 'X', ích: 'X', ít: 'X', xờ: 'X', t: 'T', tê: 'T', tờ: 'T' };
const SERIES = [[/^(?:em (?:tê|ti|t)|m t|mờ tờ|mt) /u, 'MT'], [/^(?:a (?:pê|bê|p)|ây pi|ap|áp) /u, 'AP'], [/^(?:hát|hắt|hờ|ách|h) /u, 'H'], [/^(?:en nờ|en|nờ|n) /u, 'N']];
// Sau số xe phải là chữ hay đi với xe buýt, hoặc hết câu: "xe ba bánh", "xe năm chỗ" không phải số tuyến.
const NEXT = /^(?:đi|chạy|tới|đến|qua|về|ra|sang|từ|ghé|dừng|đón|bắt|xuống|mấy|bao|giờ|có|còn|không|hết|ngừng|với|và|hay|hoặc|nào|thì|là|hôm|ngày|cuối|đầu|chuyến|trạm|ở|lúc|sao|vậy|nha|nhé|ạ|hả|được|đang|sắp|khi|tối|sáng|chủ|cách|bao)$/u;
function digits(words) {
  const [a, b, c] = words.map((w) => DIGIT[w]);
  const said = words.join(' ');
  if (/^\d+$/.test(said)) return said;
  if (/^một (?:trăm )?(?:linh |lẻ |không )/u.test(said)) return `10${DIGIT[words.at(-1)] ?? 'x'}`;
  if (words[0] === 'mười') return words.length === 1 ? '10' : words.length === 2 && b !== undefined ? `1${b}` : null;
  if (words[1] === 'mươi') return words.length === 2 ? `${a}0` : words.length === 3 && c !== undefined ? `${a}${c}` : null;
  return words.length === 1 && a !== undefined ? String(a) : words.length === 2 && a !== undefined && b !== undefined ? `${a}${b}` : null;
}
/** Phần đứng sau chữ "xe", "tuyến": đọc ra số tuyến có thật → [số tuyến, số chữ đã đọc]. */
function lineAt(words) {
  const ends = (n) => n >= words.length || NEXT.test(words[n]);
  for (const [re, name] of SERIES) {
    const lead = words.slice(0, 3).join(' ').match(re)?.[0].trim().split(' ').length;
    const n = lead && (digits([words[lead]]) ?? '');
    const tail = LETTER[words[lead + 1]] ?? '';
    if (n && tail && LINES.has(name + n + tail) && ends(lead + 2)) return [name + n + tail, lead + 2];
    if (n && LINES.has(name + n) && ends(lead + 1)) return [name + n, lead + 1];
  }
  for (let n = Math.min(5, words.length); n > 0; n--) {
    const number = digits(words.slice(0, n));
    if (!number) continue;
    const [one, two] = [LETTER[words[n]], LETTER[words[n + 1]]];
    if (one && two && LINES.has(number + one + two) && ends(n + 2)) return [number + one + two, n + 2];
    // "xe 26 qua quan áp" là đi qua, "xe 26 qua đi đâu" mới là 26A; "xe 3 ạ" cuối câu là lời lễ phép.
    const soft = (words[n] === 'qua' && !/^(?:đi|chạy|mấy|có|dừng)$/u.test(words[n + 1] ?? '')) || (/^[àạ]$/u.test(words[n]) && n + 1 >= words.length);
    if (one && !soft && LINES.has(number + one) && ends(n + 1)) return [number + one, n + 1];
    if (LINES.has(number) && ends(n)) return [number, n];
  }
  return null;
}
function lines(text) {
  const words = text.split(' ');
  for (let i = 1; i < words.length; i++) {
    const before = words.slice(Math.max(0, i - 2), i).join(' ').toLowerCase();
    if (!/(?:^|\s)(?:xe|buýt|bus|tuyến|(?:xe|tuyến|buýt) số)$/u.test(before) || /^số$/u.test(words[i])) continue;
    const next = words.slice(i).map((w) => w.toLowerCase().replace(/[.,?!]+$/u, ''));
    const found = lineAt(next);
    if (found && next.slice(0, found[1]).join(' ') !== found[0].toLowerCase()) words.splice(i, found[1], found[0]);
  }
  return words.join(' ');
}

/* ----- chữ hay lẫn ----- */
const MIXED = [
  [/(?<!\p{L})(?<=(?:mấy|nhiêu|xuống) )(?:chạm|chảm|chàm|trảm|trám|tràm|trạng)(?!\p{L})/giu, 'trạm'],
  [/(?<!\p{L})(?<!va )(?:chạm|chảm|chàm|trảm|trám)(?= (?:xe|buýt|gần|nào|dừng|cuối)(?!\p{L}))/giu, 'trạm'],
  [/(?<!\p{L})(?:máy|mây|mậy) (?:giờ|dờ)(?!\p{L})/giu, 'mấy giờ'],
  [/(?<!\p{L})xe (?:bít|bút|buýp|buích|bus)(?!\p{L})/giu, 'xe buýt'],
];

/** Câu máy chép từ giọng nói → câu có tên chỗ, số xe viết đúng. */
export function fromVoice(text) {
  const s = MIXED.reduce((all, [re, to]) => all.replace(re, to), text.normalize('NFC'));
  return lines(places(s));
}
/** Chrome chia câu đang nghe thành nhiều khúc (khúc đã chắc, khúc còn đoán): ghép lại cho đủ câu. Có máy Android đưa khúc sau gồm luôn khúc trước. */
export const wholeText = (results) => [...results].map((r) => r[0].transcript.trim()).filter(Boolean).reduce((all, part) => (part.startsWith(all) ? part : `${all} ${part}`), '');
/** Máy đưa vài cách nghe, cách đầu là chắc nhất. `known(câu)`: số tên chỗ quen có trong câu; cách đầu không có mà cách sau có thì lấy cách sau. */
export async function pickHeard(list, known) {
  const ways = [...new Set(list.filter(Boolean).map(fromVoice))];
  if (ways.length < 2) return ways[0] ?? '';
  try {
    const counts = [];
    for (const way of ways) counts.push(await known(way));
    return ways[counts.indexOf(Math.max(...counts))];
  } catch { return ways[0]; }
}
