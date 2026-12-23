// Nguồn duy nhất cho 16 danh mục: tên, icon, thứ tự, trường riêng, bộ lọc và nhãn tình trạng.
// field.type: text | number | select | date | textarea. filter: hiện trong bộ lọc nâng cao.
// chips: các giá trị hiện thành chip ngay dưới banner của danh mục.
import { term } from '../core/i18n.js';

const CONDITION = { key: 'condition', label: 'Tình trạng sản phẩm', type: 'select', options: ['Mới', 'Như mới', 'Đã qua sử dụng'], required: true, filter: true };
const PROVIDER = { key: 'provider', label: 'Đơn vị cung cấp', type: 'text' };
const GOODS = ['Còn hàng', 'Hết hàng'];
const SERVICE = ['Đang nhận', 'Tạm ngưng'];

const DEFINITIONS = [
  { slug: 'cho-viet', name: 'Chợ Việt Macao', icon: '🛍️', availability: GOODS,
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
  { slug: 'am-thuc', name: 'Ẩm thực Việt', icon: '🍜', availability: ['Còn món', 'Hết món'], banner: 'assets/photos/banner-am-thuc.webp',
    fields: [
      { key: 'dishType', label: 'Loại món', type: 'select', options: ['Phở & Bún', 'Cơm & Xôi', 'Bánh mì & Cuốn', 'Chè & Đồ uống'], required: true, filter: true, chips: true },
      { key: 'tags', label: 'Đặc điểm món', type: 'text', placeholder: 'Ví dụ: Không cay, Ăn sáng', hint: 'Cách nhau bằng dấu phẩy', list: true },
    ] },
  { slug: 'tim-tro', name: 'Tìm trọ', icon: '🏠', availability: ['Còn phòng', 'Đã thuê'],
    fields: [
      { key: 'roomType', label: 'Loại phòng', type: 'select', options: ['Phòng riêng', 'Ở ghép', 'Căn hộ'], required: true, filter: true, chips: true },
      { key: 'size', label: 'Diện tích', type: 'number', unit: 'm²' },
      { key: 'deposit', label: 'Tiền đặt cọc', type: 'text', placeholder: 'Ví dụ: 1 tháng tiền phòng' },
      { key: 'terms', label: 'Điều kiện thuê', type: 'text' },
    ] },
  { slug: 'viec-lam', name: 'Việc làm', icon: '💼', availability: ['Đang tuyển', 'Đã tuyển đủ'],
    priceLabel: 'Mức lương',
    fields: [
      { key: 'position', label: 'Công việc', type: 'text', placeholder: 'Ví dụ: Phục vụ bàn, phụ bếp, trông trẻ' },
      { key: 'jobType', label: 'Loại hình', type: 'select', options: ['Toàn thời gian', 'Bán thời gian', 'Thời vụ'], required: true, filter: true, chips: true },
      { key: 'requirements', label: 'Yêu cầu', type: 'textarea' },
    ] },
  { slug: 'sua-chuyen-nha', name: 'Sửa & Chuyển nhà', icon: '🚚', availability: SERVICE,
    fields: [
      { key: 'serviceType', label: 'Loại dịch vụ', type: 'select', options: ['Chuyển nhà', 'Điện nước', 'Sửa chữa chung'], required: true, filter: true, chips: true },
      { key: 'scope', label: 'Phạm vi công việc', type: 'text' },
      PROVIDER,
    ] },
  { slug: 'gui-do', name: 'Gửi đồ VN-MO', icon: '📦', availability: SERVICE,
    fields: [
      { key: 'direction', label: 'Chiều gửi', type: 'select', options: ['Việt Nam → Macao', 'Macao → Việt Nam', 'Hai chiều'], required: true, filter: true, chips: true },
      { key: 'schedule', label: 'Lịch gửi', type: 'text' },
      { key: 'restrictions', label: 'Hàng không nhận', type: 'text' },
    ] },
  { slug: 'thanh-ly', name: 'Thanh lý đồ', icon: '🏷️', availability: ['Còn hàng', 'Đã bán'], fields: [CONDITION,
      { key: 'reason', label: 'Lý do thanh lý', type: 'text' } ] },
  { slug: 've-may-bay', name: 'Vé máy bay', icon: '✈️', availability: SERVICE,
    notice: 'Nền tảng không đặt vé. Hãy kiểm tra giá và điều kiện vé trực tiếp với đơn vị cung cấp.',
    fields: [
      { key: 'route', label: 'Tuyến bay', type: 'text', required: true, placeholder: 'Ví dụ: Macao – Hà Nội' },
      { key: 'travelDate', label: 'Ngày dự kiến', type: 'date' },
      { ...PROVIDER, label: 'Hãng hoặc đơn vị cung cấp' },
    ] },
  { slug: 'lam-dep', name: 'Làm đẹp', icon: '💅', availability: SERVICE,
    fields: [
      { key: 'beautyType', label: 'Dịch vụ', type: 'select', options: ['Nail', 'Tóc', 'Da & Spa', 'Trang điểm'], required: true, filter: true, chips: true },
      { key: 'duration', label: 'Thời lượng', type: 'text' },
    ] },
  { slug: 'cong-nghe', name: 'Công nghệ', icon: '💻', availability: GOODS,
    fields: [
      { key: 'deviceType', label: 'Loại thiết bị', type: 'select', options: ['Điện thoại', 'Máy tính', 'Phụ kiện', 'Dịch vụ sửa chữa'], required: true, filter: true, chips: true },
      CONDITION,
      { key: 'brand', label: 'Hãng', type: 'text' },
    ] },
  { slug: 'thuoc-my-pham', name: 'Thuốc & Mỹ phẩm', icon: '💊', availability: GOODS,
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
  { slug: 'rao-vat', name: 'Rao vặt', icon: '📣', availability: null,
    fields: [ { key: 'adType', label: 'Loại tin', type: 'select', options: ['Cần tìm', 'Cho tặng', 'Sự kiện', 'Khác'], required: true, filter: true, chips: true } ] },
  { slug: 'suc-khoe', name: 'Sức khỏe', icon: '❤️', availability: SERVICE,
    notice: 'Thông tin chỉ để tham khảo, không phải chẩn đoán hay chỉ định điều trị. Khi khẩn cấp hãy gọi 999.',
    fields: [
      { key: 'careType', label: 'Loại dịch vụ', type: 'select', options: ['Phòng khám', 'Nha khoa', 'Thể chất', 'Hỗ trợ tinh thần'], required: true, filter: true, chips: true },
      { ...PROVIDER, required: true },
    ] },
  { slug: 'giay-to-dich-vu', name: 'Giấy tờ/Dịch vụ', icon: '📄', availability: SERVICE,
    fields: [
      { key: 'docService', label: 'Loại dịch vụ', type: 'select', options: ['Dịch thuật', 'Hồ sơ giấy tờ', 'Phiên dịch', 'Khác'], required: true, filter: true, chips: true },
      { ...PROVIDER, required: true },
      { key: 'conditions', label: 'Điều kiện', type: 'text' },
    ] },
];

// Nhãn hiển thị theo ngôn ngữ đang chọn. f.options giữ nguyên giá trị tiếng Việt vì đó là dữ liệu được lưu và lọc.
const localizeField = (f) => ({ ...f, label: term(f.label), placeholder: term(f.placeholder), hint: term(f.hint) });
export const CATEGORIES = DEFINITIONS.map((c, i) => ({
  hasPrice: true, isActive: true, ...c, sortOrder: i + 1,
  nameVi: c.name, name: term(c.name), notice: term(c.notice), priceLabel: term(c.priceLabel ?? 'Giá'),
  availability: c.availability?.map(term) ?? null, fields: c.fields.map(localizeField),
}));
const bySlug = new Map(CATEGORIES.map((c) => [c.slug, c]));
export const getCategory = (slug) => bySlug.get(slug) ?? null;
