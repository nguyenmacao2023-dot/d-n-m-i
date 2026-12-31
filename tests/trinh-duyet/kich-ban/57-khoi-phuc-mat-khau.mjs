// Mã khôi phục và đổi mật khẩu: quên mật khẩu (bảng đăng nhập), tạo mã mới (#/ma-khoi-phuc), đổi mật khẩu (#/mat-khau-moi).
// Đồng hồ máy chạy sai lúc tạo mã: 55-soat-tai-khoan.mjs. Thông báo đẩy sau khi đổi mật khẩu: 48-soat-loi.mjs.
import { WHO, CODE, NEW_CODE } from '../may-chu-gia.mjs';

const OLD = 'mat-khau-lan_banhang';
const NEW = 'Doi-mat-khau-2027';
const lan = (x) => x.s.accounts.get(WHO.lan);
/** Khách mở bảng đăng nhập rồi sang "Quên mật khẩu". */
async function openForgot(x, page) {
  await page.locator('#main [data-action=login]:not([data-start])').click();
  await page.locator('#sheet [data-mode=forgot]').click();
  const form = page.locator('#sheet form[data-auth=forgot]');
  await form.waitFor();
  return form;
}
async function fill(form, values) { for (const [name, value] of Object.entries(values)) await form.locator(`[name=${name}]`).fill(value); }
const errorAt = (form, name, text) => form.locator(`[data-field=${name}] .error`).getByText(text).waitFor();
const signedIn = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('ctm17:auth'))?.user.id ?? null);

