// Đăng tin nhanh: chọn loại ở trang Chợ, khách viết trước rồi mới đăng nhập, phần tùy chọn thu gọn, báo kết quả sau khi đăng.
import { WHO } from '../may-chu-gia.mjs';

const fill = async (f) => {
  await f.locator('[name=condition]').selectOption('Đã qua sử dụng');
  await f.locator('[name=title]').fill('Quạt đứng còn chạy tốt');
  await f.locator('[name=price]').fill('80');
  await f.locator('[name=description]').fill('Dùng được một mùa hè, cần chuyển nhà.');
  await f.locator('[name=phone]').fill('66881234');
};
const signIn = async (page) => {
  await page.locator('#sheet [data-gate=in]').click();
  const login = page.locator('form[data-auth=in]');
  await login.locator('[name=username]').fill('minh_mua');
  await login.locator('[name=password]').fill('mat-khau-minh_mua');
  await login.locator('[name=password]').press('Enter');
};

export default [
  ['trang Chợ có khối Đăng tin nhanh, mỗi loại vào đúng biểu mẫu', async (x) => {
    const page = await x.open('#/', { user: WHO.minh });
    x.same(await page.locator('#main .qp-types a').evaluateAll((a) => a.map((l) => l.getAttribute('href'))), ['#/dang-tin?category=thanh-ly', '#/dang-tin?category=tim-tro', '#/dang-tin?category=viec-lam', '#/dang-tin?category=sua-chuyen-nha', '#/viet-bai', '#/de-xuat-dia-diem'], 'Sáu loại');
    for (const slug of ['thanh-ly', 'tim-tro', 'viec-lam', 'sua-chuyen-nha']) {
      await x.go(page, `#/dang-tin?category=${slug}`);
      x.same([await page.locator('form[data-post] [name=category]').inputValue(), await page.locator('.pt [aria-pressed=true]').getAttribute('data-type')], [slug, slug], slug);
    }
  }],
  ['khách viết tin kèm ảnh, bấm Đăng tin mới mời đăng nhập; vào xong tin được đăng luôn, có lời báo và lối đăng tiếp', async (x) => {
    const page = await x.open('#/');
    await page.locator('#main .qp-types a[href="#/dang-tin?category=thanh-ly"]').click();
    const f = page.locator('form[data-post]');
    await f.waitFor();
    x.same(await page.locator('#sheet[open]').count(), 0, 'Chưa hỏi đăng nhập khi mới mở biểu mẫu');
    await fill(f);
    await f.locator('.pick input').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') });
    await f.locator('[data-previews] img').waitFor();
    await f.locator('[type=submit]').click();
    await page.locator('#sheet[open] [data-gate=in]').waitFor();
    x.same(x.s.db.listings.filter((l) => l.title.startsWith('Quạt')).length, 0, 'Chưa đăng nhập thì chưa gửi gì');
    await signIn(page);
    await page.waitForFunction(() => location.hash.startsWith('#/tin/'));
    await page.locator('#main .posted-ok a[href="#/dang-tin"]').waitFor();
    const made = x.s.db.listings.filter((l) => l.title === 'Quạt đứng còn chạy tốt');
    x.same([made.length, made[0]?.owner_id, x.s.db.listing_images.filter((i) => i.listing_id === made[0]?.id).length], [1, WHO.minh, 1], 'Một tin, đúng chủ, còn ảnh');
    await page.locator('#main .posted-ok a').click();
    await f.waitFor();
    x.same(await f.locator('[name=title]').inputValue(), '', 'Đăng tin khác thì biểu mẫu trống');
  }],
  ['khách đóng bảng đăng nhập hoặc tải lại trang: chữ và ảnh vẫn còn; đăng nhập rồi mở lại vẫn thấy', async (x) => {
    const page = await x.open('#/dang-tin?category=thanh-ly');
    const f = page.locator('form[data-post]');
    await fill(f);
    await f.locator('[type=submit]').click();
    await page.locator('#sheet[open] [data-gate=in]').waitFor();
    await page.keyboard.press('Escape');
    x.same(await f.locator('[name=title]').inputValue(), 'Quạt đứng còn chạy tốt', 'Đóng bảng');
    await page.reload();
    await x.ready(page);
    x.same([await f.locator('[name=title]').inputValue(), await f.locator('[name=price]').inputValue()], ['Quạt đứng còn chạy tốt', '80'], 'Tải lại');
    x.same(await page.evaluate(() => localStorage.getItem('ctm17:draft:listing')), null, 'Nháp của khách không nằm lại trên máy sau khi đóng thẻ');
  }],
  ['phần tùy chọn thu gọn; lỗi nằm trong đó thì tự mở; đổi loại tin giữ chữ đã viết', async (x) => {
    const page = await x.open('#/dang-tin?category=thanh-ly', { user: WHO.minh });
    const f = page.locator('form[data-post]');
    const more = f.locator('[data-more-fields]');
    x.same([await more.evaluate((d) => d.open), await f.locator('[name=seller]').isVisible()], [false, false], 'Mới mở');
    await fill(f);
    await more.locator('summary').click();
    await f.locator('[name=source]').fill('khong phai lien ket');
    await more.locator('summary').click();
    await f.locator('[type=submit]').click();
    await f.locator('#err-source:not(:empty)').waitFor();
    x.same(await more.evaluate((d) => d.open), true, 'Ô lỗi được mở ra');
    await page.locator('.pt [data-type="tim-tro"]').click();
    x.same([await f.locator('[name=category]').inputValue(), await f.locator('[name=title]').inputValue(), await f.locator('[name=price]').inputValue()], ['tim-tro', 'Quạt đứng còn chạy tốt', '80'], 'Đổi loại');
  }],
  ['khách viết bài cộng đồng trước, đăng nhập xong bài được đăng', async (x) => {
    const page = await x.open('#/viet-bai');
    const f = page.locator('form.compose');
    await f.locator('[name=content]').fill('Có ai biết chỗ sửa xe đạp ở Taipa không?');
    await f.locator('[type=submit]').click();
    await page.locator('#sheet[open] [data-gate=in]').waitFor();
    await signIn(page);
    await page.waitForFunction(() => location.hash.startsWith('#/bai/'));
    x.same(x.s.db.posts.filter((p) => p.content.includes('sửa xe đạp')).map((p) => p.author_id), [WHO.minh], 'Bài đã đăng');
  }],
  ['nút Đăng nổi không che hàng chọn loại ở trang Chợ; cuộn qua thì hiện lại, sang trang khác thì hiện', async (x) => {
    for (const mode of ['basic', 'advanced']) for (const [width, height] of [[320, 640], [360, 780], [390, 844]]) {
      const page = await x.open('#/', { width, height, store: { mode } });
      const clash = () => page.evaluate(() => {
        const fab = document.querySelector('#nav .nav-post');
        if (getComputedStyle(fab).visibility === 'hidden') return [];
        const f = fab.getBoundingClientRect();
        return [...document.querySelectorAll('.qp a')].filter((a) => { const r = a.getBoundingClientRect(); return r.right > f.left + 4 && r.left < f.right && r.bottom > f.top + 14 && r.top < f.bottom - 4; }).map((a) => a.textContent.trim());
      });
      for (const y of [0, 120, 240, 360, 480]) { await page.evaluate((n) => window.scrollTo({ top: n, behavior: 'instant' }), y); await page.waitForTimeout(320); x.same(await clash(), [], `${mode} ${width}x${height}, cuộn ${y}`); }
      // Kiểu Cơ bản: khối này nằm gần cuối trang, nên lên đầu trang để nút hiện lại.
      await page.evaluate((m) => window.scrollTo({ top: m === 'basic' ? 0 : document.querySelector('.qp').getBoundingClientRect().bottom + scrollY, behavior: 'instant' }), mode);
      await page.waitForFunction(() => getComputedStyle(document.querySelector('#nav .nav-post')).visibility === 'visible');
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await x.go(page, '#/song-o-macao');
      await page.waitForFunction(() => getComputedStyle(document.querySelector('#nav .nav-post')).visibility === 'visible');
    }
  }],
  ['bấm Đăng khi còn thiếu: báo đúng ô; điền xong ô nào thì ô đó hết báo, ô khác giữ nguyên', async (x) => {
    const page = await x.open('#/dang-tin?category=thanh-ly', { user: WHO.minh });
    const f = page.locator('form[data-post]');
    const wrong = () => f.locator('[data-field]').evaluateAll((all) => all.filter((e) => e.querySelector('.error').textContent).map((e) => e.dataset.field).sort().join());
    await f.locator('[type=submit]').click();
    x.same(await wrong(), 'condition,description,phone,title', 'Ô báo lỗi');
    await f.locator('[name=title]').fill('Bàn');
    x.same(await wrong(), 'condition,description,phone,title', 'Tiêu đề còn ngắn');
    await f.locator('[name=title]').fill('Bàn làm việc');
    await f.locator('[name=condition]').selectOption('Đã qua sử dụng');
    x.same([await wrong(), await f.locator('[aria-invalid]').count()], ['description,phone', 2], 'Hai ô đã đúng');
  }],
];
