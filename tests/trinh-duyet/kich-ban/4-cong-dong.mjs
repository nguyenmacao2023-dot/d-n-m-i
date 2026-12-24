import { TIN, POST, STORE, WHO, id } from '../may-chu-gia.mjs';

const main = (page, sel) => page.locator(`#main ${sel}`).first();
async function report(page, details = '') {
  const form = page.locator('#sheet[open] form');
  await form.locator('input[name=reason][value=spam]').check({ force: true });
  if (details) await form.locator('[name=details]').fill(details);
  await form.locator('button.btn-primary, button:not([type=button])').last().click();
}
const bell = (page) => page.locator('#main [data-unread]:visible').first();

export default [
  ['theo dõi cửa hàng và người: đổi nút, tăng số, có trong danh sách, bỏ được', async (x) => {
    const page = await x.open(`#/cua-hang/${STORE}`, { user: WHO.minh });
    await main(page, `[data-action=follow][data-id="${STORE}"]`).click();
    await main(page, `[data-action=follow][data-id="${STORE}"][aria-pressed=true]`).waitFor();
    await x.go(page, `#/nguoi-dung/${WHO.lan}`);
    await main(page, `[data-action=follow-user][data-id="${WHO.lan}"]`).click();
    await main(page, `[data-action=follow-user][data-id="${WHO.lan}"][aria-pressed=true]`).waitFor();
    x.same([x.s.db.store_follows.length, x.s.db.user_follows.length, x.s.db.stores[0].follower_count], [1, 1, 1], 'Dữ liệu theo dõi');
    await x.go(page, '#/tai-khoan/theo-doi');
    for (const name of ['Phở Đậm Đà', 'Nguyễn Thị Lan']) await page.locator('#main').getByText(name).first().waitFor();
    await main(page, `[data-action=follow][data-id="${STORE}"]`).click();
    await x.until(() => !x.s.db.store_follows.length, 'Chưa bỏ theo dõi');
  }],
  ['người theo dõi được báo khi có tin mới; đọc rồi thì hết số', async (x) => {
    const page = await x.open(`#/nguoi-dung/${WHO.lan}`, { user: WHO.minh });
    await main(page, `[data-action=follow-user][data-id="${WHO.lan}"]`).click();
    await x.until(() => x.s.db.user_follows.length === 1, 'Chưa theo dõi');
    x.s.addListing({ id: id(900), owner_id: WHO.lan, category_id: 'thanh-ly', title: 'Tin mới của Lan' });
    x.s.notify(WHO.minh, WHO.lan, 'follow');
    await page.goto('about:blank'); // số chưa đọc được giữ 30 giây, nên mở lại ứng dụng
    await page.goBack();
    await x.go(page, '#/');
    await x.until(async () => (await bell(page).textContent()) === '2', 'Nút chuông phải ghi 2');
    await x.go(page, '#/thong-bao');
    const item = page.locator(`#main [data-notif][href="#/tin/${id(900)}"]`);
    await item.click();
    await page.getByRole('heading', { name: 'Tin mới của Lan' }).first().waitFor();
    await x.until(() => x.s.db.notifications.filter((n) => n.recipient_id === WHO.minh && !n.read_at).length === 1, 'Bấm vào thông báo mà chưa tính là đã đọc');
    await x.go(page, '#/thong-bao');
    await main(page, '[data-action=read-all]').click();
    await x.until(() => x.s.db.notifications.filter((n) => n.recipient_id === WHO.minh && !n.read_at).length === 0, 'Đánh dấu đã đọc hết');
    await page.locator('#main [data-action=read-all]').waitFor({ state: 'detached' });
  }],
  ['thích và bình luận: chủ bài nhận thông báo, mở đúng bài', async (x) => {
    const lan = await x.open(`#/bai/${POST.hoi}`, { user: WHO.lan });
    await main(lan, `[data-action=like][data-id="${POST.hoi}"]`).click();
    await main(lan, `[data-action=like][data-id="${POST.hoi}"][aria-pressed=true]`).waitFor();
    await lan.locator('[data-comment-form] [name=content]').fill('Cần hộ chiếu và thẻ cũ nhé.');
    await lan.locator('[data-comment-form] button:not([type=button])').click();
    await lan.locator('#main').getByText('Cần hộ chiếu và thẻ cũ nhé.').waitFor();
    x.same([x.s.db.post_likes.length, x.s.db.post_comments.length], [1, 1], 'Dữ liệu trên máy chủ');
    const minh = await x.open('#/thong-bao', { user: WHO.minh });
    for (const key of ['notif.like', 'notif.comment']) await minh.getByText(x.t(key, { name: 'Nguyễn Thị Lan' })).first().waitFor();
    await minh.locator(`#main [data-notif][href^="#/bai/${POST.hoi}"]`).first().click();
    await minh.locator('#main').getByText('Cần hộ chiếu và thẻ cũ nhé.').waitFor();
  }],
  ['bình luận gửi mà câu trả lời bị mất: gửi lại không thành hai', async (x) => {
    x.allow(/post_comments|ERR_/);
    const page = await x.open(`#/bai/${POST.hoi}`, { user: WHO.lan });
    const cut = x.s.fail(/^POST \/rest\/v1\/post_comments/, 'cut-after', 99);
    const form = page.locator('[data-comment-form]');
    await form.locator('[name=content]').fill('Hỏi trước ở quầy số ba.');
    await form.locator('button:not([type=button])').click();
    await x.toast(page, /./);
    x.same(await form.locator('[name=content]').inputValue(), 'Hỏi trước ở quầy số ba.', 'Chữ đang gõ sau khi lỗi');
    cut.left = 0;
    await form.locator('button:not([type=button])').click();
    await page.locator('#main .comments, #main').getByText('Hỏi trước ở quầy số ba.').first().waitFor();
    await x.until(async () => await form.locator('[name=content]').inputValue() === '', 'Gửi xong thì ô phải trống');
    x.same(x.s.db.post_comments.length, 1, 'Số bình luận');
  }],
  ['viết bài, sửa bài, xóa bài', async (x) => {
    const page = await x.open('#/viet-bai', { user: WHO.minh });
    const area = page.locator('#main form textarea').first();
    await area.fill('Cuối tuần này ai đi Coloane không?');
    await page.locator('#main form [type=submit], #main form button.btn-primary').last().click();
    const post = await x.until(() => x.s.db.posts.find((p) => p.content === 'Cuối tuần này ai đi Coloane không?'), 'Chưa đăng bài');
    await page.waitForFunction(() => location.hash !== '#/viet-bai');
    await x.go(page, `#/bai/${post.id}/sua`);
    await area.fill('Chủ nhật này ai đi Coloane không?');
    await page.locator('#main form [type=submit], #main form button.btn-primary').last().click();
    await x.until(() => x.s.db.posts.find((p) => p.id === post.id).content.startsWith('Chủ nhật'), 'Chưa lưu bài sửa');
    await page.waitForFunction(() => !location.hash.endsWith('/sua'));
    await x.go(page, `#/bai/${post.id}`);
    await main(page, `[data-action=post-menu][data-id="${post.id}"]`).click();
    await page.locator('#sheet [data-action=ask-delete-post]').click();
    await page.locator('#sheet [data-action=delete-post]').click();
    await x.until(() => !x.s.db.posts.some((p) => p.id === post.id), 'Chưa xóa bài');
  }],
  ['báo cáo tin: gửi được, báo trùng thì nói rõ, có trong danh sách đã gửi', async (x) => {
    x.allow(/rest\/v1\/reports/);
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.minh });
    await main(page, '[data-action=report]').click();
    await report(page, 'Ảnh lấy từ nơi khác');
    await x.toast(page, x.t('report.saved'));
    await main(page, '[data-action=report]').click();
    await report(page);
    await page.locator('#sheet .error').getByText(x.t('error.alreadyReported')).waitFor();
    x.same(x.s.db.reports.length, 1, 'Số báo cáo');
    await page.keyboard.press('Escape');
    await x.go(page, '#/tai-khoan/bao-cao');
    await page.locator('#main').getByText(x.t('reason.spam')).first().waitFor();
  }],
  ['danh sách báo cáo đã gửi: loại nào cũng ghi rõ báo cáo cái gì', async (x) => {
    for (const [type, target] of [['listing', TIN.xe], ['profile', WHO.lan], ['post', POST.hoi], ['store', STORE]]) x.s.insert('reports', { reporter_id: WHO.hoa, target_type: type, target_id: target, reason: 'spam', details: '' }, WHO.hoa);
    const page = await x.open('#/tai-khoan/bao-cao', { user: WHO.hoa });
    await page.locator('#main').getByText(x.t('reason.spam')).first().waitFor();
    const blank = (await page.locator('#main').innerText()).split('\n').filter((line) => /^\s*[:·]/.test(line));
    x.same(blank, [], 'Dòng thiếu tên loại nội dung');
  }],
  ['quản trị viên mở trang quản trị, thấy báo cáo đang chờ', async (x) => {
    x.s.insert('reports', { reporter_id: WHO.minh, target_type: 'listing', target_id: TIN.xe, reason: 'spam', details: 'Chi tiết để duyệt' }, WHO.minh);
    const page = await x.open('#/quan-tri', { user: WHO.sep });
    await page.locator('#main').getByText('Chi tiết để duyệt').waitFor();
  }],
];
