// Câu hỏi quen thì Sen đáp ngay trên máy, khỏi chờ AI. Chỉ nhận câu ngắn khớp đúng một việc; còn lại để AI trả lời.
import { fold } from './format.js';

// So trên chữ đã bỏ dấu.
const RULES = {
  bus: /\bxe (buyt|bus)\b/,
  map: /\b(xem|mo) ban do\b/,
  rent: /\b(tim|kiem|muon thue|can thue) (phong|nha)\b/,
  job: /\b(tim|xin|kiem) viec\b/,
  post: /\b(dang tin|muon ban|cho thue|tuyen nguoi)\b/,
  money: /\bty gia\b/,
  phrase: /\btieng quang\b/,
  lang: /\bdoi (ngon ngu|tieng)\b/,
  pass: /\bquen mat khau\b/,
};
// Đang gặp trục trặc hay muốn làm ngược lại thì phải để AI đọc kỹ.
const HARD = /\b(khong|chua|loi|xoa|sua|go|huy|lua|bao cao|mat tin|bien mat|het|da|nguoi ta)\b/;

export function quickTopic(text) {
  const said = fold(text).replace(/[^a-z0-9]+/g, ' ').trim();
  if (said.split(' ').length > 12 || HARD.test(said)) return null;
  const found = Object.keys(RULES).filter((id) => RULES[id].test(said));
  return found.length === 1 ? found[0] : null;
}

const plain = (text) => fold(text).replace(/[^a-z0-9]+/g, ' ').trim();

/* ----- số nói bằng chữ ----- */
// Micro hay ghi "năm trăm", "hai triệu rưỡi" thành chữ. "không" không tính là số 0: thường là chữ phủ định.
const DIGIT = { một: 1, mốt: 1, hai: 2, ba: 3, bốn: 4, tư: 4, năm: 5, lăm: 5, nhăm: 5, sáu: 6, bảy: 7, bẩy: 7, tám: 8, chín: 9 };
const BIG = { nghìn: 1e3, ngàn: 1e3, triệu: 1e6, tỷ: 1e9, tỉ: 1e9 };
const NEAR = /^(cộng|trừ|nhân|chia)$/;
function valueOf(words) {
  let total = 0, group = 0, one = null, last = 0, previous = '';
  for (const w of words) {
    if (w in DIGIT || /^\d/.test(w)) one = DIGIT[w] ?? Number(w.replace(',', '.'));
    else if (w === 'mười') { group += 10; one = null; }
    else if (w === 'mươi') { group += (one ?? 1) * 10; one = null; }
    else if (w === 'trăm') { group += (one ?? 1) * 100; one = null; last = 100; }
    else if (w in BIG) { total += (group + (one ?? 0) || 1) * BIG[w]; group = 0; one = null; last = BIG[w]; }
    else if (w === 'rưỡi') { total += (one ?? 0) + last / 2; one = null; }
    else last = 0; // linh, lẻ
    previous = w;
  }
  // "hai trăm hai" là 220, "ba triệu hai" là 3 200 000.
  if (one !== null) group += (previous in DIGIT) && last >= 100 && ['trăm', ...Object.keys(BIG)].includes(words.at(-2)) ? (one * last) / 10 : one;
  return total + group;
}
/** "năm trăm pataca" → "500 pataca". Chữ số đơn chỉ đổi khi đứng cạnh phép tính hoặc sau chữ "tuyến", "số". */
export function spokenNumbers(text) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const out = [];
  const starts = (w) => w in DIGIT || w === 'mười' || w === 'trăm' || /^\d+(,\d+)?$/.test(w);
  const goes = (w) => starts(w) || w === 'mươi' || w === 'linh' || w === 'lẻ' || w === 'rưỡi' || w in BIG;
  for (let i = 0; i < words.length;) {
    let end = i;
    if (starts(words[i])) while (end < words.length && goes(words[end])) end++;
    const run = words.slice(i, end);
    const real = run.some((w) => w === 'mười' || w === 'mươi' || w === 'trăm' || w in BIG || w === 'rưỡi');
    const alone = run.length === 1 && run[0] in DIGIT && (NEAR.test(words[i - 1] ?? '') || NEAR.test(words[end] ?? '') || /^(tuyến|số)$/.test(words[i - 1] ?? ''));
    if (real || alone) { out.push(String(valueOf(run))); i = end; } else { out.push(words[i]); i++; }
  }
  return out.join(' ');
}

