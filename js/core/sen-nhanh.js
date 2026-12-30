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
// Chữ được đi kèm mỗi việc. Còn chữ lạ ("rớt passport trên xe buýt", "đau răng tiếng quảng là gì") là hỏi chuyện khác: để AI đọc trọn câu.
const WITH = {
  bus: 'xe buyt bus xem tra tuyen gio tram chay', map: 'ban do xem mo', rent: 'phong nha tro thue tim kiem re', job: 'viec lam them tim kiem xin',
  post: 'dang tin ban thue tuyen nguoi phong nha tro viec do cu xe xe dap may quan ao tu lanh giat ban ghe giuong nem dien thoai cai mon', money: 'ty gia tien xem doi', phrase: 'tieng quang hoc bat dau tu noi cau luyen',
  lang: 'doi ngon ngu tieng app ung dung sang anh viet trung hoa', pass: 'quen mat khau lay lai',
};

export function quickTopic(text) {
  const said = fold(text).replace(/[^a-z0-9]+/g, ' ').trim();
  if (said.split(' ').length > 12 || HARD.test(said)) return null;
  // Hỏi cách trả tiền xe, nhờ dịch một câu, tìm đúng một nghề: các bước mở trang không trả lời được.
  if (/\b(tra tien|gia ve|tien xe|ve xe|dich)\b/.test(said) || (RULES.job.test(said) && !/\b(cach|lam sao|sao|o dau|the nao)\b/.test(said) && jobWanted(text))) return null;
  const found = Object.keys(RULES).filter((id) => RULES[id].test(said));
  return found.length === 1 && strangeWords(text, words(`${WITH[found[0]]} lam sao the nao cach kieu huong dan chi bay o dau cho duoc bang dung`)).length === 0 ? found[0] : null;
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
const MONEY = [['MOP', /\b(mop|pataca|patacas|mop\$|(do|tien|dong) (macau|macao|ma cao))\b/], ['HKD', /\b(hkd|do hong kong|tien hong kong)\b/], ['CNY', /\b(cny|rmb|nhan dan te|tien trung)\b|(?<=\d ?)\bte\b/], ['USD', /\b(usd|do la( my)?|do my|tien do)\b/], ['PHP', /\b(php|peso|piso|tien phi(lippin(es?)?)?)\b/], ['IDR', /\b(idr|rupiah|rupi|tien indo(nesia)?)\b/], ['VND', /\b(vnd|tien viet|viet nam dong|dong)\b/]];
const INTO = /\d.* (ra|sang|qua|thanh) (tien )?(mop|pataca|hkd|cny|usd|vnd|php|peso|piso|idr|rupiah|do la|do my|do hong kong|viet( nam)?|macau|macao|phi(lippin(es?)?)?|indo(nesia)?)\b/; // "200 usd ra pataca"
const UNIT = { nghin: 1e3, ngan: 1e3, k: 1e3, trieu: 1e6, tr: 1e6 };
/** "500 pataca bằng bao nhiêu tiền Việt" → { amount: 500, from: 'MOP', to: 'VND' }; không phải câu đổi tiền thì null. */
export function parseMoney(text) {
  // "2tr5", "3k5", "2 triệu 5" là hai triệu rưỡi, ba nghìn rưỡi, hai triệu rưỡi: tính ra số trước, kẻo chỉ đọc được số 5.
  const whole = text.toLowerCase().replace(/(\d+)\s*(triệu|trieu|tr|k)\s*(\d{1,3})(?![\d.,\p{L}])(?!\s*(?:trăm|mươi|nghìn|ngàn|k(?!\p{L})))/gu,
    (_, a, unit, b) => ` ${Math.round(Number(`${a}.${b}`) * UNIT[unit === 'triệu' ? 'trieu' : unit])} `);
  const typed = spokenNumbers(whole).replace(/(\d)[.,](?=\d{3}(\D|$))/g, '$1').replace(/(\d),(\d)/g, '$1.$2').replace(/(?<![\p{L}])tệ(?![\p{L}])/gu, 'cny');
  const said = fold(typed).replace(/[^a-z0-9.$]+/g, ' ');
  if (!/\b(bao nhieu|doi ra|doi duoc|doi sang|bang may|la may|doi \d.* (ra|sang|qua))\b/.test(said) && !INTO.test(said)) return null;
  if (/\b(dong thue|thue (thu nhap|luong)|phat|le phi)\b/.test(said) && !/\btien (viet|macau|macao|ma cao)\b|\bdoi\b/.test(said)) return null; // hỏi thuế, tiền phạt chứ không phải đổi tiền
  if (/\blam\b.*\d+ (tieng|gio|ngay|buoi|ca)\b|\d+ (tieng|gio|ngay|buoi|ca) lam\b/.test(said)) return null; // tính tiền công
  const found = said.match(/(\d+(?:\.\d+)?)\s*(nghin|ngan|k|trieu|tr)?\b/);
  if (!found) { // "hôm nay tiền đô bao nhiêu": giá của một đồng
    const one = said.match(/^(?:(?:hom nay|bua nay|gia|ty gia|sen oi) )*(mop|pataca|usd|do la|tien do|do my|hkd|do hong kong|nhan dan te|cny)(?: (?:hom nay|bua nay))? (?:la )?bao nhieu/)?.[1];
    return one ? { amount: 1, from: MONEY.find(([, re]) => re.test(one))[0], to: 'VND' } : null;
  }
  const amount = Number(found[1]) * (UNIT[found[2]] ?? 1);
  const at = MONEY.map(([code, re]) => [code, said.search(re)]).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1]).map(([code]) => code);
  // "2 triệu bằng bao nhiêu pataca", "500k bằng bao nhiêu pataca": không nói đồng gì thì số nghìn, triệu là tiền Việt.
  // Hỏi lại câu gốc, vì "2 triệu" lúc này đã đổi thành 2000000.
  if (/\b(trieu|nghin|ngan|tr|k)\b|\d(tr|k)(?=\d|\b)/.test(fold(text)) && at.length === 1 && at[0] !== 'VND' && said.search(MONEY.find(([c]) => c === at[0])[1]) > said.search(/\b(bao nhieu|doi ra|doi duoc|doi sang|bang may|la may)\b/)) at.unshift('VND');
  const [from, to = from === 'VND' ? 'MOP' : 'VND'] = at;
  // Vài chục "đồng" là tiền Macao nói quen miệng ("một giờ 45 đồng"), không phải tiền Việt.
  return from && from !== to && amount > 0 && amount < 1e12 && !(from === 'VND' && amount < 1000) ? { amount, from, to } : null;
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
  const lost = said.match(/^(?:sen oi )?(?:cai |muc |trang )?(ban do|ty gia|cai dat|thong bao|tin nhan|xe buyt|phong tro|viec lam) dau(?: (?:roi|mat|mat roi|vay|sen|ha|nhi))*$/)?.[1]; // "bản đồ đâu rồi"
  if (lost) return PAGES.find(([, words]) => words.split('|').includes(lost))[0];
  return PAGES.find(([, words]) => new RegExp(`${OPEN}(?:${words})(?: (?:ra|giup|cho|di|len|nha|nhe|a|minh|toi))*$`).test(said))?.[0] ?? null;
}
/** "cái thứ hai", "mở cái số 2" → 2. */
export function pickNumber(text) {
  const found = plain(text).match(/^(?:sen oi )?(?:mo |xem )?(?:cai|quan|phong|tin)(?: thu| so)? (1|2|3|mot|nhat|dau tien|hai|ba)\b(?: .{0,12})?$/)?.[1];
  return found ? { mot: 1, nhat: 1, 'dau tien': 1, hai: 2, ba: 3 }[found] ?? Number(found) : null;
}

/* ----- khẩn cấp, câu tiếng Quảng, tìm đồ, xe buýt, cơ quan ----- */
const DANGER = new RegExp(`\\b(${['so dien thoai khan cap|so khan cap|cap cuu|cuu thuong|cuu hoa|so (canh sat|cong an)|goi (canh sat|cong an)|bi (cuop|mat trom|an trom|tai nan(?! lao dong)|ngat|dien giat|xe (dung|tong|can|dam))',
  'kho tho|khong tho duoc|ngat xiu|bat tinh|co giat|dot quy|dau (that )?nguc|chay mau (nhieu|khong ngung|hoai)|hoc xuong|duoi nuoc|ngo doc|uong nham (?!ly|nuoc loc)|sot (39|40|41|42) do|(?<!\\b(?:xe|bus|buyt|gio|dau|con|moi|se|van|khong|tuyen|chuyen|tau) |\\d[a-z]{0,2} )chay nha|(nha|phong|bep) ((toi|minh|em|tui|con|chi|anh|chu|ban|o|ben canh|hang xom|ke ben) )*(bi |dang )chay(?! (?:tiem|viec|theo|xe|nuoc|dien|may|bo|show|quang cao))'].join('|')})\\b`);
