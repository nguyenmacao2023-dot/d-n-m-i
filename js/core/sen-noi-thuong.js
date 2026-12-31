// Người ta gõ tắt ("quán đó mở mấy h z"), gõ sai một chữ, quên bật bộ gõ, chào hỏi dài dòng: đưa về câu gọn, chữ đủ trước khi Sen tra. Câu hiện trên màn hình vẫn là câu người ta gõ.
import { fold } from './format.js';
import { isEmergency, inDespair } from './sen-nhanh.js';

const set = (words) => new Set(words.split(' '));
/* Một tiếng Việt hợp lệ, đã bỏ dấu. Chữ không hợp lệ mới nghi là gõ sai. */
const RHYME = 'a|ac|ach|ai|am|an|ang|anh|ao|ap|at|au|ay|e|ec|ech|em|en|eng|enh|eo|ep|et|eu|i|ia|ich|iec|iem|ien|ieng|iep|iet|ieu|im|in|inh|ip|it|iu|o|oa|oac|oach|oai|oam|oan|oang|oanh|oao|oap|oat|oay|oc|oe|oen|oeo|oet|oi|om|on|ong|op|ot|u|ua|uan|uang|uat|uay|uau|uc|ue|uech|uenh|ui|um|un|ung|uo|uoc|uoi|uom|uon|uong|uop|uot|uou|up|ut|uu|uy|uya|uych|uyen|uyet|uynh|uyt|uyu|y';
const SYLLABLE = new RegExp(`^(?:ngh|ng|nh|kh|gh|gi|ph|th|tr|ch|qu|[bcdghklmnprstvx])?(?:${RHYME})$|^(?:qu)?y(?:em|en|et|eu|nh|t|ch|u)$`);
const isSyllable = (w) => SYLLABLE.test(w);
const marked = (s) => fold(s) !== s.toLowerCase();

/* Chữ hay hỏi: chỉ sửa chữ gõ sai về một trong những chữ này. */
const WORDS = 'không điện thoại trạm mùng tuyến buýt đường đóng tiếng quảng tháng bằng viện công giấy tiền người muốn nước phòng việc nhiêu nhất được ngày khám bệnh quán chùa hàng khách nhật luật chuyến chạy chuyển thuê nghỉ hướng cảnh trường chứng chiếu thuốc tuyển triệu ngàn nghìn thời tiết trưa chiều sáng khuya trước giúp tuần cuối đăng nhắn thánh lịch biết khu mấy giờ nào chỗ mình trung dịch chiên giặt lương xuất nhập xem nguyên gửi laptop trong dụng khẩu chung tráng tính kinh doanh thường phạm hợp đồng giới thẻ xanh'.split(' ');
const SHORT = 'ở đâu mấy giờ nào đi gì có chỗ chợ số thẻ từ tới đến về của với hỏi mình bán mở nằm gần quán đỏ là xe'.split(' ');
const TELEX_WORDS = new Set([...WORDS, ...SHORT]);
/* Chữ nước ngoài quen thuộc, đừng sửa. */
const FOREIGN = set('bank bar hotel phone free wifi shop sale game ship size tour bus taxi casino club cafe coffee house center street park mall room price open gif iphone samsung laptop share ship online inbox check visa passport karaoke');

const TONES = { s: '\u0301', f: '\u0300', r: '\u0309', x: '\u0303', j: '\u0323' };
/** "ddaau" → "đâu". Không ra một tiếng hợp lệ thì null. */
function telex(word) {
  const w = word.toLowerCase();
  if (!/^[a-z]{2,8}$/.test(w)) return null;
  const [, body, tone = ''] = w.match(/^(.+?)([sfrxj])?$/);
  const s = body.replace(/dd/g, 'đ').replace(/uw?ow/g, 'ươ').replace(/aa/g, 'â').replace(/aw/g, 'ă').replace(/ee/g, 'ê').replace(/oo/g, 'ô').replace(/ow/g, 'ơ').replace(/uw/g, 'ư');
  if ((s === body && !tone) || /[wfjz]/.test(s) || !isSyllable(fold(s))) return null;
  if (!tone) return s;
  const from = s.match(/^(?:qu|gi(?=[aăâeêoôơuư]))?/)[0].length;
  const vowels = [...s].map((c, i) => [c, i]).filter(([c, i]) => i >= from && /[aăâeêioôơuưy]/.test(c));
  if (!vowels.length) return null;
  const special = vowels.findLast(([c]) => /[ăâêôơư]/.test(c));
  const closed = vowels.at(-1)[1] < s.length - 1;
  const at = (special ?? (vowels.length === 1 ? vowels[0] : closed ? vowels.at(-1) : vowels.length > 2 ? vowels[1] : vowels[0]))[1];
  return (s.slice(0, at + 1) + TONES[tone] + s.slice(at + 1)).normalize('NFC');
}