/* ----- đổi tiền ----- */
const MONEY = [['MOP', /\b(mop|pataca|patacas|mop\$)\b/], ['HKD', /\b(hkd|do hong kong|tien hong kong)\b/], ['CNY', /\b(cny|rmb|nhan dan te|tien trung)\b/], ['USD', /\b(usd|do la my|do my)\b/], ['VND', /\b(vnd|tien viet|viet nam dong|dong)\b/]];
const UNIT = { nghin: 1e3, ngan: 1e3, k: 1e3, trieu: 1e6, tr: 1e6 };
/** "500 pataca bằng bao nhiêu tiền Việt" → { amount: 500, from: 'MOP', to: 'VND' }; không phải câu đổi tiền thì null. */
export function parseMoney(text) {
  // "2tr5", "3k5", "2 triệu 5" là hai triệu rưỡi, ba nghìn rưỡi, hai triệu rưỡi: tính ra số trước, kẻo chỉ đọc được số 5.
  const whole = text.toLowerCase().replace(/(\d+)\s*(triệu|trieu|tr|k)\s*(\d{1,3})(?![\d.,\p{L}])(?!\s*(?:trăm|mươi|nghìn|ngàn|k(?!\p{L})))/gu,
    (_, a, unit, b) => ` ${Math.round(Number(`${a}.${b}`) * UNIT[unit === 'triệu' ? 'trieu' : unit])} `);
  const typed = spokenNumbers(whole).replace(/(\d)[.,](?=\d{3}(\D|$))/g, '$1').replace(/(\d),(\d)/g, '$1.$2').replace(/(?<![\p{L}])tệ(?![\p{L}])/gu, 'cny');
  const said = fold(typed).replace(/[^a-z0-9.$]+/g, ' ');
  if (!/\b(bao nhieu|doi ra|doi duoc|doi sang|bang may|la may)\b/.test(said)) return null;
  const found = said.match(/(\d+(?:\.\d+)?)\s*(nghin|ngan|k|trieu|tr)?\b/);
  if (!found) return null;
  const amount = Number(found[1]) * (UNIT[found[2]] ?? 1);
  const at = MONEY.map(([code, re]) => [code, said.search(re)]).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1]).map(([code]) => code);
  // "2 triệu bằng bao nhiêu pataca", "500k bằng bao nhiêu pataca": không nói đồng gì thì số nghìn, triệu là tiền Việt.
  // Hỏi lại câu gốc, vì "2 triệu" lúc này đã đổi thành 2000000.
  if (/\b(trieu|nghin|ngan|tr|k)\b|\d(tr|k)(?=\d|\b)/.test(fold(text)) && at.length === 1 && at[0] !== 'VND' && said.search(MONEY.find(([c]) => c === at[0])[1]) > said.search(/\b(bao nhieu|doi ra|doi duoc|doi sang|bang may|la may)\b/)) at.unshift('VND');
  const [from, to = from === 'VND' ? 'MOP' : 'VND'] = at;
  return from && from !== to && amount > 0 && amount < 1e12 ? { amount, from, to } : null;
}

/* ----- lọc phòng, việc ----- */
/** Khu vực và giá trần người hỏi nói tới: "phòng ở taipa dưới 3000". */
export function filtersOf(text) {
  const said = plain(spokenNumbers(text).replace(/(\d)[.,](?=\d{3}(\D|$))/g, '$1'));
  const area = [['taipa', /\b(taipa|dam tu)\b/], ['cotai', /\bcotai\b/], ['coloane', /\bcoloane\b/], ['peninsula', /\b(ban dao)\b/]].find(([, re]) => re.test(said))?.[0];
  const max = said.match(/\b(duoi|toi da|khong qua|tam|khoang) (\d{3,6})\b/)?.[2];
  return { ...(area && { area }), ...(max && { max: Number(max) }) };
}

/* ----- mở trang ----- */
const PAGES = [['#/xe-buyt', 'xe buyt|xe bus'], ['#/ban-do', 'ban do'], ['#/thoi-tiet', 'thoi tiet'], ['#/lich', 'lich'], ['#/ty-gia', 'ty gia'], ['#/dang-tin', 'dang tin'], ['#/danh-muc/tim-tro', 'phong tro|tim tro'], ['#/danh-muc/viec-lam', 'viec lam'],
  ['#/tai-khoan/cai-dat', 'cai dat'], ['#/thong-bao', 'thong bao'], ['#/tai-khoan/tin-nhan', 'tin nhan'], ['#/macao-ve-dem', 'quan an'], ['#/tai-khoan', 'tai khoan|trang toi'], ['#/', 'trang chu|cho']];