/** Bỏ dấu thì "ở đâu tìm" thành "đau tim": có gõ dấu thì phải đúng dấu. */
/** Đang bị đánh mà chỉ kêu lên. Hỏi "kêu ai", "đi đâu" thì để AI đọc mục nơi tạm lánh, mục khiếu nại rồi chỉ. */
const BEATEN = /\b(bi (nguoi ta|chong|vo|chu|ong chu|ba chu|sep|ban trai|nguoi yeu|ban cung phong|no|ai) (danh(?! (gia|dau|thuc|van|may|rang|phan|doi|son))|bop co|hanh hung)|(chong|vo|chu|sep|ban trai|nguoi yeu|nguoi ta) (dang |hay |cu )?danh (em|minh|toi|tui|dap))\b/;
const HIT = /\b(bi danh(?! (gia|thue|dau|thuc|van|may|rang|phan|doi|son))|danh (toi|minh))\b/;
/** Hỏi luật chứ không kêu cứu ("chồng đánh em kiện được không"): để ý soạn sẵn đáp, trong đó câu đầu cũng là gọi 999. */
const LEGAL = /\b(kien (duoc|dc|o|ai|sao|the nao)|(bao|goi) (cong an|canh sat) (co )?(duoc|dc)|pham luat|toi gi|(chong|vo|ban trai|ban gai) .*danh .*(lam sao|phai sao|bao ai|keu ai))\b/;
export const isBeaten = (text) => (BEATEN.test(plain(text)) || HIT.test(plain(text))) && !LEGAL.test(plain(text)) && !/\b(ai|dau|sao|the nao|cho nao|gi)$|\b(keu ai|di dau|lam sao|lam gi|bao ai)\b/.test(plain(text));
/** Có trạm xe tên "Cấp cứu bệnh viện Nhân Bá Tước": gọi tên trạm để hỏi xe thì chữ "cấp cứu" trong tên không tính là kêu cứu. */
const ER_STOP = /\b(tram|xe (buyt )?(nao|gi|so may) (toi|den|qua)) cap cuu benh vien nhan ba tuoc\b/;
export const isEmergency = (text) => DANGER.test(plain(text.normalize('NFC').replace(/chạy(?! máu)/giu, 'di')).replace(ER_STOP, ' ')) || isBeaten(text) || (/\bdau tim\b/.test(plain(text)) && !/đâu tìm/i.test(text.normalize('NFC')));
/** Nói không muốn sống: đáp nhẹ nhàng và đưa số gọi ngay. Không bắt "nóng muốn chết". */
export const inDespair = (text) => /\b(khong (con )?(muon|thiet) song|muon tu (tu|sat)|chan song|muon chet (cho (roi|xong|khoe)|quach)|song (lam gi|khong noi) nua)\b|^(sen oi )?(toi|minh|tui|em) muon chet\b/.test(plain(text));

/** "cảm ơn tiếng Quảng nói sao" → 'cam on'; không hỏi tiếng Quảng thì null. */
export function phraseAsked(text) {
  const said = plain(text);
  const told = said.match(/^(?:sen oi )?(?:noi|cau) (.+) voi nguoi (?:ban xu|macao|macau|ma cao|quang|hoa|trung quoc) (?:noi )?(?:lam )?(?:sao|the nao|nhu the nao)(?: (?:vay|a|nhi|ta|sen))*$/)?.[1]; // "nói xin chào với người bản xứ sao"
  if (told) return told;
  // Than khó, hỏi chỗ học thì không phải hỏi một câu.
  if (!/\btieng (quang|hoa|macao|ma cao)\b/.test(said) || /\b(kho (qua|lam|the)|hoc tieng|lop tieng|sen (co )?(noi|biet)|tieng (quang dong|quang|hoa) (do|gioi|te|yeu|kem))\b/.test(said)) return null;
  return said.replace(/\b(sen oi|trong|bang|sang|tieng (quang dong|quang|hoa|macao|ma cao)|dich|giup|noi (the nao|nhu the nao|lam sao|sao|la gi)|(the nao|nhu the nao|lam sao|la gi)$|cau|noi|doc|day|chi|cho|minh|toi|em|tui|voi|nhe|nha|a)\b/g, ' ').replace(/\s+/g, ' ').trim();
}

const TONGUES = [['yue', 'quang dong|quang|macao|macau|ma cao'], ['cmn', 'pho thong|quan thoai|hoa|trung quoc|trung|tau'], ['en', 'anh'], ['pt', 'bo dao nha|bo'], ['vi', 'viet']];
const TONGUE = `tieng (?<to>${TONGUES.map(([, names]) => names).join('|')})`;
const HOW_SAID = '(?: (?:thi |la |phai )?(?:(?:noi|doc|viet|goi|dich|ghi)(?: la)? )?(?:sao|gi|the nao|nhu the nao|lam sao|ra sao))?(?: (?:vay|a|nhi|the|sen|ha|nha|di))*';
const TRANSLATE = [
  new RegExp(`^(?:dich|noi|viet)(?: (?:giup|gium|ho|cho|dum))*(?: (?:minh|toi|em|tui))?(?: (?:cau|chu|tu))? (?<what>.+?),? (?:sang|ra|qua|bang|thanh) ${TONGUE}${HOW_SAID}$`),
  new RegExp(`^${TONGUE},? (?:(?:cau|chu|tu) )?(?<what>.+?) (?:noi|doc|viet|goi)(?: la)? (?:sao|gi|the nao|nhu the nao|lam sao)(?: (?:vay|a|nhi|sen))*$`),
  new RegExp(`^(?:(?:cau|chu|tu) )?(?<what>.+?),? (?:(?:trong|bang|dich sang|dich ra|sang|ra) )?${TONGUE}${HOW_SAID}$`),
];
// "em không biết tiếng quảng", "chỗ học tiếng hoa", "giới thiệu bản thân bằng tiếng anh": không phải đưa một câu để dịch.
const NOT_SAYING = /\b(hoc|day|lop|khoa|biet|can|hieu|gioi|kem|kho|noi|nghe|doc|cau|chu|tu|mon|phim|nhac|bai|co|bang|them)$|^(gioi thieu|viet|dat|ke|dem|hoc|day|lam sao|sao|muon|can|thuat)\b|^(doi|chuyen|chinh|cho) .*\b(app|ung dung|ngon ngu|giao dien|cho viet)\b|^(mua|ban|tim|kiem|thue) (sach|truyen|bao|tu dien|gia su|giao vien|lop|nguoi)\b/;
/** "đừng bỏ hành tiếng quảng" → { to: 'yue', what: 'đừng bỏ hành' } (giữ dấu); không nhờ dịch câu nào thì null. */
export function translateAsked(text) {
  const typed = text.normalize('NFC').trim().replace(/^sen (ơi|oi),? */i, '').replace(/[?.!\s]+$/, '');
  const said = fold(typed); // mỗi chữ cái bỏ dấu vẫn đúng một chữ, nên vị trí trong câu gốc y nguyên
  if (said.length !== typed.length) return null;
  for (const re of TRANSLATE) {
    const m = new RegExp(re.source, 'd').exec(said);
    if (!m) continue;
    if (NOT_SAYING.test(m.groups.what)) return null;
    return { to: TONGUES.find(([, names]) => names.split('|').includes(m.groups.to))[0], what: typed.slice(...m.indices.groups.what) };
  }
  return null;
}

