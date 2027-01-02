// Bot dự phòng khi chưa có AI: đoán từ từ khóa trong phần chữ. Miễn phí, chỉ gợi ý, không đọc được chữ trong ảnh.
// Trả về cùng dạng với draftQuick để form duyệt dùng chung.
import { getCategory, wantedOf, isAsked } from '../data/categories.js';
import { direction } from './chieu.js';
import { assessListingRisk } from '../core/rui-ro.js';

const CRYPTO_NOTE = 'Có dấu hiệu rủ rê đầu tư tiền mã hóa hoặc kiếm tiền online: kiểm tra kỹ.';

/** Khớp nguyên từ, kể cả từ có dấu (\b của JavaScript không hiểu tiếng Việt). */
const words = (list) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${list})(?![\\p{L}\\p{N}])`, 'giu');

// Thứ tự quan trọng khi bằng điểm: mục hẹp đứng trước mục rộng.
const CATEGORY = [
  ['viec-lam', 'cần (?:một |\\d+ )?(?:bạn|người) (?:nam|nữ|biết|đi|phụ|làm)|\\d+ ?mop ?/ ?(?:h|giờ)|tuyển|tìm việc|xin việc|việc làm|lương|phụ bếp|giúp việc|làm ca|part ?time'],
  ['tim-tro', 'phòng|giường|ở ghép|share nhà|cho thuê nhà|căn hộ|tìm trọ|phòng trọ'],
  ['am-thuc', 'gà|vịt|bánh chưng|bún|phở|mỳ|mì|cơm|xôi|chè|bánh|nem|giò|chả|chân gà|đồ ăn|món|lẩu|nộm|gỏi|trà sữa|suất'],
  ['ve-may-bay', 'vé máy bay|vé bay|chuyến bay'],
  ['gui-do', 'gửi đồ|gửi hàng|ship (?:về )?(?:vn|việt nam)|cân ký'],
  ['gui-tien', 'gửi tiền|chuyển tiền|đổi tiền'],
  ['sua-chuyen-nha', 'chuyển nhà|sửa điện|sửa nước|sửa máy lạnh|sửa nhà'],
  ['giay-to-dich-vu', 'visa|hộ chiếu|giấy tờ|dịch thuật|công chứng|làm thẻ'],
  ['lam-dep', 'nail|làm móng|nối mi|gội đầu|cắt tóc|uốn|nhuộm|spa|phun xăm'],
  ['cong-nghe', 'iphone|ipad|laptop|máy tính|điện thoại cũ|samsung|oppo|xiaomi|tai nghe|tivi'],
  ['thuoc-my-pham', 'son|kem dưỡng|kem chống nắng|nước hoa|mỹ phẩm|serum|sữa rửa mặt|thuốc|chanel|dior'],
  ['suc-khoe', 'massage|xoa bóp|khám bệnh|phòng khám|châm cứu'],
  ['thanh-ly', 'thanh lý|pass lại|nhượng lại|đồ cũ|vali|nồi|tủ|bàn|ghế|quạt|xe đẩy|máy giặt|tủ lạnh'],
];
const AREA = [['taipa', 'taipa|氹仔'], ['cotai', 'cotai|路氹'], ['coloane', 'coloane|路環'], ['peninsula', 'bán đảo|chợ đỏ|3 đèn|ba đèn|san ma lo|areia preta|hắc sa hoàn']];

const SELL = words('ship+|có bánh|muốn mua|bán|cho thuê|thanh lý|pass|nhượng|tuyển|nhận|còn|giá|inbox|ib|alo|alô|ship|đặt|order|combo|cho tặng|tặng|cần mua|tìm phòng|tìm việc');
const ASK = /\?|(?<![\p{L}])(?:cho (?:e|em|mình) hỏi|cho hỏi|ai biết|hỏi mọi người|mn ơi cho|có sao không|được không|không (?:ạ|mn|mọi người))(?![\p{L}])/iu;
const PHONE = /(?<![\d])(?:\+?(?:853|852|84)[ .-]?)?(?:\d[ .-]?){7,10}\d(?![\d])/g;

const RISKS = [
  [true, /đổi tiền|chuyển tiền (?:chui|tay|không phí)|cá độ|lô đề|casino online|ma túy|súng|phá thai|bán (?:quota|chỉ tiêu|thẻ xanh|hộ chiếu)/iu, 'Có dấu hiệu hàng hoặc dịch vụ bị cấm.'],
  [true, /(?:thu|giữ) (?:hộ chiếu|passport)|(?:campuchia|myanmar|miến điện|tam giác vàng).*lương|lương.*(?:campuchia|myanmar|miến điện|tam giác vàng)/iu, 'Dấu hiệu lừa việc làm hoặc buôn người (giữ hộ chiếu, mời sang nước khác).'],
  [true, /(?:đóng|nộp|thu|mất) phí.{0,30}(?:việc|hồ sơ|phỏng vấn)|(?:việc|tuyển).{0,60}phí (?:giới thiệu|hồ sơ|giữ chỗ)/iu, 'Đòi trả tiền để được đi làm: người tuyển thật không thu phí.'],
  [false, /https?:\/\/(?!(?:www\.|m\.|web\.)?(?:facebook\.com|fb\.com|fb\.watch|fb\.me|maps\.app\.goo\.gl)\/)\S+|bit\.ly|tinyurl|t\.me\//iu, 'Có đường link lạ: đừng bấm trước khi kiểm tra.'],
  [false, /ch[a@]n[._ ]+el|chaneo|l[._]v(?![\p{L}])|g[._]u[._]c|d[._]ior|rep ?1:1|fake|hàng f1/iu, 'Tên thương hiệu viết lách hoặc nói hàng nhái: kiểm tra thật giả.'],
  [false, /đặt cọc|cọc trước|chuyển khoản trước/iu, 'Đòi đặt cọc trước: coi chừng lừa đảo.'],
  [false, /việc nhẹ|lương cao|không cần kinh nghiệm.*lương/iu, 'Lời mời lương cao bất thường: coi chừng lừa đảo.'],
  [false, /mẫu thử|hàng mẫu|sample|minisize/iu, 'Có vẻ là hàng mẫu, hàng dùng thử.'],
];

const UNIT = 'mop|móp|mốp|patacas?|hkd|hk\\$|tệ|cny|usd|vnd|vnđ|đồng';
/* Giá ghi tắt: "3k5" là 3.5k, "1 triệu 200" và "3tr5" là 1.2 và 3.5 triệu, "rưỡi" là thêm một nửa. Viết lại về một dạng rồi mới đọc.
   Không chắc nghĩa thì thay cả con số bằng "?": để trống còn hơn đoán sai. */
const SHORT = new RegExp(`(?<![\\d.,])((\\d+(?:[.,]\\d+)?)[ \\t]*(k|tr|triệu|nghìn|ngàn)(?=(?:${UNIT})|(?!\\p{L})))(?:[ \\t]*(rưỡi)(?!\\p{L})|(\\d{1,3})(?![.,]?\\d)|[ \\t]+(\\d{1,3})(?![.,]?\\d)([ \\t]*(?:nghìn|ngàn|k)(?!\\p{L}))?)?`, 'giu');
const COUNTED = /^[ \t]*(?:tháng|thang|cái|cai|chiếc|người|nguoi|phòng|phong|giường|giuong|giờ|gio|h|ngày|ngay|suất|suat|đôi|bộ|con|chục|hộp|kg|cân|phút|m2|m|mét|km|tầng|năm|tuần|lần|căn|chỗ|phần)(?!\p{L})/iu; // số đứng trước các chữ này là số lượng
const ENDS = new RegExp(`^[ \\t]*(?:$|[.,;:!?()\\n/+$-]|(?:${UNIT}|một|mot|mỗi|moi)(?!\\p{L}))`, 'iu');
const SLANG = /(?<![\d.,])\d[\d.,]*[ \t]*(?:rưỡi|trăm|vạn|tỷ|tỉ|xị|củ)(?!\p{L})/giu;
const shorthand = (text) => String(text).replace(SHORT, (all, head, n, scale, half, stuck, spaced, thousand, at, whole) => {
  const s = scale.toLowerCase();
  const word = s.startsWith('tr') ? ' triệu' : 'k';
  const plain = `${n}${word}${all.slice(head.length)}`;
  const join = (part) => (/[.,]/.test(n) ? '?' : `${n}.${part}${word}`);
  // "500 nghìn" không ghi loại tiền: nhiều khả năng là tiền Việt, không tự coi là pataca.
  if (s.startsWith('ng') && Number(n) >= 100 && !new RegExp(`^\\s*(?:${UNIT})`, 'iu').test(whole.slice(at + all.length))) return '?';
  if (half) return join('5');
  if (stuck) return join(stuck);
  if (!spaced || s === 'k') return plain;
  const rest = whole.slice(at + all.length);
  if (thousand) return word === 'k' ? '?' : join(spaced.padStart(3, '0'));
  if (COUNTED.test(rest)) return plain;
  return spaced.length === 3 || (spaced.length === 1 && ENDS.test(rest)) ? join(spaced) : '?';
}).replace(SLANG, '?');

/** Giá và loại tiền, chỉ khi bài ghi rõ. "1.500 mop", "$200", "giá 3k", "5 triệu vnd", "1 triệu 200". */
export function readPriceFrom(text) {
  const clean = shorthand(text);
  const millions = [...clean.matchAll(/(?<![\d.,])(\d[\d.,]*)\s*(triệu)(?!\p{L})/giu)];
  const m = new RegExp(`(?:giá\\s*:?\\s*|\\$\\s*)(\\d[\\d.,]*)\\s*(k|tr|triệu)?\\s*(${UNIT})?`, 'iu').exec(clean)
    ?? new RegExp(`(?<![\\d.,])(\\d[\\d.,]*)\\s*(k|tr|triệu)?\\s*(${UNIT}|\\$)`, 'iu').exec(clean)
    ?? (new Set(millions.map((x) => x[1])).size === 1 ? millions[0] : null); // "triệu" tự nó đã là tiền; nhiều mức thì không chọn
  if (!m) return { price: '', currency: 'MOP' };
  const [, raw, scale = '', u = ''] = m;
  const n = scale
    ? Math.round(Number(raw.replace(',', '.')) * (scale.toLowerCase() === 'k' ? 1000 : 1e6))
    : Number(raw.replace(/[.,](?=\d{3}(?!\d))/g, '').replace(',', '.'));
  const k = u.toLowerCase();
  const currency = /hk/.test(k) ? 'HKD' : /tệ|cny/.test(k) ? 'CNY' : k === 'usd' ? 'USD' : /vn|đồng/.test(k) || /tr/i.test(scale) ? 'VND' : 'MOP';
  return { price: Number.isFinite(n) && n > 0 ? String(n) : '', currency };
}

/** Số mức giá khác nhau được ghi trong bài: nhiều món thì không tự chọn một giá. */
const priceCount = (text) => new Set((text.match(/(?<![\d.,])\d[\d.,]*\s*(?:k\s*)?(?:mop|móp|mốp|hkd|vnd|tệ|\$)/giu) ?? []).map((m) => m.replace(/\D/g, ''))).size;

const DAY = 86400000;
const macaoDay = (ms) => new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Macau', day: '2-digit', month: '2-digit' }).format(ms);
/** Cảnh báo theo ngày giờ: tin chỉ đúng trong ngày, hoặc nhắc một ngày đã qua. sentAt là lúc người ta gửi tin. */
function timeWarnings(text, sentAt, now) {
  const sent = Date.parse(sentAt);
  if (!sent) return [];
  const out = [];
  const soon = /(?:sáng|trưa|chiều|tối|đêm|ngày) mai|hôm nay|(?:sáng|trưa|chiều|tối) nay|(?<![\p{L}])mai (?:có|tiếp|cần)/iu.exec(text)?.[0];
  if (soon) {
    out.push(`Tin theo ngày ("${soon.toLowerCase()}", gửi ngày ${macaoDay(sent)}): nên đăng ngay.`);
    if (now - sent > DAY) out.push('Tin theo ngày đã gửi hơn 1 ngày: có thể đã hết hạn.');
  }
  const date = /(?:ngày|mùng)\s+(\d{1,2})\s*(?:tháng|\/)\s*(\d{1,2})/iu.exec(text);
  if (date) {
    const [day, month] = [Number(date[1]), Number(date[2])];
    const since = (year) => (sent - Date.UTC(year, month - 1, day)) / DAY;
    const year = new Date(sent).getUTCFullYear();
    const past = since(year) < 0 ? since(year - 1) : since(year); // bài không ghi năm: đầu tháng 1 nhắc "28/12" là của năm ngoái
    if (month >= 1 && month <= 12 && past > 1 && past < 60) out.push(`Bài nhắc ngày ${day}/${month} đã qua: kiểm tra còn hiệu lực không.`);
  }
  return out;
}

export function guessQuick(body, { sentAt, now = Date.now() } = {}) {
  const text = String(body ?? '').normalize('NFC').trim();
  // Câu người gửi trả lời bot nằm cuối bài kèm nhãn: chỉ bỏ nhãn, không để nhãn lên tin đăng.
  const clean = text.replace(PHONE, '').replace(/^Người gửi trả lời: */gmu, '').replace(/[ \t]{2,}/g, ' ').trim();
  const risks = RISKS.filter(([, re]) => re.test(text));
  const scored = CATEGORY.map(([slug, list]) => [slug, (clean.match(words(list)) ?? []).length]).sort((a, b) => b[1] - a[1]);
  const selling = (clean.match(SELL) ?? []).length > 0;
  // Khoe, cảm ơn, tâm sự: không phải tin rao dù có chữ "lương".
  const sharing = /chân thành cảm ơn|(?:lãnh|nhận)(?: được)? lương/iu.test(clean) && !readPriceFrom(clean).price;
  const buying = /(?:muốn|cần) mua(?![\p{L}])/iu.test(clean) && direction(clean, 'thanh-ly') !== 'co'; // "ai cần mua alo em" là người bán
  const question = sharing || ASK.test(clean) && !(words('giá|bán|cho thuê|tuyển|thanh lý|inbox|ib|alo|alô|combo|order').test(clean));
  const category = question ? '' : buying ? (getCategory(scored[0][1] ? scored[0][0] : '')?.need === 'goods' ? scored[0][0] : 'rao-vat') : scored[0][1] ? scored[0][0] : '';
  const many = priceCount(shorthand(clean)) > 1;
  const { price, currency } = many ? { price: '', currency: 'MOP' } : readPriceFrom(clean);
  const area = AREA.find(([, list]) => words(list).test(clean))?.[0] ?? '';
  const title = (clean.split('\n').map((l) => l.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim()).find((l) => l.length >= 5) ?? '').slice(0, 120);

  const missing = [];
  if (!question) {
    if (!price && !many && !buying && !['viec-lam', 'gui-tien'].includes(category)) missing.push('giá');
    if (!area) missing.push('khu vực');
    if (!category || (!selling && !price && !many && category !== 'viec-lam')) missing.push('bạn muốn bán, cho, cho thuê hay đang tìm');
  }
  const risk = assessListingRisk({ title, description: clean, category, price: Number(price) || null, currency, contacts: {} });
  const warnings = [...risks.map(([, , note]) => note), ...timeWarnings(clean, sentAt, now)];
  if (risk.flags.some((f) => f.code === 'offplatform_crypto_lure')) warnings.push(CRYPTO_NOTE);
  if (!text) warnings.push('Bài chỉ có ảnh: Sen chưa đọc được chữ trong ảnh.');
  if (/(?:tìm|cần) (?:phòng|trọ|giường|việc)/iu.test(clean) && direction(clean, category) !== 'co') warnings.push('Người này đang TÌM, đừng đăng thành cho thuê hay tuyển người.');
  if (category === 'am-thuc' && words('còn').test(clean)) warnings.push('Đồ ăn còn vài suất: tin mau hết hạn.');
  if (buying) warnings.push('Người này đang muốn MUA, đừng đăng thành bán.');
  if (many) warnings.push('Bài có nhiều món, nhiều giá: xem lại giá trong mô tả hoặc tách thành nhiều tin.');
  if (missing.length) warnings.push(`Bài chưa ghi rõ: ${missing.join(', ')}.`);
  const side = direction(clean, category);
  if (side === 'co' && category === 'viec-lam') warnings.push('Người này đang TUYỂN người, đừng đăng thành tìm việc.');
  const verdict = risks.some(([reject]) => reject) || risk.level === 'high' ? 'reject' : question ? 'not_listing' : missing.length || risks.length || risk.level === 'caution' ? 'ask' : 'ready';
  return {
    basic: true, verdict, risk, warnings, crops: [],
    askMessage: verdict === 'ask' && missing.length ? `Chào bạn, mình đang đăng giúp tin của bạn lên Chợ Việt Macao. Bạn cho mình hỏi thêm: ${missing.join(', ')}? Cảm ơn bạn.` : '',
    values: { category, title, description: clean, price, currency, area, attributes: !question && (buying || side === 'can' && ['viec-lam', 'tim-tro'].includes(category)) ? wantedOf(category) : !question && side === 'co' && category === 'viec-lam' ? { jobKind: 'Tuyển người' } : {} },
  };
}

/* Tin đăng lại: bỏ số, dấu câu rồi so các cụm 3 từ, để đổi giá hay số điện thoại vẫn nhận ra. */
const shingles = (text) => {
  const w = String(text ?? '').normalize('NFC').toLowerCase().replace(/[^\p{L}]+/gu, ' ').trim().split(' ').filter(Boolean);
  return new Set(w.slice(0, Math.max(0, w.length - 2)).map((_, i) => w.slice(i, i + 3).join(' ')));
};
const alike = (a, b) => {
  const [x, y] = [shingles(a), shingles(b)];
  const both = [...x].filter((s) => y.has(s)).length;
  return x.size >= 3 && y.size >= 3 && both / (x.size + y.size - both) >= 0.6;
};
/** Cảnh báo tin trùng với tin khác đang chờ duyệt, so cả chữ gốc lẫn bản đã viết (tin gửi bằng ảnh chụp không có chữ gốc).
    Chỉ gợi ý: một người bán nhiều món khác nhau là bình thường. */
export function duplicateWarnings(post, others) {
  const written = (r) => (r.draft ? `${r.draft.title ?? ''} ${r.draft.description ?? ''}` : '');
  const phone = (r) => (r.phone || r.draft?.phone || '').replace(/\D/g, '');
  const who = (r) => phone(r) || (r.seller || r.draft?.seller || '').trim().toLowerCase();
  const same = others.filter((o) => o.id !== post.id && (alike(post.body, o.body) || alike(written(post), written(o))));
  const me = who(post);
  const out = [];
  if (same.some((o) => me && who(o) === me)) out.push(`Trùng nội dung với một tin đang chờ của cùng ${phone(post) ? 'số điện thoại' : 'người bán'}: chỉ nên đăng một tin.`);
  if (same.some((o) => me && who(o) && who(o) !== me)) out.push(`Nội dung giống tin của ${phone(post) ? 'số điện thoại khác' : 'người khác'}: coi chừng chép bài để lừa.`);
  if (!out.length && same.length) out.push('Nội dung giống một tin khác đang chờ: kiểm tra có gửi hai lần không.');
  return out;
}

/** Bài gốc đăng lâu chưa, theo ngày bot đọc được (dd/mm/yyyy). Đồ ăn và việc làm hết hạn nhanh hơn. */
export function ageWarnings(post, now = Date.now()) {
  const date = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(post.draft?.posted_at ?? '');
  if (!date) return [];
  const today = Math.floor((now + 8 * 3600000) / DAY); // ngày theo giờ Macao
  const age = today - Math.floor(Date.UTC(date[3], date[2] - 1, date[1]) / DAY);
  const limit = ['am-thuc', 'viec-lam'].includes(post.draft.category) ? 2 : 14;
  return age >= limit ? [`Bài gốc đã đăng ${age} ngày: hỏi lại còn hiệu lực không.`] : [];
}

/* Nút "Viết giúp mình" khi chưa có AI: người đăng hay gõ không dấu và ghi giá như nói ("1800 một tháng"). */
const PLAIN = [ // chỉ những cụm bỏ dấu rồi vẫn khó hiểu nhầm
  ['viec-lam', 'tuyen|tim viec|viec lam|phu bep|phu quan|giup viec|luong'],
  ['tim-tro', 'phong|giuong|o ghep|share nha|cho thue nha|tim tro'],
  ['am-thuc', 'chan ga|banh chung|banh mi|banh|bun dau|do an|suat|tra sua|xoi|com hop'],
  ['ve-may-bay', 've may bay|ve bay'],
  ['gui-do', 'gui do|gui hang'],
  ['sua-chuyen-nha', 'chuyen nha|sua dien|sua nuoc|sua may lanh'],
  ['lam-dep', 'nail|lam mong|noi mi|cat toc|goi dau'],
  ['cong-nghe', 'iphone|ipad|laptop|samsung|oppo|xiaomi|tai nghe|tivi'],
  ['thanh-ly', 'thanh ly|pass lai|nhuong lai|do cu|tu lanh|ban hoc|may giat|vali|noi com|quat|ghe|xe day'],
];
const SPOKEN = /(?<![\d.,])(\d[\d.,]*)\s*(?:(k)(?!\p{L})\s*)?(?:\/|một|mot|mỗi|moi|1)?\s*(?:tháng|thang|giờ|gio|h|cái|cai|suất|suat|ngày|ngay|chục|chuc|kg|cân|can)(?![\p{L}])/iu;
export function guessTyped(text) {
  const { values } = guessQuick(text);
  const clean = String(text ?? '').normalize('NFC').replace(PHONE, ' ');
  const plain = clean.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
  if (!values.category) {
    const [slug, n] = PLAIN.map(([s, list]) => [s, (plain.match(words(list)) ?? []).length]).sort((a, b) => b[1] - a[1])[0];
    if (n) values.category = slug;
  }
  if (!values.price) {
    const found = readPriceFrom(clean);
    // Số đứng trước "tháng", "giờ", "cái"... Số nhỏ là số lượng ("3 suất"), không phải giá.
    const said = shorthand(clean);
    const spoken = [...said.matchAll(new RegExp(SPOKEN.source, 'giu'))].map((m) => String(m[2] ? Math.round(Number(m[1].replace(',', '.')) * 1000) : m[1].replace(/[.,]/g, ''))).filter((n) => Number(n) >= 10);
    // Đồ thanh lý chỉ ghi một con số thì đó là giá.
    const bare = values.category === 'thanh-ly' ? said.match(/(?<![\p{L}\d.,/])\d{2,6}(?![\p{L}\d.,/])(?![ \t]*(?:k|triệu)(?!\p{L}))/gu) ?? [] : [];
    const price = found.price || (spoken.length === 1 ? spoken[0] : bare.length === 1 ? bare[0] : '');
    if (price) Object.assign(values, { price, currency: found.price ? found.currency : 'MOP' });
  }
  // Bỏ số điện thoại rồi thì chữ "gọi", "alo", "ai lấy" còn trơ lại ở cuối tiêu đề.
  const tail = /[\s,.;:-]*(?<!\p{L})(?:gọi(?: số| mình| em)?|goi|sđt|sdt|số điện thoại|liên hệ|lien he|lh|alo|alô|ib|inbox|ai lấy|ai lay|ai cần|ai can)(?: em| mình| nhé)?[\s,.;:-]*$/iu;
  while (tail.test(values.title)) values.title = values.title.replace(tail, '');
  values.title &&= values.title[0].toLocaleUpperCase('vi') + values.title.slice(1);
  return values;
}

/** Tin đang đăng trên chợ có nội dung giống tin chờ này: cùng một bài gửi lại thì không đăng thêm lần nữa. */
export function postedTwin(post, listings) {
  const plain = (text) => String(text ?? '').split(/\n+(?:BẢNG GIÁ|🕒)/)[0];
  const written = post.draft ? `${post.draft.title ?? ''} ${post.draft.description ?? ''}` : '';
  return listings.find((l) => alike(written, `${l.title} ${plain(l.description)}`) || alike(post.body, plain(l.description))) ?? null;
}

/* Tin người đăng đã xem và đồng ý trước khi gửi duyệt. Hàng chờ chỉ có một ô chữ, nên ghi thành các dòng đọc được; lúc duyệt đọc lại đúng từng chữ,
   để câu chữ người đăng đã xem không bị Sen viết lại. Người gửi trả lời thêm thì bản cũ hết đúng, theo bản Sen viết lại. */
const SEEN = '[Bản người đăng đã xem]';
const LIMIT = 3000; // cột quick_posts.body
const line = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
export function approvedBody({ category = '', title, price = '', currency = 'MOP', area = '', description }, details = [], names = {}) {
  const head = [SEEN, category && `Loại: ${names.category ?? getCategory(category)?.name ?? category} (${category})`, `Tiêu đề: ${line(title)}`, price && `Giá: ${price} ${currency}`,
    area && `Khu vực: ${names.area ?? area} (${area})`, ...details.map(([label, value]) => `${label}: ${line(value)}`), 'Nội dung:'].filter(Boolean).join('\n');
  return `${head}\n${String(description ?? '').trim()}`.slice(0, LIMIT);
}
export function approvedText(body) {
  const text = String(body ?? '');
  const at = text.indexOf('\nNội dung:\n');
  if (!text.startsWith(SEEN) || at < 0 || text.includes('\n\nNgười gửi trả lời: ')) return null;
  const head = text.slice(0, at);
  const find = (re) => head.match(re);
  const out = {};
  const category = find(/^Loại: .*\(([a-z-]+)\)$/m);
  if (category) out.category = category[1];
  out.title = find(/^Tiêu đề: (.*)$/m)?.[1] ?? '';
  const price = find(/^Giá: (\S+) (\S+)$/m);
  if (price) Object.assign(out, { price: price[1], currency: price[2] });
  const area = find(/^Khu vực: .*\(([a-z]+)\)$/m);
  if (area) out.area = area[1];
  out.description = text.slice(at + '\nNội dung:\n'.length);
  return out;
}

/** Những mục người xem hay hỏi mà tin chưa có, đúng theo loại tin: [{ key, label? }], tối đa bốn mục. */
export function missingTips(category, { price = '', area = '', attributes = {} }, photos = 0) {
  const c = getCategory(category);
  const out = [];
  if (c?.hasPrice !== false && !price) out.push({ key: 'price' });
  if (!area) out.push({ key: 'area' });
  // Tin việc làm, gửi tiền, tin tức không cần ảnh chụp món đồ.
  if (!['viec-lam', 'gui-tien', 'tin-tuc-luat'].includes(category) && photos < 2) out.push({ key: photos ? 'morePhotos' : 'photos' });
  for (const f of c?.fields ?? []) {
    if (f.isUnit || f.isNote || f.key === c.variant?.key || !isAsked(f, attributes)) continue;
    if (![attributes[f.key] ?? ''].flat().join('')) out.push({ key: f.key, label: f.label });
  }
  return out.slice(0, 4);
}
