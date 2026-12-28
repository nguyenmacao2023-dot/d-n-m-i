// "Macao về đêm" và ba gợi ý theo giờ, đi như người dùng thật.
export default [
  ['banner trang Chợ: mỗi buổi mở đúng trang, trang có nội dung, chuyển qua lại được giữa ba buổi', async (x) => {
    const page = await x.open('#/');
    const hrefs = [];
    for (const key of ['afternoon', 'morning', 'night']) {
      await page.locator(`[data-db=${key}]`).click();
      await page.waitForFunction((k) => document.querySelector('[data-day-banner]').dataset.shown === k, key);
      hrefs.push(await page.locator('.db-go').getAttribute('href'));
    }
    x.same(hrefs, ['#/macao-theo-gio/chieu', '#/macao-theo-gio/sang', '#/macao-ve-dem'], 'Ba lối vào');
    for (const href of hrefs) { await x.go(page, href); x.ok(await page.locator('#main .nv-card').count() > 5, `${href} thiếu nội dung`); }
  }],
  ['Macao theo buổi: chọn nhóm, tìm, lọc khu; mở được trang chi tiết có nguồn; mã lạ thì báo không có', async (x) => {
    const page = await x.open('#/macao-theo-gio/sang');
    await page.locator('[data-chips] [data-nhom=tham-quan]').click();
    await page.waitForFunction(() => location.hash.includes('nhom=tham-quan'));
    await page.locator('[data-khu]').selectOption('taipa');
    x.ok(await page.locator('.nv-card').count() > 0 && (await page.locator('.nv-card .nv-meta').allInnerTexts()).every((s) => s.includes('Taipa')), 'Lọc khu');
    await page.locator('[data-day-search] input').fill('khongconoinao');
    await page.locator('#main .state').waitFor();
    await x.go(page, '#/dia-diem/galaxy-macau');
    x.ok((await page.locator('#main').innerText()).includes(x.t('vm.status.ok')) && await page.locator('.nv-sources a').count() >= 2, 'Trang chi tiết');
    await x.go(page, '#/dia-diem/khong-co-noi-nay');
    x.ok((await page.locator('#main').innerText()).includes(x.t('place.none')), 'Mã lạ');
  }],
  ['danh sách: tìm, lọc nhóm, mở chi tiết; chi tiết có ảnh, tên người chụp, độ tin cậy và nguồn', async (x) => {
    const page = await x.open('#/macao-ve-dem');
    await page.locator('[data-nhom=vui]').click();
    await page.locator('[data-nv-search] input').fill('galaxy macau');
    await page.waitForFunction(() => document.querySelectorAll('.nv-card').length === 1);
    x.ok(page.url().includes('nhom=vui'), 'Bộ lọc phải nằm trên địa chỉ');
    await page.locator('.nv-card a').click();
    await page.locator('.nv-sources a').first().waitFor();
    x.ok((await page.locator('#main .nv-trust').textContent()).length > 0, 'Thiếu nhãn độ tin cậy');
    await page.locator('#main .noi-shot img').waitFor();
    x.ok((await page.locator('#main .noi-shot figcaption').innerText()).includes('CC'), 'Thiếu tên người chụp và giấy phép');
  }],
  ['bản đồ riêng: ghim theo nhóm, ẩn tất cả, hiện tất cả; bản đồ chung không dùng ghim kiểu đêm', async (x) => {
    const page = await x.open('#/macao-ve-dem/ban-do');
    await page.locator('.nv-mapbox .leaflet-marker-icon').first().waitFor();
    await page.locator('[data-none]').click();
    await page.waitForFunction(() => !document.querySelector('.nv-mapbox .leaflet-marker-icon'));
    await page.locator('[data-all]').click();
    await page.locator('.nv-mapbox .leaflet-marker-icon').first().waitFor();
    await x.go(page, '#/ban-do');
    x.same(await page.locator('[class*=is-nv-]').count(), 0, 'Bản đồ chung có ghim của Macao về đêm');
  }],
  ['vào lại trang lần hai, lần ba: bấm một lần chỉ chạy một lượt', async (x) => {
    const page = await x.open('#/macao-ve-dem');
    for (const time of [1, 2, 3]) {
      await page.locator('#main [data-toggle=mo]').waitFor();
      await page.locator('#main [data-more]').click();
      await page.waitForFunction(() => location.hash.includes('xem='));
      x.same(await page.evaluate(() => location.hash), '#/macao-ve-dem?xem=2', `Xem thêm, lần ${time}`);
      await page.locator('#main [data-toggle=mo]').click();
      await page.waitForFunction(() => !location.hash.includes('xem='));
      x.same(await page.locator('#main [data-toggle=mo]').getAttribute('aria-pressed'), 'true', `Lọc Đang mở cửa, lần ${time}`);
      await x.go(page, '#/');
      await x.go(page, '#/macao-ve-dem');
    }
  }],
];
