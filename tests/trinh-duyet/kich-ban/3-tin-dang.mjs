import { TIN, STORE, WHO, PNG } from '../may-chu-gia.mjs';

const main = (page, sel) => page.locator(`#main ${sel}`).first();
const listing = (x, title) => x.s.db.listings.filter((l) => l.title === title);
async function fill(page, title = 'Nồi cơm điện 1.8 lít') {
  const f = page.locator('form[data-post]');
  await f.locator('[name=category]').selectOption('thanh-ly');
  await f.locator('[name=title]').fill(title);
  await f.locator('[name=price]').fill('1.500');
  await f.locator('[name=condition]').selectOption({ index: 1 });
  await f.locator('[name=description]').fill('Nồi còn mới, nấu tốt, giao ở Taipa.');
  await f.locator('[name=phone]').fill('+853 6200 2222');
  return f;
}
async function manage(page, id, sel) {
  if (!await page.evaluate((h) => location.hash === h, `#/tin/${id}`)) await page.evaluate((h) => { location.hash = h; }, `#/tin/${id}`);
  await main(page, `[data-action=manage-listing][data-id="${id}"]`).click();
  await page.locator(`#sheet[open] ${sel}`).click();
}

export default [
  ['đăng tin thiếu trường: chỉ đúng ô thiếu, không gửi', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const f = page.locator('form[data-post]');
    await f.locator('[name=category]').selectOption('thanh-ly');
    await f.locator('[type=submit]').click();
    await f.locator('[name=title][aria-invalid]').waitFor();
    for (const name of ['title', 'condition', 'description', 'phone']) {
      const box = f.locator(`[data-field="${name}"]`);
      x.ok((await box.locator('.error').innerText()).trim(), `Ô ${name} thiếu mà không có lời báo`);
      const by = await box.locator('[aria-invalid]').getAttribute('aria-describedby');
      x.ok(by && await page.locator(`[id="${by.split(' ')[0]}"]`).count(), `Lời báo của ô ${name} không gắn với ô`);
    }
    x.ok(await page.evaluate(() => document.activeElement.matches('[aria-invalid]')), 'Tiêu điểm không về ô sai đầu tiên');
    x.same(x.s.calls(/save_listing/).length, 0, 'Số lần gửi');
  }],
  ['đăng tin đủ, có ảnh: đúng giá, đúng số, mở được tin', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const f = await fill(page);
    await f.locator('input[type=file]').first().setInputFiles({ name: 'anh.png', mimeType: 'image/png', buffer: PNG });
    await f.locator('[data-field=images] img').first().waitFor();
    await f.locator('[type=submit]').click();
    await page.waitForFunction(() => /^#\/tin\/[\w-]{36}$/.test(location.hash));
    await page.getByRole('heading', { name: 'Nồi cơm điện 1.8 lít' }).first().waitFor();
    const [l] = listing(x, 'Nồi cơm điện 1.8 lít');
    x.same([l.price, l.currency, l.status, l.owner_id], [1500, 'MOP', 'published', WHO.minh], 'Tin trên máy chủ (1.500 là một nghìn rưỡi)');
    x.same([x.s.db.listing_images.filter((i) => i.listing_id === l.id).length, x.s.db.contacts.find((c) => c.listing_id === l.id).phone], [1, '+853 6200 2222'], 'Ảnh và số điện thoại');
    await x.go(page, '#/dang-tin?cach=tu-dien');
    x.same(await page.locator('form[data-post] [name=title]').inputValue(), '', 'Đăng xong thì nháp phải trống');
  }],
  // Tin đã tới nơi thì mở lại form là báo đã đăng (13-*, 3-3). Không hỏi được máy chủ thì nháp ở lại, gửi lại vẫn chỉ một tin.
  ...[['trước khi tới máy chủ', 'cut-before'], ['sau khi máy chủ đã ghi, mở lại vẫn chưa hỏi được máy chủ', 'cut-after']].map(([when, kind]) => [`mất mạng ${when} rồi gửi lại: đúng một tin`, async (x) => {
    x.allow(/save_listing|ERR_|network|fetch|listings|500|ApiError/i);
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    let f = await fill(page);
    const cut = x.s.fail(/save_listing/, kind, 99);
    await f.locator('[type=submit]').click();
    await x.toast(page, /./);
    await f.locator('[type=submit]:enabled').waitFor();
    x.same(await f.locator('[name=description]').inputValue(), 'Nồi còn mới, nấu tốt, giao ở Taipa.', 'Chữ đã gõ');
    const unknown = x.s.fail(/GET \/rest\/v1\/listings.*[?&]id=eq/, 500, 99);
    await page.reload(); // người dùng tải lại trang rồi gửi tiếp từ nháp
    await x.ready(page);
    f = page.locator('form[data-post]');
    x.same(await f.locator('[name=title]').inputValue(), 'Nồi cơm điện 1.8 lít', 'Nháp sau khi tải lại');
    cut.left = 0; unknown.left = 0; // có mạng lại
    await f.locator('[type=submit]').click();
    await page.waitForFunction(() => location.hash.startsWith('#/tin/'));
    x.ok(cut.hits > 0, 'Bài thử chưa thật sự cắt mạng');
    x.same(listing(x, 'Nồi cơm điện 1.8 lít').length, 1, 'Số tin trên máy chủ');
  }]),
  ['bấm Đăng hai lần liền: chỉ một tin', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const f = await fill(page);
    x.s.fail(/save_listing/, 'slow', 1, 400);
    await f.locator('[type=submit]').dblclick();
    await page.waitForFunction(() => location.hash.startsWith('#/tin/'));
    x.same([listing(x, 'Nồi cơm điện 1.8 lít').length, x.s.calls(/save_listing/).length], [1, 1], 'Số tin và số lần gửi');
  }],
  ['sửa tin: điền sẵn, lưu đúng, không mất ảnh và số', async (x) => {
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.lan });
    await main(page, `a[href="#/tin/${TIN.xe}/sua"]`).click();
    const f = page.locator('form[data-post]');
    await f.waitFor();
    x.same([await f.locator('[name=price]').inputValue(), await f.locator('[name=phone]').inputValue(), await f.locator('[name=condition]').inputValue()], ['350', '+853 6200 1111', 'Đã qua sử dụng'], 'Giá trị điền sẵn');
    await f.locator('[name=title]').fill('Xe đạp gấp giảm giá');
    await f.locator('[name=price]').fill('300');
    await f.locator('[type=submit]').click();
    await page.getByRole('heading', { name: 'Xe đạp gấp giảm giá' }).first().waitFor();
    const l = x.s.db.listings.find((r) => r.id === TIN.xe);
    x.same([l.price, l.area, l.status, l.category_data.reason, x.s.db.listing_images.filter((i) => i.listing_id === l.id).length], [300, 'taipa', 'published', 'Chuyển nhà', 2], 'Tin sau khi sửa');
  }],
  ['đánh dấu đã bán, người khác hết thấy, mở lại thì thấy', async (x) => {
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.lan });
    const status = () => x.s.db.listings.find((l) => l.id === TIN.xe).status;
    await manage(page, TIN.xe, '[data-action=set-status][data-to=sold]');
    await x.until(() => status() === 'sold', 'Chưa ghi đã bán');
    await main(page, '.notice, [role=status]').waitFor();
    const guest = await x.open('#/kham-pha?q=xe%20dap');
    x.same(await guest.locator(`#main a[href="#/tin/${TIN.xe}"]`).count(), 0, 'Tin đã bán trong kết quả tìm');
    await manage(page, TIN.xe, '[data-action=set-status][data-to=published]');
    await x.until(() => status() === 'published', 'Chưa mở lại');
    await x.go(guest, `#/tin/${TIN.xe}`);
    await guest.getByRole('heading', { name: 'Xe đạp gấp còn tốt' }).first().waitFor();
  }],
  ['gia hạn tin sắp hết và đăng lại tin đã hết hạn', async (x) => {
    const page = await x.open('#/tai-khoan/bai-dang', { user: WHO.lan });
    for (const key of [TIN.sapHet, TIN.hetHan]) {
      await main(page, `[data-action=renew][data-id="${key}"]`).click();
      await x.until(() => { const l = x.s.db.listings.find((r) => r.id === key); return l.status === 'published' && Date.parse(l.expires_at) > Date.now() + 59 * 86400000; }, 'Chưa gia hạn 60 ngày');
      await page.locator(`#main [data-action=renew][data-id="${key}"]`).waitFor({ state: 'detached' });
    }
  }],
  ['xóa tin: hỏi lại trước, xóa xong thì mất', async (x) => {
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.lan });
    await manage(page, TIN.xe, '[data-action=ask-delete]');
    await page.locator('#sheet [data-action=delete-listing]').waitFor();
    x.ok(x.s.db.listings.some((l) => l.id === TIN.xe), 'Xóa khi chưa xác nhận');
    await page.locator('#sheet [data-action=delete-listing]').click();
    await x.until(() => !x.s.db.listings.some((l) => l.id === TIN.xe), 'Chưa xóa');
  }],
  ['yêu thích: lưu, có trong danh sách, tin mất thì báo và dọn được', async (x) => {
    const page = await x.open('#/danh-muc/thanh-ly', { user: WHO.minh });
    const heart = main(page, `[data-action=favorite][data-id="${TIN.xe}"]`);
    await heart.click();
    await main(page, `[data-action=favorite][data-id="${TIN.xe}"][aria-pressed=true]`).waitFor();
    await x.until(() => x.s.db.favorites.length === 1, 'Chưa lưu lên máy chủ');
    await x.go(page, '#/tai-khoan/da-luu');
    await main(page, `a[href="#/tin/${TIN.xe}"]`).waitFor();
    x.s.db.listings.find((l) => l.id === TIN.xe).status = 'sold';
    await page.reload();
    await x.ready(page);
    await page.getByText(x.t('fav.gone', { n: 1 })).waitFor();
    x.same(await page.locator(`#main a[href="#/tin/${TIN.xe}"]`).count(), 0, 'Tin đã bán vẫn nằm trong danh sách');
    await main(page, '[data-action=drop-favorites]').click();
    await x.until(() => !x.s.db.favorites.length, 'Chưa dọn tin đã mất');
    await page.getByText(x.t('account.noFavorites')).waitFor();
  }],
  ['lưu tin khi mất mạng: nút trở về như cũ và có báo', async (x) => {
    x.allow(/favorites|ERR_|fetch|network/i);
    const page = await x.open('#/danh-muc/thanh-ly', { user: WHO.minh });
    x.s.fail(/^POST \/rest\/v1\/favorites/, 'cut-before', 9);
    await main(page, `[data-action=favorite][data-id="${TIN.xe}"]`).click();
    await x.toast(page, x.t('error.network'));
    await main(page, `[data-action=favorite][data-id="${TIN.xe}"][aria-pressed=false]`).waitFor();
  }],
  ['thương gia mở cửa hàng, đăng tin theo cửa hàng', async (x) => {
    const page = await x.open('#/mo-cua-hang', { user: WHO.quan });
    const f = page.locator('form[data-store]');
    await f.locator('[name=name]').fill('Bánh Mì Cô Ba');
    await f.locator('[name=storeType]').selectOption({ index: 1 });
    await f.locator('[name=area]').selectOption('taipa');
    await f.locator('[name=address]').fill('Rua de Bragança 9');
    await f.locator('[name=phone]').fill('+853 6333 2222');
    await f.locator('[type=submit]').click();
    await page.waitForFunction(() => /^#\/cua-hang\/[\w-]{36}$/.test(location.hash));
    await page.getByRole('heading', { name: 'Bánh Mì Cô Ba' }).first().waitFor();
    x.same(x.s.db.stores.length, 2, 'Số cửa hàng');
    await x.go(page, `#/dang-tin?store=${STORE}`);
    x.same(await page.locator('[data-post] [name=storeId]').inputValue(), STORE, 'Cửa hàng chọn sẵn');
    x.ok(!await page.locator('[data-post] [data-field=phone]').isVisible(), 'Tin cửa hàng không hỏi lại số');
  }],
];