/** Lệch đúng một lần gõ: thừa, thiếu, nhầm một chữ cái, hay đảo hai chữ cạnh nhau. */
function oneSlip(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return a === b;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  let j = 0; while (j < Math.min(a.length, b.length) - i && a.at(-1 - j) === b.at(-1 - j)) j++;
  const [x, y] = [a.slice(i, a.length - j), b.slice(i, b.length - j)];
  return x.length + y.length === 1 || (x.length === 1 && y.length === 1) || (x.length === 2 && y.length === 2 && x[0] === y[1] && x[1] === y[0]);
}
const FOLDED = WORDS.map((w) => [w, fold(w)]).filter(([, f]) => f.length > 3);
function unslip(word, bare) {
  const w = fold(word);
  if (w.length < 3 || isSyllable(w) || FOREIGN.has(w) || /\d/.test(w)) return null;
  const once = w.replace(/([a-z])\1+/g, '$1'); // "trạạm", "ngàyy", "nhaaa"
  const same = once !== w && (/([a-z])\1\1/.test(w) || marked(word)) && isSyllable(once) && [...word.normalize('NFC')].filter((c, i, all) => !i || fold(c) !== fold(all[i - 1])).join('');
  if (same) return same;
  const near = FOLDED.filter(([, f]) => oneSlip(w, f) && (bare || marked(word) || !/[aeiouy]/.test(w) || [...f].sort().join('') === [...w].sort().join('')));
  const best = near.length > 1 ? near.filter(([v]) => oneSlip(word.toLowerCase().normalize('NFC'), v)) : near;
  return best.length === 1 ? best[0][0] : null;
}
/* "điệnkhông", "khunào": quên dấu cách trước chữ hỏi. */
function unglue(word, bare) {
  const w = word.normalize('NFC');
  if (isSyllable(fold(w))) return null;
  const at = w.toLowerCase().match(bare ? /(?:khong|gi|dau|nao|vay)$/ : /(?:không|gì|đâu|nào|vậy)$/)?.index;
  return (at > 1 || (at === 1 && /^(?:ở|o)$/i.test(w[0]))) && (!bare || isSyllable(w.slice(0, at).toLowerCase())) ? `${w.slice(0, at)} ${w.slice(at)}` : null;
}

