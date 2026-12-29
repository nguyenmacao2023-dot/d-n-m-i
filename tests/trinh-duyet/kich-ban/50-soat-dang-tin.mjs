// Lỗi đăng tin, tìm kiếm đã lưu và số liệu cửa hàng tìm thấy khi rà soát ngày 29/12/2026.
import { TIN, WHO } from '../may-chu-gia.mjs';

const main = (page, sel) => page.locator(`#main ${sel}`).first();
const form = (page) => page.locator('form[data-post]');
const title = (page) => form(page).locator('[name=title]').inputValue();

async function fill(page, values) {
  const f = form(page);
  await f.locator('[name=category]').selectOption('thanh-ly');
  await f.locator('[name=condition]').selectOption('Mới').catch(() => {});
  for (const [name, value] of Object.entries(values)) await f.locator(`[name=${name}]`).fill(value);
}

/** Sửa tin lúc phiên đã bị hủy ở máy chủ: phải mời đăng nhập lại, không được báo tin đã bị xóa. */
const expired = (status) => [`phiên hết hạn lúc sửa tin ${status}: mời đăng nhập lại, không báo tin đã xóa`, async (x) => {
  x.allow(/40[0-9]|Supabase|ApiError|AuthRequired/);
  x.s.db.listings.find((l) => l.id === TIN.xe).status = status;
  const page = await x.open(`#/tin/${TIN.xe}/sua`, { user: WHO.lan });
  await form(page).locator('[name=title]').fill('Xe đạp gấp còn rất tốt');
  x.s.revoke(WHO.lan);
  await form(page).locator('[type=submit]').click();
  await page.locator('#sheet[open]').or(page.locator('#toast.show')).first().waitFor();
  x.same(await page.locator('#toast').filter({ hasText: x.t('error.listingGone') }).count(), 0, 'Báo tin đã bị xóa');
  x.ok((await page.locator('#sheet[open]').innerText().catch(() => '')).includes(x.t('post.gate')), 'Không mời đăng nhập lại');
}];

