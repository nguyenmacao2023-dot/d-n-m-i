// Bản trên web chính: phần nào database thật chưa có (LIVE_READY trong js/core/config.js) thì không hiện và không gọi tới. Mạng vẫn do bộ giả trả lời.
import { WHO, TIN } from '../may-chu-gia.mjs';
import { LIVE } from '../khung.mjs';

const MISSING = /quick_post|quick_draft|anon|ai_help|functions\/v1\/viet-/;
const clean = (x) => x.same(x.s.log.map((r) => `${r.method} ${r.path}`).filter((r) => MISSING.test(r)), [], 'Lệnh mà database thật chưa có');
const shown = (page) => page.evaluate(() => [document.querySelectorAll('#main .qk').length, document.querySelectorAll('#main a[href*="dang-nhanh"], #main a[href*="duyet-tin"]').length, document.querySelectorAll('#main [name=anonymous]').length]);

export default [
  ...['basic', 'advanced'].map((mode) => [`web chính (${mode}): chưa bật Đăng tin nhanh thì khối chọn loại tin nằm đúng chỗ đó, địa chỉ cũ mở biểu mẫu thường`, async (x) => {
    const page = await x.open('#/', { host: LIVE, store: { mode } });
    x.same(await shown(page), [0, 0, 0], 'Trang Chợ');
    const [search, post, tiles, count] = await page.evaluate(() => [...['.searchbar', '.qp', '.gems'].map((s) => document.querySelector(`#main ${s}`).getBoundingClientRect().top), document.querySelectorAll('#main .qp').length]);
    x.ok(count === 1 && search < post && post < tiles, `Khối đăng tin phải đứng ngay dưới ô tìm, một lần: ${[search, post, tiles, count]}`);
    const fab = () => page.evaluate(() => { const b = document.querySelector('#nav .nav-post'); return getComputedStyle(b).visibility !== 'hidden' && getComputedStyle(b).opacity !== '0' && b.getBoundingClientRect().height > 0; });
    await x.until(async () => !(await fab()), 'Khối đăng tin còn trên màn hình thì nút Đăng nổi phải ẩn');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await x.until(fab, 'Cuộn qua khối đăng tin thì nút Đăng nổi phải hiện lại');
    for (const hash of ['#/dang-nhanh', '#/dang-tin', '#/viet-bai', '#/de-xuat-dia-diem', `#/tin/${TIN.nha}`, '#/kham-pha']) { await x.go(page, hash); x.same(await shown(page), [0, 0, 0], hash); }
    await x.go(page, '#/dang-nhanh?cach=anh');
    await page.locator('#main form[data-post]').waitFor();
    clean(x);
  }]),
  ['web chính: thành viên và quản trị viên dùng các trang bình thường, không gọi phần database chưa có', async (x) => {
    for (const user of [WHO.lan, WHO.sep]) {
      const page = await x.open('#/', { host: LIVE, user });
      for (const hash of ['#/tai-khoan', '#/tai-khoan/bai-dang', '#/kham-pha', '#/dang-tin', '#/viet-bai', ...(user === WHO.sep ? ['#/quan-tri', '#/duyet-tin'] : [])]) { await x.go(page, hash); x.same(await shown(page), [0, 0, 0], hash); }
    }
    clean(x);
  }],
  ['web chính: nút Viết giúp mình đoán bằng quy tắc có sẵn, không gọi máy chủ AI', async (x) => {
    const page = await x.open('#/dang-tin', { host: LIVE, user: WHO.lan });
    await page.locator('#main [name=description]').fill('cho thue phong gan cho Do 3200 mop mot thang');
    await page.locator('#main [data-help-write]').click();
    await page.locator('#main [data-help-note]').getByText(x.t('help.basic')).waitFor();
    clean(x);
  }],
];