const GROCERY = /\b(do|hang|rau|gia vi|thuc pham) viet( nam)?\b|\brau (thom|ram|muong|song|ngo|que)( viet( nam)?)?\b|\bmam (tom|nem|ruoc|ca|tep)\b|\bnuoc mam\b|\bbanh (trang|da nem)\b|\bbun kho\b/;
/** "có ai bán tủ lạnh không" → 'tủ lạnh' (giữ dấu để tìm cho đúng). */
export function itemWanted(text) {
  const words = text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const said = words.map(fold).join(' ');
  const lead = said.match(/^(?:sen oi )?(?:(?:co ai|ai|co ban nao) biet )?(?:(?:minh|toi|tui|em) )?(?:(?:moi|vua) (?:qua|sang|toi|den) )?(?:(?:co ai|ai|co cho nao|cho nao|o dau) (?:dang )?ban|(?:(?:can|muon|tim) )+mua|tim do|tim mon|co ban) /)?.[0];
  const food = !lead && said.match(/^(?:sen oi )?(?:(?:muon|can|di) )?mua (.+?) (?:o dau|cho nao|dau)(?: (?:vay|a|nhi|ta|sen))*$/)?.[1]; // "mua nước mắm ở đâu"
  if (food && GROCERY.test(food)) { const from = words.findIndex((w) => fold(w) === 'mua') + 1; return words.slice(from, from + food.split(' ').length).join(' '); }
  const old = !lead && said.match(/^(?:sen oi )?(?:co|con) (?:ban )?(.+?) cu (?:khong|ko|hong|hem)(?: (?:vay|a|nhi|ta|sen))*$/); // "có nồi cơm điện cũ không"
  if (!lead && !(old && !/\b(chuyen|ban|nguoi|chu|cho|nha|phong|the|tin)\b/.test(old[1]))) return null;
  const rest = lead ? words.slice(lead.trim().split(' ').length) : words.slice(words.findIndex((w) => /^(có|co|còn|con)$/.test(w)) + 1, words.findLastIndex((w) => /^(cũ|cu)$/.test(w)));
  // "muốn mua nồi cơm điện cũ, có ai bán không": phần hỏi lại ở đuôi không phải tên món.
  const tail = lead ? rest.findIndex((w, i) => i > 0 && /^(co ai|ai (dang )?(ban|co)|co (cho|noi) nao|o dau|cho nao) /.test(`${rest.slice(i).map(fold).join(' ')} `)) : -1;
  if (tail > 0) rest.length = tail;
  while (rest.length && /^(khong|ko|k|a|nhi|nhe|nha|vay|the|cu|o|dau|cai|chiec|con|mot|sen|nho|re|tot|loai|gap)$/.test(fold(rest.at(-1)))) rest.pop();
  while (rest.length && /^(cai|chiec|mot)$/.test(fold(rest[0]))) rest.shift();
  if (lead && /\b(cho nao|o dau) /.test(lead) && GROCERY.test(rest.map(fold).join(' '))) return null; // hỏi chỗ bán rau thơm, mắm tôm là hỏi chợ, không phải tin rao đồ cũ
  return rest.length && rest.length <= 5 ? rest.join(' ') : null;
}

// Số tuyến có thật: 5, 26a, 3ax, 25bs, 701xs, mt4, n1a, h1, ap1.
export const ROUTE = '(?:mt|ap|h)\\d|n\\d[a-z]?|\\d{1,3}(?:ax|as|bs|xs|[a-z])?';
const ROUTES = [new RegExp(`\\b(?:xe buyt|xe bus|bus|tuyen|xe so)(?: so| tuyen)? (${ROUTE})\\b`), new RegExp(`\\bxe ?(${ROUTE}) (?:co )?(?:di|chay(?! duoc)|qua|toi|den|ra|ve|ghe|dung|may gio|con|het)\\b`), new RegExp(`\\bgio (?:chay )?(?:cua )?xe (${ROUTE})$`), /^(?:sen oi )?(\d{1,3}(?:ax|as|bs|xs|[abcsx])) (?:di dau|(?:may gio|luc nao) (?:het|co|chay)|het (?:luc )?may gio|con (?:xe |chuyen )?khong|chay (?:may gio|tu|di|qua))/];
/** "xe buýt 26A đi đâu", "tuyến số 3", "xe 3 chạy qua đâu" → '26a', '3', '3'. */
export const busAsked = (text) => { const said = plain(spokenNumbers(text)); return ROUTES.map((re) => said.match(re)?.[1]).find(Boolean) ?? null; };

/* ----- thủ tục (data/gov-tasks.js) ----- */
const CARD = '(the xanh|the lao dong|the di lam|blue card)';
const TASK = [
  ['khieu-nai-lao-dong', /\b((no|quyt|giam|giu|khat) luong|(chu|cong ty|hang|sep|boss)( \S+)? (hay |cu |lai )?(tre|cham) luong|(khong|chua) (chiu )?(duoc )?(tra|lanh) luong|khieu nai (chu|cong ty(?! (dua|moi gioi|xuat khau))|lao dong))\b/],
  ['hoi-lao-dong', /\b(bi (duoi|cho nghi|sa thai)( viec)?|quyen loi (lao dong|nguoi lao dong)|luat lao dong)\b/, /\b(bau|thai|duoc khong|dung luat)\b/],
  ['the-xanh-gia-han', new RegExp(`\\bgia han (cai )?${CARD}|\\b${CARD}\\b.*\\b(gia han|(sap |bi )?het han)\\b|\\bhet han ${CARD}`)],
  ['the-xanh-mat', new RegExp(`\\b(mat|roi|hong|gay|lam lai|cap lai) (cai )?${CARD}\\b|\\b${CARD}\\b.*\\b(bi (mat|hong|gay|roi)|mat (roi|tieu)|rot)\\b`)],
  ['the-xanh-moi', new RegExp(`\\b(lam|xin|xin cap) (cai )?${CARD}\\b`)],
  ['mat-ho-chieu', /\b(mat|roi|rot|that lac)( mat)? (cai )?(ho chieu|passport)\b|\b(ho chieu|passport)\b.*\b(bi mat|mat roi|bi roi)\b/],
  ['xin-o-them', /\b(gia han|het han) (visa|luu tru|tam tru)\b|\bvisa\b.*\b(gia han|het han)\b|\bxin o them\b/],
  ['dua-gia-dinh', /\b(dua|bao lanh|don|xin cho) (ca )?(vo|chong|con|gia dinh)\b.*\b(sang|qua|o cung)\b/],
  ['sinh-con', /\b(sinh (con|em be)|khai sinh)\b/], ['ly-lich-macao', /\bly lich tu phap\b(?!.* (viet nam|so 2))/], ['cong-chung', /\b(cong chung|chung thuc|sao y)\b/], ['apostille', /\b(apostille|hop phap hoa)\b/],
  ['cap-cuu', /\b(di|vao|phong|kham) cap cuu\b/], ['mot-cua', /\b(tai khoan|app|ung dung) mot cua\b/], ['the-vang', /\b(the vang|the kham benh)\b/], ['chup-phoi', /\b(chup phoi|kham lao)\b/], ['kham-chuyen-khoa', /\bchuyen khoa\b/],
  ['kham-tram-y-te', /\b(cho nao|o dau|noi nao|muon|can|di|lam sao)\b.*\b(kham benh|kham bac si|gap bac si)\b|\b(kham benh|kham bac si|gap bac si)\b.*\b(o dau|cho nao|noi nao|lam sao|the nao)\b|\btram y te\b/, /\bbac si (noi|bao|keu|dan)\b|\bdi kham\b.*\b(roi|xong|ve)\b/],
  ['trinh-bao', /\bbi lua\b(?!.*\b(lan roi|nam ngoai|hoi (truoc|xua|nam)|nen (so|ngai|khong dam))\b)/], ['the-thu-vien', /\bthe thu vien\b/],
];
/** "gia hạn thẻ xanh cần giấy tờ gì" → 'the-xanh-gia-han'. Hỏi ngày hết hạn của mình, mua bán hay lừa đảo ngay trong ứng dụng thì null. */
export function taskAsked(text) {
  const said = plain(text).replace(/\bmat (bao (lau|nhieu)|may)\b/g, 'ton $1');
  if (/\b(con (bao lau|may ngay|bao nhieu ngay)|(khi nao|bao gio|ngay nao) (thi )?het han|het han (khi nao|bao gio|ngay nao)|may ngay nua|tren (nay|day|app|ung dung)|ban|mua|nhac (minh|toi|em|tui)|quoc tich)\b/.test(said) || /\bco (can|phai|bi) .*\b(khong|ko|chua)$/.test(said) || said.split(' ').length > 18 || /\b(ho chieu|passport)\b.*\b(o viet nam|o que|ve que)\b/.test(said)) return null; // "có cần … không" là hỏi có hay không, bảng thủ tục không trả lời thẳng được
  if (/\b(mo cua|con mo|co mo|dong cua|mo toi|mo den|may gio (mo|dong|lam))\b/.test(said)) return null; // hỏi giờ mở cửa thì phải nói giờ
  return TASK.find(([, re, not]) => re.test(said) && !not?.test(said))?.[0] ?? null;
}
/** "cục lao động ở đâu" → 'cuc lao dong'. Chỉ nhận câu hỏi địa chỉ, số điện thoại, giờ làm. */
export function officeAsked(text) {
  const said = plain(text);
  const ask = /\b(o dau|dia chi|so dien thoai|(mo|dong) cua (luc )?may gio|may gio (mo|dong|lam)( cua| viec)?|gio lam viec)\b/g;
  if (!ask.test(said)) return null;
  let name = said.replace(ask, ' ').replace(/\b(sen oi|cho (minh|toi) (hoi|biet)|cua|thi|la|o|vay|nhi|khong|a|nhe|nha)\b/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^(cho|cai|quan|tiem|noi|nha) (do|nay|kia|ay)$/.test(name)) return null; // "chỗ đó ở đâu" không phải "Thư viện Chợ Đỏ"
  name = name.replace(/\bcong an\b/g, 'canh sat').replace(/^so (?=thue|lao dong)/, 'cuc ').replace(/^(so|cuc|phong) (xuat )?nhap canh$|^(so|cuc) di tru$/, 'xuat nhap canh'); // trên sổ cơ quan ghi "Cảnh sát"
  return name.includes(' ') || /^(dsal|dsi|dspa|cpsp|psp|dsat|dsedj)$/.test(name) ? name : null;
}