export default [
  ['đăng bản sao khi còn một nháp trống: form vẫn được điền từ tin cũ', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.lan });
    await form(page).locator('[name=category]').selectOption('thanh-ly'); // chỉ chọn loại rồi bỏ đi
    await x.go(page, `#/tin/${TIN.xe}`);
    await main(page, `[data-action=manage-listing][data-id="${TIN.xe}"]`).click();
    await page.click('#sheet [data-action=copy-listing]');
    await form(page).waitFor();
    x.same(await title(page), 'Xe đạp gấp còn tốt', 'Form đăng bản sao bị trống');
  }],
  ['hai tab cùng một nháp: tab gửi sau không ghi đè tin vừa đăng', async (x) => {
    const a = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.lan });
    await fill(a, { title: 'Bán bàn học cũ', description: 'Bàn học còn tốt, lấy ở Taipa.' });
    await form(a).locator('[name=description]').blur();
    const b = await a.context().newPage();
    await b.goto(a.url());
    await x.ready(b);
    x.same(await title(b), 'Bán bàn học cũ', 'Tab thứ hai mở đúng nháp');
    const send = async (page) => {
      await form(page).locator('[name=phone]').fill('+853 6200 2222');
      await form(page).locator('[type=submit]').click();
      await page.waitForFunction(() => /^#\/tin\/[\w-]{36}$/.test(location.hash));
    };
    await send(a);
    await fill(b, { title: 'Bán quạt đứng', description: 'Quạt đứng chạy tốt, giá rẻ.' });
    await send(b);
    x.same(x.s.db.listings.filter((l) => /^Bán (bàn|quạt)/.test(l.title)).map((l) => l.title).sort(), ['Bán bàn học cũ', 'Bán quạt đứng'], 'Tin đăng trước bị ghi đè');
  }],
  expired('published'),
  expired('paused'),
  expired('sold'),
  ['tìm kiếm đã lưu cho mọi khu vực: mở lại từ danh sách không bị thu về khu đang chọn', async (x) => {
    const page = await x.open('#/danh-muc/tim-tro?roomType=Phòng+riêng');
    await main(page, '[data-action=save-search]').click();
    await x.until(() => page.evaluate(() => localStorage.getItem('ctm17:searches:khach')?.includes('tim-tro')), 'Chưa lưu được');
    await page.evaluate(() => localStorage.setItem('ctm17:area', '"taipa"')); // phòng duy nhất nằm ở bán đảo
    for (const from of ['#/tim-kiem-da-luu', '#/']) { // danh sách đã lưu và ô trên trang chủ
      await x.go(page, from);
      await main(page, from === '#/' ? '[data-searches] .search-strip a' : '.saved-list a').click();
      await main(page, `[data-results] a[href="#/tin/${TIN.nha}"]`).waitFor();
      await main(page, '[data-action=save-search][aria-pressed=true]').waitFor(); // vẫn là đúng tìm kiếm đã lưu
    }
  }],
  ['tìm kiếm đã lưu cho mọi khu vực: số tin mới đếm cả khu khác khu đang chọn', async (x) => {
    const at = new Date(Date.now() - 3600000).toISOString();
    const page = await x.open('#/tim-kiem-da-luu', { store: { area: 'taipa', 'searches:khach': [{ hash: '#/danh-muc/tim-tro', at }] } });
    await x.until(() => main(page, '[data-new]').isHidden(), 'Chưa có tin mới');
    x.s.addListing({ owner_id: WHO.lan, category_id: 'tim-tro', title: 'Phòng mới ở Cotai', price: 2000, area: 'cotai', category_data: { roomType: 'Phòng riêng' } });
    await page.reload();
    await x.ready(page);
    await main(page, '[data-new]:not([hidden])').waitFor();
  }],
  ['phòng trọ của cửa hàng: gọi và chép số được tính vào số liệu 7 ngày', async (x) => {
    const store = x.s.addStore({ owner_id: WHO.quan, name: 'Trọ Cô Ánh', store_type: 'Nhà trọ', phone: '+853 6612 3456', whatsapp: '+853 6612 3456' });
    const room = x.s.addListing({ owner_id: WHO.quan, store_id: store, category_id: 'tim-tro', title: 'Giường trống', price: 1200, area: 'taipa', category_data: { roomType: 'Giường tầng' }, phone: '+853 6612 3456' });
    const contacts = () => x.s.db.store_stats.filter((r) => r.store_id === store).reduce((n, r) => n + r.contacts, 0);
    const is = (n, what) => x.until(() => contacts() === n, `${what}: đếm được ${contacts()}, cần ${n}`);
    const tap = async (user, hash, selector) => {
      const page = await x.open(hash, { user });
      await main(page, selector).click();
    };
    // Đường đi từ trang tin: nút Gọi mở trang liên hệ của cửa hàng.
    const page = await x.open(`#/tin/${room}`, { user: WHO.minh });
    await page.locator(`#main a[aria-label="${x.t('contact.title')}"]`).click();
    await main(page, '.contact-row [data-action=copy]').click();
    await is(1, 'Chép số ở trang liên hệ cửa hàng');
    await tap(WHO.hoa, `#/tin/${room}/lien-he`, '.contact-row a[href^="tel:"]');
    await is(2, 'Bấm gọi ở trang liên hệ của tin');
    await tap(WHO.lan, `#/tin/${room}/lien-he`, '.contact-row [data-action=copy]');
    await is(3, 'Chép số ở trang liên hệ của tin');
    await tap(WHO.quan, `#/tin/${room}/lien-he`, '.contact-row a[href^="tel:"]');
    await page.waitForTimeout(400);
    x.same(contacts(), 3, 'Chủ cửa hàng tự bấm cũng bị đếm');
    x.same(x.s.calls(/log_store_hit/).filter((r) => r.body?.p_kind === 'contact').length, 3, 'Chủ cửa hàng bấm thì không gửi yêu cầu đếm');
  }],
];
