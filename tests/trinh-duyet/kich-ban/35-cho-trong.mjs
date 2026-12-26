// Cả chợ chưa có tin rao nào: trang Chợ hỏi người xem cần gì để báo khi có tin, và mời dùng những phần đã có. Có tin là khối này nhường chỗ.
import { WHO } from '../may-chu-gia.mjs';
import { main, has } from '../thao-tac.mjs';

const wipe = (x) => { for (const table of ['listings', 'listing_images', 'favorites']) x.s.db[table].length = 0; };

export default [
  ...['basic', 'advanced'].map((mode) => [`chợ trống (${mode}): khách chọn thứ đang cần, đăng nhập nhanh xong là được báo; chỗ còn lại dẫn tới phần dùng được`, async (x) => {
    wipe(x);
    const page = await x.open('#/', { store: { mode } });
    await main(page, '.open-need').waitFor();
    const text = await main(page, '[data-listings]').innerText();
    x.ok(has(text, x.t('open.title')) && !has(text, x.t('home.first')) && !has(text, x.t('empty.post')), 'Không nhắc lại lời mời đăng tin');
    x.same(await page.locator('#main :is([data-listings] a[href*="open=1"], [data-listings] a[href*="free=1"])').count(), 0, 'Bộ lọc nhanh dẫn tới danh sách trống');
    x.same(await page.locator('#main :is(.open-need button[data-action=watch])').count(), 5, 'Số thứ để chọn');
    await main(page, '.open-need [data-id="#/danh-muc/tim-tro"]').click();
    await page.locator('#sheet[open] [data-quick]').click();
    await main(page, '.open-need a.is-on').getByText(x.t('tile.rooms')).waitFor();
    x.same(x.s.db.saved_searches.map((r) => [r.hash, r.rule]), [['#/danh-muc/tim-tro', { cats: ['tim-tro'] }]], 'Điều kiện gửi lên');
    x.same(await page.locator('#main :is(.open-need button[data-action=watch])').count(), 4, 'Bốn thứ kia vẫn bật được');
    for (const href of ['#/ban-do', '#/xe-buyt', '#/dia-diem', '#/co-quan']) {
      await x.go(page, '#/');
      await main(page, `.open-ready a[href="${href}"]`).click();
      await page.waitForFunction((h) => location.hash.startsWith(h), href);
      await x.ready(page);
      x.ok((await main(page, 'h1').first().innerText()).trim().length > 1, `${href} mở được`);
    }
  }]),
  ['chợ trống: có tin đầu tiên thì khối này mất, tin hiện ra; người đã đăng nhập mà máy chủ chưa trả lời được phần báo tin thì chỉ là liên kết', async (x) => {
    const keep = structuredClone(x.s.db.listings);
    wipe(x);
    const page = await x.open('#/', { user: WHO.lan });
    await main(page, '.open-need').waitFor();
    x.s.db.listings.push(...keep);
    await page.reload();
    await main(page, '.latest .photo-card').first().waitFor();
    x.same(await page.locator('#main :is(.open-need, .open-ready)').count(), 0, 'Khối chợ trống');
    wipe(x);
    x.allow(/saved_searches|503/);
    await page.route('**/rest/v1/saved_searches*', (route) => route.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' }, json: { message: 'bận' } }));
    await page.reload();
    await main(page, '.open-need a[href="#/danh-muc/tim-tro"]').waitFor();
    x.same(await page.locator('#main :is(.open-need button)').count(), 0, 'Nút báo tin không dùng được thì không hiện');
    x.ok(has(await main(page, '.open-need').innerText(), x.t('open.textPlain')), 'Không hứa báo tin');
  }],
  ['chợ trống: ba ngôn ngữ, 320 px, không tràn, nút đủ cao, ảnh có ghi tác giả', async (x) => {
    wipe(x);
    for (const lang of ['vi', 'zh-CN', 'en']) {
      const page = await x.open('#/', { lang, width: 320, height: 640 });
      await main(page, '.open-ready').scrollIntoViewIfNeeded();
      x.same(await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('.open-need :is(h2, p, .chip), .open-ready :is(h2, h3)')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent), ...[...document.querySelectorAll('.open-need .chip')].filter((e) => e.getBoundingClientRect().height < 40).map((e) => `thấp: ${e.textContent}`)]), [0], lang);
      x.same(await page.locator('#main :is(.open-ready .photo-by a)').count(), 4, 'Giấy phép ảnh');
    }
  }],
];
