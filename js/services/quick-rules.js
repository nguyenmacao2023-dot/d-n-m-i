// Bot dự phòng khi chưa có AI: đoán từ từ khóa trong phần chữ. Miễn phí, chỉ gợi ý, không đọc được chữ trong ảnh.
// Trả về cùng dạng với draftQuick để form duyệt dùng chung.

/** Khớp nguyên từ, kể cả từ có dấu (\b của JavaScript không hiểu tiếng Việt). */
const words = (list) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${list})(?![\\p{L}\\p{N}])`, 'giu');

// Thứ tự quan trọng khi bằng điểm: mục hẹp đứng trước mục rộng.
const CATEGORY = [
  ['viec-lam', 'tuyển|tìm việc|xin việc|việc làm|lương|phụ bếp|giúp việc|làm ca|part ?time'],
  ['tim-tro', 'phòng|giường|ở ghép|share nhà|cho thuê nhà|căn hộ|tìm trọ|phòng trọ'],
  ['am-thuc', 'bún|phở|mỳ|mì|cơm|xôi|chè|bánh|nem|giò|chả|chân gà|đồ ăn|món|lẩu|nộm|gỏi|trà sữa|suất'],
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

const SELL = words('bán|cho thuê|thanh lý|pass|nhượng|tuyển|nhận|còn|giá|inbox|ib|alo|alô|ship|đặt|order|combo|cho tặng|tặng|cần mua|tìm phòng|tìm việc');
const ASK = /\?|(?<![\p{L}])(?:cho (?:e|em|mình) hỏi|cho hỏi|ai biết|hỏi mọi người|mn ơi cho|có sao không|được không|không (?:ạ|mn|mọi người))(?![\p{L}])/iu;
const PHONE = /(?<![\d])(?:\+?(?:853|852|84)[ .-]?)?(?:\d[ .-]?){7,10}\d(?![\d])/g;

const RISKS = [
  [true, /đổi tiền|chuyển tiền (?:chui|tay|không phí)|cá độ|lô đề|casino online|ma túy|súng|phá thai|bán (?:quota|chỉ tiêu|thẻ xanh|hộ chiếu)/iu, 'Có dấu hiệu hàng hoặc dịch vụ bị cấm.'],
  [false, /ch[a@]n[._ ]+el|chaneo|l[._]v(?![\p{L}])|g[._]u[._]c|d[._]ior|rep ?1:1|fake|hàng f1/iu, 'Tên thương hiệu viết lách hoặc nói hàng nhái: kiểm tra thật giả.'],
  [false, /đặt cọc|cọc trước|chuyển khoản trước/iu, 'Đòi đặt cọc trước: coi chừng lừa đảo.'],
  [false, /việc nhẹ|lương cao|không cần kinh nghiệm.*lương/iu, 'Lời mời lương cao bất thường: coi chừng lừa đảo.'],
  [false, /mẫu thử|hàng mẫu|sample|minisize/iu, 'Có vẻ là hàng mẫu, hàng dùng thử.'],
];

/** Giá và loại tiền, chỉ khi bài ghi rõ. "1.500 mop", "$200", "giá 3k", "5 triệu vnd". */
export function readPriceFrom(text) {
  const unit = 'mop|patacas?|hkd|hk\\$|tệ|cny|usd|vnd|vnđ|đồng';
  const m = new RegExp(`(?:giá\\s*:?\\s*|\\$\\s*)(\\d[\\d.,]*)\\s*(k|tr|triệu)?\\s*(${unit})?`, 'iu').exec(text)
    ?? new RegExp(`(?<![\\d.,])(\\d[\\d.,]*)\\s*(k|tr|triệu)?\\s*(${unit}|\\$)`, 'iu').exec(text);
  if (!m) return { price: '', currency: 'MOP' };
  const [, raw, scale = '', u = ''] = m;
  const n = scale
    ? Math.round(Number(raw.replace(',', '.')) * (scale.toLowerCase() === 'k' ? 1000 : 1e6))
    : Number(raw.replace(/[.,](?=\d{3}(?!\d))/g, '').replace(',', '.'));
  const k = u.toLowerCase();
  const currency = /hk/.test(k) ? 'HKD' : /tệ|cny/.test(k) ? 'CNY' : k === 'usd' ? 'USD' : /vn|đồng/.test(k) || /tr/i.test(scale) ? 'VND' : 'MOP';
  return { price: Number.isFinite(n) && n > 0 ? String(n) : '', currency };
}

export function guessQuick(body) {
  const text = String(body ?? '').normalize('NFC').trim();
  const clean = text.replace(PHONE, '').replace(/[ \t]{2,}/g, ' ').trim();
  const risks = RISKS.filter(([, re]) => re.test(text));
  const scored = CATEGORY.map(([slug, list]) => [slug, (clean.match(words(list)) ?? []).length]).sort((a, b) => b[1] - a[1]);
  const selling = (clean.match(SELL) ?? []).length > 0;
  const question = ASK.test(clean) && !(words('giá|bán|cho thuê|tuyển|thanh lý|inbox|ib|alo|alô|combo|order').test(clean));
  const category = question ? '' : scored[0][1] ? scored[0][0] : '';
  const { price, currency } = readPriceFrom(clean);
  const area = AREA.find(([, list]) => words(list).test(clean))?.[0] ?? '';
  const title = (clean.split('\n').map((l) => l.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim()).find((l) => l.length >= 5) ?? '').slice(0, 120);

  const missing = [];
  if (!question) {
    if (!price && !['viec-lam', 'gui-tien'].includes(category)) missing.push('giá');
    if (!area) missing.push('khu vực');
    if (!category || !selling) missing.push('bạn muốn bán, cho, cho thuê hay đang tìm');
  }
  const warnings = risks.map(([, , note]) => note);
  if (!text) warnings.push('Bài chỉ có ảnh: bot đơn giản không đọc được chữ trong ảnh.');
  if (/(?:tìm|cần) (?:phòng|trọ|giường|việc)/iu.test(clean)) warnings.push('Người này đang TÌM, đừng đăng thành cho thuê hay tuyển người.');
  if (category === 'am-thuc' && words('còn').test(clean)) warnings.push('Đồ ăn còn vài suất: tin mau hết hạn.');
  if (missing.length) warnings.push(`Bài chưa ghi rõ: ${missing.join(', ')}.`);
  const verdict = risks.some(([reject]) => reject) ? 'reject' : question ? 'not_listing' : missing.length || risks.length ? 'ask' : 'ready';
  return {
    basic: true, verdict, warnings, crops: [],
    askMessage: verdict === 'ask' && missing.length ? `Chào bạn, mình đang đăng giúp tin của bạn lên Chợ Việt Macao. Bạn cho mình hỏi thêm: ${missing.join(', ')}? Cảm ơn bạn.` : '',
    values: { category, title, description: clean, price, currency, area, attributes: {} },
  };
}