/* Chữ viết tắt → chữ đủ. Hàm nhận chữ đứng trước, chữ đứng sau (đã bỏ dấu, '' là không có), rồi chữ đứng trước còn nguyên dấu. */
const asks = (next) => !next || /^(sen|a|vay|z|ta|nha|nhi|em|ban|be|ad|troi|ha)$/.test(next);
const no = () => 'không';
const SLANG = {
  ko: no, hok: no, khum: no, khg: no, 'hổng': no,
  k: (p, n) => (/^\d+$/.test(p) || /^\d+$/.test(n) || !(p || n) ? null : 'không'), kh: (p) => (p ? 'không' : null),
  'hông': (p, n, before) => (/^(đau|bên|cạnh|xương|vùng)$/.test(before) ? null : 'không'), hong: (p, n) => (p && asks(n) ? 'không' : null), hem: (p, n) => (p && asks(n) ? 'không' : null), 'hôn': (p, n) => (p && !/^(ket|nu|ly|dinh|cau|tan)$/.test(p) && !n ? 'không' : null),
  hk: (p, n) => (p === 'chien' && n === 'dau' ? 'không' : /^(di|qua|sang|toi|tu|ve|o|ra|ben|visa|den)$/.test(p) ? 'hồng kông' : p && (asks(n) || /^(co|duoc|cho|tra|phai|nghi|ky|dua|bao|biet)$/.test(n)) ? 'không' : null),
  dc: (p) => (/^(xin|hoi|)$/.test(p) ? 'địa chỉ' : 'được'), 'đượt': () => 'được', 'đk': () => 'đăng ký',
  bn: (p, n) => ((!p && /^(oi|co|nao|biet)$/.test(n)) || /^(cac|chao|on|may)$/.test(p) ? 'bạn' : 'bao nhiêu'), bnhiu: () => 'bao nhiêu', bnhieu: () => 'bao nhiêu', nhiu: (p) => (p === 'bao' || p === 'bi' ? 'nhiêu' : 'bao nhiêu'), 'nhiêu': (p) => (/^(bao|bi|bay|may)$/.test(p) ? null : 'bao nhiêu'), bi: (p, n) => (/^nhi(u|eu)$/.test(n) ? 'bao' : null),
  j: () => 'gì', ji: () => 'gì', 'zì': () => 'gì', 'giề': () => 'gì', 'giè': () => 'gì',
  'đy': () => 'đi', 'nóa': () => 'nói', 'mìn': (p) => (/^(bom|no|do)$/.test(p) ? null : 'mình'), 'qđ': (p) => (p === 'tieng' ? 'quảng đông' : null), 'khôn': (p, n) => (n || !p || /^(sen|kho|rat|hoi|cung|la|ngoan)$/.test(p) ? null : 'không'),
  z: () => 'vậy', 'zậy': () => 'vậy', 'dzậy': () => 'vậy', 'zị': () => 'vậy', 'dzị': () => 'vậy', zay: () => 'vậy', dzay: () => 'vậy', 'vại': () => 'vậy', 'rứa': () => 'vậy', 'dị': (p, n) => (p && asks(n) ? 'vậy' : null), 'dậy': (p, n) => (/^(sao|gi|dau|nao|the|chua|khong|nhieu)$/.test(p) && asks(n) ? 'vậy' : null),
  'sđt': (p) => (p === 'so' ? 'điện thoại' : 'số điện thoại'), sdt: (p) => (p === 'so' ? 'điện thoại' : 'số điện thoại'), 'đt': () => 'điện thoại', phone: (p) => (p === 'so' ? 'điện thoại' : null),
  h: (p) => (p ? 'giờ' : null), bjo: () => 'bây giờ', bh: () => 'bây giờ', hnay: () => 'hôm nay', hqua: () => 'hôm qua', trc: () => 'trước', th: (p, n) => (/^\d+$/.test(n) || /^(\d+|mot|may|nguyen|ca|moi|hai|ba)$/.test(p) ? 'tháng' : null),
  cn: (p) => (/^(lam|viec|tuyen|tho|can)$/.test(p) ? 'công nhân' : 'chủ nhật'), 'nhựt': (p) => (p === 'chu' ? 'nhật' : null), t2: () => 'thứ hai', t3: () => 'thứ ba', t4: () => 'thứ tư', t5: () => 'thứ năm', t6: () => 'thứ sáu', t7: () => 'thứ bảy',
  7: (p) => (p === 'thu' ? 'bảy' : null), 'kông': (p) => (p === 'hong' ? null : 'không'), 'đờng': () => 'đường', 'đuờng': () => 'đường',
  buyt: (p) => (p === 'xe' ? 'buýt' : null), 'bít': (p) => (p === 'xe' ? 'buýt' : 'biết'), bit: (p) => (p === 'xe' ? 'buýt' : null), bus: (p) => (p === 'xe' ? 'buýt' : /^(xem|di|tuyen|chuyen|tram|cach|bang|bat|don)$/.test(p) ? 'xe buýt' : null), bik: () => 'biết', bic: () => 'biết',
  'mún': () => 'muốn', vn: () => 'việt nam', vnam: () => 'việt nam', ntn: () => 'như thế nào', lm: () => 'làm', seo: (p) => (p === 'lam' || p === 'lm' ? 'sao' : null), mk: () => 'mình', mik: () => 'mình', mjnh: () => 'mình', mn: () => 'mọi người',
  ng: () => 'người', 'ngừi': () => 'người', ngta: () => 'người ta', vs: () => 'với', 'zới': () => 'với', 'dzới': () => 'với', r: (p) => (p ? 'rồi' : null), 'rùi': () => 'rồi', 'gòi': () => 'rồi', 'xiền': () => 'tiền', iu: () => 'yêu', 'wá': () => 'quá', 'qá': () => 'quá',
  cty: () => 'công ty', nv: () => 'nhân viên', ck: () => 'chồng', vk: () => 'vợ', 'dzô': () => 'vô', 'zô': () => 'vô', 'zề': () => 'về', 'dzề': () => 'về', zui: () => 'vui', dzui: () => 'vui', 'bịnh': () => 'bệnh', 'nhứt': () => 'nhất', 'mô': (p) => (/^(o|di|cho)$/.test(p) ? 'đâu' : null), 'nớ': (p) => (/^(cho|noi|quan)$/.test(p) ? 'đó' : null),
};
SLANG['đc'] = SLANG.dc;
const FILLER = set('ờ ờm ừm ùm ưm hừm uhm hmm à ừ');

