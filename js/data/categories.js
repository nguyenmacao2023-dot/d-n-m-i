// Nguồn duy nhất cho 16 danh mục: tên, icon, thứ tự, trường riêng, bộ lọc và nhãn tình trạng.
// field.type: text | number | select | date | textarea | checks (chọn nhiều, lưu thành mảng). filter: hiện trong bộ lọc nâng cao.
// isNewOnly: bắt buộc khi đăng mới, không bắt buộc khi sửa, để tin cũ chưa có trường này vẫn sửa được.
// when: [khóa, giá trị, giá trị ngầm] chỉ hỏi và lưu khi trường kia có giá trị đó; tin chưa ghi trường kia thì tính theo giá trị ngầm. fallback: tin cũ thiếu trường được tính là giá trị này khi lọc.
// search: gõ tên lựa chọn vào ô tìm kiếm cũng ra tin. 'phrase': phải gõ đủ cả tên, vì chữ "bàn" không có nghĩa là "Bán thời gian". isFree: danh mục có ô "Cho miễn phí". noFree: giá 0 ở đây không có nghĩa là miễn phí.
// covers: chọn giá trị này khi lọc thì tính cả các giá trị kia. isDeadline: ngày này qua rồi thì tin coi như đã quá hạn.
// chips: các giá trị hiện thành chip ngay dưới banner của danh mục.
// isUnit: giá tính theo gì. Ô này nằm cạnh ô giá, chỉ hỏi và lưu khi có giá, và hiện ngay sau giá. preset: chọn sẵn khi đăng mới.
import { term } from '../core/i18n.js';
import { macaoToday, fold } from '../core/format.js';

const CONDITION = { key: 'condition', label: 'Tình trạng sản phẩm', type: 'select', options: ['Mới', 'Như mới', 'Đã qua sử dụng'], required: true, filter: true };
const PROVIDER = { key: 'provider', label: 'Đơn vị cung cấp', type: 'text' };
const PER = { key: 'payPer', type: 'select', isUnit: true };
const LET = ['roomKind', 'Cho thuê', 'Cho thuê']; // tin trọ đăng trước ngày 25/12/2026 không ghi loại tin, đều là cho thuê
const WANT = ['roomKind', 'Cần thuê'];
const GOODS = ['Còn hàng', 'Hết hàng'];
const SERVICE = ['Đang nhận', 'Tạm ngưng'];

// Có cung thì có cầu: danh mục ghi need có cả hai chiều, người có và người cần. ownOnly: các ô chỉ hỏi người có. Tin cũ không ghi needKind, đều là người có.
const NEED = {
  goods: { own: 'Cần bán', want: 'Cần mua', availability: ['Đang cần mua', 'Đã mua được'], priceLabel: 'Giá muốn mua' },
  service: { own: 'Cung cấp dịch vụ', want: 'Cần dịch vụ', availability: ['Đang cần dịch vụ', 'Đã tìm được'], priceLabel: 'Giá muốn trả' },
};
function withNeed(c) {
  const n = NEED[c.need];
  if (!n) return c;
  return { ...c, variant: { key: 'needKind', value: n.want, availability: n.availability, priceLabel: n.priceLabel },
    fields: [{ key: 'needKind', label: 'Bạn cần hay bạn có?', type: 'select', options: [n.own, n.want], filter: true, fallback: n.own, preset: n.own },
      ...c.fields.map((f) => (c.ownOnly.includes(f.key) ? { ...f, when: ['needKind', n.own, n.own] } : f))] };
}

