// Đăng nhập nhanh: một chạm, khóa cất trên máy.
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('ctm17:device-account')));
const quick = (page) => page.locator('#main [data-action=quick-login]').first();
const logout = (page) => page.locator('#main [data-action=logout]');
const signups = (x) => x.s.calls(/functions\/v1\/account/).length;

export default [
  ['một chạm là vào, đăng xuất rồi bấm lại vẫn là tài khoản cũ', async (x) => {
    const page = await x.open('#/tai-khoan');
    await quick(page).click();
    await logout(page).waitFor();
    const first = await stored(page);
    x.same(/^nhanh_[a-z2-7]{12}$/.test(first.username) && first.password.length === 32, true, 'Khóa trên máy');
    x.same(await page.locator('#main a[href="#/ma-khoi-phuc"]').count(), 0, 'Không mời tạo mã khôi phục');
    await page.reload();
    await logout(page).click();
    await quick(page).click();
    await logout(page).waitFor();
    x.same(signups(x), 1, 'Chỉ tạo một tài khoản');
    x.same((await stored(page)).username, first.username, 'Vẫn tài khoản cũ');
  }],
  ['xóa dữ liệu trên máy thì có cảnh báo, sau đó là tài khoản khác', async (x) => {
    const page = await x.open('#/tai-khoan');
    await quick(page).click();
    await logout(page).waitFor();
    const first = await stored(page);
    await x.go(page, '#/tai-khoan/cai-dat');
    await page.locator('#main [data-action=ask-reset]').click();
    await page.locator('#sheet[open] .notice-warn').waitFor();
    const reloaded = page.waitForEvent('load'); // xóa xong trang tự tải lại
    await page.locator('#sheet [data-action=reset]').click();
    await reloaded;
    await page.waitForFunction(() => !localStorage.getItem('ctm17:device-account'));
    await x.go(page, '#/tai-khoan');
    await quick(page).click();
    await logout(page).waitFor();
    x.same((await stored(page)).username === first.username, false, 'Phải là tài khoản mới');
  }],
  ['khách bấm việc cần tài khoản: nút nhanh đứng đầu, vào xong làm tiếp', async (x) => {
    const page = await x.open('#/');
    await page.locator('a[href="#/tai-khoan/tin-nhan"]:visible').first().click();
    await page.locator('#sheet[open] [data-quick]').click();
    await page.locator('#sheet[open]').waitFor({ state: 'detached' });
    await page.waitForFunction(() => location.hash === '#/tai-khoan/tin-nhan');
  }],
];
