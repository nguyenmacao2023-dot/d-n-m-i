// Trang cửa hàng theo nghề, xác minh, cho nổi trên bản đồ và số liệu cho chủ quán.
import { WHO, STORE } from '../may-chu-gia.mjs';
import { LIVE } from '../khung.mjs';
import { sideways } from '../do-trang.mjs';

const ago = (hours) => new Date(Date.now() - hours * 3600000).toISOString();
const shop = (x, more = {}) => x.s.addStore({ owner_id: WHO.quan, name: 'May Cô Hà', store_type: 'May vá', area: 'peninsula', address: 'Rua 2', today_note: 'Đang nhận hàng, lấy sau 2 ngày', today_at: ago(1),
  price_list: [{ n: 'Lên gấu quần', p: '30' }, { n: 'Thay khóa áo', p: 'từ 50' }], gallery: [`${WHO.quan}/do1.jpg`], ...more });
const storeRow = (x, id) => x.s.db.stores.find((r) => r.id === id);

export default [
  ['ô Ảnh bìa nằm đúng chỗ trong biểu mẫu, không đè lên ô khác', async (x) => {
    const page = await x.open('#/mo-cua-hang', { user: WHO.quan });
    const [logo, cover, hours] = await Promise.all(['[data-field=logo]', '[data-field=cover]', '[data-field=hours]'].map((s) => page.locator(`[data-store] ${s}`).boundingBox()));
    x.ok(cover.y >= logo.y + logo.height && cover.y + cover.height <= hours.y, `Ảnh bìa lệch chỗ: ${JSON.stringify({ logo, cover, hours })}`);
  }],
  ['trang theo nghề: dòng hôm nay, bảng giá, ảnh đã làm và nút đúng nghề', async (x) => {
    const id = shop(x);
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.minh });
    x.ok((await page.locator('[data-shop-today]').innerText()).includes('Đang nhận hàng, lấy sau 2 ngày'), 'Thiếu dòng hôm nay');
    x.same(await page.locator('[data-shop-prices] li').allInnerTexts().then((l) => l.map((v) => v.replace(/\s+/g, ' ').trim())), ['Lên gấu quần 30', 'Thay khóa áo từ 50'], 'Bảng giá');
    x.same([await page.locator('[data-shop-prices] h2').innerText(), await page.locator('[data-shop-photos] h2').innerText(), await page.locator('[data-shop-photos] img').count()], [x.t('shop.sew.prices'), x.t('shop.sew.photos'), 1], 'Tên mục theo nghề');
    x.same((await page.locator('.action-bar a').innerText()).trim(), x.t('shop.sew.action'), 'Nút liên hệ theo nghề');
    x.same(await page.locator('[data-shop-owner]').count(), 0, 'Khách không thấy phần của chủ');
    x.same((await page.evaluate(sideways)).join('; '), '', 'Trang cửa hàng tràn ngang');
  }],
  ['dòng hôm nay quá 24 giờ thì không hiện nữa', async (x) => {
    const id = shop(x, { today_at: ago(25) });
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.minh });
    x.same(await page.locator('[data-shop-today]').count(), 0, 'Vẫn hiện tin cũ');
  }],
  ['chủ sửa trang: ghi hôm nay, thêm dòng giá, lưu, khách thấy', async (x) => {
    const id = shop(x, { today_note: null, today_at: null, price_list: [], gallery: [] });
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.quan });
    await page.click(`a[href="#/cua-hang/${id}/trang"]`);
    const form = page.locator('[data-shop-form]');
    await form.locator('[name=today]').fill('Hôm nay còn chỗ 15:00');
    await form.locator('[data-add-row]').click();
    await form.locator('[data-row] [name=n]').last().fill('Sơn gel');
    await form.locator('[data-row] [name=p]').last().fill('150');
    await form.locator('[data-add-row]').click(); // dòng để trống thì bỏ, không lưu
    await form.locator('[type=submit]').click();
    await x.until(() => storeRow(x, id).today_note === 'Hôm nay còn chỗ 15:00', 'Chưa lưu dòng hôm nay');
    x.same(storeRow(x, id).price_list, [{ n: 'Sơn gel', p: '150' }], 'Bảng giá đã lưu');
    await page.locator('[data-shop-today]').waitFor();
    const other = await x.open(`#/cua-hang/${id}`, { user: WHO.minh });
    x.ok((await other.locator('[data-shop-prices]').innerText()).includes('Sơn gel'), 'Khách chưa thấy bảng giá');
    const stranger = await x.open(`#/cua-hang/${id}/trang`, { user: WHO.minh });
    x.same(await stranger.locator('[data-shop-form]').count(), 0, 'Người khác mở được trang sửa');
  }],
  ['chủ chưa được xác minh thấy rõ còn thiếu gì, hẹn xác minh; quản trị viên thấy trong danh sách chờ', async (x) => {
    const id = shop(x);
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.quan });
    const box = page.locator('[data-shop-owner]');
    x.ok((await box.innerText()).includes(x.t('shop.unverified')), 'Chưa báo đang chờ xác minh');
    await box.locator('[data-action=ask-visit]').click();
    await x.until(() => storeRow(x, id).verify_asked_at, 'Chưa ghi lời hẹn');
    await page.locator('[data-shop-owner]').getByText(x.t('shop.visitSent')).waitFor();
    x.same(await page.locator('[data-action=ask-visit]').count(), 0, 'Gửi rồi vẫn còn nút');
    const boss = await x.open('#/quan-tri?tab=don-xin', { user: WHO.sep });
    await boss.locator(`[data-visits] a[href="#/cua-hang/${id}"]`).click();
    await boss.locator('[data-action=ask-verify]').click();
    await boss.locator('.sheet [data-action=verify]').click();
    await x.until(() => storeRow(x, id).is_verified && !storeRow(x, id).verify_asked_at, 'Chưa cấp được dấu xác minh');
  }],
  ['web chính chưa bật: không hỏi cột mới và trang cửa hàng như cũ', async (x) => {
    const id = shop(x);
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.quan, host: LIVE });
    x.same([await page.locator('[data-shop-owner], [data-shop-today], [data-shop-prices]').count(), x.s.log.some((r) => /price_list|boost_until|area_only|store_stats|log_store_hit/.test(`${r.path} ${JSON.stringify(r.body)}`))], [0, false], 'Web chính bị đụng tới');
  }],
];