const ME = '(?:em|minh|toi|tui|chi|anh|co(?= (?:chao|muon|can|hoi|biet|voi|cai|chut|xiu)\\b)|chu|bac|chau|con|to|tao)';
const WH = /\b(o dau|cho nao|dau|may (?:gio|ngay|tien|tuoi|cach|tuyen|chuyen)|(?:so|ngay|thu) may|gi|nao|bao nhieu|lam sao|the nao|bao lau|bao gio|sao)\b/;
// So trên câu đã bỏ dấu (cùng độ dài với câu gốc) nên có dấu hay không đều nhận ra.
const HEADS = [
  new RegExp(`^(?:da[ ,]+)?(?:${ME} )?(?:xin )?chao (?:be )?(?:sen|moi nguoi|ca nha|ad|admin|anh chi|cac ban|ban|bac|ba con)(?: a| nha| oi)*[ ,.!]+`),
  /^(?:moi nguoi|ca nha|anh chi em|anh chi|cac ban|may ban|ba con|be sen|sen|ad|admin|be|co chu|bac|chi|anh|ban|em) oi[ ,.!]+/,
  /^(?:troi (?:dat )?oi|ne sen|ne|e|alo(?: alo)*|hello(?: sen)?|hi(?: sen)?|hey(?: sen)?|ua|nay(?=,)|(?:be )?sen(?=,)|help(?=,)|da)[ ,.!]+/,
  new RegExp(`^(?:da[ ,]+)?(?:sen )?(?:cho|xin|xin phep)(?: ${ME})? hoi(?: (?:xiu|chut|ti|teo|cai nay|mot (?:chut|ti|xiu|cau)|cai|tham|voi|nhanh|(?:nha|nhe|ne|la)(?=[,:])))*[ ,:.]+`),
  new RegExp(`^(?:lam on )?(?:sen )?(?:chi|giup|noi|bao) (?:giup|gium|dum|ho)(?: (?:${ME}|voi|(?:cai|nha)(?=[,:])))*[ ,:]+`),
  new RegExp(`^(?:sen )?giup ${ME}(?: (?:voi|chut|xiu|(?:cai|nha)(?=[,:])))+[ ,:]+`),
  new RegExp(`^(?:${ME} )?(?:muon|can) (?:biet|hoi)(?: (?:la|xem|ve))?[ ,:]+`),
  new RegExp(`^cho ${ME} biet(?: la)?[ ,:]+`),
  new RegExp(`^(?:co )?(?:ai|anh chi|moi nguoi|ba con|ban)(?: nao)? ranh(?: (?!cho)[a-z]+){0,3} cho (?:${ME} )?(?:hoi|biet)[ ,:]+`),
  new RegExp(`^(?:xin )?tu van (?:giup|gium|cho|dum)(?: ${ME})?(?: voi)?[ ,:]+`),
  new RegExp(`^${ME} moi (?:qua|sang)(?: macao| macau| ma cao| day)?[ ,]+(?=cho )`),
];
const TAILS = [
  new RegExp(`[ ,]+(?:(?:chi|giup|noi|bao)(?: ${ME})? voi(?: a| nha)?|voi (?:a|sen|nha))$`),
  /[ ,]+khong biet (?:nua|ta)$/, /[ ,]+vay (?:ta|ca|cha|troi|ha)$/, /[ ,]+(?:gap gap|gap lam)$/,
  /(?<!\b(?:cho|noi|quan|tiem|o|toi|den|ra|qua|gan|khu))[ ,]+(?:do|di|vay|a|ne|ha|nha|nhe|hen|day) (?:sen|be|ad|moi nguoi)(?: oi)?$/, /(?<=\b(?:gi|nao|dau|sao|khong|chua|nhieu|gio))[ ,]+(?:sen|ad)(?: oi)?$/, /[ ,]+sen oi$/,
  new RegExp(`[ ,]+(?:a |em |toi |con |xin )*(?:cam on|thanks|thank you|tks)(?: (?:sen|be|ad|moi nguoi|nhieu|truoc|nha|nhe|a|ca nha|lam))*$`),
];
const SOFT = /[ ,]+(?:nha|nhé|nghen|nhen|hen|hén|heng|nè|ạ|á|hả|hihi|haha|hic|huhu|nhỉ|(?<!người |chúng |quân )ta)$/iu;
const words = (s) => s.split(/[^\p{L}\p{N}]+/u).filter(Boolean).length;