const OPEN = '^(?:sen oi )?(?:mo|dua (?:minh|toi|tui) (?:toi|den|vao)|chuyen (?:sang|toi)|vao) (?:trang |muc |phan )?';
/** "mở bản đồ giúp mình" → '#/ban-do'. Câu dài hay câu hỏi cách làm thì không tính. */
export function pageToOpen(text) {
  const said = plain(text);
  return PAGES.find(([, words]) => new RegExp(`${OPEN}(?:${words})(?: (?:ra|giup|cho|di|len|nha|nhe|a|minh|toi))*$`).test(said))?.[0] ?? null;
}
/** "cái thứ hai", "mở cái số 2" → 2. */
export function pickNumber(text) {
  const found = plain(text).match(/^(?:sen oi )?(?:mo |xem )?(?:cai|quan|phong|tin)(?: thu| so)? (1|2|3|mot|nhat|dau tien|hai|ba)\b(?: .{0,12})?$/)?.[1];
  return found ? { mot: 1, nhat: 1, 'dau tien': 1, hai: 2, ba: 3 }[found] ?? Number(found) : null;
}

/* ----- khẩn cấp, câu tiếng Quảng, tìm đồ, xe buýt, cơ quan ----- */
export const isEmergency = (text) => /\b(so dien thoai khan cap|cap cuu|cuu thuong|cuu hoa|chay nha|so khan cap|so (canh sat|cong an)|goi (canh sat|cong an)|bi (cuop|mat trom|an trom|tai nan|danh|ngat)|danh (toi|minh)|kho tho|ngat xiu|dot quy|dau tim|chay mau nhieu|(nha|phong|bep) (toi |minh )?(bi |dang )chay)\b/.test(plain(text));
/** Nói không muốn sống: đáp nhẹ nhàng và đưa số gọi ngay. Không bắt "nóng muốn chết". */
export const inDespair = (text) => /\b(khong (con )?muon song|muon tu (tu|sat)|chan song)\b|^(sen oi )?(toi|minh|tui|em) muon chet\b/.test(plain(text));

/** "cảm ơn tiếng Quảng nói sao" → 'cam on'; không hỏi tiếng Quảng thì null. */
export function phraseAsked(text) {
  const said = plain(text);
  // Than khó, hỏi chỗ học thì không phải hỏi một câu.
  if (!/\btieng (quang|hoa|macao|ma cao)\b/.test(said) || /\b(kho (qua|lam|the)|hoc tieng|lop tieng)\b/.test(said)) return null;
  return said.replace(/\b(sen oi|trong|bang|sang|tieng (quang dong|quang|hoa|macao|ma cao)|noi (the nao|nhu the nao|lam sao|sao|la gi)|(the nao|nhu the nao|lam sao|la gi)$|cau|noi|doc|day|chi|cho|minh|toi|voi|nhe|nha|a)\b/g, ' ').replace(/\s+/g, ' ').trim();
}

/** "có ai bán tủ lạnh không" → 'tủ lạnh' (giữ dấu để tìm cho đúng). */
export function itemWanted(text) {
  const words = text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const said = words.map(fold).join(' ');
  const lead = said.match(/^(?:sen oi )?(?:(?:minh|toi|tui|em) )?(?:(?:co ai|ai|co cho nao|cho nao|o dau) (?:dang )?ban|(?:can|muon|tim) mua|tim do|tim mon|co ban) /)?.[0];
  if (!lead) return null;
  const rest = words.slice(lead.trim().split(' ').length);
  while (rest.length && /^(khong|ko|k|a|nhi|nhe|nha|vay|the|cu|o|dau|cai|chiec|con|mot|sen)$/.test(fold(rest.at(-1)))) rest.pop();
  while (rest.length && /^(cai|chiec|mot)$/.test(fold(rest[0]))) rest.shift();
  return rest.length && rest.length <= 5 ? rest.join(' ') : null;
}

/** "xe buýt 26A đi đâu", "tuyến số 3" → '26a', '3'. */
export const busAsked = (text) => plain(spokenNumbers(text)).match(/\b(?:xe buyt|xe bus|bus|tuyen|xe so)(?: so| tuyen)? (mt\d|n\d[a-z]?|\d{1,3}[a-z]?)\b/)?.[1] ?? null;

