// "Macao về đêm" và ba gợi ý theo giờ, đi như người dùng thật.
export default [
  ['trang chủ: ba gợi ý kéo được, nút đổi thẻ, mỗi thẻ mở ra trang có nội dung', async (x) => {
    const page = await x.open('#/', { store: { mode: 'basic' } });
    const slides = page.locator('.sg-slide .sg-link');
    x.same(await slides.count(), 3, 'Số thẻ');
    const hrefs = await slides.evaluateAll((list) => list.map((a) => a.getAttribute('href')));
    await page.locator('[data-sg="1"]').click();
    await page.waitForFunction(() => document.querySelector('[data-sg-go="1"]').getAttribute('aria-current') === 'true');
    for (const href of hrefs) {
      await x.go(page, href);
      x.ok((await page.locator('#main .nv-card, #main .evt, #main .nv-event').count()) > 0 || href === '#/su-kien', `${href} không có nội dung`);
    }
  }],
  ['danh sách: tìm, lọc nhóm, mở chi tiết; chi tiết ghi rõ chưa xác minh và nguồn', async (x) => {
    const page = await x.open('#/macao-ve-dem');
    await page.locator('[data-nhom=bar]').click();
    await page.locator('[data-nv-search] input').fill('blind tiger');
    await page.waitForFunction(() => document.querySelectorAll('.nv-card').length === 1);
    x.ok(page.url().includes('nhom=bar'), 'Bộ lọc phải nằm trên địa chỉ');
    await page.locator('.nv-card a').click();
    await page.locator('.nv-sources a').first().waitFor();
    x.ok((await page.locator('#main .nv-trust').textContent()).length > 0, 'Thiếu nhãn độ tin cậy');
  }],
  ['bản đồ riêng: ghim theo nhóm, ẩn tất cả, hiện tất cả; bản đồ chung không thêm ghim đêm', async (x) => {
    const page = await x.open('#/macao-ve-dem/ban-do');
    await page.locator('.nv-mapbox .leaflet-marker-icon').first().waitFor();
    await page.locator('[data-none]').click();
    await page.waitForFunction(() => !document.querySelector('.nv-mapbox .leaflet-marker-icon'));
    await page.locator('[data-all]').click();
    await page.locator('.nv-mapbox .leaflet-marker-icon').first().waitFor();
    await x.go(page, '#/ban-do');
    x.same(await page.locator('[class*=is-nv-]').count(), 0, 'Bản đồ chung có ghim của Macao về đêm');
  }],
];