/* ----- nói lại, hỏi nối tiếp, đếm ngày, tính nhẩm ----- */
/** "nói lại đi" → 'again'; "nói chậm thôi" → 'slow'; "nói nhanh lên" → 'fast'. */
export function sayAgain(text) {
  const said = plain(text).replace(/^sen (oi )?/, '').replace(/( (di|nhe|nha|a|sen|cho (minh|toi)( nghe)?|giup (minh|toi)))+$/, '');
  if (/^(noi|doc) cham( (hon|lai|thoi|mot chut|chut))*$/.test(said)) return 'slow';
  if (/^(noi|doc) nhanh( (hon|len|lai|mot chut|chut))*$/.test(said)) return 'fast';
  return /^((noi|doc|nhac) lai( (lan nua|cau (vua roi|do|nay)))?|(chua|khong) nghe (ro|duoc|thay)( gi)?|gi( co)?|ha|cai gi|sao co)$/.test(said) ? 'again' : null;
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
  if (!/\b(may ngay|bao nhieu ngay|bao lau|khi nao|bao gio|ngay (nao|may))\b/.test(said)) return null;
  const rest = said.replace(/( (la|vao|roi vao))?( (khi nao|bao gio|ngay (nao|may)))$/, '').replace(/ nam (nay|sau|toi)$/, '');
  return EVENTS.find(([, re]) => re.test(rest))?.[0] ?? null;
}
const LUNAR_MONTH = { gieng: 1, hai: 2, ba: 3, tu: 4, nam: 5, bay: 7, tam: 8, chin: 9, muoi: 10, chap: 12 };
/** "rằm tháng này hôm nào" → { day: 15 }; "mùng một tháng giêng" → { day: 1, month: 1 }. Hỏi cúng gì, ăn chay ở đâu thì null. */
export function lunarAsked(text) {
  const said = plain(text);
  const day = /\bram\b/.test(said) ? 15 : /\bm[uo]ng (mot|1)\b/.test(said) ? 1 : null;
  if (!day || !/\b((hom|bua|ngay|khi) (nao|may)|ngay bao nhieu|bao gio|thu may|may tay|con may ngay|may ngay nua)\b/.test(said)) return null;
  if (strangeWords(text, words('ram rot vo nham mung mong mot 1 thang nay sau toi hom bua ngay khi nao may bao nhieu gio thu tay am duong lich roi con nua gieng hai ba tu nam bay tam chin muoi chap')).length) return null;
  const name = said.match(/\bthang (gieng|hai|ba|tu|nam|bay|tam|chin|muoi|chap|\d+)\b/)?.[1];
  const month = /tháng sáu/iu.test(text.normalize('NFC')) ? 6 : /^\d+$/.test(name) ? Number(name) : LUNAR_MONTH[name];
  return { day, ...(month >= 1 && month <= 12 && { month }) };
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
/** Loại giấy tờ nhắc tới trong câu: 'the-lao-dong', 'ho-chieu'…; không có thì null. */
export const paperKind = (text) => PAPER.find(([, re]) => re.test(plain(text)))?.[0] ?? null;
/** "thẻ xanh của tôi còn bao lâu" → { kind: 'the-lao-dong' }; hỏi cách làm thủ tục thì null. */
export function paperAsked(text) {
  const said = plain(text);
  const kind = PAPER.find(([, re]) => re.test(said))?.[0];
  if (said.split(' ').length > 13 || (!kind && !/\bgiay to\b/.test(said)) || /\b(giu|cam|lay|thu|tra lai) (cai |mat |het )?(the xanh|the lao dong|ho chieu|giay to|visa)\b/.test(said) || /\b(lam sao|lam the nao|o dau|gia han|thu tuc|mat bao lau)\b/.test(said)) return null;
  return /\b(cua (toi|minh|tui|em)|con (bao lau|may ngay|bao nhieu ngay|han)|(khi nao|bao gio|ngay nao) (thi )?het han|het han (khi nao|bao gio|ngay nao))\b/.test(said) ? (kind ? { kind } : {}) : null;
}
export const briefAsked = (text) => /^(sen oi )?(hom nay (co gi|the nao)( moi| hay)?( khong| ko)?|ban tin( hom nay| sang)?|tom tat hom nay|chao buoi sang)( sen| vay| a| nhe| nha)*$/.test(plain(text));

/** "có tin nhắn mới không", "ai nhắn cho mình không". */
export const inboxAsked = (text) => /^(sen oi )?((xem |kiem tra )?(giup (minh|toi) )?((minh|toi) )?(co )?(tin nhan|thong bao)( nao)?( moi)? (khong|ko|chua)|(co )?ai nhan( tin)?( cho (minh|toi|em|tui))? (khong|ko|chua))( sen| vay| a| nhi)*$/.test(plain(text));

/* ----- trêu Sen, xin gợi ý ----- */
const TEASE = [
  ['love', /\b(sen|em) (co )?(yeu|thuong|thich|nho) (anh|em|toi|minh|tui|chi|chu|ai)\b|^(anh|toi|minh|tui|chi) (yeu|thuong|thich|nho|me) sen\b|\b(sen|em) (co|da co) (nguoi yeu|bo|chong|ban trai) (chua|khong|ko)|\b(lam nguoi yeu|lam vo|lay|cuoi) (anh|toi|minh|tui)\b.*\b(di|nha|nhe|khong|ko)$|^(yeu|cuoi) sen\b/],
  ['age', /\b(sen|em) (nay |nam nay )?(may|bao nhieu) tuoi\b/],
  ['home', /\b(nha (cua )?(sen|em)|(?<!\b(?:tre|anh|chi) )(sen|em) (o|song)) (o )?(dau|cho nao)\b|\b(sen|em) que (o )?dau\b/],
  ['doing', /^(sen|em)( oi)?( sen| em)? (dang )?(lam gi|lam chi)( do| day| the| vay)*$/],
  ['human', /\b(sen|em) (la|co phai( la)?) (nguoi|robot|may|ai that|con nguoi)\b/],
  ['scold', /^(con )?sen (nay )?((sao )?(ma )?(ngu|dot|khung|do hoi|vo dung|xau|lam mom|noi nhieu|cham|luoi|beo|map|dien|chanh|kieu))( (qua|the|vay|ghe|lam|a|nhi|di|kinh|luon))*$/],
];
/** Người ta trêu Sen: 'love' | 'age' | 'home' | 'doing' | 'human' | 'scold', hoặc null. */
export function teaseAsked(text) {
  const said = plain(text).replace(/^sen oi /, '').replace(/\b(hoa|bong|dam|ho|hat|cu) sen\b/g, '$1 senx'); // "Vòng xoay Hoa Sen ở đâu" không phải hỏi Sen ở đâu
  if (said.split(' ').length > 9 || /ngủ/i.test(text)) return null; // "sen ngủ chưa" không phải chê
  return TEASE.find(([, re]) => re.test(said))?.[0] ?? null;
}
/** "gợi ý gì đi", "chán quá", "rảnh quá không biết làm gì". */
export const suggestAsked = (text) => /^(sen oi )?((sen )?(goi y|de xuat)( (gi|giup|cho|toi|minh|tui|xem|thu|mot chut|may cai))*|(hom nay |toi nay |cuoi tuan |gio |bay gio )?(nen |nay )?(lam gi|choi gi|di dau( choi)?)( (bay gio|gio|hom nay|toi nay|cuoi tuan|cho vui|cho do chan))*|((toi|minh|tui) )?(dang )?(chan|ranh)( qua| ghe| lam)?( (khong|chang|cha) biet (lam gi|di dau|choi gi))?)( (di|sen|nha|nhe|nhi|a|day|vay|ta))*$/.test(plain(text));
/** Đồng ý với lời Sen vừa rủ. */
export const saidYes = (text) => /^((da|vang|u|uh|um|uhm|o|co|ok|oke|okay|duoc|dong y|tim di|kiem di|xem di|lam di|di)( (sen|em|di|nha|nhe|a|luon|tim|kiem|xem|thu|chu|giup|minh))*)$/.test(plain(text));

/** Tán gẫu (trêu, khen, chuyện cười, than buồn): để AI đáp cho đỡ lặp. Khẩn cấp, tuyệt vọng thì không. */
export const isSmallTalk = (text) => !inDespair(text) && !isEmergency(text) && !wantedPlace(text) && Boolean(teaseAsked(text) || ['joke', 'sad', 'praise', 'eaten'].includes(dataKind(text)));

/** Người ta đang hỏi về dữ liệu nào? null: không phải câu hỏi dữ liệu. */
export function dataKind(text) {
  const said = fold(text).replace(/[^a-z0-9]+/g, ' ').trim();
  const typed = text.toLowerCase();
  if (/^(xin chao|chao|chao sen|chao ban|hello|hi|sen oi|alo+|a lo)( sen)?( a| nha| nhe)?$/.test(said)) return 'hello';
  if (/^(cam on|cam on sen|cam on ban|thanks|thank you)( nha| nhe| a| nhieu)*$/.test(said)) return 'thanks';
  if (/^(da|u|uh|uhm|um|ok|oke|okie|okay|duoc|duoc roi|biet roi|hieu roi|ra vay|the a|vay a|khong|khoi|thoi|khong can|thoi khoi|((ha|hi|he) ?){2,}|k{2,})( (sen|nha|nhe|a|em|roi|da|cam on))*$/.test(said)) return 'okay';
  if (/\b(sen la ai|ban la ai|(sen|ban) (lam|giup) duoc (gi|nhung gi))\b/.test(said)) return 'who';
  if (/\btroi sao$/.test(said) && !/\b(ngam|xem|coi)\b/.test(said)) return 'weather';
  if (/\b(hom nay|nay|bay gio) (la )?(thu may|ngay may|ngay bao nhieu|may gio)\b|^may gio roi/.test(said)) return 'date';
  if (/^(con (nua|cai|quan|phong|tin) (nua )?khong|con nua khong|xem them|them nua( di)?|co cai khac khong)( a| sen)?$/.test(said)) return 'more';
  if (/^(the )?con (cho|quan|cai|phong) nao (nua|khac) (khong|ko)( a| sen)?$/.test(said)) return 'more';
  if (/\bke (chuyen|truyen)( cuoi| vui| hai)?( (di|nghe|cho|minh|toi|em|anh|sen|nha|nhe|mot|cai|a|voi|nua))*$|\bnoi chuyen vui\b/.test(said)) return 'joke'; // chuyện ma, chuyện cổ tích thì để AI kể
  if (/^(sen oi )?(toi|minh|tui|em)? ?(dang )?(buon|co don|nho nha|met)( qua| lam| ghe)?( sen)?( oi| a)?$/.test(said)) return 'sad';
  if (/^sen (xinh|de thuong|dep|gioi|cute|ngoan)( qua| lam| the| ghe)?( a| nha)?$/.test(said)) return 'praise';
  if (/^sen (an com|an|ngu)( com)? chua\b/.test(said)) return 'eaten';
  // Đang hỏi cách làm, hay muốn đăng tin: không phải hỏi dữ liệu.
  if (/\b(lam sao|lam the nao|cach|cho thue|dang tin|dang bai)\b/.test(said) || /đăng|sửa|xóa/.test(typed)) return null;
  if (stormSaid(said)) return 'weather';
  const chilly = /\b(mua|nang|nong|lanh)( qua| ghe| lam)? (khong (muon|dam|the|ngu|chiu|di|ra)|nen|ma)\b/.test(said) && !/\b(hom nay|mai|may gio|may do|bao nhieu)\b/.test(said); // kể "trời lạnh không muốn dậy" chứ không hỏi
  if (!chilly && (/\b(thoi tiet|troi ((hom nay|bay gio|nay|mai) )?(co )?(mua|nang|nong|lanh|the nao|ra sao)|bao so|(nong|lanh) (co nao|the nao|may do|bao nhieu do)|nhiet do|may do)\b/.test(said) || (/(?<!tủ |máy |bình |áo )(mưa|nóng không|lạnh không)/.test(typed) && !/\b(ban|mua o dau)\b/.test(said)))) return 'weather';
  if (/\b(le gi|le tet|ngay le|nghi le|co le|tet|am lich|ngay ram|mung may)\b/.test(said)) return 'holiday';
  if (/\b(co|tim|kiem|xin) viec\b/.test(said) && !/\bco viec (gi )?(muon|can|nho|hoi)\b/.test(said)) return 'job'; // "có việc phục vụ nhà hàng không" là hỏi việc
  if (/\b(quan an|nha hang|quan pho|quan com|quan bun|an gi|(?<!cong )an o dau|cho an|an ngon|doi bung|co gi (de )?an|mon gi an)\b/.test(said)) return 'food';
  if (/\b(phong tro|nha tro|co tro|tro gi|tim tro|o ghep|(tim|kiem|thue) phong|thue nha)\b|\bco phong( nao| trong)?\b(?! (kham|gym|tap|hop|hoc|ve))|^phong\b.*\bduoi \d+/.test(said)) return 'room';
  if (/\b(viec lam|tim viec|co viec gi|tuyen nguoi nao|(nao|ai|dau) (dang |can |co )?tuyen)\b/.test(said)) return 'job';
  return null;
}

/* ----- đáp ngay chỉ khi chắc ----- */
// Câu chỉ gồm chữ quen của đúng một chuyện thì Sen đáp ngay trên máy. Còn chữ lạ ("thời tiết hà nội", "phòng trọ bị dột") là họ hỏi chuyện khác: để AI đọc trọn câu.
const words = (list) => new Set(list.split(' '));
const FILL = words('xin sen oi cho minh toi tui em anh chi co chu bac ban hoi biet voi nhe nha nhi a ha ne vay the khong ko k la gi nao di dang hom nay bay gio o dau day gan quanh khu vuc xem giup can muon tim kiem qua lam ghe roi ra sao thi cai con may nhat ma nua luon coi thu dum chut mot vai ai duoc ca cung ben cua den toi ve va');
const VOCAB = {
  weather: words('co thoi tiet troi mua nang nong lanh nhiet do bao so mai ngay chieu sang dem cuoi tuan to nho ngoai macau macao cao du am mat sap tuan hom sau ket gio giat cap'),
  holiday: words('tay le tet nghi am lich ram mung ngay sap dip thang nam mai'),
  food: words('quan an com nha hang ngon re mon doi bung trua sang chieu khuya tiem'),
  room: words('phong tro nha thue ghep re rong duoi tam khoang da trieu nghin ngan mop pataca thang chung nguoi nu nam cap gia moi trong taipa cotai coloane dao dam tu'),
  job: words('viec lam them luong cao tuyen moi part time nguoi'),
  date: words('thu ngay bao nhieu gio macau macao cao am lich thang'),
};
/** Câu hỏi đúng loại này và không lẫn chuyện gì khác. `spot`: { from, to } là đoạn chữ chỉ tên chỗ đã nhận ra. */
export function isSure(text, kind, spot = null) {
  return !VOCAB[kind] || strangeWords(text, VOCAB[kind], spot).length === 0;
}
/** Những chữ trong câu không thuộc chuyện đang hỏi, giữ dấu: "tìm việc phụ bếp" → ['phụ', 'bếp']. */
export function strangeWords(text, vocab, spot = null) {
  const known = typeof vocab === 'string' ? VOCAB[vocab] : vocab;
  return text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).filter((w, i) => {
    const said = fold(w);
    return !(spot && i >= spot.from && i < spot.to) && !FILL.has(said) && !known.has(said) && !/^\d+k?$/.test(said);
  });
}