export default [
  ['quên mật khẩu: bỏ trống mã và sai mã thì báo ở ô mã, mật khẩu cũ còn nguyên; đúng mã thì vào được, nhận mã mới, mã cũ hết hiệu lực', async (x) => {
    x.allow(/Failed to load resource|Supabase 40/);
    x.s.accounts.get(WHO.minh).code = 'MINH2-MINH3-MINH4-MINH5'; // bộ giả cho mọi người cùng một mã; ở đây mỗi người một mã như thật
    const page = await x.open('#/tai-khoan');
    const form = await openForgot(x, page);
    await fill(form, { username: 'lan_banhang', password: NEW, confirm: NEW });
    await form.locator('.btn-primary').click();
    await errorAt(form, 'code', x.t('auth.error.codeEmpty'));
    x.same(x.s.calls(/functions\/v1\/account/).length, 0, 'Chưa nhập mã mà đã gửi');
    await fill(form, { code: 'SAIMA-SAIMA-SAIMA-SAIMA' });
    await form.locator('.btn-primary').click();
    await errorAt(form, 'code', x.t('auth.error.recovery'));
    x.same([lan(x).password, lan(x).code, await signedIn(page)], [OLD, CODE, null], 'Sai mã mà mật khẩu, mã hoặc phiên đã đổi');
    // Đúng mã nhưng sai tên: cùng một câu báo, không lộ ra là mã có thật.
    await fill(form, { username: 'minh_mua', code: CODE });
    await form.locator('.btn-primary').click();
    await errorAt(form, 'code', x.t('auth.error.recovery'));
    x.same(x.s.accounts.get(WHO.minh).password, 'mat-khau-minh_mua', 'Mã của người này đổi được mật khẩu người khác');
    // Người dùng chép mã bằng chữ thường, không gạch nối: vẫn nhận.
    await fill(form, { username: 'Lan_BanHang', code: CODE.toLowerCase().replaceAll('-', ' ') });
    await form.locator('.btn-primary').click();
    await page.locator('#sheet .recovery-code').getByText(NEW_CODE).waitFor();
    await x.toast(page, x.t('auth.passwordSaved'));
    x.same([lan(x).password, lan(x).code, await signedIn(page)], [NEW, NEW_CODE, WHO.lan], 'Mật khẩu, mã mới, phiên sau khi khôi phục');
    await page.locator('#sheet [data-saved]').click();
    await page.getByRole('heading', { name: 'Nguyễn Thị Lan' }).waitFor();
    // Mã cũ chỉ dùng được một lần.
    const other = await x.open('#/tai-khoan');
    const again = await openForgot(x, other);
    await fill(again, { username: 'lan_banhang', code: CODE, password: 'Mat-khau-khac-2028', confirm: 'Mat-khau-khac-2028' });
    await again.locator('.btn-primary').click();
    await errorAt(again, 'code', x.t('auth.error.recovery'));
    x.same(lan(x).password, NEW, 'Mã cũ dùng được lần thứ hai');
  }],
  ['quên mật khẩu: máy đang đăng nhập bằng mật khẩu cũ bị đăng xuất sau khi người chủ khôi phục', async (x) => {
    x.allow(/Failed to load resource|Supabase 40/);
    const old = await x.open('#/tai-khoan', { user: WHO.lan });
    await old.getByRole('heading', { name: 'Nguyễn Thị Lan' }).waitFor();
    const page = await x.open('#/tai-khoan');
    const form = await openForgot(x, page);
    await fill(form, { username: 'lan_banhang', code: CODE, password: NEW, confirm: NEW });
    await form.locator('.btn-primary').click();
    await page.locator('#sheet .recovery-code').waitFor();
    await x.go(old, '#/tai-khoan/bai-dang');
    await old.getByText(x.t('account.myPostsGuest')).first().waitFor();
    x.same(await signedIn(old), null, 'Máy cũ vẫn giữ phiên');
  }],
  ['tạo mã khôi phục mới từ Cài đặt: sai mật khẩu thì báo và mã cũ còn dùng được; đúng thì mã hiện một lần, lời nhắc "chưa có mã" mất', async (x) => {
    x.allow(/Failed to load resource|Supabase 40/);
    lan(x).hasRecovery = false;
    lan(x).code = null;
    const page = await x.open('#/tai-khoan', { user: WHO.lan });
    await page.locator('#main .notice').getByText(x.t('recovery.missing')).waitFor();
    await page.locator('#main .notice a[href="#/ma-khoi-phuc"]').click();
    const form = page.locator('#main form');
    await form.locator('[name=password]').fill('mat-khau-sai-roi');
    await form.locator('.btn-primary').click();
    await form.locator('.error[role=alert]').getByText(x.t('auth.error.password')).waitFor();
    x.same([lan(x).code, await page.locator('#sheet .recovery-code').count()], [null, 0], 'Sai mật khẩu mà vẫn ra mã');
    await form.locator('[name=password]').fill(OLD);
    await form.locator('.btn-primary').click();
    await page.locator('#sheet .recovery-code').getByText(NEW_CODE).waitFor();
    x.same(lan(x).code, NEW_CODE, 'Mã trên máy chủ');
    await page.locator('#sheet [data-saved]').click();
    await page.waitForFunction(() => location.hash !== '#/ma-khoi-phuc');
    await x.go(page, '#/tai-khoan');
    await page.getByRole('heading', { name: 'Nguyễn Thị Lan' }).waitFor();
    x.same(await page.locator('#main a[href="#/ma-khoi-phuc"]').count(), 0, 'Đã có mã mà vẫn nhắc tạo mã');
    await x.go(page, '#/tai-khoan/cai-dat');
    x.same(await page.locator('#main a[href="#/ma-khoi-phuc"]').count(), 1, 'Cài đặt không còn đường tạo mã mới');
  }],
  ['đổi mật khẩu từ Cài đặt: phải nhập mật khẩu hiện tại; sai hoặc trùng mật khẩu cũ thì không đổi; đổi xong máy khác bị đăng xuất, máy này còn', async (x) => {
    x.allow(/Failed to load resource|Supabase 4[02]/);
    const other = await x.open('#/tai-khoan', { user: WHO.lan });
    await other.getByRole('heading', { name: 'Nguyễn Thị Lan' }).waitFor();
    const page = await x.open('#/tai-khoan/cai-dat', { user: WHO.lan });
    await page.click('#main a[href="#/mat-khau-moi"]');
    const form = page.locator('#main form');
    await form.locator('[name=current]').waitFor();
    const send = async (values) => { await fill(form, values); await form.locator('.btn-primary').click(); };
    const changes = () => x.s.calls(/PUT \/auth\/v1\/user/).length;
    await send({ current: '', password: NEW, confirm: NEW });
    await errorAt(form, 'current', x.t('auth.error.passwordEmpty'));
    await send({ current: OLD, password: NEW, confirm: 'Doi-mat-khau-2028' });
    await errorAt(form, 'confirm', x.t('auth.error.mismatch'));
    await send({ current: OLD, password: 'ngan', confirm: 'ngan' });
    await errorAt(form, 'password', x.t('auth.error.short', { n: 8 }));
    x.same([changes(), x.s.calls(/grant_type=password/).length], [0, 0], 'Ô còn sai mà đã gửi lên máy chủ');
    await send({ current: 'mat-khau-sai-roi', password: NEW, confirm: NEW });
    await form.locator('.error[role=alert]').getByText(x.t('auth.error.password')).waitFor();
    x.same([changes(), lan(x).password], [0, OLD], 'Sai mật khẩu hiện tại mà vẫn đổi');
    await send({ current: OLD, password: OLD, confirm: OLD });
    await form.locator('.error[role=alert]').getByText(x.t('auth.error.same')).waitFor();
    x.same(lan(x).password, OLD, 'Mật khẩu sau lần bị từ chối');
    await send({ current: OLD, password: NEW, confirm: NEW });
    await x.toast(page, x.t('auth.passwordSaved'));
    x.same(lan(x).password, NEW, 'Mật khẩu trên máy chủ');
    // Máy này còn đăng nhập và dùng tiếp được; máy kia (mật khẩu cũ) bị đăng xuất.
    await x.go(page, '#/tai-khoan/bai-dang');
    await page.locator('#main [data-action=manage-listing]').first().waitFor();
    await x.go(other, '#/tai-khoan/bai-dang');
    await other.getByText(x.t('account.myPostsGuest')).first().waitFor();
    // Đăng nhập lại ở máy kia: mật khẩu cũ không vào, mật khẩu mới vào.
    await x.go(other, '#/tai-khoan');
    await other.locator('#main [data-action=login]:not([data-start])').click();
    const login = other.locator('#sheet form[data-auth=in]');
    await fill(login, { username: 'lan_banhang', password: OLD });
    await login.locator('[name=password]').press('Enter');
    await login.getByText(x.t('auth.error.wrong')).waitFor();
    await fill(login, { password: NEW });
    await login.locator('[name=password]').press('Enter');
    await other.getByRole('heading', { name: 'Nguyễn Thị Lan' }).waitFor();
  }],
];
