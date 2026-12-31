// Lỗi tìm được khi soát toàn bộ web (28/12/2026). Mỗi bài tái hiện đúng một lỗi.
import { STAGING, TIN, WHO } from '../may-chu-gia.mjs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
const broken = (page, path) => page.context().route((u) => u.host === STAGING && u.pathname.endsWith(path), (r) => r.fulfill({ status: 500, headers: CORS, json: { code: 'XX000', message: 'boom' } }));

export default [
  ['trang chủ: ô bản đồ gặp máy chủ lỗi thì im lặng, không văng lỗi', async (x) => {
    x.allow(/Failed to load resource/);
    const page = await x.open('#/kham-pha', { user: WHO.lan });
    await broken(page, '/rpc/near_list');
    await x.go(page, '#/');
    await page.waitForTimeout(600);
    x.ok((await page.locator('[data-near-go]').count()) === 1, 'Ô bản đồ biến mất');
  }],
  ['quanh đây: mở lại thẻ người chia sẻ vẫn thấy mình đã bấm "lên đây", không bấm thành hủy mà tưởng là báo', async (x) => {
    const key = x.s.rpc('near_put', { p: { mood: 'nhau', body: 'Lên bar chơi nào', lat: 22.1973, lng: 113.5425, all: true, hours: 2 } }, WHO.lan);
    const joins = async () => x.s.rpc('near_story', { p_id: key }, WHO.minh).filter((y) => y.kind === 'join').length;
    const page = await x.open('#/quanh-day', { user: WHO.minh });
    const come = page.locator('[data-person] [data-come]');
    const open = async () => { await page.locator('.near-bubble').first().click(); await come.waitFor(); };
    const shut = async () => { await page.keyboard.press('Escape'); await page.locator('[data-person]').waitFor({ state: 'hidden' }); };
    await open(); await come.click();
    await x.until(async () => (await come.getAttribute('aria-pressed')) === 'true', 'Bấm "lên đây" mà nút không sáng');
    await shut(); await open();
    await x.until(async () => (await come.getAttribute('aria-pressed')) === 'true', 'Mở lại thẻ thì quên là mình đã báo lên');
    x.same(await joins(), 1, 'Lượt báo lên bị mất');
    await come.click();
    await x.until(async () => (await come.getAttribute('aria-pressed')) === 'false' && (await joins()) === 0, 'Bấm lần nữa không hủy');
    x.ok((await page.locator('.toast').last().innerText()).includes(x.t('near.comeOff', { name: '' }).trim().slice(0, 6)), 'Hủy mà không nói là đã hủy');
  }],
  ['danh sách "xem thêm": mở một mục rồi quay lại vẫn còn nguyên số mục đã mở (cơ quan, góc ảnh, sự kiện)', async (x) => {
    const events = Array.from({ length: 45 }, (_, i) => ({ key: `sk-${i}`, id: i + 1, src: 'mgto', url: `https://www.macaotourism.gov.mo/zh-hant/events/whatson/${i + 1}`, name: { zh: `活動${i}`, cn: `活动${i}`, en: `Event ${i}` }, ranges: [[new Date().toISOString().slice(0, 10), new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)]], place: [], type: 'show', tags: [], free: true }));
    const page = await x.open('#/tai-khoan', { user: WHO.lan });
    await page.context().route((u) => u.pathname === '/api/events', (r) => r.fulfill({ json: { readAt: new Date().toISOString(), months: [], unread: [], items: events } }));
    for (const [hash, more, item] of [['#/co-quan', '#main [data-more]', '#main .place-list > *'], ['#/goc-anh', '#main [data-more]', '#main [data-picks] > *'], ['#/su-kien', '#main [data-evt-more]', '#main .evt']]) {
      await x.go(page, hash); await page.locator(item).first().waitFor();
      await page.locator(more).click();
      const n = await page.locator(item).count();
      await x.go(page, '#/tai-khoan'); await page.goBack(); await page.locator(item).first().waitFor();
      await x.until(async () => (await page.locator(item).count()) === n, `${hash}: quay lại chỉ còn ${await page.locator(item).count()} trên ${n} mục`);
    }
  }],
  ['đăng tin: số điện thoại viết có dấu chấm hoặc ngoặc, xác nhận xong là đăng được', async (x) => {
    for (const number of ['0912.345.678', '(853) 6200 1111']) {
      const page = await x.open('#/dang-tin?category=thanh-ly', { user: WHO.lan });
      const f = page.locator('form[data-post]'); await x.more(f);
      await f.locator('[name=title]').fill(`Nồi cơm ${number}`); await f.locator('[name=price]').fill('150'); await f.locator('[name=condition]').selectOption({ index: 1 });
      await f.locator('[name=description]').fill('Nồi còn mới, nấu tốt, giao ở Taipa.'); await f.locator('[name=area]').selectOption('taipa'); await f.locator('[name=phone]').fill(number);
      await f.locator('[type=submit]').click();
      await x.until(() => x.s.db.listings.some((l) => l.title === `Nồi cơm ${number}`), `${number}: xác nhận số rồi mà tin không đăng`);
    }
  }],
  ['chat: tin mở đầu gửi hỏng vì mạng thì không nói là đã gửi đủ', async (x) => {
    x.allow(/Failed to load resource|net::ERR/);
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.minh });
    await page.context().route((u) => u.host === STAGING && u.pathname.endsWith('/rpc/send_message'), (r) => r.abort('failed'));
    await page.locator(`#main [data-action=chat][data-listing="${TIN.xe}"]`).first().click();
    const body = page.locator('[data-chat-form] [name=body]'); await body.waitFor();
    const say = async (text) => { await body.fill(text); await page.locator('[data-chat-form] [data-write] button.send').click(); };
    await say('Xe còn không chị?'); await say('Em ở Taipa.'); await page.locator('[data-chat] li.is-failed').nth(1).waitFor();
    await say('Chị ơi?');
    await x.until(async () => (await page.locator('.toast').last().innerText()).includes(x.t('chat.error.unsent')), 'Tin chưa đi mà báo là đã gửi đủ tin mở đầu');
  }],
  ['xóa tin: máy chủ đã xóa mà mất câu trả lời, bấm lại thì báo đã xóa', async (x) => {
    x.allow(/Failed to load resource|net::ERR/);
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.lan });
    let lost = false;
    await page.context().route((u) => u.host === STAGING && u.pathname.endsWith('/rest/v1/listings'), (r) => {
      if (r.request().method() !== 'DELETE' || lost) return r.fallback();
      lost = true; x.s.db.listings.splice(x.s.db.listings.findIndex((l) => l.id === TIN.xe), 1); x.s.db.listing_images = x.s.db.listing_images.filter((i) => i.listing_id !== TIN.xe); return r.abort('failed');
    });
    await page.locator(`#main [data-action=manage-listing][data-id="${TIN.xe}"]`).first().click();
    await page.locator('#sheet[open] [data-action=ask-delete]').click();
    const yes = page.locator('#sheet [data-action=delete-listing]'); await yes.click();
    await page.locator('.toast').first().waitFor(); await yes.click();
    await x.until(async () => (await page.locator('.toast').last().innerText()).includes(x.t('listing.deleted')), 'Tin đã mất mà vẫn báo lỗi');
  }],
  ['lọc giá: nhãn viết số cùng kiểu với giá trên tin', async (x) => {
    const page = await x.open('#/danh-muc/thanh-ly?max=5000', { user: WHO.lan });
    await x.until(async () => (await page.locator('#main').innerText()).includes('≤ 5.000 MOP'), 'Nhãn lọc viết "5,000" còn giá trên tin viết "5.000"');
  }],
  ['đổi mật khẩu: máy chủ được báo chỉ giữ thông báo cho máy đang dùng', async (x) => {
    const endpoint = 'https://fcm.googleapis.com/fcm/send/may-nay';
    const page = await x.open('#/mat-khau-moi', { user: WHO.lan });
    await page.locator('#main [name=current]').waitFor();
    await page.evaluate((v) => localStorage.setItem('ctm17:push', v), JSON.stringify({ userId: WHO.lan, endpoint, lang: 'vi', at: Date.now() })); // máy này đang bật thông báo
    await page.locator('#main [name=current]').fill('mat-khau-lan_banhang');
    for (const f of await page.locator('#main form input[type=password]:not([name=current])').all()) await f.fill('Doi-mat-khau-2027');
    await page.locator('#main form [type=submit], #main form .btn-primary').first().click();
    await x.until(() => x.s.db.push_kept?.length === 1, 'Không báo máy chủ bỏ các máy cũ');
    x.same(x.s.db.push_kept[0], [WHO.lan, endpoint], 'Giữ sai máy');
  }],
  ['sửa tin đã bị xóa giữa chừng: báo đúng là tin không còn', async (x) => {
    x.allow(/Failed to load resource/);
    const page = await x.open(`#/tin/${TIN.xe}/sua`, { user: WHO.lan });
    await page.context().route((u) => u.host === STAGING && u.pathname.endsWith('/rpc/save_listing'), (r) => (r.request().method() === 'OPTIONS' ? r.fallback() : r.fulfill({ status: 400, headers: CORS, json: { code: 'CB031', message: 'Tin này đã bị xóa' } })));
    await page.locator('form[data-post] [type=submit]').click();
    await x.until(async () => (await page.locator('body').innerText()).includes(x.t('error.listingGone')), 'Báo lỗi chung chung, không nói tin đã bị xóa');
  }],
  ['ảnh tin đăng: mất câu trả lời lúc tải lên, gửi lại không bỏ sót tệp thừa trong kho', async (x) => {
    x.allow(/Failed to load resource|net::ERR/);
    const page = await x.open('#/dang-tin?category=thanh-ly', { user: WHO.lan });
    const before = x.s.db.files.length;
    let lost = false;
    await page.context().route((u) => u.host === STAGING && u.pathname.startsWith('/storage/v1/object/listing-images/'), (r) => {
      if (r.request().method() !== 'POST' || lost) return r.fallback();
      lost = true; x.s.db.files.push({ bucket: 'listing-images', path: new URL(r.request().url()).pathname.split('/listing-images/')[1], owner: WHO.lan }); return r.abort('failed');
    });
    const f = page.locator('form[data-post]'); await x.more(f);
    await f.locator('[name=title]').fill('Bàn mất mạng'); await f.locator('[name=price]').fill('150'); await f.locator('[name=condition]').selectOption({ index: 1 });
    await f.locator('[name=description]').fill('Bàn còn chắc, giao ở Taipa.'); await f.locator('[name=area]').selectOption('taipa'); await f.locator('[name=phone]').fill('6612 3456');
    await f.locator('input[type=file]').first().setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG });
    await f.locator('img[src^="data:"]').first().waitFor();
    await f.locator('[type=submit]').click(); await page.locator('.toast').first().waitFor();
    await x.until(async () => !(await f.locator('[type=submit]').isDisabled()), 'Nút không mở lại');
    await f.locator('[type=submit]').click();
    await x.until(() => x.s.db.listings.some((l) => l.title === 'Bàn mất mạng'), 'Gửi lại không đăng được');
    x.same(x.s.db.files.length - before, 1, 'Còn tệp thừa trong kho');
  }],
  ['máy chủ đăng nhập đang lỗi: thành viên hết phiên vẫn xem được tin công khai', async (x) => {
    x.allow(/Failed to load resource/);
    x.allow(/ApiError: Máy chủ đang bận/); // phần riêng của thành viên hỏng theo máy chủ đăng nhập: app ghi nhật ký rồi vẫn hiện tin công khai
    const page = await x.open('#/tai-khoan', { user: WHO.minh });
    await page.context().route((u) => u.host === STAGING && u.pathname === '/auth/v1/token', (r) => (r.request().method() === 'OPTIONS' ? r.fallback() : r.fulfill({ status: 500, headers: CORS, json: { error_code: 'unexpected_failure' } })));
    await page.evaluate((hash) => { const a = JSON.parse(localStorage.getItem('ctm17:auth')); localStorage.setItem('ctm17:auth', JSON.stringify({ ...a, expiresAt: 0 })); location.hash = hash; }, `#/tin/${TIN.xe}`);
    await page.reload();
    await x.until(async () => (await page.locator('#main').innerText()).includes('Xe đạp gấp'), 'Trang tin công khai không xem được');
  }],
];