/* ----- thủ tục (data/gov-tasks.js) ----- */
const CARD = '(the xanh|the lao dong|the di lam|blue card)';
const TASK = [
  ['khieu-nai-lao-dong', /\b((no|quyt|giam|giu) luong|(khong|chua) (chiu )?tra luong|khieu nai (chu|cong ty|lao dong))\b/],
  ['hoi-lao-dong', /\b(bi (duoi|cho nghi|sa thai)( viec)?|quyen loi (lao dong|nguoi lao dong)|luat lao dong)\b/],
  ['the-xanh-gia-han', new RegExp(`\\bgia han (cai )?${CARD}|\\b${CARD}\\b.*\\b(gia han|(sap |bi )?het han)\\b|\\bhet han ${CARD}`)],
  ['the-xanh-mat', new RegExp(`\\b(mat|roi|hong|gay|lam lai|cap lai) (cai )?${CARD}\\b|\\b${CARD}\\b.*\\b(bi (mat|hong|gay|roi)|mat (roi|tieu)|rot)\\b`)],
  ['the-xanh-moi', new RegExp(`\\b(lam|xin|xin cap) (cai )?${CARD}\\b`)],
  ['mat-ho-chieu', /\b(mat|roi|that lac) (cai )?ho chieu\b|\bho chieu\b.*\b(bi mat|mat roi|bi roi)\b/],
  ['xin-o-them', /\b(gia han|het han) (visa|luu tru|tam tru)\b|\bvisa\b.*\b(gia han|het han)\b|\bxin o them\b/],
  ['dua-gia-dinh', /\b(dua|bao lanh|don|xin cho) (ca )?(vo|chong|con|gia dinh)\b.*\b(sang|qua|o cung)\b/],
  ['sinh-con', /\b(sinh (con|em be)|khai sinh)\b/], ['ly-lich-macao', /\bly lich tu phap\b/], ['cong-chung', /\b(cong chung|chung thuc|sao y)\b/], ['apostille', /\b(apostille|hop phap hoa)\b/],
  ['mot-cua', /\b(tai khoan|app|ung dung) mot cua\b/], ['the-vang', /\b(the vang|the kham benh)\b/], ['chup-phoi', /\b(chup phoi|kham lao)\b/], ['kham-chuyen-khoa', /\bchuyen khoa\b/],
  ['kham-tram-y-te', /\b(cho nao|o dau|noi nao|muon|can|di|lam sao)\b.*\b(kham benh|kham bac si|gap bac si)\b|\b(kham benh|kham bac si|gap bac si)\b.*\b(o dau|cho nao|noi nao|lam sao|the nao)\b|\btram y te\b/],
  ['trinh-bao', /\bbi lua\b/], ['the-thu-vien', /\bthe thu vien\b/],
];
/** "gia hạn thẻ xanh cần giấy tờ gì" → 'the-xanh-gia-han'. Hỏi ngày hết hạn của mình, mua bán hay lừa đảo ngay trong ứng dụng thì null. */
export function taskAsked(text) {
  const said = plain(text).replace(/\bmat (bao (lau|nhieu)|may)\b/g, 'ton $1');
  if (/\b(con (bao lau|may ngay|bao nhieu ngay)|(khi nao|bao gio|ngay nao) (thi )?het han|het han (khi nao|bao gio|ngay nao)|may ngay nua|tren (nay|day|app|ung dung)|ban|mua)\b/.test(said)) return null;
  return TASK.find(([, re]) => re.test(said))?.[0] ?? null;
}
/** "cục lao động ở đâu" → 'cuc lao dong'. Chỉ nhận câu hỏi địa chỉ, số điện thoại, giờ làm. */
export function officeAsked(text) {
  const said = plain(text);
  const ask = /\b(o dau|dia chi|so dien thoai|may gio (mo|dong|lam)( cua| viec)?|gio lam viec)\b/g;
  if (!ask.test(said)) return null;
  let name = said.replace(ask, ' ').replace(/\b(sen oi|cho (minh|toi) (hoi|biet)|cua|thi|la|o|vay|nhi|khong|a|nhe|nha)\b/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^(cho|cai) (do|nay|kia)$/.test(name)) return null; // "chỗ đó ở đâu" không phải "Thư viện Chợ Đỏ"
  name = name.replace(/\bcong an\b/g, 'canh sat'); // trên sổ cơ quan ghi "Cảnh sát"
  return name.includes(' ') || /^(dsal|dsi|dspa|cpsp|psp|dsat|dsedj)$/.test(name) ? name : null;
}