const TRADE = /\b(phu bep|rua (chen|bat|dia)|boi ban|phuc vu( nha hang| ban)?|bao ve|(don|lam) phong( khach san)?|giup viec( nha)?|cham( soc)? (nguoi gia|em be|be|tre)|giu (tre|em)|trong tre|xay dung|tho (ho|xay|dien|nuoc|han|son|moc|may|hot toc|lam toc|nail)|(lai|tai) xe|giao hang|shipper|ban hang|thu ngan|(lam )?(mong|nail)|spa|massage|le tan|tap vu|lao cong|ve sinh|don dep|dau bep|cong nhan|phien dich|thong dich|ke toan|(tho )?lam banh|pha che|bung be|boc xep|kho|nau an|cat toc|goi dau|chay ban)(?![a-z0-9])/;
/** Tên nghề quen có trong câu, giữ nguyên dấu; "đầu bếp", "bán hàng" có chữ quen nên phải nhận cả cụm. */
function tradeIn(typed) {
  const said = typed.map(fold).join(' ').replace(/^.*?\b(?:viec|tuyen|xin lam|muon lam|di lam|can nguoi|tim nguoi)\b/, (x) => x.replace(/[a-z0-9]/g, '_'));
  const hit = said.match(TRADE);
  if (!hit) return '';
  const start = said.slice(0, hit.index).split(' ').length - 1;
  return typed.slice(start, start + hit[0].split(' ').length).join(' ');
}
/** "tìm việc phụ bếp", "có ai tuyển lái xe không": hỏi đúng một nghề quen, không kèm chuyện gì khác. */
export function tradeAsked(text, spot = null) {
  const said = plain(text);
  if (!/\b(viec|tuyen|xin lam|can nguoi|muon lam|di lam)\b/.test(said) || /\b(tuyen dung|cho thue|dang tin|cach|lam sao)\b/.test(said)) return '';
  const trade = tradeIn(text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean));
  return trade && strangeWords(text, new Set([...VOCAB.job, ...fold(trade).split(' '), 'can', 'nguoi']), spot).length === 0 ? trade : '';
}

