// Một giao diện duy nhất, thanh dưới, trang Sống ở Macao, tin nhắn mẫu.
import { sideways, contrast } from '../do-trang.mjs';
import { WHO } from '../may-chu-gia.mjs';

export default [
  ['máy từng chọn Cơ bản cũng tự sang giao diện mới; không còn công tắc kiểu; trang chủ đủ mọi phần, đúng thứ tự', async (x) => {
    for (const mode of ['basic', 'advanced', null]) {
      const page = await x.open('#/', { store: { mode }, user: WHO.lan });
      x.same(await page.evaluate(() => document.documentElement.dataset.mode), 'advanced', `Đang lưu ${mode}`);
      if (mode !== 'basic') continue;
      await page.locator('#main .latest .photo-card').first().waitFor();
      const parts = ['.cvm-home-head', '.cvm-search-row', '.cvm-live-strip', '.cvm-cat-card', '.latest', '[data-day-banner]', '.home-foot'];
      const tops = await page.evaluate((all) => all.map((s) => { const e = document.querySelectorAll(`#main ${s}`); return e.length === 1 ? e[0].getBoundingClientRect().top : -1; }), parts);
      x.ok(tops.every((y, i) => y >= 0 && (i === 0 || y > tops[i - 1])), `Thứ tự: ${tops.map(Math.round)}`);
      x.same(await page.evaluate(() => ['.cvm-cat-card a', '.db-slide'].map((s) => document.querySelectorAll(`#main ${s}`).length)), [8, 3], 'Đủ các ô');
      await x.until(async () => /^\d/.test(await page.locator('[data-count-of=thanh-ly]').innerText()), 'Số tin ở ô Mua bán');
      for (const hash of ['#/tai-khoan', '#/tai-khoan/cai-dat']) { await x.go(page, hash); x.same(await page.locator('#main [data-action=mode]').count(), 0, `${hash}: công tắc kiểu`); }
      x.ok(await page.locator('#main [data-action=theme]').count(), 'Vẫn chọn được Sáng hoặc Tối');
    }
  }],
  ['tin mới ở trang chủ: đổi qua các mục lọc và Người đang cần ngay tại chỗ', async (x) => {
    const page = await x.open('#/');
    const tab = (id) => page.locator(`#main [data-tab="${id}"]`);
    await page.locator('#main .latest .photo-card').first().waitFor();
    const first = await page.locator('#main [data-latest] .photo-card').count();
    await tab('can').click();
    await page.locator('#main [data-latest]:not([aria-busy])').waitFor();
    x.ok(await page.evaluate(() => location.hash) === '#/' && !(await page.locator('#main [data-latest]').innerText()).includes('Xe đạp gấp'), 'Tin bán lẫn vào người đang cần');
    await tab('tim-tro').click();
    await page.locator('#main [data-latest]:not([aria-busy])').waitFor();
    await tab('').click();
    x.same(await page.locator('#main [data-latest] .photo-card').count(), first, 'Trở lại Mới nhất');
  }],
  ['thanh dưới năm mục tích hợp (+ Đăng ở giữa); Sống ở Macao gom tỷ giá, bản đồ, công cụ', async (x) => {
    const page = await x.open('#/', { user: WHO.lan });
    x.same(await page.locator('#nav a').count(), 5, 'Số mục');
    x.same(await page.locator('#nav a.nav-post').count(), 1, 'Nút + Đăng nằm trong thanh dưới');
    await page.locator('#nav .nav-living').click();
    await page.locator('#main a[href="#/ban-do"]').first().waitFor();
    await page.locator('#main a[href="#/tinh-luong"]').first().waitFor({ state: 'attached' }).catch(() => {}); // máy chậm: trang chưa vẽ xong
    x.ok(await page.locator('#main a[href="#/tinh-luong"]').count(), 'Thiếu công cụ tính lương');
    await page.locator('#nav .nav-home').click();
    await page.locator('#nav a.nav-post').click();
    await page.locator('#main [data-compose]').waitFor();
    x.ok(await page.locator('#main .cvm-post-tabs a[href="#/dang-tin?cach=tu-dien"]').count(), 'Trang Đăng tin có tab chuyển sang Tự điền');
    await page.locator('#main .cvm-post-tabs a[href="#/dang-tin?cach=tu-dien"]').click();
    await page.locator('#main form[data-post]').waitFor();
    await page.locator('#main .cvm-post-tabs a[href="#/dang-nhanh"]').click();
    await page.locator('#main [data-compose]').waitFor();
  }],
  ['không tràn ngang, đủ tương phản ở trang chủ và Sống ở Macao', async (x) => {
    const page = await x.open('#/');
    for (const hash of ['#/', '#/song-o-macao']) {
      await x.go(page, hash);
      for (const width of [320, 390, 1280]) { await page.setViewportSize({ width, height: 800 }); x.same((await page.evaluate(sideways)).join('; '), '', `${hash} ${width}px`); }
      x.same((await page.evaluate(contrast)).low.join('; '), '', hash);
    }
  }],
  ['Xem thử: tin nhắn mẫu gửi được trên máy, gọi mẫu mở rồi gác máy, không gọi máy chủ', async (x) => {
    const page = await x.open('#/tai-khoan/tin-nhan', { store: { demo: true } });
    await page.locator('#main a[href="#/tro-chuyen/mau-1"]').click();
    await page.locator('#main [data-demo-chat] textarea').fill('Thử một tin');
    await page.locator('#main [data-demo-chat] .send').click();
    await page.locator('#main .bubble', { hasText: 'Thử một tin' }).waitFor();
    await page.locator('#main [data-demo-call]').click();
    await page.locator('dialog.call [data-act=end]').click();
    x.same(await page.locator('dialog.call').count(), 0, 'Màn hình gọi còn lại');
  }],
  ['mặc định giữ nền sáng sau 17 giờ; chọn Tự động thì qua mốc giờ tự đổi giao diện không tải lại', async (x) => {
    const lightPage = await x.open('#/', { store: { theme: null } });
    await lightPage.clock.install({ time: new Date('2026-12-25T17:05:00+08:00') });
    await lightPage.reload();
    await x.ready(lightPage);
    x.same(await lightPage.evaluate(() => document.documentElement.hasAttribute('data-dark')), false, 'Mặc định sau 17h vẫn giữ Sáng');
    const page = await x.open('#/', { store: { theme: 'auto' } });
    await page.clock.install({ time: new Date('2026-12-25T16:59:00+08:00') });
    await page.reload();
    await x.ready(page);
    const look = () => page.evaluate(() => `${document.documentElement.dataset.time} ${document.documentElement.hasAttribute('data-dark')}`);
    x.same(await look(), 'afternoon false', 'Trước 17 giờ');
    await page.evaluate(() => { window.chuaTaiLai = true; });
    await page.clock.fastForward('02:00');
    x.same(await look(), 'evening true', 'Sau 17 giờ (chế độ Tự động)');
    x.same(await page.evaluate(() => window.chuaTaiLai), true, 'Trang đã bị tải lại');
    await x.go(page, '#/tai-khoan/cai-dat');
    await page.locator('#main [data-action=theme][data-id=light]').click();
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-dark'));
  }],
];
