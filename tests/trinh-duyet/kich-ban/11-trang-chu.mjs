// Thứ tự trang chủ: chợ ít tin thì banner, bản đồ, tỷ giá lên trước; đủ tin thì tin mới lên trước.
import { WHO, id } from '../may-chu-gia.mjs';

const top = (page, s) => page.locator(`#main ${s}`).first().evaluate((e) => Math.round(e.getBoundingClientRect().top + scrollY));
const again = async (x, page) => { await x.go(page, '#/danh-muc'); await x.go(page, '#/'); await page.waitForTimeout(300); };
const fill = (x, n) => { x.s.db.listings.splice(0); x.s.db.listing_images.splice(0); for (let i = 0; i < n; i += 1) x.s.addListing({ id: id(700 + i), owner_id: WHO.lan, category_id: 'thanh-ly', title: `Đồ số ${i}`, area: 'taipa' }); };

export default [
  ['chợ chưa có tin: màn hình đầu có banner, bản đồ; lời mời gọn, không có bộ lọc thừa', async (x) => {
    fill(x, 0);
    for (const lang of ['vi', 'zh-CN', 'en']) for (const width of [320, 390, 1280]) {
      const page = await x.open('#/', { lang, width });
      await page.locator('#main .promo.is-first').waitFor();
      const at = `${lang} ${width}`;
      const [banner, map, rates, newest] = [await top(page, '.banners'), await top(page, '.map-promo'), await top(page, '[data-rates], .rates'), await top(page, '.newest')];
      x.ok(banner < map && map < rates && rates < newest, `Thứ tự sai ở ${at}: ${[banner, map, rates, newest]}`);
      x.ok(banner < 620, `Banner nằm dưới màn hình đầu ở ${at}: ${banner}`);
      const box = await page.locator('#main .newest').boundingBox();
      x.ok(box.height < 330, `Lời mời cao ${box.height} ở ${at}`);
      x.same(await page.locator('#main .newest .chips').count(), 0, 'Còn hàng lọc khi chưa có tin');
      const bad = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, cut: [...document.querySelectorAll('.is-first .banner-text')].some((e) => { const a = e.getBoundingClientRect(), b = e.closest('.promo').getBoundingClientRect(); return a.top < b.top || a.bottom > b.bottom; }) }));
      x.same(bad, { over: 0, cut: false }, at);
    }
    const page = await x.open('#/', { user: WHO.minh });
    await page.locator('#main .promo.is-first').click(); await x.ready(page);
    x.same(await page.evaluate(() => location.hash), '#/dang-tin', 'Bấm lời mời');
  }],
  ['chợ đủ tin: lần mở sau tin mới lên trước banner; ít tin lại thì đổi về', async (x) => {
    fill(x, 8);
    const page = await x.open('#/', { user: WHO.minh });
    await page.locator('#main .newest .feature-card:not(.sk)').first().waitFor();
    await again(x, page);
    x.ok(await top(page, '.newest') < await top(page, '.banners'), 'Đủ tin mà tin mới vẫn ở dưới');
    fill(x, 2); await again(x, page); await again(x, page);
    x.ok(await top(page, '.newest') > await top(page, '.banners') && await page.locator('#main .newest .feature-card').count() === 2, 'Ít tin mà thứ tự chưa đổi');
  }],
];
