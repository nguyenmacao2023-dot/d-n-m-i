// Mở web lần đầu: khung chờ hiện trước css và js, rồi nhường chỗ cho trang thật; mạng rơi tệp thì vẫn báo lỗi và cho tải lại.
import { WHO } from '../may-chu-gia.mjs';

const colors = (page) => page.evaluate(() => [getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.querySelector('.cho i')).backgroundColor]);

export default [
  ['mở nhanh: css và js chưa về thì đã thấy khung chờ đúng nền, trang thật hiện ra thì khung mất', async (x) => {
    for (const [choice, want] of [['light', 'rgb(255, 255, 255)'], ['dark', 'rgb(20, 28, 46)']]) {
      const page = await x.open('#/', { store: { theme: choice } });
      let release; const gate = new Promise((done) => { release = done; });
      await page.route(/\/(css\/[^/]+\.css|js\/(?!som\.js).+\.js)(\?|$)/, async (route) => { await gate; await route.fallback(); });
      await page.reload({ waitUntil: 'commit' });
      await page.locator('.cho').getByText('Chợ Việt Macao').waitFor();
      const [ground, block] = await colors(page);
      x.same(block, want, `Màu khối, ${choice}`);
      x.ok(choice === 'dark' ? ground === 'rgb(11, 16, 32)' : ground !== 'rgb(11, 16, 32)', `Màu nền, ${choice}: ${ground}`);
      x.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Khung chờ tràn ngang');
      release();
      await page.locator('#main .cvm-cat-card').waitFor();
      x.same(await page.locator('[data-cho]').count(), 0, 'Khung chờ còn sót lại');
      await page.context().close();
    }
  }],
  ['mở nhanh: rơi mất một tệp mã thì khung chờ được thay bằng lời báo và nút Tải lại', async (x) => {
    const page = await x.open('#/');
    x.allow(/js\/main\.js/);
    await page.route('**/js/main.js*', (route) => route.abort());
    await page.reload();
    await page.getByRole('alert').getByText('Không tải được ứng dụng').waitFor();
    x.same(await page.locator('[data-cho]').count(), 0, 'Khung chờ còn sót lại');
    x.ok(await page.getByRole('button', { name: /Tải lại/ }).isVisible(), 'Không có nút Tải lại');
  }],
  ['mở nhanh: người đã đăng nhập có phần gọi thoại ngay, khách thì tới lúc đăng nhập hoặc máy rảnh mới tải', async (x) => {
    const asked = async (user) => {
      const page = await x.open('#/', { user });
      const at = []; page.on('request', (r) => { if (/\/js\/(ui\/call|main)\.js/.test(r.url())) at.push(r.url().includes('main') ? 'main' : 'call'); });
      await page.addInitScript(() => { globalThis.requestIdleCallback = () => 0; });
      await page.reload();
      await page.locator('#main .cvm-cat-card').waitFor();
      await page.waitForTimeout(500);
      return at.join(' ');
    };
    x.same(await asked(null), 'main', 'Khách');
    x.same(await asked(WHO.lan), 'main call', 'Đã đăng nhập');
  }],
];
