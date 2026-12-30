// Xóa tài khoản (#/xoa-tai-khoan), đi từ Cài đặt như người dùng thật: hỏi lại mật khẩu, quản trị viên duy nhất, kho ảnh hỏng, dấu vết còn lại.
// Các tình huống mất mạng, hết phiên, đổi người ở tab khác nằm ở 55-soat-tai-khoan.mjs.
import { TIN, WHO, STORE } from '../may-chu-gia.mjs';

const has = (x, user) => x.s.db.profiles.some((p) => p.id === user);
const form = (page) => page.locator('[data-delete]');
const sent = (x) => x.s.calls(/functions\/v1\/account/).length;
async function openDelete(x, user) {
  const page = await x.open('#/tai-khoan/cai-dat', { user });
  await page.click('#main a[href="#/xoa-tai-khoan"]');
  await form(page).waitFor();
  return page;
}
/** Đánh dấu "Tôi hiểu", điền mật khẩu (null: để trống) rồi bấm Xóa vĩnh viễn. */
async function confirm(page, password) {
  if (password !== null) await form(page).locator('[name=password]').fill(password);
  await form(page).locator('[name=sure]').check({ force: true });
  await form(page).locator('.btn-danger').click();
}

export default [
  ['xóa tài khoản: chưa đánh dấu thì nút khóa, bỏ trống và sai mật khẩu thì báo ở ô, đúng thì tin đăng mất theo và không đăng nhập lại được', async (x) => {
    x.allow(/Failed to load resource|Supabase 40/);
    const page = await openDelete(x, WHO.lan);
    x.ok((await form(page).innerText()).includes('Nguyễn Thị Lan') && (await form(page).innerText()).includes('@lan_banhang'), 'Không ghi rõ tài khoản nào sẽ bị xóa');
    x.ok(await form(page).locator('.btn-danger').isDisabled(), 'Chưa đánh dấu "Tôi hiểu" mà nút đã bấm được');
    await confirm(page, null);
    await form(page).locator('[data-field=password] .error').getByText(x.t('auth.error.passwordEmpty')).waitFor();
    x.same(sent(x), 0, 'Bỏ trống mật khẩu mà vẫn gửi lệnh xóa');
    await confirm(page, 'mat-khau-sai-roi');
    await form(page).locator('[data-field=password] .error').getByText(x.t('auth.error.password')).waitFor();
    x.ok(has(x, WHO.lan) && x.s.db.listings.some((l) => l.id === TIN.xe), 'Sai mật khẩu mà dữ liệu đã mất');
    x.ok(await form(page).locator('.btn-danger').isEnabled(), 'Sai mật khẩu xong nút bị khóa luôn');
    await confirm(page, 'mat-khau-lan_banhang');
    await x.toast(page, x.t('delete.done'));
    await page.waitForFunction(() => location.hash === '#/');
    x.ok(!has(x, WHO.lan), 'Hồ sơ còn trên máy chủ');
    x.same(x.s.db.listings.filter((l) => l.owner_id === WHO.lan).length, 0, 'Tin đăng của người đã xóa còn trên máy chủ');
    x.same(await page.evaluate(() => JSON.parse(localStorage.getItem('ctm17:auth'))), null, 'Máy còn giữ phiên của tài khoản đã xóa');
    // Tên và mật khẩu cũ không còn vào được.
    await x.go(page, '#/tai-khoan');
    await page.locator('#main [data-action=login]:not([data-start])').click();
    const login = page.locator('#sheet form[data-auth=in]');
    await login.locator('[name=username]').fill('lan_banhang');
    await login.locator('[name=password]').fill('mat-khau-lan_banhang');
    await login.locator('[name=password]').press('Enter');
    await login.getByText(x.t('auth.error.wrong')).waitFor();
  }],
  ['quản trị viên duy nhất không tự xóa được; có quản trị viên thứ hai thì xóa được', async (x) => {
    x.allow(/Failed to load resource|Supabase 40/);
    const page = await openDelete(x, WHO.sep);
    await confirm(page, 'mat-khau-quan_tri');
    await form(page).locator('[data-problem]').getByText(x.t('delete.lastAdmin')).waitFor();
    x.ok(has(x, WHO.sep), 'Ứng dụng mất người quản trị cuối cùng');
    x.ok(await page.evaluate(() => Boolean(JSON.parse(localStorage.getItem('ctm17:auth')))), 'Bị từ chối mà máy đã đăng xuất');
    x.s.accounts.get(WHO.minh).role = 'admin';
    await form(page).locator('.btn-danger').click();
    await x.toast(page, x.t('delete.done'));
    x.ok(!has(x, WHO.sep), 'Chưa xóa');
  }],
  ['kho ảnh hỏng giữa chừng: dừng lại, tài khoản và tin còn nguyên, vẫn đăng nhập; kho chạy lại thì bấm lần nữa là xóa xong', async (x) => {
    x.allow(/Failed to load resource|Supabase 50/);
    x.s.state.storageDown = true;
    const page = await openDelete(x, WHO.lan);
    await confirm(page, 'mat-khau-lan_banhang');
    await form(page).locator('[data-problem]').getByText(x.t('error.server')).waitFor();
    x.ok(has(x, WHO.lan) && x.s.db.listings.some((l) => l.id === TIN.xe) && x.s.db.files.some((f) => f.owner === WHO.lan), 'Kho ảnh hỏng mà tài khoản, tin hoặc ảnh đã mất');
    x.ok(await page.evaluate(() => Boolean(JSON.parse(localStorage.getItem('ctm17:auth')))), 'Chưa xóa được mà máy đã đăng xuất');
    // Tải lại trang: vẫn là mình, không bị dọn nháp hay báo "đã xóa".
    await page.reload();
    await form(page).waitFor();
    x.s.state.storageDown = false;
    await confirm(page, 'mat-khau-lan_banhang');
    await x.toast(page, x.t('delete.done'));
    x.ok(!has(x, WHO.lan) && !x.s.db.files.some((f) => f.owner === WHO.lan), 'Tài khoản hoặc ảnh còn lại sau khi xóa');
  }],
  ['xóa xong: người từng chat, từng lưu tin, từng theo dõi mở lại không bị lỗi, số đếm của họ đúng', async (x) => {
    x.allow(/Failed to load resource|Supabase 40|messages|my_conversations/);
    const talk = x.s.rpc('start_conversation', { p_listing: TIN.pho }, WHO.minh);
    x.s.rpc('send_message', { p_conversation: talk, p_body: 'Quán còn mở không anh?', p_client_id: 'x1' }, WHO.minh);
    x.s.insert('favorites', { user_id: WHO.minh, listing_id: TIN.pho }, WHO.minh);
    x.s.insert('store_follows', { user_id: WHO.minh, store_id: STORE }, WHO.minh);
    x.s.insert('user_follows', { follower_id: WHO.minh, following_id: WHO.quan }, WHO.minh);
    const minh = await x.open('#/tai-khoan/tin-nhan', { user: WHO.minh });
    await minh.locator('#main').getByText('Quán còn mở không anh?').waitFor();
    const quan = await openDelete(x, WHO.quan);
    await confirm(quan, 'mat-khau-chu_quan');
    await x.toast(quan, x.t('delete.done'));
    x.same([x.s.db.stores.length, x.s.db.conversations.length, x.s.db.messages.length, x.s.db.favorites.length, x.s.db.store_follows.length, x.s.db.user_follows.length], [0, 0, 0, 0, 0, 0], 'Cửa hàng, cuộc trò chuyện, tin nhắn, tin đã lưu, lượt theo dõi còn lại');
    x.same(x.s.db.profiles.find((p) => p.id === WHO.minh).following_count, 0, 'Số đang theo dõi của người còn lại');
    await x.go(minh, `#/tro-chuyen/${talk}`);
    await minh.getByText(x.t('chat.notFound')).first().waitFor();
    await x.go(minh, '#/tai-khoan/tin-nhan');
    await minh.getByText(x.t('chat.none')).first().waitFor();
    await x.go(minh, `#/nguoi-dung/${WHO.quan}`);
    await minh.getByText(x.t('person.notFound')).first().waitFor();
    await x.go(minh, `#/cua-hang/${STORE}`);
    await minh.getByText(x.t('store.notFound')).first().waitFor();
    await x.go(minh, '#/tai-khoan/da-luu');
    await minh.getByText(x.t('account.noFavorites')).first().waitFor();
    await x.go(minh, '#/tai-khoan/theo-doi');
    await minh.getByText(x.t('account.noFollowing')).first().waitFor();
  }],
];
