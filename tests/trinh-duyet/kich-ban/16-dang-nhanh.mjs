// Đăng nhanh: khách gửi không cần tài khoản, quản trị viên duyệt rồi tin mới lên.
import { WHO } from '../may-chu-gia.mjs';

export default [
  ['khách gửi tin, quản trị viên duyệt, tin lên web và rời hàng chờ', async (x) => {
    const guest = await x.open('#/dang-nhanh');
    await guest.fill('[data-quick] [name=body]', 'Thanh lý nồi cơm còn mới, lấy tại Taipa');
    await guest.fill('[data-quick] [name=phone]', '6612 3456');
    await guest.click('[data-quick] [type=submit]');
    await x.until(() => x.s.quick.length === 1, 'Máy chủ chưa nhận tin');
    const page = await x.open('#/duyet-tin', { user: WHO.sep });
    await page.click(`a[href="#/dang-tin?nhanh=${x.s.quick[0].id}"]`);
    await page.locator('[data-post] [name=category]').selectOption('thanh-ly');
    x.same(await page.inputValue('[data-post] [name=phone]'), '66123456', 'Số điện thoại điền sẵn');
    await page.locator('[data-post] [name=condition]').selectOption({ index: 1 });
    await page.fill('[data-post] [name=price]', '100');
    await page.click('[data-post] [type=submit]');
    await x.until(() => x.s.quick.length === 0, 'Tin chờ chưa được gỡ sau khi đăng');
  }],
];
