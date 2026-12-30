// Việc của quản trị viên ở #/quan-tri: báo cáo (ẩn, hiện lại, xử lý, mở lại, đọc chat bị báo cáo), thành viên (đổi vai trò), đơn xin làm thương gia (duyệt, không duyệt kèm lý do).
// Người thường không vào được: 2-tai-khoan.mjs. Địa điểm: 41-ban-do-viet.mjs. Lời hẹn xác minh: 47 và 54.
import { TIN, WHO, POST, STORE, PNG } from '../may-chu-gia.mjs';

const report = (x, who, type, id, more = {}) => x.s.insert('reports', { reporter_id: who, target_type: type, target_id: id, reason: 'spam', ...more }, who).id;
const card = (page, text) => page.locator('#main .admin-card').filter({ hasText: text });
const listing = (x, id) => x.s.db.listings.find((l) => l.id === id);
const roleOf = (x, user) => x.s.accounts.get(user).role;
const notes = (x, user) => x.s.db.notifications.filter((n) => n.recipient_id === user).map((n) => n.type);
const ask = (x, user, shop, about = 'Bán đồ ăn Việt nấu tại nhà ở Taipa.') => { x.s.rpc('request_merchant', { p_shop: shop, p_about: about }, user); return x.s.db.merchant_requests.find((r) => r.user_id === user).id; };

