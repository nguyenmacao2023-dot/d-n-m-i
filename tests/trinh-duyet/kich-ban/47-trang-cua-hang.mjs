// Trang cửa hàng theo nghề, xác minh, cho nổi trên bản đồ và số liệu cho chủ quán.
import { WHO, STORE } from '../may-chu-gia.mjs';
import { LIVE } from '../khung.mjs';
import { sideways } from '../do-trang.mjs';

const ago = (hours) => new Date(Date.now() - hours * 3600000).toISOString();
const shop = (x, more = {}) => x.s.addStore({ owner_id: WHO.quan, name: 'May Cô Hà', store_type: 'May vá', area: 'peninsula', address: 'Rua 2', today_note: 'Đang nhận hàng, lấy sau 2 ngày', today_at: ago(1), cover_url: 'assets/photos/macao/dd-mgm-nho.webp',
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
  ['web chính đã bật thương gia: chủ thấy bảng sửa trang, khách thấy dòng hôm nay và bảng giá', async (x) => {
    const id = shop(x);
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.quan, host: LIVE });
    await page.locator('[data-shop-owner]').waitFor();
    x.same([await page.locator('[data-shop-today]').count(), await page.locator('[data-shop-prices]').count()], [1, 1], 'Web chính chưa hiện phần thương gia');
    await page.locator(`a[href="#/cua-hang/${id}/trang"]`).waitFor();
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
    const box = page.locator('[data-shop-boost]');
    await box.locator('[data-action=unboost]').waitFor();
    x.same(await page.locator('[data-action=boost]').count(), 0, 'Hết lượt mà vẫn còn nút');
    x.ok((await box.innerText()).includes(x.t('shop.boost.offNote')), 'Chưa nói rõ tắt rồi thì mai mới bấm lại được');
    const hours = (Date.parse(storeRow(x, id).boost_until) - Date.now()) / 3600000;
    x.ok(hours > 3.9 && hours <= 4, `Sáng ${hours} giờ`);
    await box.locator('[data-action=unboost]').click();
    await x.until(() => storeRow(x, id).boost_until === null, 'Chưa tắt được');
    await box.getByText(x.t('shop.boost.none')).waitFor();
    x.same(await page.locator('[data-action=boost], [data-action=unboost]').count(), 0, 'Tắt rồi vẫn còn nút');
    const other = shop(x);
    const not = await x.open(`#/cua-hang/${other}`, { user: WHO.quan });
    x.same(await not.locator('[data-action=boost], [data-shop-boost]').count(), 0, 'Chưa xác minh mà cho nổi được');
  }],
  ['trang chủ: quán đang nổi hiện kèm dòng hôm nay; hết giờ, bị ẩn hay không ai nổi thì không có mục này', async (x) => {
    const quiet = await x.open('#/', { user: WHO.minh });
    await quiet.locator('[data-later=shops] .shop-card').first().waitFor().catch(() => {});
    x.same(await quiet.locator('[data-boosted]').count(), 0, 'Không ai nổi mà vẫn hiện mục');
    const lit = { is_verified: true, latitude: 22.195, longitude: 113.545, boost_until: ago(-3) };
    const id = shop(x, { ...lit, name: 'Quán Đang Nổi', today_note: 'Nay có bún bò Huế' });
    shop(x, { ...lit, name: 'Quán Hết Giờ', boost_until: ago(1) });
    shop(x, { ...lit, name: 'Quán Bị Ẩn', is_hidden: true });
    const page = await x.open('#/', { user: WHO.quan }); // chủ thấy được cả quán bị ẩn của mình, nhưng trang chủ không đưa lên
    const block = page.locator('[data-boosted]');
    await block.waitFor();
    x.same(await block.locator('h2').innerText(), x.t('home.boosted'), 'Tên mục');
    x.same(await block.locator('.boost-card').count(), 1, 'Chỉ quán còn giờ và không bị ẩn');
    const words = await block.locator('.boost-card').innerText();
    x.ok(words.includes('Quán Đang Nổi') && words.includes('Nay có bún bò Huế'), `Thẻ thiếu chữ: ${words}`);
    const [a, b] = await Promise.all([block.boundingBox(), page.locator('[data-listings]').boundingBox()]);
    x.ok(a.y + a.height <= b.y, 'Mục phải nằm trên danh sách tin mới');
    await block.locator(`a[href="#/cua-hang/${id}"]`).click();
    await page.locator('[data-shop-today]').waitFor();
  }],
  ['trang chủ: mười quán cùng nổi thì xếp một hàng vuốt ngang, mỗi lần mở một thứ tự khác', async (x) => {
    for (let i = 0; i < 10; i += 1) shop(x, { name: `Quán ${i}`, is_verified: true, latitude: 22.195, longitude: 113.545, boost_until: ago(-3) });
    const page = await x.open('#/', { user: WHO.minh, before: () => { let n = 0; Math.random = () => (n++ % 2 ? 0.1 : 0.7); } });
    const cards = page.locator('[data-boosted] .boost-card');
    await cards.first().waitFor();
    x.same(await cards.count(), 10, 'Đủ mười quán');
    x.same(await page.locator('[data-boosted] h2').innerText(), `${x.t('home.boosted')} (10)`, 'Ghi số quán');
    const tops = await cards.evaluateAll((l) => new Set(l.map((e) => Math.round(e.getBoundingClientRect().top))).size);
    x.same(tops, 1, 'Mười quán phải nằm một hàng');
    x.same((await page.evaluate(sideways)).join('; '), '', 'Trang chủ tràn ngang');
    const names = await cards.locator('.boost-name').allInnerTexts();
    x.ok(names.join() !== [...Array(10).keys()].map((i) => `Quán ${i}`).join(), `Chưa xáo thứ tự: ${names}`);
  }],
  ['bản đồ: chạm vào quán thấy dòng hôm nay', async (x) => {
    const id = shop(x, { is_verified: true, latitude: 22.195, longitude: 113.545, boost_until: ago(-3), today_note: 'Nay có bún bò Huế' });
    const page = await x.open('#/ban-do', { user: WHO.minh });
    await page.locator(`.vm-boost[data-pin="${id}"]`).click();
    await page.locator('[data-chosen]').getByText('Nay có bún bò Huế').waitFor();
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
  ['ảnh đã làm hiện đủ cỡ và bấm vào thì xem to được', async (x) => {
    const id = shop(x, { gallery: [`${WHO.quan}/do1.jpg`, `${WHO.quan}/do2.jpg`] });
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.minh });
    const first = page.locator('[data-shop-photos] img').first();
    await first.waitFor({ state: 'attached' });
    const box = await page.locator('[data-shop-photos] .photo').first().boundingBox();
    x.ok(box && box.width > 80 && box.height > 80, `Ảnh bị xẹp: ${JSON.stringify(box)}`);
    await page.locator('[data-shop-photos] [data-action=view-photo]').first().click();
    x.same(await page.locator('.sheet.is-viewer .gallery-item img').count(), 2, 'Không mở được ảnh to');
  }],
  ['màn hẹp 320: giá ngắn nằm một dòng dù tên món rất dài', async (x) => {
    const id = shop(x, { price_list: [{ n: 'Lên gấu quần jean và quần tây loại vải dày nhiều lớp', p: '30' }] });
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.minh, width: 320 });
    const lines = await page.locator('[data-shop-prices] li b').evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size; });
    x.same(lines, 1, 'Giá ngắn bị bẻ dòng');
  }],
  ['màn hẹp 320: trang sửa có ô tên đủ rộng, ảnh xếp nhỏ ba cột', async (x) => {
    const id = shop(x, { gallery: [1, 2, 3].map((i) => `${WHO.quan}/do${i}.jpg`) });
    const page = await x.open(`#/cua-hang/${id}/trang`, { user: WHO.quan, width: 320 });
    const name = await page.locator('[data-shop-form] [data-row] [name=n]').first().boundingBox();
    x.ok(name.width >= 130, `Ô tên chỉ rộng ${Math.round(name.width)}px`);
    const tops = await page.locator('[data-shop-form] .compose-media > div').evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().top)));
    x.same([tops.length, new Set(tops).size], [3, 1], 'Ảnh không xếp một hàng ba');
  }],
  ['chưa ghim vị trí thì không cho phí lượt cho nổi', async (x) => {
    const id = shop(x, { is_verified: true });
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.quan });
    x.same(await page.locator('[data-action=boost]').count(), 0, 'Vẫn bấm được khi chưa lên bản đồ');
    await page.locator(`[data-shop-boost] a[href="#/cua-hang/${id}/sua"]`).waitFor();
  }],
  ['quán làm tại nhà: tin của quán không có nút đường đi, trang bản đồ không chỉ điểm giả', async (x) => {
    const id = shop(x, { name: 'Móng Chị Vy', store_type: 'Làm đẹp', is_verified: true, area_only: true, address: '', area: 'taipa' });
    x.s.addListing({ owner_id: WHO.quan, store_id: id, category_id: 'thanh-ly', title: 'Bộ sơn gel', price: 100, area: 'taipa' });
    const item = x.s.db.listings.at(-1).id;
    const page = await x.open(`#/tin/${item}`, { user: WHO.minh });
    await page.locator('.action-bar').waitFor();
    x.same(await page.locator('[data-action=location]').count(), 0, 'Còn nút đường đi tới quán không có địa chỉ');
    await x.go(page, `#/ban-do/${id}`);
    await page.locator('#main .law-facts').waitFor();
    x.same([await page.locator('#main [data-spot]').count(), await page.locator('#main [data-stops] a').count()], [0, 0], 'Vẫn chỉ một điểm không phải nhà họ');
    x.ok((await page.locator('#main').innerText()).includes(x.t('shop.map.checkedHome')), 'Vẫn ghi đã kiểm tra địa chỉ dù không có địa chỉ');
  }],
  ['nhiều nơi cùng nổi sát nhau thì nhãn không đè lên nhau', async (x) => {
    ['Trọ Cô Ánh', 'Phở Gia Đình', 'Tạp Hóa Bé Na', 'Sửa Máy Tín'].forEach((name, i) => shop(x, { name, is_verified: true, latitude: 22.2090 + i * 0.0006, longitude: 113.5490 + i * 0.0007, boost_until: ago(-20) }));
    const page = await x.open('#/ban-do', { user: WHO.minh });
    await page.locator('.vm-boost').nth(3).waitFor();
    const clash = await page.evaluate(() => {
      const shown = (e) => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden';
      const boxes = [...document.querySelectorAll('.vm-boost-tag, .vm-boost-face')].filter(shown).map((e) => ({ own: e.parentElement, r: e.getBoundingClientRect(), tag: e.className === 'vm-boost-tag' }));
      return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.own !== b.own && (a.tag || b.tag) && a.r.left < b.r.right - 1 && a.r.right > b.r.left + 1 && a.r.top < b.r.bottom - 1 && a.r.bottom > b.r.top + 1).map(() => 1)).length;
    });
    x.same(clash, 0, 'Nhãn nơi đang nổi đè lên nhau');
    x.ok(await page.locator('.vm-boost-tag:visible').count() >= 1, 'Ẩn hết nhãn');
  }],
  ['dịch vụ tại nhà chưa tích "chỉ hiện theo khu": nhắc chủ tích, chưa cho nổi', async (x) => {
    const id = shop(x, { store_type: 'Dịch vụ tại nhà', is_verified: true, latitude: 22.19, longitude: 113.54 });
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.quan });
    const box = page.locator('[data-shop-boost]');
    x.ok((await box.innerText()).includes(x.t('shop.boost.needHome')), 'Không nói phải tích ô nào');
    x.same(await box.locator('[data-action=boost]').count(), 0, 'Cho nổi được dù chưa lên bản đồ');
  }],
  ['quán chưa có ảnh: chủ được nhắc thêm ảnh bìa, bấm là tới đúng ô; chưa cho nổi để khỏi phí lượt', async (x) => {
    const id = shop(x, { is_verified: true, latitude: 22.195, longitude: 113.545, cover_url: null });
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.quan });
    const note = page.locator('[data-need-photo]');
    x.ok((await note.innerText()).includes(x.t('shop.photo.hidden')), 'Không nói quán chưa hiện vì thiếu ảnh');
    const box = page.locator('[data-shop-boost]');
    x.ok((await box.innerText()).includes(x.t('shop.boost.needPhoto')), 'Không nói phải thêm ảnh mới cho nổi');
    x.same(await box.locator('[data-action=boost]').count(), 0, 'Cho nổi được dù không hiện trên bản đồ');
    const guest = await x.open(`#/cua-hang/${id}`, { user: WHO.minh });
    x.same(await guest.locator('[data-need-photo]').count(), 0, 'Khách thấy lời nhắc của chủ');
    await note.locator('a').click();
    await x.until(() => page.evaluate(() => { const r = document.querySelector('[data-store] [data-field=cover]')?.getBoundingClientRect(); return r && r.top >= 0 && r.bottom <= innerHeight; }), 'Bấm Thêm ảnh bìa mà không tới ô ảnh bìa');
    x.ok((await page.locator('[data-field=cover]').innerText()).includes(x.t('store.coverMap')), 'Ô ảnh bìa không nói để làm gì');
  }],
  ['lời nhắc ảnh bìa: có ảnh hoặc làm tại nhà thì không nhắc; chưa xác minh thì nói sau khi xác minh', async (x) => {
    const at = { latitude: 22.195, longitude: 113.545, cover_url: null };
    for (const [more, want] of [[{ is_verified: true, cover_url: 'assets/photos/macao/dd-mgm.webp' }, ''], [{ is_verified: true, logo_url: 'assets/photos/macao/dd-mgm.webp' }, ''],
      [{ is_verified: true, store_type: 'Dịch vụ tại nhà', area_only: true }, ''], [{ is_verified: false }, 'shop.photo.beforeVerify']]) {
      const page = await x.open(`#/cua-hang/${shop(x, { ...at, ...more })}`, { user: WHO.quan });
      await page.locator('[data-shop-owner]').waitFor();
      const note = page.locator('[data-need-photo]');
      x.same(await note.count(), want ? 1 : 0, `Lời nhắc: ${JSON.stringify(more)}`);
      if (want) x.ok((await note.innerText()).includes(x.t(want)), 'Sai lời nhắc');
    }
  }],
  ['bản đồ các nhà nói rõ là vị trí gần đúng', async (x) => {
    const id = shop(x, { name: 'Trọ Cô Ánh', store_type: 'Nhà trọ', is_verified: true });
    x.s.addListing({ owner_id: WHO.quan, store_id: id, category_id: 'tim-tro', title: 'A', price: 1200, area: 'peninsula', category_data: { roomKind: 'Cho thuê', place: { name: 'Iao Hon', lat: 22.209, lng: 113.55, near: true } } });
    const page = await x.open(`#/cua-hang/${id}/nha`, { user: WHO.minh });
    x.ok((await page.locator('#main').innerText()).includes(x.t('shop.rent.approx')), 'Để khách tưởng ghim đúng nhà');
  }],
  ['lọc Nhà trọ: lời ghi khớp với việc ghim chủ trọ, chủ hết phòng thì nói rõ', async (x) => {
    const id = shop(x, { name: 'Trọ Cô Ánh', store_type: 'Nhà trọ', is_verified: true, latitude: 22.195, longitude: 113.545 });
    const page = await x.open('#/ban-do?muc=nha-tro', { user: WHO.minh });
    const card = page.locator(`[data-card="${id}"]`);
    await card.waitFor();
    x.ok((await card.innerText()).includes(x.t('shop.map.full')), 'Không nói đang hết chỗ');
    const words = await page.locator('#main').innerText();
    x.ok(!words.includes('không ghim chỗ ở của ai'), 'Vẫn nói không ghim chỗ ở của ai');
  }],
  ['nhà trọ chưa đăng phòng nào: khách vẫn thấy mục phòng và biết là đang trống tin', async (x) => {
    const id = shop(x, { name: 'Trọ Cô Ánh', store_type: 'Nhà trọ' });
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.minh });
    x.ok((await page.locator('[data-shop-rooms]').innerText()).includes(x.t('shop.rent.empty')), 'Khách không thấy gì về phòng');
  }],
  ['xóa cửa hàng thì ảnh đã làm cũng bị xóa khỏi kho ảnh', async (x) => {
    const paths = [`${WHO.quan}/do1.jpg`, `${WHO.quan}/do2.jpg`];
    const id = shop(x, { gallery: paths });
    for (const path of paths) x.s.db.files.push({ bucket: 'listing-images', path, owner: WHO.quan });
    const page = await x.open(`#/cua-hang/${id}/sua`, { user: WHO.quan });
    await page.click('[data-action=ask-delete-store]');
    await page.click('[data-action=delete-store]');
    await x.until(() => !storeRow(x, id), 'Chưa xóa được cửa hàng');
    await x.until(() => !x.s.db.files.some((f) => paths.includes(f.path)), 'Ảnh đã làm còn nằm trong kho');
  }],
  ['hẹn xác minh: chủ hủy được; quán đang ẩn không nằm trong danh sách chờ', async (x) => {
    const id = shop(x, { name: 'Quán Chờ', verify_asked_at: ago(1) });
    shop(x, { name: 'Quán Đang Ẩn', verify_asked_at: ago(1), is_hidden: true });
    const home = shop(x, { name: 'Tại Nhà', verify_asked_at: ago(1), area_only: true, address: '', area: 'taipa' });
    const admin = await x.open('#/quan-tri?tab=don-xin', { user: WHO.sep });
    const list = admin.locator('[data-visits]');
    await list.waitFor();
    x.ok(!(await list.innerText()).includes('Quán Đang Ẩn'), 'Quán đang ẩn vẫn nằm trong danh sách, không xử lý được');
    x.ok(!(await list.locator(`a[href="#/cua-hang/${home}"]`).innerText()).includes('·'), 'Thừa dấu chấm khi không có địa chỉ');
    const owner = await x.open(`#/cua-hang/${id}`, { user: WHO.quan });
    await owner.click('[data-action=cancel-visit]');
    await x.until(() => storeRow(x, id).verify_asked_at === null, 'Không hủy được hẹn');
    await owner.locator('[data-action=ask-visit]').waitFor();
  }],
  ['bản đồ đang mở tự cập nhật khi chủ trọ gạt hết phòng', async (x) => {
    const id = shop(x, { name: 'Trọ Cô Ánh', store_type: 'Nhà trọ', is_verified: true, latitude: 22.195, longitude: 113.545, boost_until: ago(-20) });
    const room = (title) => x.s.addListing({ owner_id: WHO.quan, store_id: id, category_id: 'tim-tro', title, price: 1200, area: 'peninsula', category_data: { roomKind: 'Cho thuê', place: { name: 'Iao Hon', lat: 22.2095, lng: 113.5495, near: true } } });
    room('Một'); room('Hai');
    const page = await x.open('#/ban-do', { user: WHO.minh });
    const tag = page.locator(`.vm-boost[data-pin="${id}"] .vm-boost-tag`);
    x.ok((await tag.innerText()).includes(x.t('shop.map.free', { n: 2 })), 'Chưa thấy 2 chỗ trống');
    x.s.db.listings.find((l) => l.title === 'Một').is_available = false;
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await x.until(async () => (await tag.innerText()).includes(x.t('shop.map.free', { n: 1 })), 'Bản đồ vẫn ghi số cũ');
  }],
  ['tiệm không phải quán ăn thì không bị gọi là "quán" ở phần của chủ', async (x) => {
    const id = shop(x, { latitude: 22.195, longitude: 113.545 });
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.quan });
    const owner = page.locator('[data-shop-owner]');
    const seen = [await owner.innerText()];
    storeRow(x, id).is_verified = true;
    const after = await x.open(`#/cua-hang/${id}`, { user: WHO.quan });
    await after.click('[data-action=boost]');
    await after.locator('.toast').first().waitFor();
    await after.locator('[data-shop-boost] [data-action=unboost]').waitFor();
    seen.push(await after.locator('[data-shop-owner]').innerText(), await after.locator('.toast').first().innerText());
    await after.click('[data-shop-boost] [data-action=unboost]');
    await after.locator('[data-shop-boost]').getByText(x.t('shop.boost.none')).waitFor();
    seen.push(await after.locator('[data-shop-owner]').innerText());
    await x.go(after, `#/cua-hang/${id}/trang`);
    seen.push(await after.locator('#main').innerText());
    x.same(seen.join('\n').split('\n').filter((line) => /quán/i.test(line)), [], 'Còn chữ "quán"');
  }],
  ['nhà trọ không bị ghi "Đã đóng cửa"; tiệm khác vẫn báo mở hay đóng', async (x) => {
    const closed = [[], [], [], [], [], [], []];
    const rent = shop(x, { name: 'Trọ Cô Ánh', store_type: 'Nhà trọ', opening_hours: closed });
    const sew = shop(x, { opening_hours: closed });
    const page = await x.open(`#/cua-hang/${rent}`, { user: WHO.minh });
    x.same(await page.locator('#main .open-state').count(), 0, 'Nhà trọ vẫn báo đóng cửa');
    const bare = shop(x, { name: 'Trọ Cô Bình', store_type: 'Nhà trọ' });
    await x.go(page, `#/cua-hang/${bare}`);
    x.same(await page.locator('#main .store-hours').count(), 0, 'Nhà trọ chưa ghi giờ mà vẫn hiện dòng "chưa cập nhật giờ mở cửa"');
    await x.go(page, `#/cua-hang/${sew}`);
    x.same(await page.locator('#main .store-card .open-state.is-closed').count(), 1, 'Tiệm may mất dòng đóng cửa');
  }],
  ['bấm từ bản đồ: thấy dòng hôm nay, nhà trọ nằm ở nhóm Nhà trọ, không nằm chung với khách sạn', async (x) => {
    const id = shop(x, { name: 'Trọ Cô Ánh', store_type: 'Nhà trọ', is_verified: true, latitude: 22.195, longitude: 113.545, today_note: 'Còn 2 giường nữ' });
    const page = await x.open(`#/ban-do/${id}`, { user: WHO.minh });
    x.ok((await page.locator('[data-shop-today]').innerText()).includes('Còn 2 giường nữ'), 'Trang trên bản đồ thiếu dòng hôm nay');
    const facts = await page.locator('#main .law-facts').innerText();
    x.same([facts.includes(x.t('vm.group.nha-tro')), facts.includes(x.t('vm.group.luu-tru'))], [true, false], `Nhóm của nhà trọ: ${facts}`);
    x.same(x.t('vm.group.luu-tru'), 'Khách sạn & resort', 'Tên nhóm khách sạn như cũ');
  }],
  ['chủ thấy nút sửa trang trước số liệu; nhà trọ thì phòng nằm trên phần của chủ và bảng giá', async (x) => {
    const id = shop(x, { name: 'Trọ Cô Ánh', store_type: 'Nhà trọ' });
    x.s.addListing({ owner_id: WHO.quan, store_id: id, category_id: 'tim-tro', title: 'Giường nữ', price: 1200, area: 'peninsula', category_data: { roomKind: 'Cho thuê', place: { name: 'Iao Hon' } } });
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.quan });
    const top = async (selector) => (await page.locator(selector).first().boundingBox()).y;
    const [edit, stats, rooms, owner, prices] = [await top(`a[href="#/cua-hang/${id}/trang"]`), await top('[data-shop-stats]'), await top('[data-shop-rooms]'), await top('[data-shop-owner]'), await top('[data-shop-prices]')];
    x.ok(edit < stats, `Nút sửa trang nằm dưới số liệu (${edit} > ${stats})`);
    x.ok(rooms < owner && rooms < prices, `Phòng nằm quá thấp (phòng ${rooms}, chủ ${owner}, giá ${prices})`);
  }],
  ['bản đồ tất cả các nhóm không đọc phòng nên không được nói là hết chỗ', async (x) => {
    const id = shop(x, { name: 'Trọ Cô Ánh', store_type: 'Nhà trọ', is_verified: true, latitude: 22.195, longitude: 113.545 });
    x.s.addListing({ owner_id: WHO.quan, store_id: id, category_id: 'tim-tro', title: 'Giường', price: 1200, area: 'peninsula', category_data: { roomKind: 'Cho thuê', place: { name: 'Iao Hon' } } });
    const page = await x.open('#/ban-do?kieu=tat', { user: WHO.minh });
    const card = page.locator(`[data-card="${id}"]`);
    await card.waitFor();
    const words = await card.innerText();
    x.ok(!words.includes(x.t('shop.map.full')), `Còn 1 chỗ mà ghi hết: ${words}`);
  }],
  ['còn đang nổi (qua nửa đêm) thì không mời bấm nổi nữa, kẻo mất lượt của ngày mới', async (x) => {
    const id = shop(x, { is_verified: true, latitude: 22.19, longitude: 113.54, boost_until: ago(-3), boost_day: '2020-01-01' });
    const page = await x.open(`#/cua-hang/${id}`, { user: WHO.quan });
    const box = page.locator('[data-shop-boost]');
    x.same([await box.locator('[data-action=unboost]').count(), await box.locator('[data-action=boost]').count()], [1, 0], 'Nút tắt và nút nổi');
  }],
  ['lưu lại đúng dòng hôm nay thì được tính là tin mới', async (x) => {
    const id = shop(x, { today_at: ago(23) });
    const before = storeRow(x, id).today_at;
    const page = await x.open(`#/cua-hang/${id}/trang`, { user: WHO.quan });
    await page.click('[data-shop-form] [type=submit]');
    await x.until(() => storeRow(x, id).today_at !== before, 'Giờ của dòng hôm nay vẫn cũ, một tiếng nữa là mất');
  }],
  ['chọn "Dịch vụ tại nhà" rồi đổi nghề khác: dấu tích giúp được bỏ lại', async (x) => {
    const page = await x.open('#/mo-cua-hang', { user: WHO.quan });
    const tick = page.locator('[name=areaOnly]');
    await page.locator('[name=storeType]').selectOption('Dịch vụ tại nhà');
    x.ok(await tick.isChecked(), 'Không tích sẵn');
    await page.locator('[name=storeType]').selectOption('May vá');
    x.same([await tick.isChecked(), await page.locator('[data-field=address]').isVisible()], [false, true], 'Dấu tích còn, địa chỉ vẫn bị giấu');
  }],
];