const DEFINITIONS = [
  { slug: 'cho-viet', name: 'Chợ Việt Macao', need: 'goods', ownOnly: ['condition'], icon: '🛍️', isFree: true, availability: GOODS,
    fields: [
      { key: 'productType', label: 'Nhóm hàng', type: 'select', options: ['Thực phẩm', 'Gia dụng', 'Thời trang', 'Khác'], required: true, filter: true, chips: true },
      CONDITION,
    ] },
  { slug: 'tin-tuc-luat', name: 'Tin tức & Luật', icon: '⚖️', availability: null, hasPrice: false,
    notice: 'Nội dung chỉ để tham khảo, không thay thế tư vấn pháp lý. Hãy đối chiếu nguồn chính thức.',
    fields: [
      { key: 'topic', label: 'Chủ đề', type: 'select', options: ['Tin cộng đồng', 'Lao động', 'Cư trú', 'Đời sống'], required: true, filter: true, chips: true },
      { key: 'source', label: 'Nguồn tin', type: 'text', required: true },
    ] },
  { slug: 'am-thuc', name: 'Ẩm thực Việt', need: 'goods', ownOnly: ['tags'], icon: '🍜', availability: ['Còn món', 'Hết món'], banner: 'assets/photos/banner-am-thuc.webp',
    fields: [
      { key: 'dishType', label: 'Loại món', type: 'select', options: ['Phở & Bún', 'Cơm & Xôi', 'Bánh mì & Cuốn', 'Chè & Đồ uống'], required: true, filter: true, chips: true },
      { key: 'tags', label: 'Đặc điểm món', type: 'text', placeholder: 'Ví dụ: Không cay, Ăn sáng', hint: 'Cách nhau bằng dấu phẩy', list: true },
    ] },
  { slug: 'tim-tro', name: 'Phòng trọ', icon: '🏠', availability: ['Còn phòng', 'Đã thuê'], priceLabel: 'Giá thuê', noFree: true,
    variant: { key: 'roomKind', value: 'Cần thuê', availability: ['Đang cần thuê', 'Đã thuê được'], priceLabel: 'Giá muốn thuê' },
    fields: [
      { key: 'roomKind', label: 'Loại tin phòng trọ', type: 'select', options: ['Cho thuê', 'Cần thuê'], filter: true, fallback: 'Cho thuê', preset: 'Cho thuê' },
      { ...PER, label: 'Giá thuê tính theo', options: ['tháng', 'tuần', 'ngày'], preset: 'tháng' },
      // Giường tầng trên và dưới là hai lựa chọn riêng, nên không thể đăng "giường tầng" mà quên ghi tầng. 'Ở ghép' là giá trị cũ, hiện là "Thuê chung phòng".
      { key: 'roomType', label: 'Loại chỗ ở', type: 'select', options: ['Phòng riêng', 'Ở ghép', 'Giường tầng trên', 'Giường tầng dưới', 'Giường đơn', 'Căn hộ'], required: true, filter: true, chips: true, search: true },
      { key: 'deposit', label: 'Tiền đặt cọc', type: 'text', placeholder: 'Ví dụ: 1 tháng tiền phòng', hint: 'Không cần cọc thì ghi: không cọc', isNewOnly: true, when: LET },
      { key: 'utilities', label: 'Tiền điện nước', type: 'select', options: ['Đã gồm trong giá', 'Chia đều mỗi người', 'Tính theo đồng hồ'], isNewOnly: true, filter: true, note: 'utilitiesNote', when: LET },
      { key: 'utilitiesNote', label: 'Mức điện nước mỗi tháng', type: 'text', placeholder: 'Ví dụ: khoảng 200 MOP', isNote: true, when: LET },
      { key: 'moveIn', label: 'Ngày có thể vào ở', type: 'date', hint: 'Vào ở được ngay thì chọn hôm nay', isNewOnly: true, filter: true, filterLabel: 'Ngày bạn muốn vào ở', when: LET },
      { key: 'wantFrom', label: 'Muốn vào ở từ ngày', type: 'date', when: WANT },
      { key: 'wantPeople', label: 'Số người sẽ ở', type: 'number', when: WANT },
      { key: 'people', label: 'Số người ở tối đa', type: 'number', when: LET },
      { key: 'size', label: 'Diện tích', type: 'number', unit: 'm²', when: LET },
      { key: 'amenities', label: 'Tiện nghi', type: 'checks', options: ['Điều hòa', 'Wifi', 'Máy giặt', 'Bếp', 'Phòng tắm riêng', 'Thang máy'], filter: true },
      { key: 'terms', label: 'Điều kiện thuê', type: 'text', placeholder: 'Ví dụ: thuê ít nhất 3 tháng, không hút thuốc', when: LET },
    ] },
  { slug: 'viec-lam', name: 'Việc làm', icon: '💼', availability: ['Đang tuyển', 'Đã tuyển đủ'],
    priceLabel: 'Mức lương', noFree: true, variant: { key: 'jobKind', value: 'Tìm việc', availability: ['Đang tìm việc', 'Đã có việc'] },
    fields: [
      { key: 'jobKind', label: 'Loại tin việc làm', type: 'select', options: ['Tuyển người', 'Tìm việc'], isNewOnly: true, filter: true, fallback: 'Tuyển người' },
      { ...PER, label: 'Lương tính theo', options: ['giờ', 'ngày', 'tuần', 'tháng'], isNewOnly: true, filter: true },
      { key: 'position', label: 'Công việc', type: 'text', placeholder: 'Ví dụ: Phục vụ bàn, phụ bếp, trông trẻ' },
      { key: 'jobType', label: 'Loại hình', type: 'select', options: ['Toàn thời gian', 'Bán thời gian', 'Thời vụ'], required: true, filter: true, chips: true, search: 'phrase' },
      { key: 'workHours', label: 'Giờ làm', type: 'text', placeholder: 'Ví dụ: 10 giờ sáng tới 8 giờ tối' },
      { key: 'dayOff', label: 'Ngày nghỉ', type: 'text', placeholder: 'Ví dụ: nghỉ 1 ngày mỗi tuần' },
      { key: 'board', label: 'Ăn ở', type: 'select', options: ['Bao ăn ở', 'Bao ăn', 'Bao ở', 'Không bao'], filter: true, search: 'phrase', covers: { 'Bao ăn': ['Bao ăn ở'], 'Bao ở': ['Bao ăn ở'] } },
      { key: 'languages', label: 'Ngôn ngữ biết dùng', type: 'checks', options: ['Tiếng Việt', 'Tiếng Quảng Đông', 'Tiếng Phổ thông', 'Tiếng Anh', 'Tiếng Bồ Đào Nha'] },
      { key: 'experience', label: 'Kinh nghiệm', type: 'select', options: ['Chưa cần kinh nghiệm', 'Dưới 1 năm', 'Từ 1 năm trở lên'] },
      { key: 'permit', label: 'Giấy phép lao động', type: 'select', options: ['Có hỗ trợ', 'Không hỗ trợ'], when: ['jobKind', 'Tuyển người'] },
      { key: 'deadline', label: 'Hạn nộp', type: 'date', isDeadline: true, when: ['jobKind', 'Tuyển người'] },
      { key: 'requirements', label: 'Yêu cầu', type: 'textarea' },
    ] },
  { slug: 'sua-chuyen-nha', name: 'Sửa & Chuyển nhà', need: 'service', ownOnly: ['provider'], icon: '🚚', availability: SERVICE,
    fields: [
      { key: 'serviceType', label: 'Loại dịch vụ', type: 'select', options: ['Chuyển nhà', 'Điện nước', 'Sửa chữa chung'], required: true, filter: true, chips: true },
      { key: 'scope', label: 'Phạm vi công việc', type: 'text' },
      PROVIDER,
    ] },
  { slug: 'gui-do', name: 'Gửi đồ VN-MO', need: 'service', ownOnly: ['schedule', 'restrictions'], icon: '📦', availability: SERVICE,
    fields: [
      { key: 'direction', label: 'Chiều gửi', type: 'select', options: ['Việt Nam → Macao', 'Macao → Việt Nam', 'Hai chiều'], required: true, filter: true, chips: true },
      { key: 'schedule', label: 'Lịch gửi', type: 'text' },
      { key: 'restrictions', label: 'Hàng không nhận', type: 'text' },
    ] },
  { slug: 'thanh-ly', name: 'Thanh lý đồ', need: 'goods', ownOnly: ['condition', 'reason'], icon: '🏷️', isFree: true, availability: ['Còn hàng', 'Đã bán'], gift: ['Còn hàng', 'Đã tặng'], fields: [CONDITION,
      { key: 'reason', label: 'Lý do thanh lý', type: 'text' } ] },
  { slug: 've-may-bay', name: 'Vé máy bay', need: 'goods', ownOnly: ['provider'], icon: '✈️', availability: SERVICE,
    notice: 'Nền tảng không đặt vé. Hãy kiểm tra giá và điều kiện vé trực tiếp với đơn vị cung cấp.',
    fields: [
      { key: 'route', label: 'Tuyến bay', type: 'text', required: true, placeholder: 'Ví dụ: Macao – Hà Nội' },
      { key: 'travelDate', label: 'Ngày dự kiến', type: 'date' },
      { ...PROVIDER, label: 'Hãng hoặc đơn vị cung cấp' },
    ] },
  { slug: 'lam-dep', name: 'Làm đẹp', need: 'service', ownOnly: ['duration'], icon: '💅', availability: SERVICE,
    fields: [
      { key: 'beautyType', label: 'Dịch vụ', type: 'select', options: ['Nail', 'Tóc', 'Da & Spa', 'Trang điểm'], required: true, filter: true, chips: true, search: 'phrase' },
      { key: 'duration', label: 'Thời lượng', type: 'text' },
    ] },
  { slug: 'cong-nghe', name: 'Công nghệ', need: 'goods', ownOnly: ['condition'], icon: '💻', isFree: true, availability: GOODS,
    fields: [
      { key: 'deviceType', label: 'Loại thiết bị', type: 'select', options: ['Điện thoại', 'Máy tính', 'Phụ kiện', 'Dịch vụ sửa chữa'], required: true, filter: true, chips: true, search: 'phrase' },
      CONDITION,
      { key: 'brand', label: 'Hãng', type: 'text' },
    ] },
  { slug: 'thuoc-my-pham', name: 'Thuốc & Mỹ phẩm', need: 'goods', ownOnly: ['origin', 'expiry'], icon: '💊', availability: GOODS,
    notice: 'Thông tin do người đăng cung cấp và chưa được xác minh y tế. Hãy hỏi dược sĩ hoặc bác sĩ trước khi dùng.',
    fields: [
      { key: 'productGroup', label: 'Nhóm sản phẩm', type: 'select', options: ['Mỹ phẩm', 'Chăm sóc cá nhân', 'Sản phẩm nhà thuốc'], required: true, filter: true, chips: true },
      { key: 'origin', label: 'Xuất xứ', type: 'text', required: true },
      { key: 'expiry', label: 'Hạn sử dụng', type: 'date' },
    ] },
  { slug: 'gui-tien', name: 'Gửi tiền', icon: '💰', availability: SERVICE, hasPrice: false,
    notice: 'Nền tảng không chuyển tiền và không giữ tiền. Chỉ dùng đơn vị được cấp phép và kiểm tra giấy phép trước khi giao dịch.',
    fields: [
      { key: 'provider', label: 'Đơn vị cung cấp', type: 'text', required: true },
      { key: 'license', label: 'Thông tin giấy phép', type: 'text', required: true },
    ] },
  { slug: 'rao-vat', name: 'Rao vặt', icon: '📣', isFree: true, availability: null,
    fields: [ { key: 'adType', label: 'Loại tin', type: 'select', options: ['Cần tìm', 'Cho tặng', 'Sự kiện', 'Khác'], required: true, filter: true, chips: true } ] },
  { slug: 'suc-khoe', name: 'Sức khỏe', need: 'service', ownOnly: ['provider'], icon: '❤️', availability: SERVICE,
    notice: 'Thông tin chỉ để tham khảo, không phải chẩn đoán hay chỉ định điều trị. Khi khẩn cấp hãy gọi 999.',
    fields: [
      { key: 'careType', label: 'Loại dịch vụ', type: 'select', options: ['Phòng khám', 'Nha khoa', 'Thể chất', 'Hỗ trợ tinh thần'], required: true, filter: true, chips: true },
      { ...PROVIDER, required: true },
    ] },
  { slug: 'giay-to-dich-vu', name: 'Giấy tờ/Dịch vụ', need: 'service', ownOnly: ['provider', 'conditions'], icon: '📄', availability: SERVICE,
    fields: [
      { key: 'docService', label: 'Loại dịch vụ', type: 'select', options: ['Dịch thuật', 'Hồ sơ giấy tờ', 'Phiên dịch', 'Khác'], required: true, filter: true, chips: true },
      { ...PROVIDER, required: true },
      { key: 'conditions', label: 'Điều kiện', type: 'text' },
    ] },
];

