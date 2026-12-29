// Có cung có cầu: đăng tin cần mua, xem riêng người đang cần, người có hàng gửi đúng món.
import { WHO, TIN } from '../may-chu-gia.mjs';

const CAN = '00000000-0000-4000-8000-000000000911';
const add = (x) => x.s.addListing({ id: CAN, owner_id: WHO.minh, category_id: 'cong-nghe', title: 'Cần mua điện thoại cũ', price: 500, area: 'taipa', category_data: { needKind: 'Cần mua', deviceType: 'Điện thoại' } });
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

export default [
  ['từ trang Chợ bấm Cần mua đồ: ô chỉ dành cho người bán tự ẩn, đăng được, thẻ tin ghi rõ Cần mua', async (x) => {
    const page = await x.open('#/', { user: WHO.minh });
    x.ok(await fits(page), 'Trang Chợ tràn ngang');
    await page.locator('#main .qp-need a[href="#/dang-tin?category=thanh-ly&can=1"]').click();
    const form = page.locator('form[data-post]');
    await form.waitFor();
    const seen = () => Promise.all(['[data-field=condition]', '.free-box'].map((s) => form.locator(s).isVisible()));
    x.same([await form.locator('[name=needKind]').inputValue(), ...await seen()], ['Cần mua', false, false], 'Tin cần mua');
    x.same(await form.locator('[data-field=price] > span').innerText(), 'Giá muốn mua', 'Nhãn giá');
    await form.locator('[name=needKind]').selectOption('Cần bán');
    x.same(await seen(), [true, true], 'Tin bán');
    await form.locator('[name=free]').check();
    await form.locator('[name=needKind]').selectOption('Cần mua');
    x.same([await form.locator('[data-price-row]').isVisible(), await form.locator('[name=free]').isChecked()], [true, false], 'Cần mua thì bỏ ô cho miễn phí');
    await form.locator('[name=category]').selectOption('cong-nghe');
    x.same([await form.locator('[name=needKind]').inputValue(), await form.locator('[data-field=condition]').isVisible()], ['Cần mua', false], 'Đổi mục vẫn là tin cần');
    await form.locator('[name=category]').selectOption('sua-chuyen-nha');
    x.same(await form.locator('[name=needKind]').inputValue(), 'Cần dịch vụ', 'Sang dịch vụ');
    await form.locator('[name=needKind]').selectOption('Cung cấp dịch vụ');
    await form.locator('[name=category]').selectOption('thanh-ly');
    x.same([await form.locator('[name=needKind]').inputValue(), ...await seen()], ['Cần bán', true, true], 'Từ nhận dịch vụ sang bán đồ: phải hỏi tình trạng');
  }],
  ['lọc người đang cần ở cả chợ và trong danh mục; tin bán không lẫn vào', async (x) => {
    add(x);
    const page = await x.open('#/kham-pha?tab=mua-ban');
    await page.locator('#main .need-switch a').nth(1).click();
    await page.waitForURL(/can=1/);
    await page.locator('#main .tag-want', { hasText: 'Cần mua' }).first().waitFor();
    // Danh sách cũ cũng có nhãn "Cần mua": đợi tới khi mọi ô đều là tin cần, tức danh sách đã vẽ lại.
    await x.until(async () => await page.locator('#main .tile').count() === await page.locator('#main .tile .tag-want').count(), 'Lẫn tin của người có');
    x.ok(await fits(page), 'Tràn ngang');
    await page.locator('#main .market-bar [data-category=cong-nghe]').click();
    await page.locator('#main .market-bar [data-category=cong-nghe][aria-current]').waitFor();
    x.same(await page.locator('#main .tile h2').allInnerTexts(), ['Cần mua điện thoại cũ'], 'Đổi danh mục vẫn xem người cần');
    await x.go(page, '#/danh-muc/cong-nghe');
    await page.locator('#main .need-switch a').nth(1).click();
    await page.waitForURL(/needKind=/);
    await page.locator('#main .need-switch a[aria-current]', { hasText: 'Cần bán' }).waitFor(); // trang đã vẽ lại
    x.ok(!(await page.locator('#main .row-list').innerText()).includes('Cần mua'), 'Cần bán mà ra tin cần mua');
    x.ok((await page.locator('#main .row-list').innerText()).includes('Điện thoại cũ còn dùng tốt'), 'Tin bán cũ không ghi chiều vẫn phải có');
  }],
  ['người có đồ gửi món ở mục Thanh lý cho người cần mua', async (x) => {
    add(x);
    const page = await x.open(`#/tin/${CAN}`, { user: WHO.lan });
    x.ok((await page.locator('#main').innerText()).includes('Đang cần mua'), 'Trang tin không ghi đang cần mua');
    await page.locator('#main [data-offer-open]').click();
    await page.locator('dialog[open] .offer-choice').first().waitFor();
    await page.locator(`dialog[open] .offer-choice:has([value="l:${TIN.xe}"])`).click();
    await page.locator('dialog[open] [type=submit]').click();
    await page.locator('#main [data-offer-undo]').waitFor();
    x.same(x.s.db.offers.map((o) => o.listing_id), [TIN.xe], 'Gửi sai món');
  }],
];
