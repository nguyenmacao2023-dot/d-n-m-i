import { TIN, POST, STORE, WHO } from '../may-chu-gia.mjs';

const main = (page, sel) => page.locator(`#main ${sel}`).first();
async function signIn(page, username, password) {
  const form = page.locator('#sheet form[data-auth=in]');
  if (!await form.count()) { await main(page, '[data-action=login]:not([data-start])').click(); }
  await form.locator('[name=username]').fill(username);
  await form.locator('[name=password]').fill(password);
  await form.locator('[name=password]').press('Enter');
}

export default [
  ['đăng nhập: bỏ trống, sai mật khẩu, đúng, tải lại vẫn còn', async (x) => {
    x.allow(/auth\/v1\/token/);
    const page = await x.open('#/tai-khoan');
    await main(page, '[data-action=login]:not([data-start])').click();
    const form = page.locator('#sheet form[data-auth=in]');
    await form.locator('[name=password]').press('Enter');
    x.same(await form.locator('[aria-invalid]').count(), 2, 'Số ô báo thiếu');
    x.same(x.s.calls(/auth\/v1\/token/).length, 0, 'Thiếu ô thì không gửi');
    await signIn(page, 'minh_mua', 'sai-mat-khau');
    await x.until(async () => (await form.locator('.error').allInnerTexts()).join('').trim(), 'Sai mật khẩu mà không báo gì');
    await signIn(page, 'minh_mua', 'mat-khau-minh_mua');
    await page.getByRole('heading', { name: 'Trần Minh' }).waitFor();
    x.same(await page.locator('#sheet[open]').count(), 0, 'Bảng đăng nhập phải đóng');
    await page.reload();
    await page.getByRole('heading', { name: 'Trần Minh' }).waitFor();
  }],
  ['đăng ký: báo tên đã có người dùng, xong thì đưa mã khôi phục', async (x) => {
    x.allow(/functions\/v1\/account/);
    const page = await x.open('#/tai-khoan');
    await main(page, '[data-action=login][data-start=up]').click();
    const form = page.locator('#sheet form[data-auth=up]');
    const send = async (name) => { await form.locator('[name=username]').fill(name); await form.locator('[name=password]').fill('Mat-khau-moi-2026'); await form.locator('[name=confirm]').fill('Mat-khau-moi-2026'); await form.locator('[name=confirm]').press('Enter'); };
    await send('minh_mua');
    await form.locator('[name=username][aria-invalid]').waitFor();
    await send('nguoi_moi_26');
    await page.locator('#sheet').getByText('ABCDE-FGHIJ-KLMNO-PQRST').waitFor();
    await page.locator('#sheet [data-saved]').click();
    await main(page, '[data-action=logout]').waitFor();
  }],
  ['đăng xuất rồi người khác vào cùng máy: không thấy gì của người trước', async (x) => {
    x.s.insert('favorites', { user_id: WHO.lan, listing_id: TIN.pho }, WHO.lan);
    const c = x.s.rpc('start_direct_conversation', { p_user: WHO.minh }, WHO.lan);
    x.s.rpc('send_message', { p_conversation: c, p_body: 'Tin nhắn kín của Lan', p_client_id: 'a1' }, WHO.lan);
    const page = await x.open('#/tai-khoan', { user: WHO.lan });
    await x.go(page, '#/dang-tin?cach=tu-dien');
    await page.locator('[data-post] [name=title]').fill('Nháp bí mật của Lan');
    await page.waitForTimeout(450);
    for (const h of ['#/tai-khoan/bai-dang', '#/tai-khoan/da-luu', `#/tro-chuyen/${c}`, '#/tai-khoan/tin-nhan', `#/bai/${POST.rieng}`, `#/tin/${TIN.daBan}`, '#/tai-khoan']) await x.go(page, h);
    await main(page, '[data-action=logout]').click();
    await main(page, '[data-action=login]').waitFor();
    const kept = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
    for (const secret of ['Nháp bí mật', 'gia-truy-cap', 'gia-lam-moi', 'Tin nhắn kín']) x.ok(!kept.includes(secret), `Đăng xuất rồi mà máy còn giữ "${secret}"`);
    await signIn(page, 'quan_tri', 'mat-khau-quan_tri');
    await page.getByRole('heading', { name: 'Quản Trị Viên' }).waitFor();
    for (const [h, secrets] of [['#/tai-khoan', ['Nguyễn Thị Lan']], ['#/tai-khoan/da-luu', ['Phở bò']], ['#/tai-khoan/tin-nhan', ['Tin nhắn kín', 'Trần Minh']], ['#/tai-khoan/bai-dang', ['Xe đạp', 'Ghi chú riêng']], [`#/tro-chuyen/${c}`, ['Tin nhắn kín']]]) {
      await x.go(page, h);
      const text = await page.locator('#main').innerText();
      for (const secret of secrets) x.ok(!text.includes(secret), `${h} còn "${secret}" của người trước`);
    }
    await x.go(page, '#/dang-tin?cach=tu-dien');
    x.same(await page.locator('[data-post] [name=title]').inputValue(), '', 'Nháp của người trước');
  }],
  ['phiên bị hủy ở máy khác: về chế độ khách, không kẹt trang lỗi', async (x) => {
    x.allow(/40[01]|supabase/);
    const page = await x.open('#/tai-khoan', { user: WHO.minh });
    x.s.revoke(WHO.minh);
    await x.go(page, '#/tai-khoan/da-luu');
    await main(page, '[data-action=login]').waitFor();
  }],
  ['đang viết tin mà phiên bị hủy: đăng nhập lại là tin được gửi tiếp, không phải viết lại', async (x) => {
    x.allow(/40[01]|supabase/);
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const f = page.locator('[data-post]');
    await f.locator('[name=category]').selectOption('rao-vat');
    await f.locator('[name=title]').fill('Tìm bạn học tiếng Bồ');
    await f.locator('[name=adType]').selectOption({ index: 1 });
    await f.locator('[name=description]').fill('Học tối thứ ba và thứ năm ở thư viện.');
    await f.locator('[name=phone]').fill('+853 6200 3333');
    x.s.revoke(WHO.minh);
    await f.locator('[type=submit]').click();
    await signInSheet(page);
    await x.until(() => x.s.db.listings.some((l) => l.title === 'Tìm bạn học tiếng Bồ'), 'Đăng nhập lại rồi vẫn không đăng được');
  }],
  ['hồ sơ công khai và riêng tư: người lạ thấy gì', async (x) => {
    const page = await x.open(`#/nguoi-dung/${WHO.hoa}`);
    await page.getByText(x.t('person.signIn')).waitFor();
    x.ok(!(await page.locator('#main').innerText()).includes('Lê Hoa') && !(await page.locator('#main').innerText()).includes('Lời giới thiệu riêng'), 'Lộ tên hoặc lời giới thiệu của hồ sơ riêng tư với khách');
    x.same(await page.locator('#main [data-action=chat]').count(), 0, 'Hồ sơ riêng tư không có nút nhắn tin');
    const minh = await x.open(`#/nguoi-dung/${WHO.hoa}`, { user: WHO.minh });
    await minh.getByText(x.t('person.private')).waitFor();
    x.ok(!(await minh.locator('#main').innerText()).includes('Lời giới thiệu riêng'), 'Lộ lời giới thiệu của hồ sơ riêng tư');
    x.same(await minh.locator('#main [data-action=chat]').count(), 0, 'Hồ sơ riêng tư không có nút nhắn tin');
    const lan = await x.open('#/tai-khoan/cai-dat', { user: WHO.lan });
    await main(lan, '[data-action=privacy][aria-checked=true]').click();
    await main(lan, '[data-action=privacy][aria-checked=false]').waitFor();
    x.same(x.s.db.profiles.find((p) => p.id === WHO.lan).is_public, false, 'Cài đặt trên máy chủ');
    await x.go(page, `#/nguoi-dung/${WHO.lan}`);
    await page.getByText(x.t('person.signIn')).waitFor();
    x.ok(!(await page.locator('#main').innerText()).includes('Bán đồ cũ ở Taipa'), 'Lộ lời giới thiệu sau khi ẩn hồ sơ với khách');
    await x.go(minh, `#/nguoi-dung/${WHO.lan}`);
    await minh.getByText(x.t('person.private')).waitFor();
    x.ok(!(await minh.locator('#main').innerText()).includes('Bán đồ cũ ở Taipa'), 'Lộ lời giới thiệu sau khi ẩn hồ sơ');
  }],
  ['sửa hồ sơ: tên mới hiện ngay, bỏ trống thì báo', async (x) => {
    const page = await x.open('#/tai-khoan/ho-so', { user: WHO.lan });
    const name = page.locator('#main [name=displayName]');
    const save = page.locator('#main form button.btn-primary, #main form button:not([type=button])').last();
    await name.fill('');
    await save.click();
    await x.until(async () => (await page.locator('#main form .error').allInnerTexts()).join('').trim(), 'Bỏ trống tên mà không báo');
    x.same(x.s.db.profiles.find((p) => p.id === WHO.lan).display_name, 'Nguyễn Thị Lan', 'Tên trên máy chủ');
    await name.fill('Lan Đồ Cũ');
    await save.click();
    await x.until(() => x.s.db.profiles.find((p) => p.id === WHO.lan).display_name === 'Lan Đồ Cũ', 'Chưa lưu tên mới');
    await page.waitForFunction(() => location.hash === '#/tai-khoan'); // lưu xong thì ứng dụng tự quay lại
    await page.getByRole('heading', { name: 'Lan Đồ Cũ' }).waitFor();
    await x.go(page, `#/nguoi-dung/${WHO.lan}`);
    await page.getByRole('heading', { name: 'Lan Đồ Cũ' }).waitFor();
  }],
  ['người thường không vào được quản trị và trang của người khác', async (x) => {
    const page = await x.open('#/quan-tri', { user: WHO.minh });
    x.same(x.s.calls(/rpc\/admin_/).length, 0, 'Người thường không được gọi hàm quản trị');
    for (const h of [`#/tin/${TIN.xe}/sua`, `#/cua-hang/${STORE}/sua`, `#/bai/${POST.rieng}/sua`]) { await x.go(page, h); x.same(await page.locator('#main form.form').count(), 0, `Form sửa ở ${h}`); }
  }],
];
async function signInSheet(page) {
  await page.locator('#sheet[open] [data-gate=in], #sheet[open] form[data-auth=in]').first().waitFor();
  if (await page.locator('#sheet [data-gate=in]').count()) await page.locator('#sheet [data-gate=in]').click();
  await signIn(page, 'minh_mua', 'mat-khau-minh_mua');
  await page.locator('#sheet[open]').waitFor({ state: 'detached' });
}