// Nhãn hiển thị theo ngôn ngữ đang chọn. f.options giữ nguyên giá trị tiếng Việt vì đó là dữ liệu được lưu và lọc.
const localizeField = (f) => ({ ...f, label: term(f.label), ...(f.filterLabel && { filterLabel: term(f.filterLabel) }), placeholder: term(f.placeholder), hint: term(f.hint) });
export const CATEGORIES = DEFINITIONS.map(withNeed).map((c, i) => ({
  hasPrice: true, isActive: true, ...c, sortOrder: i + 1,
  nameVi: c.name, name: term(c.name), notice: term(c.notice), priceLabel: term(c.priceLabel ?? 'Giá'),
  availability: c.availability?.map(term) ?? null, ...(c.gift && { gift: c.gift.map(term) }), ...(c.variant && { variant: { ...c.variant, availability: c.variant.availability.map(term), ...(c.variant.priceLabel && { priceLabel: term(c.variant.priceLabel) }) } }), fields: c.fields.map(localizeField),
}));
const bySlug = new Map(CATEGORIES.map((c) => [c.slug, c]));
export const getCategory = (slug) => bySlug.get(slug) ?? null;

/** Hai nhãn tình trạng [còn, hết] của một tin; tin tìm việc có nhãn khác tin tuyển người, đồ cho không thì tặng chứ không bán. */
export const availabilityOf = (l) => { const c = getCategory(l.category); if (c?.gift && isFree(l)) return c.gift; return isWanted(l) ? c.variant.availability : c?.availability ?? null; };
/** Tin của người đang cần: tìm việc, cần thuê phòng. */
/** Giá trị điền sẵn cho tin "đi tìm": cần thuê, tìm việc, cần tìm. null khi danh mục không có loại tin này. */
export function wantedOf(slug) {
  const c = getCategory(slug);
  if (c?.variant) return { [c.variant.key]: c.variant.value };
  const f = c?.fields.find((x) => x.options?.includes('Cần tìm'));
  return f ? { [f.key]: 'Cần tìm' } : null;
}
/** Mọi tin đi tìm trên cả chợ: [khóa, các giá trị]. Giống private.is_seeking trong supabase/proposals/listing_offers.sql. */
export const SEEKING = [['roomKind', ['Cần thuê']], ['jobKind', ['Tìm việc']], ['needKind', ['Cần mua', 'Cần dịch vụ']], ['adType', ['Cần tìm']]];
/** Chữ gọi tên tin đi tìm ("Cần mua", "Tìm việc"…), '' khi là tin của người có. */
export const seekingLabel = (l) => { const hit = SEEKING.find(([key, values]) => values.includes(l.attributes?.[key])); return hit ? term(l.attributes[hit[0]]) : ''; };
export const isWanted = (l) => { const v = getCategory(l.category)?.variant; return Boolean(v) && l.attributes?.[v.key] === v.value; };
/** Giá tính theo giờ, ngày, tuần hay tháng; '' khi tin không ghi. Chỉ nhận lựa chọn có trong form, vì dữ liệu có thể được ghi thẳng qua API. */
export const unitOf = (l) => { const f = getCategory(l.category)?.fields.find((x) => x.isUnit); const unit = f && l.attributes?.[f.key]; return f?.options.includes(unit) ? unit : l.priceUnit ?? ''; };
/** Tin cho không: giá 0, hoặc tin rao vặt "Cho tặng" không ghi giá. */
export const isFree = (l) => { const c = getCategory(l.category); return Boolean(c?.hasPrice && !c.noFree) && !isWanted(l) && (l.price === 0 || (l.price === null && l.attributes?.adType === 'Cho tặng')); };
export const FREE_CATEGORIES = CATEGORIES.filter((c) => c.hasPrice && !c.noFree).map((c) => c.slug);
/** Các giá trị thỏa một lựa chọn của bộ lọc: chọn "Bao ở" thì tin "Bao ăn ở" cũng đúng. */
/** Giá trị lọc của trường chọn nhiều nằm trên địa chỉ thành "Wifi,Bếp": tin phải có đủ mọi mục. */
export const picks = (value) => [...new Set(String(value ?? '').split(',').map((v) => v.trim()).filter(Boolean))];
export const fits = (f, value) => [value, ...(f.covers?.[value] ?? [])];
/** Tin tuyển người đã quá hạn nộp, tính theo ngày ở Macao. */
export const isOverdue = (l) => (getCategory(l.category)?.fields ?? []).some((f) => f.isDeadline && isAsked(f, l.attributes) && l.attributes[f.key] < macaoToday());
/** Trường có được hỏi với các giá trị đang chọn không (xem when). */
export const isAsked = (f, attributes) => !f.when || (attributes?.[f.when[0]] || f.when[2]) === f.when[1];
const spaced = (text) => ` ${fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(' ')} `;
/** Lựa chọn khớp một chữ đang gõ: trả về [[khóa, [giá trị…]]]. word: chữ đang xét, words: cả câu, đều đã bỏ dấu. */
export const matchOptions = (word, words = [word]) => CATEGORIES.flatMap((c) => c.fields.filter((f) => f.search)
  .map((f) => [f.key, f.options.filter((o) => [o, term(o)].map(spaced).some((name) => name.includes(word) && (f.search !== 'phrase' || ` ${words.join(' ')} `.includes(name))))]))
  .filter(([, found]) => found.length);