/* ----- nói lại, hỏi nối tiếp, đếm ngày, tính nhẩm ----- */
/** "nói lại đi" → 'again'; "nói chậm thôi" → 'slow'; "nói nhanh lên" → 'fast'. */
export function sayAgain(text) {
  const said = plain(text).replace(/^sen (oi )?/, '').replace(/( (di|nhe|nha|a|sen|cho (minh|toi)( nghe)?|giup (minh|toi)))+$/, '');
  if (/^(noi|doc) cham( (hon|lai|thoi|mot chut|chut))*$/.test(said)) return 'slow';
  if (/^(noi|doc) nhanh( (hon|len|lai|mot chut|chut))*$/.test(said)) return 'fast';
  return /^((noi|doc|nhac) lai( (lan nua|cau (vua roi|do|nay)))?|(chua|khong) nghe (ro|duoc|thay)( gi)?|gi co|sao co)$/.test(said) ? 'again' : null;
}
/** Sau khi xem phòng, việc: "còn ở Taipa thì sao", "rẻ hơn không", "dưới 3000 thì sao". */
export function refine(text) {
  const said = plain(text);
  if (said.split(' ').length > 8) return null;
  const cheaper = /\b(re hon|re nhat|gia re|cai nao re)\b/.test(said);
  const filters = filtersOf(text);
  if (!cheaper && !(Object.keys(filters).length && /^(sen oi )?(con |the |vay )?(o |khu |duoi |toi da |khong qua |tam |khoang )|\bthi sao\b/.test(said))) return null;
  return { ...filters, ...(cheaper && { sort: 'gia_tang' }) };
}
const EVENTS = [['lny-1', /\btet( nguyen dan| am| am lich| ta)?$/], ['new-year', /\btet (duong lich|tay)$/], ['mid-autumn', /\btrung thu$/], ['vn-national', /\b(quoc khanh( viet nam)?|2 thang 9)$/], ['dragon-boat', /\btet doan ngo$/], ['christmas-eve', /\b(noel|giang sinh)$/], ['macao-sar', /\bthanh lap (dac khu|macao)$/], ['hung-kings', /\bgio to( hung vuong)?$/], ['ong-tao', /\bong (cong )?(ong )?tao$/]];
/** "còn mấy ngày nữa đến Tết" → 'lny-1'. */
export function countdownTo(text) {
  const said = plain(text).replace(/( (nua|vay|nhi|a|sen|nhe|nha|the))+$/, '');
  if (!/\b(may ngay|bao nhieu ngay|bao lau|khi nao|bao gio)\b/.test(said)) return null;
  const rest = said.replace(/ (la )?(khi nao|bao gio|ngay may)$/, '');
  return EVENTS.find(([, re]) => re.test(rest))?.[0] ?? null;
}
/** "250 nhân 8 bằng bao nhiêu" → { a: 250, op: '×', b: 8, value: 2000 }. */
export function sum(text) {
  const said = spokenNumbers(text.replace(/[?=]/g, ' ')).replace(/(\d)[.,](?=\d{3}(\D|$))/g, '$1').replace(/(\d),(\d)/g, '$1.$2').trim();
  const m = said.match(/^(?:sen ơi,? )?(?:tính (?:giúp |cho )?(?:mình |tôi )?)?(\d+(?:\.\d+)?) *(cộng|trừ|nhân|chia|\+|-|x|×|\*|\/|:) *(?:cho |với )?(\d+(?:\.\d+)?)(?: +(?:bằng|là|được))?(?: +(?:bao nhiêu|mấy))?(?: +(?:vậy|nhỉ|đi))?$/);
  if (!m) return null;
  const [a, b] = [Number(m[1]), Number(m[3])];
  const op = { cộng: '+', '+': '+', trừ: '−', '-': '−', nhân: '×', x: '×', '×': '×', '*': '×' }[m[2]] ?? '÷';
  if (op === '÷' && b === 0) return null;
  const value = Math.round({ '+': a + b, '−': a - b, '×': a * b, '÷': a / b }[op] * 100) / 100;
  return Number.isFinite(value) && Math.abs(value) < 1e15 ? { a, op, b, value } : null;
}

