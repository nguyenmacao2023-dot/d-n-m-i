// Huy hiệu xác minh do quản trị viên gỡ và cấp lại, và chủ quán xóa cửa hàng.
// Cấp huy hiệu lần đầu sau lời hẹn, ảnh trong kho khi xóa cửa hàng: 47-trang-cua-hang.mjs.
import { TIN, WHO, STORE } from '../may-chu-gia.mjs';

const store = (x) => x.s.db.stores.find((s) => s.id === STORE);
const listing = (x, id) => x.s.db.listings.find((l) => l.id === id);
const notes = (x, user) => x.s.db.notifications.filter((n) => n.recipient_id === user).map((n) => n.type);
const badge = (page) => page.locator('#main h1 .verified, #main .store-name .verified');

export default [
  ['quản trị viên gỡ huy hiệu xác minh: phải hỏi lại, bấm Giữ lại thì không đổi; gỡ xong khách hết thấy dấu, cấp lại thì chủ quán được báo', async (x) => {
    Object.assign(store(x), { boost_until: new Date(Date.now() + 3600000).toISOString() });
    const page = await x.open(`#/cua-hang/${STORE}`, { user: WHO.sep });
    const button = page.locator('#main [data-action=ask-verify]');
    x.ok((await button.innerText()).includes(x.t('admin.unverify')), 'Cửa hàng đã xác minh mà nút không ghi "Gỡ huy hiệu"');
    x.ok(await badge(page).count() > 0, 'Trang cửa hàng không có dấu xác minh');
    await button.click();
    await page.locator('#sheet').getByText(x.t('admin.unverifyText', { name: 'Phở Đậm Đà' })).waitFor();
    await page.locator('#sheet .btn-row [data-action=close-sheet]').click();
    x.same([store(x).is_verified, x.s.calls(/rpc\/set_store_verified/).length], [true, 0], 'Bấm Giữ lại mà huy hiệu đã đổi');
    await button.click();
    await page.locator('#sheet [data-action=verify]').click();
    await x.toast(page, x.t('admin.nowUnverified'));
    x.same([store(x).is_verified, store(x).boost_until, notes(x, WHO.quan)], [false, null, []], 'Huy hiệu, lượt đẩy lên đầu, lời báo sau khi gỡ');
    await page.locator('#main [data-action=ask-verify]').getByText(x.t('admin.verify')).waitFor();
    const guest = await x.open(`#/cua-hang/${STORE}`);
    await guest.locator('#main h1').first().waitFor();
    x.same(await badge(guest).count(), 0, 'Khách vẫn thấy dấu xác minh');
    await page.locator('#main [data-action=ask-verify]').click();
    await page.locator('#sheet').getByText(x.t('admin.verifyText', { name: 'Phở Đậm Đà' })).waitFor();
    await page.locator('#sheet [data-action=verify]').click();
    await x.toast(page, x.t('admin.nowVerified'));
    x.same([store(x).is_verified, notes(x, WHO.quan)], [true, ['store_verified']], 'Huy hiệu và lời báo sau khi cấp lại');
    const owner = await x.open('#/thong-bao', { user: WHO.quan });
    await owner.locator('#main [data-notif]').getByText(x.t('notif.store_verified')).click();
    await owner.waitForFunction(() => location.hash === '#/tai-khoan/cua-hang');
  }],
  ['cửa hàng đang bị ẩn: không có nút cấp huy hiệu; trang mở từ trước khi ẩn mà bấm cấp thì máy chủ từ chối, báo rõ', async (x) => {
    x.allow(/Failed to load resource|Supabase 40/);
    Object.assign(store(x), { is_verified: false });
    const page = await x.open(`#/cua-hang/${STORE}`, { user: WHO.sep });
    await page.locator('#main [data-action=ask-verify]').click();
    Object.assign(store(x), { is_hidden: true }); // quản trị viên khác vừa ẩn cửa hàng
    await page.locator('#sheet [data-action=verify]').click();
    await x.toast(page, x.t('error.notFound'));
    x.same(store(x).is_verified, false, 'Cửa hàng đang ẩn mà vẫn được cấp huy hiệu');
    await page.reload();
    await page.locator('#main h1').first().waitFor();
    x.same(await page.locator('#main [data-action=ask-verify]').count(), 0, 'Cửa hàng đang ẩn, chưa xác minh mà còn nút cấp huy hiệu');
  }],
  ['xóa cửa hàng: phải hỏi lại; tin của quán không mất mà về tên người bán và có hạn đăng; người theo dõi không còn thấy quán', async (x) => {
    x.s.insert('store_follows', { user_id: WHO.minh, store_id: STORE }, WHO.minh);
    const page = await x.open(`#/cua-hang/${STORE}/sua`, { user: WHO.quan });
    await page.click('[data-action=ask-delete-store]');
    await page.locator('#sheet').getByText(x.t('store.deleteText', { name: 'Phở Đậm Đà' })).waitFor();
    await page.locator('#sheet .btn-row [data-action=close-sheet]').click();
    x.ok(store(x), 'Bấm Giữ lại mà cửa hàng đã mất');
    await page.click('[data-action=ask-delete-store]');
    await page.click('#sheet [data-action=delete-store]');
    await x.toast(page, x.t('store.deleted'));
    await page.waitForFunction(() => location.hash === '#/tai-khoan/cua-hang');
    const pho = listing(x, TIN.pho);
    x.ok(!store(x) && pho, 'Cửa hàng còn, hoặc tin của quán bị xóa theo');
    x.same([pho.store_id, pho.owner_id, pho.status], [null, WHO.quan, 'published'], 'Tin của quán sau khi xóa cửa hàng');
    x.ok(Date.parse(pho.expires_at) > Date.now() + 50 * 86400000, `Tin về tên cá nhân phải có hạn 60 ngày, nhận được ${pho.expires_at}`);
    x.same(await page.locator(`#main a[href="#/cua-hang/${STORE}"]`).count(), 0, 'Danh sách cửa hàng của tôi còn quán đã xóa');
    const minh = await x.open(`#/tin/${TIN.pho}`, { user: WHO.minh });
    await minh.locator('#main').getByText('Phở bò tái nạm').first().waitFor();
    const words = await minh.locator('#main').innerText();
    x.ok(words.includes('Phạm Văn Quán') && !words.includes('Phở Đậm Đà'), `Tin phải ghi tên người bán, không còn tên quán: ${words.slice(0, 400)}`);
    await x.go(minh, '#/tai-khoan/theo-doi');
    await minh.getByText(x.t('account.noFollowing')).first().waitFor();
    await x.go(minh, `#/cua-hang/${STORE}`);
    await minh.getByText(x.t('store.notFound')).first().waitFor();
  }],
];