/** Tên nghề người ta nói tới, còn dấu để đọc lại: "có việc phục vụ nhà hàng không" → "phục vụ nhà hàng". Hỏi việc chung chung thì ''. */
export function jobWanted(text) {
  const all = text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const trade = tradeIn(all);
  const start = all.findIndex((w) => !FILL.has(fold(w)) && !VOCAB.job.has(fold(w)));
  if (start < 0) return trade;
  const rest = all.slice(start, start + 6);
  const end = rest.findIndex((w) => /^(không|khong|ko|k|nào|nao|ở|o|gần|gan|lương|luong|nha|nhé|nhe|vậy|vay|với|voi|cho|gì|gi|đi|di)$/.test(w.normalize('NFC'))); // so cả dấu: "nha" chứ không phải "nhà"
  const wanted = (end < 0 ? rest : rest.slice(0, end)).join(' ');
  return fold(wanted).includes(fold(trade)) ? wanted : trade;
}

/* ----- thời tiết đúng ngày, giờ xe, giờ Việt Nam, sự kiện, tin mới ----- */
const stormSaid = (said) => /\bgio giat\b|\bgio cap (may|\d+)\b/.test(said) || /\b(bao so (may|bao nhieu|\d+)|(co|con|sap|het) bao)\b(?! (nhieu|lau|gio|gom))/.test(said) && !/\b(du|thong) bao\b/.test(said);
/** 'now' | 'tomorrow' | 'weekend' | 'days' | 'storm'. */
export function weatherWhen(text) {
  const said = plain(text);
  if (stormSaid(said)) return 'storm';
  if (/\bcuoi tuan\b/.test(said)) return 'weekend';
  if (/\b(may|vai|nhung|\d) (ngay|hom) (toi|nua|sau|sap toi)\b|\btuan (nay|sau|toi)\b/.test(said)) return 'days';
  return /(?<!\p{L})mai(?!\p{L})/iu.test(text) ? 'tomorrow' : 'now';
}
/** "tuyến 26a mấy giờ hết xe": hỏi giờ chạy, không hỏi lộ trình. */
export const busHoursAsked = (text) => Boolean(busAsked(text)) && /\b(may gio|gio (chay|nao)|(chuyen|xe) (cuoi|dau|som nhat|tre nhat)|het (xe|chuyen))\b/.test(plain(text));
const only = (text, list, spot) => strangeWords(text, list, spot).length === 0;
const VN_TIME = words('viet nam bay gio');
export const timeInVietnam = (text) => /\bviet nam\b/.test(plain(text)) && /\bmay gio\b/.test(plain(text)) && only(text, VN_TIME);
const EVENT_WORDS = words('su kien le hoi sap cuoi tuan thang macau macao cao vui hay choi hom moi sang nao');
/** "sự kiện sắp tới", "hôm nay macau có gì vui". Hỏi một sự kiện cụ thể ("pháo hoa mấy giờ") thì để AI. */
export const eventsAsked = (text) => /\b(su kien|le hoi)\b|\b(macau|macao|ma cao)\b.*\bco gi (vui|hay|choi)\b|\bco gi (vui|hay|choi)\b.*\b(macau|macao|ma cao)\b/.test(plain(text)) && only(text, EVENT_WORDS);
const NEWS_WORDS = words('tin tuc moi bao meo doc hay nong macau macao cao ngay');
export const newsAsked = (text) => /\b(tin (gi )?moi|tin tuc|bao meo|co tin gi)\b/.test(plain(text)) && only(text, NEWS_WORDS);

const DAY_OFF = { nay: 0, mai: 1, mot: 2, 'ngay kia': 2, qua: -1, 'hom kia': -2 };
const DAY_WORDS = words('hom bua ngay nay mai mot kia qua la thu may mung mong bao nhieu am duong lich tay theo tinh');
/** "mai mùng mấy", "hôm qua là thứ mấy", "bữa nay ngày mấy âm" → cách hôm nay mấy ngày; không phải thì null. */
export function relativeDay(text) {
  const said = plain(text);
  const day = said.match(/^(?:sen oi )?(?:(ngay kia|hom kia)|(?:(?:hom|bua|ngay) )?(nay|mai|mot|qua))\b/);
  if (!day || !/\b(thu may|ngay may|m[uo]ng may|ngay bao nhieu|may am|am lich)\b/.test(said) || strangeWords(text, DAY_WORDS).length || /(?<!\p{L})(một|quà|quá)(?!\p{L})/iu.test(text.normalize('NFC'))) return null;
  return DAY_OFF[day[1] ?? day[2]];
}
const OPEN_WORDS = words('quan tiem an cho nao con mo cua gio nay bay luc khuya dem toi 24 24h suot ma');
/** "giờ này còn quán nào mở không" → 'now'; "quán nào mở khuya" → 'late'. */
export function openAsked(text) {
  const said = plain(text);
  if (!/\b(quan|tiem)\b/.test(said) || !/\bmo\b/.test(said) || strangeWords(text, OPEN_WORDS).length) return null;
  return /\b(khuya|dem|24|24h)\b/.test(said) ? 'late' : /\b(gio nay|bay gio|luc nay|con)\b/.test(said) ? 'now' : null;
}
const RATE_WORDS = words('ty ti gia tien viet mop pataca macau macao cao do te hom bua nay hnay hien tai doi sao the nao');
/** "tỷ giá hôm nay", "tỉ giá tiền Việt": muốn biết con số, không phải hỏi chỗ bấm. */
export const ratesAsked = (text) => { const said = plain(text); return /\bt[yi] gia\b/.test(said) && !/\b(o dau|cho nao|xem|cach|la gi|khong)\b/.test(said) && only(text, RATE_WORDS); };

