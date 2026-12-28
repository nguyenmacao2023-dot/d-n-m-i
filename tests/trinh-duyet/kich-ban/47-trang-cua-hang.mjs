// Trang cửa hàng theo nghề, xác minh, cho nổi trên bản đồ và số liệu cho chủ quán.
import { WHO, STORE } from '../may-chu-gia.mjs';

export default [
  ['ô Ảnh bìa nằm đúng chỗ trong biểu mẫu, không đè lên ô khác', async (x) => {
    const page = await x.open('#/mo-cua-hang', { user: WHO.quan });
    const [logo, cover, hours] = await Promise.all(['[data-field=logo]', '[data-field=cover]', '[data-field=hours]'].map((s) => page.locator(`[data-store] ${s}`).boundingBox()));
    x.ok(cover.y >= logo.y + logo.height && cover.y + cover.height <= hours.y, `Ảnh bìa lệch chỗ: ${JSON.stringify({ logo, cover, hours })}`);
  }],
];
