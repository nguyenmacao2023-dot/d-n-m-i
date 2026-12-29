// Tài khoản: xóa tài khoản không được báo nhầm.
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
];