/* ----- hỏi một loại nơi chốn ----- */
// [mã, chữ nhận ra]. Loại nào gồm những nơi gì: KINDS trong services/sen-du-lieu.js.
const PLACE = [
  ['sunset', /\b(ngam |xem |coi )?(hoang hon|mat troi (lan|moc)|binh minh)\b/],
  ['museum', /\b(troi )?mua\b.*\bdi dau (choi)?|\bdi dau (choi )?(o )?trong nha\b/],
  ['grocer', GROCERY],
  ['viet', /\b(quan (an )?viet( nam)?|(mon|do an|com) viet( nam)?|(quan )?pho( bo| ga)?|(quan )?bun( bo( hue)?| cha| rieu| dau)?|banh (mi|cuon|xeo)|com tam|hu tieu|mien ga|goi cuon)\b/],
  ['cafe', /\b(tra sua|ca phe|cafe|coffee)\b/],
  ['temple', /\b(chua|mieu)\b/], ['church', /\bnha tho\b/], ['museum', /\bbao tang\b/], ['library', /\bthu vien\b/],
  ['market', /\b(sieu thi|cho)\b/], ['hospital', /\b(benh vien|phong kham|tram y te)\b/], ['mall', /\btrung tam thuong mai\b/], ['park', /\bcong vien\b|\b(tap the duc|chay bo)( ngoai troi)?\b/],
  ['cinema', /\b(rap( chieu)? phim|xem phim)\b/], ['view', /\b(chup (hinh|anh)|song ao|ngam canh|check in)\b/],
  ['family', /\b(dan|cho|dua) (con|be|tre|may be|con nit)( nho| em)? (di )?choi\b|\bcho choi cho (con nit|con|be|tre em|tre con|tre)\b|\b(khu|cho) vui choi( (cho )?(tre em|con nit|be))?\b/],
  ['fun', /\b(cho nao|di dau|o dau|co gi|di) (choi|vui|di choi)\b|\bdi dau (choi|cuoi tuan)\b/],
  ['hotel', /\bkhach san\b/], ['casino', /\b(casino|song (bac|bai))\b/], ['bar', /\b(quan )?(bar|pub|nhau|bia)\b/], ['lrt', /\b(ga )?(tau (dien|nhe)( lrt)?|lrt)\b/],
  ['beauty', /\b(cat toc|hot toc|lam toc|goi dau|lam nail|nail|lam mong|spa)\b/], ['sewing', /\b(sua (quan ao|do|quan|ao|vay)|may va|tho may)\b/],
  ['repair', /\b(sua (dien thoai|may lanh|may giat|xe( may| dap| dien| hoi)?|dien nuoc|nha|dien|may tinh)|tho (dien|nuoc))\b/],
  ['ship', /\bgui (hang|do)( ve)?( viet nam| nha)?\b/], ['sim', /\bsim( dien thoai)?\b/], ['remit', /\b(gui|chuyen) tien( ve)?( viet nam| nha)?\b/],
];
const WHERE = /\b(o dau|dia chi|cho nao|dau|nao|gan day|gan nhat|gan (minh|toi)|quanh day|tim|kiem)\b/;
// "ở macao có rạp chiếu phim không".
const IS_THERE = /^(?:sen oi )?(?:o )?(?:macau|macao|ma cao|ben nay) co .+ (?:khong|ko|hong)\b/;
const PLACE_WORDS = words('dia chi khong ton tien mien phi ma troi mua dan con be trong thu bay chu nhat bua nhe nhang yen tinh viet vui cuoi tuan hom macau macao taipa cotai coloane dao ngon re dep hay tot quan tiem mua an uong nam nu tieng noi nhat choi cho nguoi');
// "tiệm cắt tóc nam", "chỗ chụp hình đẹp": nói gọn mỗi tên loại chỗ cũng là hỏi ở đâu.
const NAMED = /^(?:sen ơi,? )?(?:chỗ|nơi|tiệm|quán|rạp)(?! (?:làm|này|đó|đây|em|mình|tui|tôi|nào))(?!\p{L})(?!.* ở$)/u;
/** "bún bò huế ở đâu" → { id: 'viet' }. Kể chuyện, hỏi cách làm, hỏi giờ mở cửa thì null. */
export function wantedPlace(text, spot = null) {
  const said = plain(text);
  if (/\b(co gi (de )?an|an gi|mon gi an)\b/.test(said)) return null; // hỏi món ăn, đừng bắt chữ "miếu" trong tên chỗ
  const typed = text.toLowerCase().normalize('NFC');
  // "ở đâu bán bún" là tìm chỗ mua; "mình bán bún ở Taipa" thì không.
  const shop = /\b(cho nao|noi nao|dau|tiem nao|quan nao|cho|noi|tiem|quan)( co)? ban\b|\bban (o dau|cho nao)\b|^(cho|noi|tiem|quan) ban\b/.test(said);
  if (!(WHERE.test(said) || NAMED.test(typed) || ((spot || filtersOf(text).area) && /\b(o|gan)\b/.test(said)) || IS_THERE.test(said)) || (shop ? /(?<!\p{L})đăng(?!\p{L})/u : /(?<!\p{L})(bán|đăng|sang lại)(?!\p{L})/u).test(typed)) return null;
  // Bỏ tên khu ra rồi mới tìm loại nơi: "rạp phim gần Khu Công Viên Núi" không phải tìm công viên.
  const rest = spot?.sure ? plain(text.split(/[^\p{L}\p{N}]+/u).filter(Boolean).filter((_, i) => i < spot.from || i >= spot.to).join(' ')) : said;
  const seek = PLACE.some(([, re]) => re.test(rest)) ? rest : said;
  const marks = seek === said ? typed : typed.split(/[^\p{L}\p{N}]+/u).filter(Boolean).filter((_, i) => i < spot.from || i >= spot.to).join(' ');
  for (const [id, re] of PLACE) {
    const hit = seek.match(re);
    if (!hit) continue;
    // Bỏ dấu thì trùng nhau: "chưa" với "chùa", "phố" với "phở", "cho" với "chợ".
    if (id === 'temple' && !/chùa|miếu/.test(marks) && (/chưa/.test(marks) || !/\b(chua (nao|gan|o)|(di|ngoi|den|co) chua)\b(?!$)/.test(said))) continue;
    if (id === 'bar' && fold(marks) !== marks && !/nhậu|bia|bar|pub/.test(marks)) continue; // "cãi nhau"
    if (id === 'bar' && /\bnguoi viet\b/.test(said)) return { id: 'viet' }; // quán nhậu của bà con là quán Việt, không phải quầy rượu khách sạn
    if (id === 'viet' && /phố/.test(marks) && !/phở/.test(marks)) continue;
    if (id === 'market' && !/chợ|siêu thị/.test(marks) && !/\bsieu thi\b/.test(said)) continue;
    return only(text, new Set([...PLACE_WORDS, ...hit[0].split(' ')]), spot) ? { id } : null;
  }
  return null;
}

