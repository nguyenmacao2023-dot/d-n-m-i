// Mỗi loại cửa hàng một kiểu trang: tên các mục và nút liên hệ theo nghề (i18n: shop.<nghề>.*).
const TRADES = { 'Nhà hàng Việt Nam': 'food', 'Quán ăn': 'food', 'Quán cà phê': 'food', 'May vá': 'sew', 'Làm đẹp': 'beauty', 'Cửa hàng tạp hóa': 'grocery', 'Sửa chữa': 'repair', 'Nhà trọ': 'rent' };
export const tradeOf = (storeType) => TRADES[storeType] ?? 'other';
