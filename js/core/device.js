// Máy và trình duyệt đang dùng. Chỉ để chọn lời hướng dẫn cho đúng, không dùng để khóa tính năng.
const ua = globalThis.navigator?.userAgent ?? '';
/** iPhone, iPad. iPad đời mới tự khai là máy Mac nên phải xem thêm có cảm ứng không. */
export const isApple = () => /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const isAndroid = () => /android/i.test(ua);
/** Đang chạy trong app Android của chợ (thư mục android/). */
export const isOurApp = /\bChoVietApp\//.test(ua);
/** Trình duyệt nằm trong ứng dụng khác (WeChat, Zalo, Facebook...): không đăng nhập Google và không cài được ở đây. */
export const inAppBrowser = /MicroMessenger|Zalo|FBAN|FBAV|Instagram|\bLine\//i.test(ua);
