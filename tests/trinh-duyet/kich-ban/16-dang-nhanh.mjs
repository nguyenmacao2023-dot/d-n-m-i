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
    for (const [name, want] of [['category', 'thanh-ly'], ['title', 'Thanh lý nồi cơm điện còn mới'], ['condition', 'Như mới'], ['price', '100'], ['area', 'taipa'], ['phone', '66123456']]) x.same(await page.inputValue(`[data-post] [name=${name}]`), want, `Ô ${name} điền sẵn`);
    x.ok((await page.locator('[data-post] .notice-warn').first().innerText()).includes('Chưa ghi dung tích nồi'), 'Không hiện cảnh báo của AI');
    await page.click('[data-post] [type=submit]');
    await x.until(() => x.s.quick.length === 0, 'Tin chờ chưa được gỡ sau khi đăng');
  }],
];