/** Bỏ lời chào ở đầu, lời đưa đẩy ở cuối; còn lại dưới hai chữ thì giữ nguyên. */
function trimPolite(text) {
  const [, body, mark] = text.match(/^(.*?)([\s.!?…~,]*)$/su);
  let s = body;
  const speech = /\btieng (?:quang|hoa|macao|ma cao|anh|bo)\b|["“]/.test(fold(s)); // hỏi cách nói một câu: "cảm ơn" có khi chính là câu đó
  const cut = (from, to) => { const rest = s.slice(from, to).trim(); if (words(rest) < 2 || (from && /^tieng \p{L}+(?: \p{L}+)? (?:noi|la|the nao|sao)\b(?!.*["“])/u.test(fold(rest)))) return false; s = rest; return true; };
  if (fold(s).length !== s.length || /^(?:cam on|thank)/.test(fold(s))) return text;
  const whole = s;
  for (let again = true, n = 0; again && n < 6; n++) again = HEADS.some((re) => { const m = fold(s).match(re); return m && cut(m[0].length); });
  if (/^(?:sen oi|da)[ ,.!]*$/.test(fold(whole.slice(0, whole.length - s.length)))) s = whole; // "sen ơi …" thì các chỗ khác đã hiểu
  // "có ai biết chợ đỏ ở đâu không" là hỏi đường; "có ai biết sửa máy lạnh không" là tìm thợ.
  const anyone = fold(s).match(/^co ai biet[ ,:]+(.+)$/)?.[1];
  const wh = anyone && WH.test(anyone);
  if (wh || (anyone && /^(?:o|co|di|tu|duong|so dien thoai|dia chi|gio|tuyen|xe) |\b(?:mo cua|con mo|co mo)\b/.test(anyone))) cut(s.length - anyone.length, wh && / khong$/.test(anyone) && !/\bco\b/.test(anyone) ? s.length - 6 : s.length);
  for (let again = true, n = 0; again && n < 6; n++) {
    again = TAILS.some((re, i) => { const m = fold(s).match(re); return m && !(i === TAILS.length - 1 && /\b(?:cau|noi|chu|tu|dich|day)$/.test(fold(s).slice(0, m.index))) && !(speech && i === TAILS.length - 1 && !/(?:gi|nao|sao|tieng [a-z]+(?: dong)?)$/.test(fold(s).slice(0, m.index))) && cut(0, m.index); });
    const soft = !again && s.match(SOFT);
    if (soft) again = cut(0, soft.index);
    if (!again && /(?<!\b(?:nhu|phai|dung|the|lam)) vay$/.test(fold(s)) && words(s) > 3) again = cut(0, s.length - 4);
  }
  return s === body ? text : `${s}${mark.replace(/[^.!?]/gu, '')}`;
}

const TWICE = set('gap gấp ngon vui xinh tu từ hay xa gan gần nhanh luon luôn mai mãi thuong thường ba chieu chiều sang sáng ngay ngày dep đẹp re rẻ');
/** Tên mọi nơi, chẻ thành từng chữ: để biết chữ lạ nào là tên riêng, và sửa tên gõ sai ("galxy" → "galaxy"). */
export function nameWords(names) {
  const all = new Map(); // không dấu → chữ gốc
  const pairs = new Set();
  for (const name of names) { const list = name.normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean); list.forEach((w, i) => { if (!all.has(fold(w))) all.set(fold(w), w); if (i) pairs.add(`${fold(list[i - 1])} ${fold(w)}`); }); }
  const long = [...all.keys()].filter((w) => w.length > 3 && !/\d/.test(w));
  return { has: (w) => all.has(w), pair: (a, b) => pairs.has(`${a} ${b}`), fix(w, before, after) {
    if (w.length < 3 || /\d|[^a-z]/.test(w) || isSyllable(w) || FOREIGN.has(w)) return null;
    const near = long.filter((x) => oneSlip(w, x));
    const best = near.filter((x) => pairs.has(`${before} ${x}`) || pairs.has(`${x} ${after}`));
    return all.get(best.length === 1 ? best[0] : !best.length && near.length === 1 && w.length > 6 ? near[0] : '') ?? null;
  } };
}
const NO_NAMES = { has: () => false, pair: () => false, fix: () => null };

/** Câu người ta gõ → câu gọn, chữ đủ. `keep`: các đoạn [từ, tới) là tên một nơi đã nhận ra, không sửa; `names`: nameWords(...) của mọi nơi. */
export function tidy(text, keep = [], names = NO_NAMES) {
  const clean = String(text ?? '').normalize('NFC').replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (isEmergency(clean) || inDespair(clean)) return clean;
  const bare = !marked(clean);
  const parts = clean.split(/([^\p{L}\p{N}]+)/u); // chữ ở vị trí chẵn, dấu cách ở vị trí lẻ
  let order = -1;
  const spots = parts.map((w, i) => (i % 2 || !w ? null : (order += 1)));
  const locked = (i) => spots[i] !== null && keep.some(([from, to]) => spots[i] >= from && spots[i] < to);
  const say = (w) => (bare ? fold(w) : w);
  const raw = parts.map((w) => fold(w));
  const typed = parts.map((w, i) => (i % 2 || !w || locked(i) || names.has(raw[i]) ? null : telex(w)));
  const noKeyboard = typed.filter((w, i) => w && TELEX_WORDS.has(w) && !isSyllable(raw[i])).length > 1; // cả câu gõ mà quên bật bộ gõ
  for (let i = 0; i < parts.length; i += 2) {
    const w = parts[i];
    if (!w || locked(i)) continue;
    const slang = Object.hasOwn(SLANG, w.toLowerCase()) && !(w.length === 1 && w !== w.toLowerCase()) ? SLANG[w.toLowerCase()](raw[i - 2] ?? '', raw[i + 2] ?? '', parts[i - 2]?.toLowerCase() ?? '') : null;
    if (slang) { parts[i] = say(slang); continue; }
    if (typed[i] && !FOREIGN.has(raw[i]) && !isSyllable(raw[i]) && (noKeyboard || TELEX_WORDS.has(typed[i]))) { parts[i] = typed[i]; continue; }
    if (names.has(raw[i])) continue;
    const better = unglue(w, bare) ?? unslip(w, bare) ?? names.fix(raw[i], raw[i - 2] ?? '', raw[i + 2] ?? '');
    if (better) parts[i] = say(better);
  }
  // Nói vấp: "xe nào nào tới", "bảo tàng ờ Grand Prix". Hai chữ cùng viết hoa đầu ("Pho Mak Mak") là tên riêng, kể cả nơi chưa hiện trên bản đồ.
  const named = (w) => /^\p{Lu}\p{Ll}/u.test(w ?? '');
  for (let i = 0; i < parts.length; i += 2) {
    if (locked(i) || !parts[i]) continue;
    const w = parts[i].toLowerCase();
    if (w === 'không' && parts[i + 4] === 'biết') continue; // "có quán việt không, không biết nữa"
    const again = parts[i + 1] === ' ' && parts[i + 2]?.toLowerCase() === w && !/\d/.test(w) && !TWICE.has(w) && !names.pair(raw[i], raw[i]) && !(named(parts[i]) && named(parts[i + 2]));
    if ((again && !locked(i + 2)) || (i && i < parts.length - 1 && FILLER.has(w))) { parts[i] = ''; parts[i + 1] = ''; }
  }
  const whole = parts.join('').replace(/\s+/g, ' ').trim();
  return trimPolite(bare ? whole : whole.replace(/nhà thương(?! (?:mại|lượng|gia))/giu, 'bệnh viện').replace(/(?<=số )đ\p{L}{1,3} thoại/giu, 'điện thoại').replace(/(?<!\p{L})vi[eê]?t nam(?!\p{L})/giu, 'việt nam'));
}

/* ----- hỏi nối tiếp: "chỗ đó mấy giờ mở cửa" ----- */
const KIND = '(?:cho|noi|quan|tiem|khu|tram|chua|mieu|nha hang|khach san|bao tang|cong vien|nha tho|casino|rap|thu vien|benh vien|dia diem|co quan|van phong|cai)';
const THERE = new RegExp(`\\b${KIND} (?:do|day|ay|kia|nay|nay|hoi nay|vua roi|vua nay)\\b|(?<=\\b(?:o|toi|den|ra|qua|ve|gan|tu|quanh|vo|vao|trong|di) )(?:do|day)\\b|^(?:cai )?no(?= (?:nam|o|mo|dong|co|la|gan|ban|may)\\b)`);
const SAME = /(?:đó|đấy|ấy|kia|nãy|rồi|nó|(?<!chỗ |nơi |khu |cái )này)$/iu;
const BARE_END = /(?:^no| (?:do|kia|hoi nay|vua roi|vua nay)|^do)$/;
const TELL = [
  ['phone', new RegExp(`^(?:con |the |vay |cho |roi )?(?:${ME} )?(?:(?:xin|co) )*(?:so|so dien thoai|dien thoai)(?: (?:la gi|la so may|so may|the nao|khong|di|lien he|thi sao|luon))*$`), 'số điện thoại X'],
  ['hours', /^(?:con |the |vay |roi )?(?:gio )?(?:(?:may gio|luc nao|khi nao|bao gio)(?: thi)? (?:mo|dong)(?: cua)?|(?:mo|dong) cua (?:may gio|luc nao|toi may gio|den may gio)|gio (?:mo|dong) cua)(?: (?:the nao|thi sao|la may gio|vay))*$/, 'X mở cửa mấy giờ'],
  ['open', /^(?:hom nay |bay gio |gio nay |chu nhat |thu \p{L}+ |cuoi tuan |ngay le |buoi toi )?(?:co |con )?(?:mo(?: cua)?|lam(?: viec)?)(?: chu nhat| thu \p{L}+| cuoi tuan| ngay le| buoi toi)? (?:khong|chua)$/u, ''],
  ['way', /^(?:the |vay |roi )?(?:di |toi |ra |qua )?(?:bang )?(?:xe(?: buyt)? (?:gi|nao|so may)|bang gi)(?: (?:toi|ra|qua|di|duoc))*$/, 'đi X bằng xe gì'],
  ['where', /^(?:the |vay |roi )?(?:dia chi(?: (?:la gi|o dau|the nao))?|nam o (?:dau|khu nao|duong nao)|o (?:khu|duong) nao)$/, 'X ở đâu'],
];
/** Câu này nói về nơi vừa nhắc mà không gọi tên: trả câu đã thay tên vào, và tên bắt đầu ở chữ thứ mấy. Không phải thì null. `zone`: nơi đó là cả một khu. */
export function aboutThere(text, name, zone = false) {
  const s = text.normalize('NFC').replace(/[\s.!?…~,]+$/u, '');
  const said = fold(s);
  if (said.length !== s.length) return null;
  const put = (before, after) => ({ text: `${before}${name}${after}`, from: words(before) });
  const hit = said.match(THERE);
  if (hit) {
    const own = s.slice(hit.index, hit.index + hit[0].length);
    const rest = said.slice(hit.index + hit[0].length);
    // Gõ không dấu thì "cho do o dau", "thu vien cho do" là Chợ Đỏ, "khu do thi moi" là khu đô thị mới.
    const bare = BARE_END.test(hit[0]) && /^(?:$| (?:mo|dong|co|nam|o|la|may|gan|con|gio|di|bang|xa)\b)/.test(rest) && !(hit[0] === 'cho do' && (/^ (?:nam )?o (?:dau|khu nao)/.test(rest) || !/^(?:(?:sen oi|so dien thoai|dia chi|gio mo cua) )?$/.test(said.slice(0, hit.index))));
    if (marked(s) ? SAME.test(own.toLowerCase()) : bare) return put(s.slice(0, hit.index), s.slice(hit.index + hit[0].length));
  }
  if (zone) return null;
  const tell = TELL.find(([, re]) => re.test(said.replace(/^sen oi /, '')));
  if (!tell) return null;
  const [before, after] = tell[2] ? tell[2].split('X') : ['', ` ${s}`];
  return put(before, after);
}