/* ----- giấy tờ của mình, bản tin hôm nay ----- */
const PAPER = [['the-lao-dong', /\b(the xanh|the lao dong|blue card)\b/], ['luu-tru', /\b(visa|tam tru|luu tru)\b/], ['ho-chieu', /\bho chieu\b/], ['bang-lai', /\bbang lai\b/], ['hop-dong-lam', /\bhop dong lam\b/], ['hop-dong-nha', /\bhop dong (nha|thue)\b/]];
/** "thẻ xanh của tôi còn bao lâu" → { kind: 'the-lao-dong' }; hỏi cách làm thủ tục thì null. */
export function paperAsked(text) {
  const said = plain(text);
  const kind = PAPER.find(([, re]) => re.test(said))?.[0];
  if ((!kind && !/\bgiay to\b/.test(said)) || /\b(lam sao|lam the nao|o dau|gia han|thu tuc|mat bao lau)\b/.test(said)) return null;
  return /\b(cua (toi|minh|tui|em)|con (bao lau|may ngay|bao nhieu ngay|han)|(khi nao|bao gio|ngay nao) (thi )?het han|het han (khi nao|bao gio|ngay nao))\b/.test(said) ? (kind ? { kind } : {}) : null;
}
export const briefAsked = (text) => /^(sen oi )?(hom nay (co gi|the nao)( moi| hay)?( khong| ko)?|ban tin( hom nay| sang)?|tom tat hom nay|chao buoi sang)( sen| vay| a| nhe| nha)*$/.test(plain(text));

/** "có tin nhắn mới không", "ai nhắn cho mình không". */
export const inboxAsked = (text) => /^(sen oi )?((xem |kiem tra )?(giup (minh|toi) )?((minh|toi) )?(co )?(tin nhan|thong bao)( nao)?( moi)? (khong|ko|chua)|(co )?ai nhan( tin)?( cho (minh|toi))? (khong|ko|chua))( sen| vay| a| nhi)*$/.test(plain(text));

/* ----- trêu Sen, xin gợi ý ----- */
const TEASE = [
  ['love', /\b(sen|em) (co )?(yeu|thuong|thich|nho) (anh|em|toi|minh|tui|chi|chu|ai)\b|^(anh|toi|minh|tui|chi) (yeu|thuong|thich|nho|me) sen\b|\b(sen|em) (co|da co) (nguoi yeu|bo|chong|ban trai) (chua|khong|ko)|\b(lam nguoi yeu|lam vo|lay|cuoi) (anh|toi|minh|tui)\b.*\b(di|nha|nhe|khong|ko)$|^(yeu|cuoi) sen\b/],
  ['age', /\b(sen|em) (nay |nam nay )?(may|bao nhieu) tuoi\b/],
  ['home', /\b(nha (cua )?(sen|em)|(sen|em) (o|song)) (o )?(dau|cho nao)\b|\b(sen|em) que (o )?dau\b/],
  ['doing', /^(sen|em)( oi)?( sen| em)? (dang )?(lam gi|lam chi)( do| day| the| vay)*$/],
  ['human', /\b(sen|em) (la|co phai( la)?) (nguoi|robot|may|ai that|con nguoi)\b/],
  ['scold', /^(con )?sen (nay )?((sao )?(ma )?(ngu|dot|khung|do hoi|vo dung|xau|lam mom|noi nhieu|cham|luoi|beo|map|dien|chanh|kieu))( (qua|the|vay|ghe|lam|a|nhi|di|kinh|luon))*$/],
];
/** Người ta trêu Sen: 'love' | 'age' | 'home' | 'doing' | 'human' | 'scold', hoặc null. */
export function teaseAsked(text) {
  const said = plain(text).replace(/^sen oi /, '');
  if (said.split(' ').length > 9 || /ngủ/i.test(text)) return null; // "sen ngủ chưa" không phải chê
  return TEASE.find(([, re]) => re.test(said))?.[0] ?? null;
}
/** "gợi ý gì đi", "chán quá", "rảnh quá không biết làm gì". */
export const suggestAsked = (text) => /^(sen oi )?((sen )?(goi y|de xuat)( (gi|giup|cho|toi|minh|tui|xem|thu|mot chut|may cai))*|(hom nay |toi nay |cuoi tuan |gio |bay gio )?(nen |nay )?(lam gi|choi gi|di dau( choi)?)( (bay gio|gio|hom nay|toi nay|cuoi tuan|cho vui|cho do chan))*|((toi|minh|tui) )?(dang )?(chan|ranh)( qua| ghe| lam)?( (khong|chang|cha) biet (lam gi|di dau|choi gi))?)( (di|sen|nha|nhe|nhi|a|day|vay|ta))*$/.test(plain(text));
/** Đồng ý với lời Sen vừa rủ. */
export const saidYes = (text) => /^((da|vang|u|uh|um|uhm|o|co|ok|oke|okay|duoc|dong y|tim di|kiem di|xem di|lam di|di)( (sen|em|di|nha|nhe|a|luon|tim|kiem|xem|thu|chu|giup|minh))*)$/.test(plain(text));

