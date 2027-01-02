// Bạn bè 2 chiều, mã QR kết bạn, hồ sơ Macao (ảnh bìa, Giới thiệu, tab Ảnh), gửi cho bạn và Quanh đây chế độ bạn bè.
import { WHO, TIN } from '../may-chu-gia.mjs';
import { LIVE } from '../khung.mjs';

export default [
  ['gửi lời mời có lời nhắn, đồng ý, mở chat thẳng không qua yêu cầu và hủy kết bạn', async (x) => {
    const minh = await x.open(`#/nguoi-dung/${WHO.lan}`, { user: WHO.minh });
    await minh.locator('#main [data-action=friend-send]').click();
    await minh.locator('#sheet[open] [name=note]').fill('Chào chị Lan, mình ở gần chợ Đỏ');
    await minh.locator('#sheet[open] [type=submit]').click();
    await minh.locator('#main [data-action=friend-cancel]').waitFor();

    const lan = await x.open('#/ban-be?muc=loi-moi', { user: WHO.lan });
    x.ok((await lan.locator('#main').innerText()).includes('Chào chị Lan, mình ở gần chợ Đỏ'), 'Thiếu lời nhắn kèm theo');
    await lan.locator('#main [data-action=friend-accept]').click();
    await lan.locator('#main [data-action=friend-accept]').waitFor({ state: 'detached' });

    await x.go(lan, '#/ban-be');
    x.ok((await lan.locator('#main').innerText()).includes('Trần Minh'), 'Chưa hiện trong danh sách bạn bè');
    x.ok(x.s.db.pairs.some((p) => p.status === 'accepted' && [p.a, p.b].includes(WHO.lan) && [p.a, p.b].includes(WHO.minh)), 'chat_pairs chưa mở');

    await lan.locator('#main [data-action=friend-menu]').click();
    await lan.locator('#sheet[open] [data-action=ask-unfriend]').click();
    await lan.locator('#sheet[open] [data-action=friend-remove]').click();
    await x.until(async () => !(await lan.locator('#main').innerText()).includes('Trần Minh'), 'Chưa gỡ bạn sau khi hủy kết bạn');
  }],
  ['từ chối im lặng, hủy lời mời đã gửi và chặn tự xóa kết bạn', async (x) => {
    const minh = await x.open(`#/nguoi-dung/${WHO.quan}`, { user: WHO.minh });
    await minh.locator('#main [data-action=friend-send]').click();
    await minh.locator('#sheet[open] [type=submit]').click();
    await minh.locator('#main [data-action=friend-cancel]').waitFor();
    await minh.locator('#main [data-action=friend-cancel]').click();
    await minh.locator('#main [data-action=friend-send]').waitFor();

    x.s.rpc('friend_send', { p_user: WHO.quan, p_note: 'Xin kết bạn' }, WHO.minh);
    const quan = await x.open('#/ban-be?muc=loi-moi', { user: WHO.quan });
    await quan.locator('#main [data-action=friend-decline]').click();
    x.same(x.s.db.notifications.filter((n) => n.recipient_id === WHO.minh && n.actor_id === WHO.quan).length, 0, 'Từ chối không được báo cho người gửi');

    x.s.rpc('friend_send', { p_user: WHO.lan }, WHO.minh);
    x.s.rpc('friend_respond', { p_user: WHO.minh, p_accept: true }, WHO.lan);
    x.s.insert('user_blocks', { blocker_id: WHO.lan, blocked_id: WHO.minh }, WHO.lan);
    x.same(x.s.rpc('friend_status', { p_user: WHO.minh }, WHO.lan).state, 'none', 'Chặn phải xóa sạch quan hệ bạn bè');
  }],
  ['hồ sơ riêng tư kết bạn bằng mã QR, đổi mã làm vô hiệu mã cũ', async (x) => {
    const hoa = await x.open('#/moi-ban-be', { user: WHO.hoa });
    await hoa.locator('#main .friend-code-text b').waitFor();
    const oldCode = (await hoa.locator('#main .friend-code-text b').innerText()).trim();
    x.ok(/^[A-Z2-9]{10}$/.test(oldCode), `Mã QR sai dạng: ${oldCode}`);

    await hoa.locator('#main [data-action=friend-code-rotate]').click();
    await hoa.locator('#sheet[open] [data-action=friend-code-rotate-now]').click();
    await x.until(async () => (await hoa.locator('#main .friend-code-text b').innerText()).trim() !== oldCode, 'Chưa đổi mã QR');
    const newCode = (await hoa.locator('#main .friend-code-text b').innerText()).trim();

    const lan = await x.open(`#/ket-ban/${oldCode}`, { user: WHO.lan });
    x.ok((await lan.locator('#main').innerText()).includes(x.t('friends.qrNotFound')), 'Mã cũ vẫn còn hiệu lực');

    await x.go(lan, `#/ket-ban/${newCode}`);
    await lan.locator('#main [data-action=friend-send]').click();
    await lan.locator('#sheet[open] [type=submit]').click();
    x.s.rpc('friend_respond', { p_user: WHO.lan, p_accept: true }, WHO.hoa);
    await x.go(lan, `#/nguoi-dung/${WHO.hoa}`);
    x.ok((await lan.locator('#main').innerText()).includes('Lời giới thiệu riêng của Hoa'), 'Bạn bè chưa xem được hồ sơ riêng tư');
  }],
  ['hồ sơ Macao có ảnh bìa, mục Giới thiệu, tab Ảnh và nút Gửi cho bạn trên Chợ', async (x) => {
    const lanProfile = await x.open('#/tai-khoan/ho-so', { user: WHO.lan });
    await lanProfile.locator('[data-cover-preset="dd-hop-sai-van"]').click();
    await lanProfile.locator('[name=homeArea]').selectOption('taipa');
    await lanProfile.locator('[name=hometown]').fill('Nghệ An');
    await lanProfile.locator('[name=jobField]').fill('Khách sạn');
    await lanProfile.locator('[name=languages][value=yue]').check({ force: true });
    await lanProfile.locator('#main .btn-primary').click();
    await lanProfile.waitForFunction(() => location.hash === '#/tai-khoan');

    await x.go(lanProfile, `#/nguoi-dung/${WHO.lan}`);
    x.ok((await lanProfile.locator('#main .person-cover img').count()) === 1, 'Thiếu ảnh bìa');
    const intro = await lanProfile.locator('#main .person-intro').innerText();
    x.ok(intro.includes('Nghệ An') && intro.includes('Khách sạn'), `Thiếu mục Giới thiệu: ${intro}`);
    await lanProfile.locator('#main .person-tabs a[href*="tab=anh"]').click();
    await lanProfile.locator('#main .person-photo-grid').waitFor();

    x.s.rpc('friend_send', { p_user: WHO.lan }, WHO.minh);
    x.s.rpc('friend_respond', { p_user: WHO.minh, p_accept: true }, WHO.lan);
    await x.go(lanProfile, `#/tin/${TIN.xe}`);
    await lanProfile.locator('#main [data-action=share]').first().click();
    await lanProfile.locator('#sheet[open] [data-action=send-friend]').click();
    await lanProfile.locator('#sheet[open] [data-sf-go]').first().click();
    await x.until(() => x.s.db.messages.some((m) => m.body.includes(TIN.xe)), 'Chưa gửi link tin cho bạn bè');
  }],
  ['Quanh đây chế độ bạn bè chỉ hiện với bạn bè', async (x) => {
    x.s.rpc('friend_send', { p_user: WHO.lan }, WHO.minh);
    x.s.rpc('friend_respond', { p_user: WHO.minh, p_accept: true }, WHO.lan);
    const lan = await x.open('#/quanh-day/viet', { user: WHO.lan });
    x.same(await lan.locator('[name=who]:checked').inputValue(), 'friends', 'Có bạn bè thì mặc định nên là friends');
    const id = x.s.rpc('near_put', { p: { mood: 'cafe', body: 'Ngồi quán quen', lat: 22.1973, lng: 113.5425, friends: true, hours: 1, adult: true } }, WHO.lan);
    x.ok(x.s.rpc('near_list', {}, WHO.minh).items.some((i) => i.id === id), 'Bạn bè phải thấy');
    x.same(x.s.rpc('near_list', {}, WHO.quan).items.some((i) => i.id === id), false, 'Người lạ không được thấy');
  }],
  ['web chính chưa bật banBe: không hiện trang/nút bạn bè và không gọi friend_*', async (x) => {
    const page = await x.open('#/tai-khoan', { host: LIVE, user: WHO.lan });
    x.same(await page.locator('a[href="#/ban-be"]').count(), 0, 'Web chính không được hiện lối vào Bạn bè');
    await x.go(page, `#/nguoi-dung/${WHO.minh}`);
    x.same(await page.locator('[data-action=friend-send], .person-cover, .person-intro').count(), 0, 'Web chính chưa bật banBe');
    x.same(x.s.calls(/friend_|home_area/).length, 0, 'Không được gọi RPC/cột chưa có trên web chính');
  }],
  ['gợi ý từ Đang theo dõi, gắn nhãn/ghi chú kín trên máy và xuất ảnh Thẻ kết bạn QR', async (x) => {
    x.s.rpc('friend_send', { p_user: WHO.lan }, WHO.minh);
    x.s.rpc('friend_respond', { p_user: WHO.minh, p_accept: true }, WHO.lan);
    x.s.insert('user_follows', { follower_id: WHO.lan, following_id: WHO.quan }, WHO.lan);

    const page = await x.open('#/ban-be', { user: WHO.lan });
    x.ok((await page.locator('[data-follow-suggest]').innerText()).includes('Phạm Văn Quán'), 'Thiếu gợi ý từ Đang theo dõi');

    await page.locator('#main [data-memo-edit]').first().click();
    await page.locator('#sheet[open] [name=tags][value=shop]').check({ force: true });
    await page.locator('#sheet[open] [name=note]').fill('Quen ở chợ Đỏ');
    await page.locator('#sheet[open] [type=submit]').click();
    await x.until(async () => (await page.locator('[data-friend-list]').innerText()).includes('Quen ở chợ Đỏ'), 'Chưa hiện ghi chú riêng');

    await page.locator('#main [data-friend-tag=coworker]').click();
    x.ok((await page.locator('[data-friend-list]').innerText()).includes('Không tìm thấy'), 'Lọc nhãn phải ẩn bạn không khớp');
    await page.locator('#main [data-friend-tag=shop]').click();
    x.ok((await page.locator('[data-friend-list]').innerText()).includes('Trần Minh'), 'Lọc nhãn shop phải hiện lại Trần Minh');

    await x.go(page, '#/moi-ban-be');
    await page.locator('#main [data-friend-card]').click();
    await page.locator('#sheet[open] .friend-card-preview').waitFor();
    const okImg = await page.locator('#sheet[open] .friend-card-preview').evaluate((img) => img.complete && img.naturalWidth === 1080);
    x.ok(okImg, 'Ảnh thẻ kết bạn QR phải được kết xuất đúng khổ 1080px');
  }],
];