/* ----- đi từ đâu tới đâu bằng xe gì ----- */
const RIDE = '(?:(?:di )?(?:bang )?(?:xe (?:buyt |bus )?|bus |tuyen )(?:gi|nao|so may)|bang gi|di (?:sao|the nao|kieu gi|lam sao))';
const LEAD = '(?:sen oi )?(?:cho (?:minh|toi|em) hoi )?(?:(?:muon|can) )?';
const END = '(?: (?:vay|a|nhi|the|sen|ha|duoc|nhanh nhat|re nhat))*';
const TRIP = [
  new RegExp(`^${LEAD}(?:di )?tu (?<from>.+?) (?:toi|den|ra|qua|sang|di|ve|vao|len|xuong) (?<to>.+?) (?:thi )?co (?:may|nhung|bao nhieu) (?:cach|duong|tuyen)(?: di| nao)?${END}$`), // "từ sân bay về hựu hán có mấy cách"
  new RegExp(`^${LEAD}(?:o |tai |gan )?(?:tram|ben)(?: xe)?(?: buyt| bus)? (?<to>.+?) (?:co|la) (?:nhung |may )?(?:xe buyt|xe bus|bus|xe|tuyen)(?: (?:gi|nao|so may))?(?: (?:chay|di|dung|ghe|qua))*${END}$`), // "trạm ponte 16 có xe gì"
  new RegExp(`^${LEAD}(?:di )?tu (?<from>.+?) (?:toi|den|ra|qua|sang|di|ve|vao|len|xuong) (?<to>.+?) (?:thi )?${RIDE}${END}$`),
  new RegExp(`^${LEAD}(?:xe buyt|xe bus|bus|xe|tuyen) (?:nao|so may|gi) (?:chay |di )?tu (?<from>.+?) (?:toi|den|ra|qua|sang|di|ve|vao|len|xuong) (?<to>.+?)${END}$`),
  new RegExp(`^${LEAD}(?:(?:di|ra|toi|den|qua|ve|vao) )*(?<to>.+?) (?:thi )?${RIDE}${END}$`),
  new RegExp(`^${LEAD}(?:di|chay) tu (?<from>.+?) (?:toi|den|ra|qua|sang|ve|vao|len|xuong) (?<to>.+?)${END}$`), // "đi từ hắc sao bản tới bệnh viện công" 
  new RegExp(`^${LEAD}(?:xe buyt|xe bus|bus|xe) (?:(?:nao|gi|so may) )?(?:chay |di )?(?:toi|den|ra|ve) (?<to>.+?)${END}$`),
  new RegExp(`^${LEAD}(?:di |bang )+(?:xe buyt|xe bus|bus|xe|tuyen) (?:nao|gi|so may) (?:de )?(?:di )?(?:toi|den|ra|ve|qua|sang) (?<to>.+?)${END}$`), // "đi xe gì tới chợ đỏ"
  new RegExp(`^${LEAD}(?:(?:di )?(?:tu |o )?(?<from>.+?) )?(?:con|co) (?:xe buyt|xe bus|bus|xe|chuyen)(?: nao)? (?:ve|ra|toi|den|qua|di) (?<to>.+?)(?: (?:gio nay|khuya|toi nay|luc nay|nua|dem))* khong${END}$`), // "còn xe về cửa khẩu giờ này không"
  new RegExp(`^${LEAD}(?:di |tu |o )+(?<from>.+?) (?:ve|ra|toi|den|qua) (?<to>.+?) (?:(?:gio nay|khuya|toi|dem) )*(?:con|co) (?:xe|bus|chuyen)(?: buyt| bus)?(?: nao)?(?: khong)?${END}$`),
  new RegExp(`^${LEAD}(?:xe buyt|xe bus|bus|xe|tuyen) (?:nao|gi|so may) (?:chay|di) (?<to>.+?)${END}$`), // "xe nào đi venetian"
  new RegExp(`^${LEAD}(?:xe buyt|xe bus|bus|xe|tuyen) (?:nao|gi|so may) (?:dung|ghe|qua)(?: o| tai| ngang)? (?!cau )(?<to>.+?)${END}$`),
];
/** "đi từ cam lùng tới venetian bằng xe gì" → { from: 'cam lùng', to: 'venetian' }; không nói nơi đi thì from rỗng. */
// "Mong-Há": chữ "há" cuối tên không phải "hả".
const JOINS = { ha: ['hả', 'ha'], den: ['đến'], di: ['đi'], qua: ['qua'], ve: ['về'], vao: ['vào'], len: ['lên'], ra: ['ra'], sang: ['sang'], tu: ['từ'] };
/** "xe 3 với 3x khác gì nhau" → ['3', '3x']; hỏi một tuyến thì null. */
export function twoBuses(text) {
  const m = plain(text).match(new RegExp(`\\b(?:xe|tuyen|bus)(?: buyt| so| tuyen)* (${ROUTE}) (?:voi|va|hay|hoac)(?: xe| tuyen| so)* (${ROUTE})\\b.*\\b(khac|giong|cai nao|xe nao)\\b`));
  return m && m[1] !== m[2] ? [m[1], m[2]] : null;
}
/** "xe 26a có qua chợ đỏ không" → { number: '26a', to: 'chợ đỏ' }. */
export function passAsked(text) {
  const number = busAsked(text);
  const typed = text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const m = number && new RegExp(`\\b${number} (?:co )?(?:chay |di |dung |ghe )?(?:di|qua|toi|den|ra|ve|vo|vao|ngang|ghe|dung)(?: (?:ngang|qua|toi|den|gan|o|tai))* (?<to>.+?) (?:khong|ko|hong|hem|chua)${END}$`, 'd').exec(typed.map(fold).join(' '));
  if (!m) return null;
  const start = m.input.slice(0, m.indices.groups.to[0]).split(' ').length - 1;
  return { number, to: typed.slice(start, start + m.groups.to.split(' ').length).join(' ') };
}
/** "xe nào chạy cả đêm", "có xe buýt đêm không". "Ca đêm" là chuyện đi làm; nói từ đâu tới đâu thì để tripAsked. */
export function nightBusAsked(text) {
  const said = plain(text);
  if (said.split(' ').length > 10 || /(?<!\p{L})ca đêm/iu.test(text.normalize('NFC')) || /\b(lam|tan|tang) ca\b|\b(tu|ra|ve|toi|den|di|dap)\b/.test(said)) return false;
  return /\b(xe buyt|xe bus|bus|tuyen|xe (nao|gi|dem|chay))\b/.test(said) && /\b24 ?(?:gio|h|tieng|24)\b|\b(ca|suot|qua|nua) dem\b|\b(xe|bus|buyt|chay|tuyen) (ban )?(dem|khuya)\b/.test(said);
}
/** "đi Wynn Palace mà không phải qua Quan Áp": dữ liệu trạm không tránh được nơi nào, để Sen nghĩ. */
export const AVOIDS = /\b(?:ma|nhung) (?:khong|dung|khoi) (?:(?:phai|can|di|muon|bi) )*(?:qua|ngang|ghe) (?!(?:tram|dau|cho nao|duoc)\b)[§\w]/;
export function tripAsked(text) {
  if (AVOIDS.test(fold(text).replace(/[^a-z0-9]+/g, ' '))) return null;
  const typed = text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  // "Ba Ngọn Đèn" không phải "đến", "di tích" không phải "đi": có dấu mà khác thì không phải chữ nối.
  const marked = typed.some((w) => fold(w) !== w);
  const said = typed.map((w) => (JOINS[fold(w)] && (marked || w !== fold(w)) && !JOINS[fold(w)].includes(w) ? `${fold(w)}x` : fold(w))).join(' ').replace(/\bngon den\b/g, 'ngon denx');
  for (const re of TRIP) {
    const m = new RegExp(re.source, 'd').exec(said);
    if (!m) continue;
    const back = (name) => { const at = m.indices.groups[name]; if (!at) return ''; const start = said.slice(0, at[0]).split(' ').length - 1; return typed.slice(start, start + said.slice(...at).split(' ').length).join(' '); };
    const [from, to] = [back('from'), back('to')];
    if ([from, to].some((x) => x.split(' ').length > 9) || /^(viet nam|que|som|hom|sang|trua|chieu|toi|khuya)\b/.test(fold(from))) return null;
    // "xe nào đi làm", "đi từ sáng tới tối" không phải hỏi đường; "chợ đỏ" bỏ dấu thì trùng với "chỗ đó".
    if (to !== 'chợ đỏ' && (/^(do|day|dau|cho do|hoc|ve|xe|sang|trua|chieu|toi|khuya|dem|gio|het)$/.test(fold(to)) || /^(lam(?! mau)|choi|duoc|nhanh|re|gan|som|ngang|vong(?! xoay))\b/.test(fold(to)))) return null;
    return { from, to };
  }
  return null;
}

/* ----- để AI đọc dữ liệu rồi mới trả lời ----- */
const POSTS = /\b(ba con|moi nguoi|cong dong|dan minh)\b.*\b(noi|ban|hoi|khen|che|chia se|nghi|biet|gop y|ke|viet|dang)\b|\b(co )?ai (da )?(tung|biet|co kinh nghiem|xai thu|dung thu|di thu)\b|\bkinh nghiem (cua (ba con|moi nguoi)|di|gui|thue|xin|mua|doi|lam (giay|the|visa|ho so))\b|\breview\b|\bbai (viet )?(nao )?(o |trong |ben )?cong dong\b/;
const POSTS_WORDS = words('ba con moi nguoi cong dong dan minh noi ban hoi khen che chia se nghi biet gop y ke viet dang ai da tung kinh nghiem xai thu dung di review bai trong ben ve chua noi rang la nhu nao cua tren app khong macao macau');
/** Hỏi bà con ở mục Cộng đồng nói gì về một chuyện → các chữ để tìm, giữ dấu; không phải thì null. */
export function postsAsked(text) {
  if (!POSTS.test(plain(text))) return null;
  // "đổi chủ", "bán hàng" bỏ dấu thành "chu", "ban": có dấu thì vẫn là chữ cần tìm.
  const found = text.toLowerCase().normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter((w) => w && (/^(chủ|bán)$/.test(w) || strangeWords(w, POSTS_WORDS).length)).slice(0, 5);
  return found.length ? found : null;
}
const NEWS_ABOUT = /\b(tin|tin tuc|bai bao|bao|bao meo|thoi su)( moi| gi| nao| nong| co| viet| noi| dua| dang)* (ve|vu) (.+)$|\b(co|nghe) (tin|noi) (gi )?(ve|vu) (.+)$/;
// Chữ đệm viết có dấu: "bão" bỏ dấu thành "bao" trùng với "báo", nên chữ có dấu thì so có dấu.
const NEWS_STOP = new Set('tin tức bài báo mèo thời sự mới gì nào nóng có viết nói đưa đăng về vụ nghe không ko hông hả vậy à nha sen ơi cho mình tôi biết xem đọc macao macau ở tại gần đây hôm nay chưa là thì mà đâu sao này đó ấy của rồi'.split(' '));
const NEWS_STOP_PLAIN = new Set([...NEWS_STOP].map(fold));
/** Hỏi tin tức về một chuyện ("có tin gì về bão không", "báo mèo viết gì về lương tối thiểu") → các chữ để tìm, giữ dấu; không phải thì null. */
export function newsAbout(text) {
  if (!NEWS_ABOUT.test(plain(text)) || /\b(dang|sua|xoa|gui|nhan) tin\b/.test(plain(text))) return null; // "đăng tin về…" là chuyện tin rao của họ
  const found = text.toLowerCase().normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter((w) => w && !(fold(w) === w ? NEWS_STOP_PLAIN : NEWS_STOP).has(w)).slice(0, 5);
  return found.length ? found : null;
}
/** Câu nối về danh sách vừa hiện: "cái nào có bếp", "so cái 1 với cái 2", "phòng nào gần hơn". */
export const aboutList = (text) => {
  const said = plain(text);
  return said.split(' ').length <= 20 && /\b(cai|phong|viec|tin|cho|quan|mon|noi|tiem|bai|thang) (nao|do|nay|kia|dau|thu|so|\d)\b|\b(so sanh|trong (may|\d|hai|ba) (cai|phong|viec|tin|cho|quan)|may (cai|phong|viec|tin|cho|quan) (do|nay|kia|tren))\b|\b(re|gan|tot|ngon|rong|on|sach|cao|hop) (hon|nhat)\b/.test(said);
};
