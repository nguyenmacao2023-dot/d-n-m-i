import { TIN, POST, STORE, WHO, id } from '../may-chu-gia.mjs';

const main = (page, sel) => page.locator(`#main ${sel}`).first();
const gateOpen = (page) => page.locator('#sheet[open] [data-gate=in], #sheet[open] form[data-auth=in]').first().waitFor();
const count = async (x, page, n) => page.locator('#main [data-results]').getByText(x.t('list.count', { n }), { exact: true }).waitFor();

export default [
  ['xem trang chủ, tìm, mở tin', async (x) => {
    const page = await x.open('#/');
    const box = page.locator('#main [data-search] input[name=q]').first();
    await box.fill('xe dap'); // gõ không dấu
    await box.press('Enter');
    await main(page, `[data-results] a[href="#/tin/${TIN.xe}"]`).click();
    await page.getByRole('heading', { name: 'Xe đạp gấp còn tốt' }).first().waitFor();
    const text = await page.locator('#main').innerText();
    x.ok(/350/.test(text) && text.includes('Xe chạy êm'), 'Trang tin thiếu giá hoặc mô tả');
  }],
  ['tìm không thấy thì nói rõ và có lối ra', async (x) => {
    const page = await x.open('#/kham-pha?q=khongcogihet');
    await page.getByText(x.t('feed.noMatch')).waitFor();
    await page.getByRole('link', { name: x.t('search.clear') }).click();
    await main(page, `[data-results] a[href^="#/"]`).waitFor();
  }],
  ['lọc theo giá và sắp xếp đúng, xóa lọc trả lại đủ', async (x) => {
    const page = await x.open('#/danh-muc/thanh-ly');
    await count(x, page, 23);
    await main(page, '[data-open-filters]').click();
    const form = page.locator('[data-filter-form]');
    await form.locator('[name=min]').fill('150');
    await form.locator('[name=max]').fill('100'); // nhập ngược: ứng dụng tự đổi chỗ
    await form.locator('[name=sort]').selectOption('gia_tang');
    await form.locator('button.btn-primary, button:not([type=button])').last().click();
    await count(x, page, 7); // 100..150 gồm 6 tin đồ và chiếc bàn 120
    const hrefs = await page.locator('#main [data-results] a[href^="#/tin/"]').evaluateAll((a) => [...new Set(a.map((e) => e.hash))]);
    x.same(hrefs[0], `#/tin/${id(410)}`, 'Tin rẻ nhất phải đứng đầu');
    await main(page, '[data-open-filters]').click();
    await page.locator('[data-filter-form] [data-clear]').click();
    await count(x, page, 23);
  }],
  ['khu vực đã chọn lọc danh sách, chọn lại Tất cả thì hết lọc', async (x) => {
    const page = await x.open('#/danh-muc/thanh-ly', { store: { area: 'coloane' } });
    await page.locator('#main [data-results]').getByText(x.t('list.countIn', { n: 1, area: x.t('area.coloane') })).waitFor();
    await main(page, '[data-action=menu]').click();
    await page.locator('#sheet [data-action=area]').click();
    await page.locator('#sheet [data-action=set-area][data-id=""]').click();
    await count(x, page, 23);
  }],
  ['Back giữ bộ lọc và chỗ đang cuộn', async (x) => {
    const page = await x.open('#/kham-pha?tab=mua-ban&max=500&page=2');
    const link = page.locator('#main [data-results] a[href^="#/tin/"]').last();
    await link.scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    const [hash, y] = await page.evaluate(() => [location.hash, scrollY]);
    x.ok(y > 300, `Danh sách quá ngắn để thử chỗ cuộn (${y})`);
    await link.click();
    await page.waitForFunction(() => location.hash.startsWith('#/tin/'));
    await x.ready(page);
    await page.waitForTimeout(200);
    await page.goBack();
    await page.waitForFunction((h) => location.hash === h, hash);
    await x.until(async () => Math.abs(await page.evaluate(() => scrollY) - y) < 60, `Quay lại không về đúng chỗ cũ (${y})`);
  }],
  ['bấm chat, lưu, theo dõi, thích, báo cáo: mời đăng nhập, không gửi gì lên', async (x) => {
    const page = await x.open(`#/tin/${TIN.xe}`);
    for (const [hash, action] of [[`#/tin/${TIN.xe}`, 'chat'], [`#/tin/${TIN.xe}`, 'report'], ['#/danh-muc/thanh-ly', 'favorite'], [`#/cua-hang/${STORE}`, 'follow'], [`#/nguoi-dung/${WHO.minh}`, 'follow-user'], [`#/bai/${POST.hoi}`, 'like']]) {
      if (await page.evaluate(() => location.hash) !== hash) await x.go(page, hash);
      await main(page, `[data-action=${action}]`).click();
      await gateOpen(page).catch(() => { throw new Error(`Nút ${action} ở ${hash} không mời đăng nhập`); });
      await page.keyboard.press('Escape');
      await page.locator('#sheet[open]').waitFor({ state: 'detached' });
      x.same(await page.evaluate(() => location.hash), hash, `Đóng bảng mời thì phải ở nguyên trang (${action})`);
    }
    // log_store_hit chỉ đếm lượt xem cửa hàng cho chủ quán, không ghi gì dưới tên khách. log_store_lang cũng vậy: chỉ cộng một vào ngôn ngữ giao diện đang dùng.
    x.same(x.s.log.filter((r) => ['POST', 'PATCH', 'DELETE'].includes(r.method) && !/rpc\/(listing_contact|log_store_hit|log_store_lang)|auth\/v1/.test(r.path)).map((r) => r.path), [], 'Khách không được gửi yêu cầu ghi');
  }],
  ['bấm Tin nhắn ở thanh dưới: mời đăng nhập rồi đi tiếp; bấm Đăng tin thì chọn cách đăng rồi mở biểu mẫu ngay', async (x) => {
    const page = await x.open('#/');
    await page.locator('a[href="#/dang-tin"]:visible').first().click();
    await page.locator('a[data-self]:visible').click();
    await page.locator('form[data-post]').waitFor();
    x.same(await page.locator('#sheet[open]').count(), 0, 'Đăng tin không hỏi tài khoản trước');
    await x.go(page, '#/');
    await page.locator('a[href="#/tai-khoan/tin-nhan"]:visible').first().click();
    await gateOpen(page);
    if (await page.locator('#sheet [data-gate=in]').count()) await page.locator('#sheet [data-gate=in]').click();
    const form = page.locator('form[data-auth=in]');
    await form.locator('[name=username]').fill('minh_mua');
    await form.locator('[name=password]').fill('mat-khau-minh_mua');
    await form.locator('[name=password]').press('Enter');
    await page.waitForFunction(() => location.hash === '#/tai-khoan/tin-nhan');
  }],
  ['tin đã bán, đã hết hạn, mã sai: không lộ nội dung, có trang báo', async (x) => {
    const page = await x.open('#/');
    for (const [key, title] of [[TIN.daBan, 'Tủ lạnh nhỏ'], [TIN.hetHan, 'Máy tính đã hết hạn'], [id(999), ''], ['khong-phai-ma', '']]) {
      await x.go(page, `#/tin/${key}`);
      const text = await page.locator('#main').innerText();
      x.ok(!title || !text.includes(title), `Khách vẫn đọc được "${title}"`);
      x.ok(text.length > 20, `Trang của tin ${key} trống`);
    }
    await x.go(page, '#/khong-co-trang-nay');
    await page.getByText(x.t('page.notFoundTitle')).waitFor();
  }],
  ['HTML trong tiêu đề và mô tả không chạy', async (x) => {
    const page = await x.open('#/danh-muc/thanh-ly');
    for (const hash of ['#/kham-pha', '#/kham-pha?tab=mua-ban', `#/tin/${TIN.ban}`]) await x.go(page, hash);
    await page.getByText('<img src=x').first().waitFor();
    x.ok(!await page.evaluate(() => window.__xss), 'Mã trong tiêu đề tin đã chạy');
  }],
  ['số người bán chỉ hiện sau khi đăng nhập, số cửa hàng thì ai cũng thấy', async (x) => {
    const page = await x.open(`#/tin/${TIN.xe}/lien-he`);
    await main(page, '[data-action=login]').waitFor();
    x.ok(!(await page.locator('#main').innerHTML()).includes('6200 1111'), 'Khách thấy số người bán');
    await x.go(page, `#/cua-hang/${STORE}/lien-he`);
    x.ok(/85363331111/.test(await main(page, 'a[href^="tel:"]').getAttribute('href')), 'Sai số cửa hàng');
    const minh = await x.open(`#/tin/${TIN.xe}/lien-he`, { user: WHO.minh });
    x.ok(/85362001111/.test(await main(minh, 'a[href^="tel:"]').getAttribute('href')), 'Sai số người bán');
  }],
  ['mất mạng khi tải danh sách: báo lỗi, Thử lại thì có', async (x) => {
    x.allow(/ERR_|Failed to load|fetch|kết nối/i);
    const page = await x.open('#/lich');
    const cut = x.s.fail(/^GET \/rest\/v1\/listings/, 'cut-before', 99);
    await x.go(page, '#/danh-muc/tim-tro');
    await main(page, '[data-action=retry]').waitFor();
    cut.left = 0;
    await main(page, '[data-action=retry]').click();
    await main(page, `a[href="#/tin/${TIN.nha}"]`).waitFor();
  }],
];