/** Tán gẫu (trêu, khen, chuyện cười, than buồn): để AI đáp cho đỡ lặp. Khẩn cấp, tuyệt vọng thì không. */
export const isSmallTalk = (text) => !inDespair(text) && !isEmergency(text) && Boolean(teaseAsked(text) || ['joke', 'sad', 'praise', 'eaten'].includes(dataKind(text)));

/** Người ta đang hỏi về dữ liệu nào? null: không phải câu hỏi dữ liệu. */
export function dataKind(text) {
  const said = fold(text).replace(/[^a-z0-9]+/g, ' ').trim();
  const typed = text.toLowerCase();
  if (/^(xin chao|chao|chao sen|chao ban|hello|hi|sen oi)( a| nha| nhe)?$/.test(said)) return 'hello';
  if (/^(cam on|cam on sen|cam on ban|thanks|thank you)( nha| nhe| a| nhieu)*$/.test(said)) return 'thanks';
  if (/\b(sen la ai|ban la ai|(sen|ban) (lam|giup) duoc (gi|nhung gi))\b/.test(said)) return 'who';
  if (/\b(hom nay|nay|bay gio) (la )?(thu may|ngay may|ngay bao nhieu|may gio)\b|^may gio roi/.test(said)) return 'date';
  if (/^(con (nua|cai|quan|phong|tin) (nua )?khong|con nua khong|xem them|them nua( di)?|co cai khac khong)( a| sen)?$/.test(said)) return 'more';
  if (/^(the )?con (cho|quan|cai|phong) nao (nua|khac) (khong|ko)( a| sen)?$/.test(said)) return 'more';
  if (/\b(ke (chuyen|truyen)( cuoi| vui)?|noi chuyen vui)\b/.test(said)) return 'joke';
  if (/^(sen oi )?(toi|minh|tui|em)? ?(dang )?(buon|co don|nho nha|met)( qua| lam| ghe)?( sen)?( oi| a)?$/.test(said)) return 'sad';
  if (/^sen (xinh|de thuong|dep|gioi|cute|ngoan)( qua| lam| the| ghe)?( a| nha)?$/.test(said)) return 'praise';
  if (/^sen (an com|an|ngu)( com)? chua\b/.test(said)) return 'eaten';
  // Đang hỏi cách làm, hay muốn đăng tin: không phải hỏi dữ liệu.
  if (/\b(lam sao|lam the nao|cach|cho thue|dang tin|dang bai)\b/.test(said) || /đăng|sửa|xóa/.test(typed)) return null;
  if (/\b(thoi tiet|troi ((hom nay|bay gio|nay|mai) )?(co )?(mua|nang|nong|lanh|the nao|ra sao)|bao so|nhiet do|may do)\b/.test(said) || (/(?<!tủ |máy |bình |áo )(mưa|nóng không|lạnh không)/.test(typed) && !/\b(ban|mua o dau)\b/.test(said))) return 'weather';
  if (/\b(le gi|le tet|ngay le|nghi le|co le|tet|am lich|ngay ram|mung may)\b/.test(said)) return 'holiday';
  if (/\b(quan an|nha hang|quan pho|quan com|quan bun|an gi|(?<!cong )an o dau|cho an|an ngon|doi bung)\b/.test(said)) return 'food';
  if (/\b(phong tro|nha tro|co tro|tro gi|tim tro|o ghep|tim phong|thue phong|thue nha)\b/.test(said)) return 'room';
  if (/\b(viec lam|tim viec|co viec gi|tuyen nguoi nao)\b/.test(said)) return 'job';
  return null;
}
