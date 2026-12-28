// Trang cửa hàng theo nghề, xác minh, cho nổi trên bản đồ và số liệu cho chủ quán.
import { WHO, STORE } from '../may-chu-gia.mjs';
import { LIVE } from '../khung.mjs';
import { sideways } from '../do-trang.mjs';

const ago = (hours) => new Date(Date.now() - hours * 3600000).toISOString();
const shop = (x, more = {}) => x.s.addStore({ owner_id: WHO.quan, name: 'May Cô Hà', store_type: 'May vá', area: 'peninsula', address: 'Rua 2', today_note: 'Đang nhận hàng, lấy sau 2 ngày', today_at: ago(1),
  price_list: [{ n: 'Lên gấu quần', p: '30' }, { n: 'Thay khóa áo', p: 'từ 50' }], gallery: [`${WHO.quan}/do1.jpg`], ...more });
const asks = () => Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'default' }); // máy chưa hỏi quyền lần nào
const iphone = () => { delete window.PushManager; Object.defineProperty(navigator, 'standalone', { configurable: true, get: () => false }); }; // Safari, chưa thêm vào Màn hình chính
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
  ['nhà trọ: phòng gom theo từng nhà, chủ gạt còn hay hết ngay trên trang, thêm phòng từ đó', async (x) => {
    const id = shop(x, { name: 'Trọ Cô Ánh', store_type: 'Nhà trọ', price_list: [], gallery: [] });
    const room = (title, name, more = {}) => x.s.addListing({ owner_id: WHO.quan, store_id: id, category_id: 'tim-tro', title, price: 1200, area: 'peninsula', category_data: { roomKind: 'Cho thuê', roomType: 'Giường ghép', place: { name } }, ...more });
    const first = room('Giường nữ Iao Hon', 'Iao Hon, tầng 4', { published_at: ago(72) });
    room('Phòng đơn Iao Hon', 'Iao Hon, tầng 4', { published_at: ago(48) });
    room('Phòng Toi San', 'Toi San');
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.quan });
    const houses = page.locator('[data-house]');
    x.same(await houses.locator('h3').allInnerTexts(), [x.t('shop.rent.house', { n: 1 }) + ' · Iao Hon, tầng 4', x.t('shop.rent.house', { n: 2 }) + ' · Toi San'], 'Gom theo nhà');
    x.ok((await page.locator('[data-shop-rooms]').innerText()).includes(x.t('shop.rent.summary', { h: 2, n: 3 })), 'Thiếu dòng đếm chỗ trống');
    await page.locator(`[data-room="${first}"] [data-action=set-available]`).click();
    await x.until(() => x.s.db.listings.find((l) => l.id === first).is_available === false, 'Chưa gạt được sang đã thuê');
    await page.locator('[data-shop-rooms]').getByText(x.t('shop.rent.summary', { h: 2, n: 2 })).waitFor();
    const guest = await x.open(`#/cua-hang/${id}`, { user: WHO.minh });
    x.same([await guest.locator('[data-action=set-available]').count(), await guest.locator('[data-house]').count()], [0, 2], 'Khách không gạt được');
    await page.locator('[data-shop-rooms] a[href*="category=tim-tro"]').click();
    await page.locator('[data-post] [name=storeId]').waitFor();
    x.same([await page.inputValue('[data-post] [name=storeId]'), await page.inputValue('[data-post] [name=category]')], [id, 'tim-tro'], 'Biểu mẫu chưa chọn sẵn quán và loại tin');
  }],
  ['cho nổi: chủ đã xác minh bấm một lượt mỗi ngày; chưa xác minh thì không có nút', async (x) => {
    const id = shop(x, { is_verified: true, latitude: 22.195, longitude: 113.545 });
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.quan });
    await page.click('[data-action=boost]');
    await x.until(() => storeRow(x, id).boost_until, 'Chưa cho nổi');
    await page.locator('[data-shop-boost]').getByText(x.t('shop.boost.none')).waitFor();
    x.same(await page.locator('[data-action=boost]').count(), 0, 'Hết lượt mà vẫn còn nút');
    const other = shop(x);
    const not = await x.open(`#/cua-hang/${other}`, { user: WHO.quan });
    x.same(await not.locator('[data-action=boost], [data-shop-boost]').count(), 0, 'Chưa xác minh mà cho nổi được');
  }],
  ['bản đồ: nơi đang nổi sáng to kèm số phòng còn trống; bấm vào thì sang trang chủ trọ', async (x) => {
    const id = shop(x, { name: 'Trọ Cô Ánh', store_type: 'Nhà trọ', is_verified: true, latitude: 22.195, longitude: 113.545, boost_until: ago(-20) });
    const room = (title, price, more = {}) => x.s.addListing({ owner_id: WHO.quan, store_id: id, category_id: 'tim-tro', title, price, area: 'peninsula', category_data: { roomKind: 'Cho thuê', place: { name: 'Iao Hon', lat: 22.2095, lng: 113.5495, near: true } }, ...more });
    room('Giường một', 1200); room('Giường hai', 1500); room('Giường đã thuê', 900, { is_available: false });
    const page = await x.open('#/ban-do', { user: WHO.minh });
    const lit = page.locator(`.vm-boost[data-pin="${id}"]`);
    await lit.waitFor();
    const covered = () => page.evaluate(() => { const parts = [...document.querySelectorAll('.vm-boost-face, .vm-boost-tag')].map((e) => e.getBoundingClientRect()); return [...document.querySelectorAll('.vm-room > span')].filter((e) => { const r = e.getBoundingClientRect(); return parts.some((b) => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top); }).length; });
    x.same(await covered(), 0, 'Ô số phòng chồng lên nơi đang nổi');
    const words = `Trọ Cô Ánh ✔ ${x.t('shop.map.free', { n: 2 })} · ${x.t('land.from', { price: '1.200' })}`;
    x.same((await lit.innerText()).replace(/\s+/g, ' ').replace('🏠 ', ''), words, 'Nhãn nơi đang nổi');
    await lit.click();
    const chosen = page.locator('[data-chosen]');
    x.ok((await chosen.innerText()).includes(x.t('shop.map.free', { n: 2 })), 'Thẻ chọn thiếu số phòng trống');
    await chosen.locator(`a[href="#/cua-hang/${id}"]`).first().waitFor();
    await x.go(page, '#/ban-do?muc=nha-tro');
    x.same(await page.locator(`[data-card="${id}"]`).count(), 1, 'Chọn Nhà trọ phải thấy chủ trọ');
  }],
  ['chủ trọ có nhiều nhà: bản đồ đánh số từng nhà kèm số chỗ trống', async (x) => {
    const id = shop(x, { name: 'Trọ Cô Ánh', store_type: 'Nhà trọ', is_verified: true });
    const room = (title, name, lat, more = {}) => x.s.addListing({ owner_id: WHO.quan, store_id: id, category_id: 'tim-tro', title, price: 1200, area: 'peninsula', category_data: { roomKind: 'Cho thuê', place: { name, lat, lng: 113.5495, near: true } }, ...more });
    room('A', 'Iao Hon', 22.2095, { published_at: ago(72) }); room('B', 'Toi San', 22.205);
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.minh });
    await page.click(`a[href="#/cua-hang/${id}/nha"]`);
    await page.locator('[data-house-map] .vm-pin').nth(1).waitFor();
    x.same(await page.locator('[data-house-map] .vm-pin').allInnerTexts().then((l) => l.map((v) => v.trim()).sort()), ['1', '2'], 'Ghim đánh số');
    x.ok((await page.locator('#main').innerText()).includes(x.t('shop.rent.summary', { h: 2, n: 2 })), 'Thiếu dòng tổng');
    x.same(await page.locator('[data-house] h3').allInnerTexts(), [x.t('shop.rent.house', { n: 1 }) + ' · Iao Hon', x.t('shop.rent.house', { n: 2 }) + ' · Toi San'], 'Danh sách nhà');
    x.same(await page.locator('[data-house] .room-state').allInnerTexts(), ['Còn phòng', 'Còn phòng'], 'Phòng phải ghi rõ còn hay hết');
  }],
  ['làm tại nhà: tích một ô thì không cần địa chỉ, trang quán chỉ hiện khu', async (x) => {
    const page = await x.open('#/mo-cua-hang', { user: WHO.quan });
    const form = page.locator('[data-store]');
    await form.locator('[name=name]').fill('Cô Mai may vá');
    await form.locator('[name=storeType]').selectOption('May vá');
    await form.locator('[name=area]').selectOption('taipa');
    await form.locator('[name=areaOnly]').check();
    x.same([await form.locator('[name=address]').isVisible(), await form.locator('[name=pin]').isVisible()], [false, false], 'Vẫn hỏi địa chỉ');
    await form.locator('[name=phone]').fill('66123456');
    await form.locator('[type=submit]').click();
    await x.until(() => x.s.db.stores.some((r) => r.name === 'Cô Mai may vá'), 'Chưa mở được');
    const row = x.s.db.stores.find((r) => r.name === 'Cô Mai may vá');
    x.same([row.area_only, row.address, row.latitude], [true, '', null], 'Vẫn lưu địa chỉ');
    await page.locator('[data-area-only]').waitFor();
    x.same(await page.locator('[data-action=location]').count(), 0, 'Còn nút xem đúng nhà');
  }],
  ['số liệu: chủ quán thấy số người xem, gọi, chỉ đường trong 7 ngày; mỗi người tính một lần một ngày', async (x) => {
    const id = shop(x, { phone: '+85366123456', latitude: 22.195, longitude: 113.545 });
    const counted = () => JSON.stringify(x.s.db.store_stats.map((r) => [r.views, r.contacts, r.directions]));
    for (let again = 0; again < 2; again++) {
      const page = await x.open(`#/cua-hang/${id}`, { user: WHO.minh });
      await page.context().route(/openstreetmap\.org\/export|google\.com\/maps/, (r) => r.fulfill({ contentType: 'text/html', body: '' })); // bản đồ ngoài: trả trang trống
      await page.click('[data-action=location]');
      await page.locator('.sheet a[href*="google.com/maps"]').click();
      await x.go(page, `#/cua-hang/${id}/lien-he`);
      await page.locator('.contact-row a[href^="tel:"]').click();
    }
    await x.until(() => counted() === '[[1,1,1]]', `Đếm sai: ${counted()}`);
    const mine = await x.open(`#/cua-hang/${id}`, { user: WHO.quan });
    const box = mine.locator('[data-shop-stats]');
    const [card, words] = await Promise.all([mine.locator('[data-shop-owner]').boundingBox(), box.locator('h2').boundingBox()]);
    x.ok(words.x - card.x >= 12, 'Chữ dính mép khung của chủ quán');
    x.same(await box.locator('b').allInnerTexts(), ['1', '1', '1'], 'Chủ quán thấy sai số');
    x.same(counted(), '[[1,1,1]]', 'Chủ xem quán của mình cũng bị đếm');
    x.same((await mine.evaluate(sideways)).join('; '), '', 'Trang chủ quán tràn ngang');
  }],
  ['theo dõi xong thì được mời bật thông báo; bấm Để sau thì không hỏi lại', async (x) => {
    const id = shop(x, { name: 'Trọ Cô Ánh' });
    const other = shop(x);
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.minh, before: asks });
    await page.click(`[data-action=follow][data-id="${id}"]`);
    const invite = page.locator('.sheet [data-follow-push]');
    await invite.waitFor();
    x.same(await page.locator('#toast.show').count(), 0, 'Thông báo nổi đè lên bảng mời');
    x.ok((await page.locator('.sheet h2').innerText()).includes(x.t('shop.push.title', { name: 'Trọ Cô Ánh' })), 'Tiêu đề lời mời');
    await invite.locator('[data-action=follow-push-later]').click();
    await x.go(page, `#/cua-hang/${other}`);
    await page.click(`[data-action=follow][data-id="${other}"]`);
    await x.until(() => x.s.db.store_follows.some((f) => f.user_id === WHO.minh && f.store_id === other), 'Chưa theo dõi được');
    await page.waitForTimeout(300);
    x.same(await page.locator('.sheet[open]').count(), 0, 'Hỏi lại ngay sau khi bấm Để sau');
  }],
  ['theo dõi trên iPhone: chỉ cách thêm vào Màn hình chính trước', async (x) => {
    const id = shop(x);
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.minh, before: iphone });
    await page.click(`[data-action=follow][data-id="${id}"]`);
    const invite = page.locator('.sheet [data-follow-push]');
    await invite.waitFor();
    x.same(await invite.locator('li').allInnerTexts(), ['push.install1', 'push.install2', 'push.install3'].map((k) => x.t(k)), 'Thiếu hướng dẫn cho iPhone');
    x.same(await invite.locator('[data-action=follow-push]').count(), 0, 'iPhone chưa cài thì không có nút bật');
  }],
];
