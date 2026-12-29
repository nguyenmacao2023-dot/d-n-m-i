// Tài khoản: xóa tài khoản không được báo nhầm, không đụng nhầm người; "Xóa dữ liệu trên máy này" phải tắt chia sẻ vị trí.
import { WHO } from '../may-chu-gia.mjs';

const PASS = 'mat-khau-lan_banhang';
const has = (x, user) => x.s.db.profiles.some((p) => p.id === user);
const openDelete = (x, options = {}) => x.open('#/xoa-tai-khoan', { user: WHO.lan, ...options });
/** last: việc xảy ra ngay trước khi bấm, để việc chạy nền không kịp thấy trước. */
async function confirmDelete(page, last = () => {}) {
  await page.fill('[data-delete] [name=password]', PASS);
  await page.locator('[data-delete] [name=sure]').check({ force: true });
  last();
  await page.click('[data-delete] .btn-danger');
}
/** Tab khác trên cùng máy đổi sang người khác. */
async function switchAccount(x, page, user, store = {}) {
  const other = await page.context().newPage();
  await other.goto(new URL('quyen-rieng-tu.html', page.url().split('#')[0]).href);
  await other.evaluate((values) => { for (const [k, v] of Object.entries(values)) localStorage.setItem(`ctm17:${k}`, JSON.stringify(v)); }, { ...store, auth: x.s.storedSession(user) });
  await other.close();
  await page.waitForTimeout(400);
}

export default [
  ['xóa tài khoản lúc phiên đã bị hủy ở máy khác: nói rõ là CHƯA xóa', async (x) => {
    x.allow(/Failed to load resource|Supabase 40/);
    const page = await openDelete(x);
    await confirmDelete(page, () => x.s.revoke(WHO.lan));
    await x.toast(page, x.t('delete.notDone'));
    x.ok(has(x, WHO.lan), 'Tài khoản bị xóa');
  }],
  ['xóa tài khoản khi đồng hồ máy chạy sai: làm mới phiên rồi xóa được', async (x) => {
    x.allow(/Failed to load resource|Supabase 40/);
    const page = await openDelete(x);
    x.s.expire(WHO.lan);
    await confirmDelete(page);
    await x.toast(page, x.t('delete.done'));
    x.ok(!has(x, WHO.lan), 'Chưa xóa');
  }],
  ['xóa tài khoản mất câu trả lời rồi bấm lại: báo tài khoản đã được xóa', async (x) => {
    x.allow(/Failed to load resource|Supabase 40/);
    const page = await openDelete(x);
    x.s.fail(/functions\/v1\/account/, 'cut-after');
    await confirmDelete(page);
    await page.getByText(x.t('error.network')).first().waitFor();
    await page.click('[data-delete] .btn-danger');
    await x.toast(page, x.t('delete.gone'));
  }],
  ['tạo mã khôi phục khi đồng hồ máy chạy sai: vẫn ra mã', async (x) => {
    x.allow(/Failed to load resource|Supabase 40/);
    const page = await x.open('#/ma-khoi-phuc', { user: WHO.lan });
    x.s.expire(WHO.lan);
    await page.fill('#main form [name=password]', PASS);
    await page.click('#main form .btn-primary');
    await page.locator('#sheet').getByText('ABCDE-FGHIJ-KLMNO-PQRST').waitFor();
  }],
  ['trang xóa tài khoản còn mở, tab khác đổi người: không xóa người kia', async (x) => {
    const page = await openDelete(x);
    // Người kia là tài khoản nhanh: mật khẩu nằm sẵn trên máy nên bấm Xóa là mất luôn.
    await switchAccount(x, page, WHO.minh, { 'device-account': { username: 'minh_mua', password: 'mat-khau-minh_mua' } });
    await confirmDelete(page);
    await x.toast(page, x.t('account.switched'));
    x.same([has(x, WHO.minh), has(x, WHO.lan)], [true, true], 'Đã xóa tài khoản');
    x.same(x.s.calls(/functions\/v1\/account/).length, 0, 'Vẫn gửi lệnh xóa');
  }],
  ['trang sửa hồ sơ còn mở, tab khác đổi người: không chép hồ sơ sang người kia', async (x) => {
    const page = await x.open('#/tai-khoan/ho-so', { user: WHO.lan });
    await page.fill('#main [name=displayName]', 'Tên của Lan');
    await switchAccount(x, page, WHO.minh);
    await page.click('#main form .btn-primary');
    await x.toast(page, x.t('account.switched'));
    x.same(x.s.db.profiles.find((p) => p.id === WHO.minh).display_name, 'Trần Minh', 'Tên của người kia bị đổi');
  }],
  ['xóa dữ liệu trên máy khi đang "Đi theo mình": hình phải tắt trên bản đồ', async (x) => {
    x.allow(/Failed to load resource/);
    const page = await x.open('#/quanh-day/viet', {
      user: WHO.lan,
      before: () => {
        const fix = { latitude: 22.19723, longitude: 113.54321, accuracy: 10 };
        Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition(ok) { setTimeout(() => ok({ coords: fix })); }, watchPosition(ok) { setTimeout(() => ok({ coords: fix }), 30); return 1; }, clearWatch() {} } });
      },
    });
    await page.locator('[name=mood][value=dao]').check({ force: true }); await page.fill('[data-near-form] [name=body]', 'Đi dạo');
    await page.locator('[name=adult]').check({ force: true }); await page.locator('[name=where][value=live]').check({ force: true });
    await page.click('[data-near-form] [type=submit]'); await page.waitForSelector('.live-bar');
    await x.go(page, '#/tai-khoan/cai-dat');
    await page.click('#main [data-action=ask-reset]');
    await page.click('#sheet [data-action=reset]');
    await x.until(() => x.s.calls(/rpc\/near_off/).length === 1, 'Hình vẫn còn trên bản đồ');
    await x.until(() => x.s.calls(/auth\/v1\/logout/).length === 1, 'Chưa đăng xuất trên máy chủ');
  }],
  ['dịch qua máy chủ khi đã hết lượt: nói phải đợi, không chỉ "chưa dịch được"', async (x) => {
    x.allow(/Failed to load resource|Không dịch được/);
    const c = x.s.rpc('start_direct_conversation', { p_user: WHO.minh }, WHO.lan);
    x.s.rpc('send_message', { p_conversation: c, p_body: '請問還有房間嗎', p_client_id: 'h1' }, WHO.lan);
    const page = await x.open('#/', { user: WHO.minh, store: { 'dich-dong-y-ai': WHO.minh } });
    await page.route('**/functions/v1/dich', async (route) => {
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
      if (route.request().method() === 'OPTIONS') { await route.fulfill({ status: 204, headers }); return; }
      await route.fulfill({ status: 429, headers, json: { error_code: 'too_many' } });
    });
    await page.evaluate(() => { delete window.Translator; });
    await x.go(page, `#/tro-chuyen/${c}`);
    await page.locator('[data-chat] [data-tr]').first().click();
    await page.locator('[data-chat] [data-tr-out]').getByText(x.t('chat.trLimit')).waitFor();
  }],
];
