// Quản trị viên được mời bật thông báo ngay ở trang duyệt tin.
import { WHO } from '../may-chu-gia.mjs';

const asks = () => Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'default' }); // máy chưa hỏi quyền lần nào

export default [
  ['trang duyệt mời bật thông báo, cả khi không có tin; bấm Để sau thì thôi', async (x) => {
    const page = await x.open('#/duyet-tin', { user: WHO.sep, before: asks });
    x.ok((await page.locator('.push-invite').innerText()).includes(x.t('quick.pushTitle')), 'Chưa mời bật thông báo');
    await page.click('[data-action=push-later]');
    x.same(await page.locator('.push-invite').count(), 0, 'Bấm Để sau mà thẻ còn');
    await x.go(page, '#/quan-tri');
    await x.go(page, '#/duyet-tin');
    x.same(await page.locator('.push-invite').count(), 0, 'Mời lại ngay sau khi bấm Để sau');
  }],
  ['người thường mở trang duyệt thì không thấy lời mời', async (x) => {
    const page = await x.open('#/duyet-tin', { user: WHO.lan, before: asks });
    x.same(await page.locator('.push-invite').count(), 0, 'Mời nhầm người');
  }],
];