export default [
  ['báo cáo tin đăng: thấy đủ nội dung, người đăng, người báo; ẩn thì người khác hết thấy, hiện lại được; xử lý xong sang tab Đã xử lý, mở lại được', async (x) => {
    const id = report(x, WHO.minh, 'listing', TIN.xe, { reason: 'scam', details: 'Đòi chuyển khoản trước' });
    const page = await x.open('#/quan-tri', { user: WHO.sep });
    const one = card(page, 'Đòi chuyển khoản trước');
    const words = await one.innerText();
    for (const part of ['Xe đạp gấp còn tốt', 'Nguyễn Thị Lan', x.t('admin.reportedBy', { name: 'Trần Minh' }), x.t('listing.kind')]) x.ok(words.includes(part), `Thẻ báo cáo thiếu "${part}": ${words}`);
    x.same(await one.locator(`a[href="#/tin/${TIN.xe}"]`).count(), 1, 'Không có đường mở tin bị báo cáo');
    await one.locator('[data-action=admin-hide]').click();
    await x.toast(page, x.t('admin.nowHidden'));
    x.same(listing(x, TIN.xe).is_hidden, true, 'Tin chưa bị ẩn trên máy chủ');
    await one.getByText(x.t('admin.hidden')).waitFor();
    const minh = await x.open(`#/tin/${TIN.xe}`, { user: WHO.minh });
    await minh.locator('#main').getByText(x.t('error.notFound')).first().waitFor();
    x.ok(!(await minh.locator('#main').innerText()).includes('Xe đạp gấp'), 'Người khác vẫn đọc được tin đang ẩn');
    await x.go(minh, '#/danh-muc/thanh-ly');
    x.same(await minh.locator(`#main a[href="#/tin/${TIN.xe}"]`).count(), 0, 'Tin đang ẩn vẫn hiện trong danh mục');
    await one.locator('[data-action=admin-hide]').getByText(x.t('admin.unhide')).click();
    await x.toast(page, x.t('admin.nowShown'));
    x.same(listing(x, TIN.xe).is_hidden, false, 'Tin chưa hiện lại');
    await one.locator('[data-action=admin-review][data-to=resolved]').click();
    await x.until(() => x.s.db.reports.find((r) => r.id === id).status === 'resolved', 'Chưa ghi là đã xử lý');
    await page.locator('#main').getByText(x.t('admin.noReports')).waitFor();
    await page.locator('#main .feed-tabs a[href*="da-xu-ly"]').click();
    await card(page, 'Đòi chuyển khoản trước').locator('[data-action=admin-review][data-to=open]').click();
    await x.until(() => x.s.db.reports.find((r) => r.id === id).status === 'open', 'Chưa mở lại');
    await page.locator('#main').getByText(x.t('admin.noReports')).waitFor();
    await page.locator('#main .feed-tabs a[href*="bao-cao"]').click();
    await card(page, 'Đòi chuyển khoản trước').locator('[data-action=admin-review][data-to=dismissed]').waitFor();
  }],
  ['báo cáo bài viết và bình luận: ẩn được, người viết thấy bài mình đang bị ẩn; nội dung đã xóa thì ghi rõ và không còn nút ẩn', async (x) => {
    x.allow(/Failed to load resource|Supabase 40/);
    report(x, WHO.lan, 'post', POST.hoi, { details: 'Bài hỏi bị báo cáo' });
    const said = x.s.insert('post_comments', { post_id: POST.hoi, author_id: WHO.lan, content: 'Bình luận quảng cáo', client_id: 'c1' }, WHO.lan).id;
    report(x, WHO.minh, 'comment', said, { details: 'Bình luận bị báo cáo' });
    report(x, WHO.minh, 'listing', TIN.ban, { details: 'Tin sẽ bị xóa' });
    x.s.db.listings.splice(x.s.db.listings.findIndex((l) => l.id === TIN.ban), 1); // chủ tin vừa tự xóa
    const page = await x.open('#/quan-tri', { user: WHO.sep });
    const gone = card(page, 'Tin sẽ bị xóa');
    x.ok((await gone.innerText()).includes(x.t('admin.gone')), 'Không ghi là nội dung đã bị xóa');
    x.same([await gone.locator('[data-action=admin-hide]').count(), await gone.locator('a.btn').count()], [0, 0], 'Nội dung đã xóa mà còn nút ẩn hoặc nút xem');
    x.ok((await card(page, 'Bài hỏi bị báo cáo').innerText()).includes('Gia hạn thẻ lao động cần giấy tờ gì?'), 'Thẻ không trích bài viết');
    x.same(await card(page, 'Bình luận bị báo cáo').locator(`a[href="#/bai/${POST.hoi}"]`).count(), 1, 'Bình luận bị báo cáo không dẫn về bài');
    await card(page, 'Bình luận bị báo cáo').locator('[data-action=admin-hide]').click();
    await x.until(() => x.s.db.post_comments.find((c) => c.id === said).status === 'hidden', 'Chưa ẩn bình luận');
    await card(page, 'Bình luận bị báo cáo').getByText(x.t('admin.hidden')).waitFor();
    await card(page, 'Bài hỏi bị báo cáo').locator('[data-action=admin-hide]').click();
    await x.until(() => x.s.db.posts.find((p) => p.id === POST.hoi).status === 'hidden', 'Chưa ẩn bài viết');
    await card(page, 'Bài hỏi bị báo cáo').getByText(x.t('admin.hidden')).waitFor();
    const lan = await x.open(`#/bai/${POST.hoi}`, { user: WHO.lan });
    await lan.locator('#main').getByText(x.t('post.unavailable')).first().waitFor();
    const minh = await x.open(`#/bai/${POST.hoi}`, { user: WHO.minh });
    await minh.locator('#main').getByText(x.t('post.state.hidden')).first().waitFor();
  }],
  ['báo cáo tin nhắn có ảnh: quản trị viên mở đúng tin đó kèm ảnh, kho chỉ cho xem sau khi mở; báo cáo đã đóng thì không mở được nữa', async (x) => {
    const c = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
    x.s.rpc('send_message', { p_conversation: c, p_body: 'Xe còn không chị?', p_client_id: 's1' }, WHO.minh);
    x.s.rpc('respond_chat_request', { p_conversation: c, p_accept: true }, WHO.lan);
    const path = `${WHO.lan}/anh-xau.jpg`;
    x.s.db.files.push({ bucket: 'chat-images', path, owner: WHO.lan });
    const [{ id: bad }] = x.s.rpc('send_message', { p_conversation: c, p_body: '', p_client_id: 's2', p_image: path }, WHO.lan);
    x.s.rpc('send_message', { p_conversation: c, p_body: 'Tin sau đó không bị báo cáo', p_client_id: 's3' }, WHO.lan);
    const id = report(x, WHO.minh, 'message', bad, { reason: 'harassment', details: 'Ảnh phản cảm' });
    const page = await x.open('#/quan-tri', { user: WHO.sep });
    const one = card(page, 'Ảnh phản cảm');
    x.ok((await one.innerText()).includes(x.t('admin.photoOnly')), 'Tin chỉ có ảnh mà thẻ không ghi vậy');
    x.same(x.s.calls(/storage\/v1\/object\/sign\/chat-images/).length, 0, 'Chưa mở mà đã xin xem ảnh');
    await one.locator('[data-action=admin-chat]').click();
    const sheet = page.locator('#sheet .admin-chat');
    await sheet.locator('img').waitFor();
    const words = await page.locator('#sheet').innerText();
    x.ok(words.includes(x.t('admin.messageNote')) && words.includes('Nguyễn Thị Lan'), `Bảng thiếu lời nhắc ghi nhật ký hoặc tên người gửi: ${words}`);
    x.ok(!words.includes('Xe còn không chị?') && !words.includes('Tin sau đó'), 'Quản trị viên đọc được tin không bị báo cáo');
    x.ok((await sheet.locator('img').getAttribute('src')).includes(`/object/sign/chat-images/${path}`), 'Ảnh không lấy từ kho bằng đường dẫn có hạn');
    await page.locator('#sheet .sheet-head [data-action=close-sheet]').click();
    // Báo cáo đã xử lý xong: thẻ ở tab Đã xử lý không còn nút mở chat.
    await one.locator('[data-action=admin-review][data-to=resolved]').click();
    await x.until(() => x.s.db.reports.find((r) => r.id === id).status === 'resolved', 'Chưa ghi là đã xử lý');
    await page.locator('#main .feed-tabs a[href*="da-xu-ly"]').click();
    await card(page, 'Ảnh phản cảm').locator('[data-action=admin-review][data-to=open]').waitFor();
    x.same(await card(page, 'Ảnh phản cảm').locator('[data-action=admin-chat]').count(), 0, 'Báo cáo đã đóng mà còn nút xem chat');
  }],
  ['thành viên: tìm theo tên đăng nhập; không tự đổi vai trò của mình; cấp thương gia một chạm, cấp quản trị phải hỏi lại', async (x) => {
    const page = await x.open('#/quan-tri?tab=thanh-vien', { user: WHO.sep });
    const row = (name) => page.locator('#main .store-row').filter({ hasText: name });
    await row('Trần Minh').waitFor();
    x.same([await page.locator('#main .store-row').count(), await row('Quản Trị Viên').locator('[data-action=admin-role]').count()], [5, 0], 'Số thành viên, nút đổi vai trò của chính mình');
    await page.fill('#main [data-members] [name=q]', 'minh_mua');
    await page.click('#main [data-members] .btn-primary');
    await page.waitForFunction(() => document.querySelectorAll('#main .store-row').length === 1);
    x.ok((await row('Trần Minh').innerText()).includes('@minh_mua') && (await row('Trần Minh').innerText()).includes(x.t('role.user')), 'Dòng thành viên thiếu tên đăng nhập hoặc vai trò');
    await row('Trần Minh').locator('[data-action=admin-role]').click();
    x.ok(await page.locator('#sheet [data-role=user]').isDisabled(), 'Vai trò đang có vẫn bấm được');
    await page.locator('#sheet [data-action=admin-set][data-role=merchant]').click();
    await x.toast(page, x.t('admin.saved'));
    x.same(roleOf(x, WHO.minh), 'merchant', 'Vai trò trên máy chủ');
    await row('Trần Minh').locator('.member-badge').getByText(x.t('role.merchant')).waitFor();
    // Quyền quản trị: bấm một lần chưa đổi gì, phải xác nhận.
    await row('Trần Minh').locator('[data-action=admin-role]').click();
    await page.locator('#sheet [data-action=admin-ask]').click();
    await page.locator('#sheet').getByText(x.t('admin.askAdminText', { name: 'Trần Minh' })).waitFor();
    x.same(roleOf(x, WHO.minh), 'merchant', 'Chưa xác nhận mà đã cấp quyền quản trị');
    await page.locator('#sheet .btn-row [data-action=close-sheet]').click();
    await row('Trần Minh').locator('[data-action=admin-role]').click();
    await page.locator('#sheet [data-action=admin-ask]').click();
    await page.locator('#sheet [data-action=admin-set][data-role=admin]').click();
    await x.until(() => roleOf(x, WHO.minh) === 'admin', 'Chưa cấp quyền quản trị');
    await row('Trần Minh').locator('.member-badge').getByText(x.t('role.admin')).waitFor();
    const minh = await x.open('#/quan-tri', { user: WHO.minh });
    await minh.locator('#main .feed-tabs').waitFor();
  }],
  ['đơn xin làm thương gia: duyệt thì người xin thành thương gia và được báo; không duyệt kèm lý do thì người xin đọc được lý do và gửi lại được', async (x) => {
    ask(x, WHO.minh, 'Bếp Minh');
    ask(x, WHO.hoa, 'Tiệm Hoa', 'Bán hoa tươi giao trong ngày ở bán đảo.');
    x.same(notes(x, WHO.sep), ['merchant_request', 'merchant_request'], 'Quản trị viên được báo khi có đơn');
    const page = await x.open('#/quan-tri?tab=don-xin', { user: WHO.sep });
    await card(page, 'Bếp Minh').waitFor();
    x.ok((await page.locator('#main .feed-tabs [aria-current]').innerText()).includes('(2)'), 'Tab không ghi số đơn đang chờ');
    x.ok((await card(page, 'Bếp Minh').innerText()).includes('@minh_mua') && (await card(page, 'Bếp Minh').innerText()).includes('Bán đồ ăn Việt nấu tại nhà ở Taipa.'), 'Thẻ đơn thiếu tên đăng nhập hoặc lời giới thiệu');
    await card(page, 'Bếp Minh').locator('[data-action=request-approve]').click();
    await x.toast(page, x.t('admin.approved'));
    x.same([roleOf(x, WHO.minh), notes(x, WHO.minh), notes(x, WHO.sep)], ['merchant', ['merchant_approved'], ['merchant_request']], 'Vai trò, lời báo cho người xin, lời báo còn lại của quản trị viên');
    await card(page, 'Bếp Minh').waitFor({ state: 'detached' });
    await card(page, 'Tiệm Hoa').locator('[data-action=request-reject]').click();
    const form = page.locator('#sheet [data-reject]');
    await form.locator('[name=reply]').fill('  Chưa rõ bán ở đâu, bạn ghi thêm địa chỉ nhé.  ');
    await form.locator('.btn-danger').click();
    await x.toast(page, x.t('admin.rejected'));
    await page.locator('#main').getByText(x.t('admin.noRequests')).waitFor();
    x.same([roleOf(x, WHO.hoa), notes(x, WHO.hoa), notes(x, WHO.sep)], ['user', ['merchant_rejected'], []], 'Vai trò, lời báo cho người bị từ chối, lời báo còn lại của quản trị viên');
    const hoa = await x.open('#/thong-bao', { user: WHO.hoa });
    await hoa.locator('#main [data-notif]').getByText(x.t('notif.merchant_rejected')).click();
    const again = hoa.locator('#main form[data-merchant]');
    await again.waitFor();
    x.ok((await again.innerText()).includes('Chưa rõ bán ở đâu, bạn ghi thêm địa chỉ nhé.'), 'Người xin không đọc được lý do');
    x.same(await again.locator('[name=shopName]').inputValue(), 'Tiệm Hoa', 'Đơn cũ không được điền lại để sửa');
    const minh = await x.open('#/thong-bao', { user: WHO.minh });
    await minh.locator('#main [data-notif]').getByText(x.t('notif.merchant_approved')).click();
    await minh.waitForFunction(() => location.hash === '#/tai-khoan/cua-hang');
  }],
  ['đơn vừa bị rút hoặc người khác đã xử lý trong lúc quản trị viên đang xem: báo rõ, không đổi vai trò', async (x) => {
    x.allow(/Failed to load resource|Supabase 40/);
    ask(x, WHO.minh, 'Bếp Minh');
    const page = await x.open('#/quan-tri?tab=don-xin', { user: WHO.sep });
    await card(page, 'Bếp Minh').waitFor();
    x.s.db.merchant_requests.length = 0; // người xin vừa rút đơn ở máy khác
    await card(page, 'Bếp Minh').locator('[data-action=request-approve]').click();
    await x.toast(page, x.t('admin.requestGone'));
    await page.locator('#main').getByText(x.t('admin.noRequests')).waitFor();
    x.same(roleOf(x, WHO.minh), 'user', 'Đơn đã rút mà vẫn thành thương gia');
    // Không duyệt một đơn đã rút: cũng báo, bảng lý do đóng lại.
    ask(x, WHO.hoa, 'Tiệm Hoa', 'Bán hoa tươi giao trong ngày ở bán đảo.');
    await page.reload();
    await card(page, 'Tiệm Hoa').locator('[data-action=request-reject]').click();
    x.s.db.merchant_requests.length = 0;
    await page.locator('#sheet [data-reject] .btn-danger').click();
    await x.toast(page, x.t('admin.requestGone'));
    await page.locator('#sheet [data-reject]').waitFor({ state: 'detached' });
  }],
  ['báo cáo cửa hàng: ẩn cửa hàng thì tin của quán ẩn theo, hiện lại thì chỉ hiện lại những tin ẩn theo quán', async (x) => {
    const own = x.s.addListing({ owner_id: WHO.quan, store_id: STORE, category_id: 'am-thuc', title: 'Bún bò tự vi phạm', price: 40, area: 'taipa', is_hidden: true });
    report(x, WHO.minh, 'store', STORE, { details: 'Quán bán hàng giả' });
    const page = await x.open('#/quan-tri', { user: WHO.sep });
    const one = card(page, 'Quán bán hàng giả');
    x.ok((await one.innerText()).includes('Phở Đậm Đà: Phở nấu mỗi sáng'), 'Thẻ không ghi tên và giới thiệu cửa hàng');
    await one.locator('[data-action=admin-hide]').click();
    await x.toast(page, x.t('admin.nowHidden'));
    x.same([x.s.db.stores.find((s) => s.id === STORE).is_hidden, listing(x, TIN.pho).is_hidden], [true, true], 'Cửa hàng và tin của quán sau khi ẩn');
    const minh = await x.open(`#/cua-hang/${STORE}`, { user: WHO.minh });
    await minh.locator('#main').getByText(x.t('store.notFound')).first().waitFor();
    await one.locator('[data-action=admin-hide]').getByText(x.t('admin.unhide')).click();
    await x.toast(page, x.t('admin.nowShown'));
    x.same([x.s.db.stores.find((s) => s.id === STORE).is_hidden, listing(x, TIN.pho).is_hidden, listing(x, own).is_hidden], [false, false, true], 'Cửa hàng, tin ẩn theo quán, tin bị ẩn vì chính nó');
  }],
];
