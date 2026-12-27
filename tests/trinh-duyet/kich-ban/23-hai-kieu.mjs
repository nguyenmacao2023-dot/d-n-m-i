// Hai kiểu giao diện Cơ bản và Nâng cao, thanh dưới mới, trang Sống ở Macao, tin nhắn mẫu.
import { sideways, contrast } from '../do-trang.mjs';
import { WHO } from '../may-chu-gia.mjs';

const basic = { store: { mode: 'basic' } };
export default [
  ['mặc định là Cơ bản; hai kiểu có cùng banner theo buổi, tám ô, khối đăng tin; bật Nâng cao ở trang Tôi thì nhớ sau khi tải lại', async (x) => {
    const page = await x.open('#/', { store: { mode: null } });
    const parts = () => page.evaluate(() => ['.db-slide', '.gems a', '.qp-types a'].map((s) => document.querySelectorAll(`#main ${s}`).length).join());
    const look = () => page.evaluate(() => document.documentElement.dataset.mode);
    x.same([await look(), await parts()], ['basic', '3,8,0'], 'Cơ bản: các loại đăng nằm trong nút Đăng');
    await x.go(page, '#/tai-khoan');
    await page.locator('#main [data-action=mode][data-id=advanced]').click();
    await page.waitForFunction(() => document.documentElement.dataset.mode === 'advanced');
    await x.go(page, '#/');
    await page.reload();
    await x.ready(page);
    x.same([await look(), await parts()], ['advanced', '3,8,6'], 'Nâng cao');
  }],
  ['thanh dưới năm mục và nút Đăng nổi; Sống ở Macao gom tỷ giá, bản đồ, công cụ', async (x) => {
    const page = await x.open('#/', { ...basic, user: WHO.lan });
    x.same(await page.locator('#nav a:not(.nav-post)').count(), 5, 'Số mục');
    await page.locator('#nav .nav-living').click();
    await page.locator('#main a[href="#/ban-do"]').first().waitFor();
    x.ok(await page.locator('#main a[href="#/tinh-luong"]').count(), 'Thiếu công cụ tính lương');
    await page.locator('#nav a.nav-post').click();
    x.same([await page.locator('dialog[open] .qp-types a').count(), await page.locator('dialog[open] .qp-need .chip').count()], [6, 4], 'Bảng mở từ nút Đăng: các loại đăng và tin cần');
    await page.locator('dialog[open] .qp-types a').first().click();
    await page.waitForFunction(() => location.hash.startsWith('#/dang-tin') && !document.querySelector('dialog[open]'));
    await page.locator('#nav a.nav-post').waitFor({ state: 'detached' });
  }],
  ['Cơ bản: không tràn ngang, đủ tương phản ở trang chủ và Sống ở Macao', async (x) => {
    const page = await x.open('#/', basic);
    for (const hash of ['#/', '#/song-o-macao']) {
      await x.go(page, hash);
      for (const width of [320, 390, 1280]) { await page.setViewportSize({ width, height: 800 }); x.same((await page.evaluate(sideways)).join('; '), '', `${hash} ${width}px`); }
      x.same((await page.evaluate(contrast)).low.join('; '), '', hash);
    }
  }],
  ['Xem thử: tin nhắn mẫu gửi được trên máy, gọi mẫu mở rồi gác máy, không gọi máy chủ', async (x) => {
    const page = await x.open('#/tai-khoan/tin-nhan', { store: { mode: 'basic', demo: true } });
    await page.locator('#main a[href="#/tro-chuyen/mau-1"]').click();
    await page.locator('#main [data-demo-chat] textarea').fill('Thử một tin');
    await page.locator('#main [data-demo-chat] .send').click();
    await page.locator('#main .bubble', { hasText: 'Thử một tin' }).waitFor();
    await page.locator('#main [data-demo-call]').click();
    await page.locator('dialog.call [data-act=end]').click();
    x.same(await page.locator('dialog.call').count(), 0, 'Màn hình gọi còn lại');
  }],
  ['đang mở trang, qua mốc giờ thì tự đổi giao diện, không tải lại; chọn Sáng thì giữ sáng', async (x) => {
    const page = await x.open('#/', { store: { mode: 'basic', theme: null } });
    await page.clock.install({ time: new Date('2026-12-25T16:59:00+08:00') });
    await page.reload();
    await x.ready(page);
    const look = () => page.evaluate(() => `${document.documentElement.dataset.time} ${document.documentElement.hasAttribute('data-dark')}`);
    x.same(await look(), 'afternoon false', 'Trước 17 giờ');
    await page.evaluate(() => { window.chuaTaiLai = true; });
    await page.clock.fastForward('02:00');
    x.same(await look(), 'evening true', 'Sau 17 giờ');
    x.same(await page.evaluate(() => window.chuaTaiLai), true, 'Trang đã bị tải lại');
    await x.go(page, '#/tai-khoan/cai-dat');
    await page.locator('#main [data-action=theme][data-id=light]').click();
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-dark'));
  }],
];
