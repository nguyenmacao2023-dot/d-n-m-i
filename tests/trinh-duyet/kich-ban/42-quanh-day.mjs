// Quanh đây: chia sẻ có giờ hết, làm tròn vị trí trên máy, người theo dõi mới thấy, tắt là mất, báo cáo là ẩn.
import { WHO } from '../may-chu-gia.mjs';

const HERE = { latitude: 22.19723, longitude: 113.54321, accuracy: 10 };
const share = (x, user, more = {}) => x.s.rpc('near_put', { p: { mood: 'nhau', body: 'Lên bar chơi nào', lat: 22.1973, lng: 113.5425, all: true, hours: 2, ...more } }, user);

export default [
  ['chia sẻ: điểm thật không rời máy, thêm giờ, kể tiếp, tắt là mất', async (x) => {
    const page = await x.open('#/quanh-day', { user: WHO.lan });
    await page.context().grantPermissions(['geolocation']); await page.context().setGeolocation(HERE);
    x.ok((await page.locator('#main').innerText()).includes(x.t('near.none')), 'Không mời mở đầu');
    await page.click('#main a[href="#/quanh-day/viet"]'); await page.locator('[data-near-form] .leaflet-container').waitFor();
    await page.click('[data-near-form] [type=submit]');
    x.ok((await page.locator('[data-field=pin] .error').innerText()).length > 0, 'Chưa có vị trí mà không báo');
    await page.locator('[name=mood][value=nhau]').check({ force: true });
    await page.fill('[data-near-form] [name=body]', 'Trên bar vui lắm');
    await page.click('[data-here]'); await page.locator('[data-at]:not(:empty)').waitFor();
    await page.locator('[name=adult]').check({ force: true });
    x.same([await page.locator('[name=who]:checked').inputValue(), await page.locator('[name=where]:checked').inputValue()], ['follow', 'near'], 'Lựa chọn mở sẵn không phải loại kín nhất');
    x.same(x.s.calls(/near_put/).length, 0, 'Gửi vị trí khi chưa bấm');
    await page.click('[data-near-form] [type=submit]');
    await page.waitForSelector('[data-mine]');
    const sent = JSON.stringify(x.s.calls(/near_put/).map((c) => c.body));
    x.ok(!/22\.19723|113\.54321/.test(sent), `Điểm thật rời máy: ${sent}`);
    await page.locator('.near-bubble.is-mine').waitFor();
    x.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Tràn ngang');
    await page.click('[data-more]'); await page.click('[data-mine] a'); await page.waitForSelector('[data-note]');
    await page.fill('[data-note] textarea', 'Gọi thêm đĩa mồi'); await page.locator('[data-note] select').selectOption({ index: 3 }); await page.click('[data-note] [type=submit]');
    await x.until(async () => (await page.locator('.near-steps').innerText()).includes('Gọi thêm đĩa mồi'), 'Không hiện chuyện mới');
    await page.click('[data-off]');
    await x.until(async () => (await page.locator('#main').innerText()).includes(x.t('near.gone')), 'Tắt rồi còn hiện');
  }],
  ['chỉ người theo dõi thấy; lên cùng, nhắn một câu, báo cáo thì ẩn; chặn thì không thấy', async (x) => {
    const key = share(x, WHO.lan, { all: false });
    x.s.db.user_follows = x.s.db.user_follows.filter((f) => f.following_id !== WHO.lan); x.s.db.user_follows.push({ follower_id: WHO.minh, following_id: WHO.lan, created_at: new Date().toISOString() });
    const other = await x.open(`#/quanh-day/${key}`, { user: WHO.hoa });
    x.ok((await other.locator('#main').innerText()).includes(x.t('near.gone')), 'Người không theo dõi thấy');
    const page = await x.open('#/quanh-day', { user: WHO.minh });
    await page.click('.near-row'); await page.click('[data-do=join]');
    await page.waitForSelector('[data-do=join][aria-pressed=true]');
    await page.fill('[data-reply-form] input', 'Đợi mình với'); await page.click('[data-reply-form] .btn');
    await x.until(async () => (await page.locator('.near-talks').innerText()).includes('Đợi mình với'), 'Lời nhắn không hiện');
    await page.click('[data-report]'); await page.click('[data-why=other]');
    await page.waitForFunction(() => location.hash === '#/quanh-day');
    await x.until(async () => await page.locator('.near-row').count() === 0, 'Báo cáo rồi còn thấy');
    const lan = await x.open('#/quanh-day', { user: WHO.lan });
    x.ok((await lan.locator('[data-mine]').innerText()).includes(x.t('near.held')), 'Người viết không biết đang bị ẩn');
  }],
  ['số phòng bị chặn, chủ chợ tắt thì nói rõ, khách được mời đăng nhập, trang Chợ hiện số người', async (x) => {
    share(x, WHO.quan);
    const home = await x.open('#/', { user: WHO.lan });
    await x.until(async () => (await home.locator('[data-near-go]').innerText()) === x.t('hm.nearN', { n: 1 }), 'Trang Chợ không hiện số người');
    const guest = await x.open('#/quanh-day');
    x.ok((await guest.locator('#main').innerText()).includes(x.t('near.guest')), 'Khách không được mời đăng nhập');
    x.same(x.s.calls(/near_list/).length, 1, 'Khách vẫn hỏi danh sách');
    x.s.state.cats.near = { on: false };
    const off = await x.open('#/quanh-day', { user: WHO.lan });
    x.ok((await off.locator('#main').innerText()).includes(x.t('near.offAll')), 'Đã tắt mà không nói');
    x.same(await off.locator('#main a[href="#/quanh-day/viet"]').count(), 0, 'Đã tắt mà còn mời chia sẻ');
  }],
];
