import { TIN, POST, STORE, WHO } from '../may-chu-gia.mjs';

const main = (page, sel) => page.locator(`#main ${sel}`).first();
async function enter(page, name) {
  await page.locator('#sheet[open] [data-gate=in], #sheet[open] form[data-auth=in]').first().waitFor();
  if (await page.locator('#sheet [data-gate=in]').count()) await page.locator('#sheet [data-gate=in]').click();
  const form = page.locator('#sheet form[data-auth=in]');
  await form.locator('[name=username]').fill(name);
  await form.locator('[name=password]').fill(`mat-khau-${name}`);
  await form.locator('[name=password]').press('Enter');
}
const EVIL = '<img src=x onerror="window.__xss=1"><b>đậm</b>';

export default [
  ['khách bấm chat hoặc lưu, đăng nhập xong thì việc đó được làm tiếp', async (x) => {
    const page = await x.open(`#/tin/${TIN.xe}`);
    await main(page, '[data-action=chat]').click();
    await enter(page, 'minh_mua');
    await page.locator('[data-chat-form]').waitFor();
    const other = await x.open('#/danh-muc/thanh-ly');
    await main(other, `[data-action=favorite][data-id="${TIN.xe}"]`).click();
    await enter(other, 'quan_tri');
    await x.until(() => x.s.db.favorites.some((f) => f.user_id === WHO.sep && f.listing_id === TIN.xe), 'Đăng nhập xong mà tin chưa được lưu');
  }],
  ['bấm lưu nhiều lần nhanh: màn hình và máy chủ khớp nhau', async (x) => {
    const page = await x.open('#/danh-muc/thanh-ly', { user: WHO.minh });
    x.s.fail(/rest\/v1\/favorites/, 'slow', 5, 150);
    const heart = main(page, `[data-action=favorite][data-id="${TIN.xe}"]`);
    for (let i = 0; i < 3; i += 1) await heart.click();
    await page.waitForTimeout(1200);
    x.same(await heart.getAttribute('aria-pressed'), String(x.s.db.favorites.length === 1), 'Trái tim so với máy chủ');
  }],
  ['gõ tìm liên tiếp, câu trả lời cũ về muộn: vẫn hiện kết quả của chữ mới', async (x) => {
    const page = await x.open('#/danh-muc/thanh-ly?searching=1');
    const input = page.locator('#main [data-search] input');
    x.s.fail(/^GET \/rest\/v1\/listings.*ilike\.\*dap\*/, 'slow', 9, 1200);
    await input.fill('dap');
    await page.waitForTimeout(350);
    await input.fill('ban');
    await main(page, `[data-results] a[href="#/tin/${TIN.ban}"]`).waitFor();
    await page.waitForTimeout(1300);
    x.same(await page.locator(`#main [data-results] a[href="#/tin/${TIN.xe}"]`).count(), 0, 'Kết quả của chữ cũ');
  }],
  ['chuyển trang khi trang trước còn tải: không bị vẽ đè', async (x) => {
    const page = await x.open('#/lich');
    x.s.fail(/category_id=eq\.tim-tro|category_id=in\.\(tim-tro/, 'slow', 9, 900);
    await page.evaluate(() => { location.hash = '#/danh-muc/tim-tro'; });
    await page.waitForTimeout(150);
    await x.go(page, '#/danh-muc/viec-lam');
    await page.waitForTimeout(1100);
    x.same(await page.locator(`#main a[href="#/tin/${TIN.nha}"]`).count(), 0, 'Tin của trang trước');
    await main(page, `a[href="#/tin/${TIN.viec}"]`).waitFor();
  }],
  ['mở sửa tin rồi lưu ngay, không đổi gì: dữ liệu giữ nguyên', async (x) => {
    const pick = (id) => { const { price, currency, title, description, area, category_data, store_id } = x.s.db.listings.find((l) => l.id === id); return { price, currency, title, description, area, category_data, store_id, phone: x.s.db.contacts.find((c) => c.listing_id === id).phone }; };
    for (const [id, user] of [[TIN.xe, WHO.lan], [TIN.nha, WHO.lan], [TIN.viec, WHO.lan], [TIN.dai, WHO.lan], [TIN.hoa, WHO.hoa]]) {
      const before = pick(id);
      const page = await x.open(`#/tin/${id}/sua`, { user });
      await page.locator('form[data-post] [type=submit]').click();
      await page.waitForFunction(() => !location.hash.endsWith('/sua'));
      x.same(pick(id), before, `Tin "${before.title.slice(0, 20)}" sau khi lưu`);
      await page.context().close();
    }
  }],
  ['tin của cửa hàng: sửa rồi lưu vẫn thuộc cửa hàng', async (x) => {
    const page = await x.open(`#/tin/${TIN.pho}/sua`, { user: WHO.quan });
    await page.locator('form[data-post] [name=price]').fill('52');
    await page.locator('form[data-post] [type=submit]').click();
    await x.until(() => x.s.db.listings.find((l) => l.id === TIN.pho).price === 52, 'Chưa lưu');
    x.same([x.s.db.listings.find((l) => l.id === TIN.pho).store_id, x.s.db.listings.find((l) => l.id === TIN.pho).category_data.tags], [STORE, ['Không cay', 'Ăn sáng']], 'Cửa hàng và nhãn');
  }],
  ['HTML trong tên, cửa hàng, bài viết, bình luận, tin nhắn, thông báo không chạy', async (x) => {
    const { s } = x;
    s.db.profiles.find((p) => p.id === WHO.lan).display_name = EVIL;
    s.db.profiles.find((p) => p.id === WHO.lan).bio = EVIL;
    s.db.stores[0].name = EVIL; s.db.stores[0].description = EVIL; s.db.stores[0].website_url = 'javascript:window.__xss=1';
    s.db.posts.find((p) => p.id === POST.hoi).content = EVIL;
    s.insert('post_comments', { post_id: POST.hoi, author_id: WHO.lan, parent_id: null, content: EVIL, client_id: 'x1' }, WHO.lan);
    const c = s.rpc('start_direct_conversation', { p_user: WHO.minh }, WHO.lan);
    s.rpc('send_message', { p_conversation: c, p_body: EVIL, p_client_id: 'x1' }, WHO.lan);
    s.rpc('respond_chat_request', { p_conversation: c, p_accept: true }, WHO.minh);
    const page = await x.open('#/', { user: WHO.minh });
    for (const h of ['#/kham-pha', '#/cua-hang', `#/cua-hang/${STORE}`, `#/cua-hang/${STORE}/lien-he`, `#/nguoi-dung/${WHO.lan}`, `#/bai/${POST.hoi}`, `#/tro-chuyen/${c}`, '#/tai-khoan/tin-nhan', '#/thong-bao', `#/tin/${TIN.pho}`, '#/ban-do']) {
      await x.go(page, h);
      await page.waitForTimeout(80);
      x.ok(!await page.evaluate(() => window.__xss), `Mã đã chạy ở ${h}`);
      x.same(await page.locator('#main a[href^="javascript:"], #main img[src="x"]').count(), 0, `Phần tử lạ ở ${h}`);
    }
  }],
  ['mất kênh báo tức thì: tin nhắn vẫn tới trong vài giây', async (x) => {
    x.allow(/WebSocket/);
    x.s.state.live = false;
    const c = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
    x.s.rpc('send_message', { p_conversation: c, p_body: 'Alo', p_client_id: 's1' }, WHO.minh);
    x.s.rpc('respond_chat_request', { p_conversation: c, p_accept: true }, WHO.lan);
    const page = await x.open(`#/tro-chuyen/${c}`, { user: WHO.minh });
    x.s.rpc('send_message', { p_conversation: c, p_body: 'Tin tới lúc mất kênh', p_client_id: 'l1' }, WHO.lan);
    await page.locator('[data-chat]').getByText('Tin tới lúc mất kênh').waitFor({ timeout: 12000 });
  }],
  ['tin kẹt vì mất mạng tự gửi khi có mạng lại', async (x) => {
    x.allow(/send_message|ERR_/);
    const c = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
    const page = await x.open(`#/tro-chuyen/${c}`, { user: WHO.minh });
    const cut = x.s.fail(/rpc\/send_message/, 'cut-before', 99);
    await page.locator('[data-chat-form] [name=body]').fill('Gửi lúc mất mạng');
    await page.locator('[data-chat-form] [data-write] button.send').click();
    await page.locator('[data-chat] [data-retry]').waitFor();
    cut.left = 0;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await x.until(() => x.s.db.messages.length === 1, 'Có mạng lại mà tin không tự gửi');
    await page.locator('[data-chat] [data-retry]').waitFor({ state: 'detached' });
  }],
  ['mở thẳng tin từ liên kết: nút Quay lại vẫn có chỗ về', async (x) => {
    const page = await x.open(`#/tin/${TIN.xe}`);
    await main(page, '[data-action=back]').click();
    await page.waitForFunction(() => location.hash === '#/danh-muc/thanh-ly');
  }],
  ['trạm thời tiết hỏng lúc có bão: vẫn thấy cảnh báo; không đọc được thì không nói "không có"', async (x) => {
    x.allow(/api\/weather/);
    const readAt = new Date(Date.now() - 20 * 60000).toISOString();
    const page = await x.open('#/lich', { store: { weather: { temp: 24, humidity: 98, wind: 60, gust: 90, windDir: 'NW', feels: null, station: 'TG', sky: null, observedAt: Date.parse(readAt), checkedAt: Date.parse(readAt) }, alerts: { warnings: [], unread: [], readAt: Date.parse(readAt) } } });
    const answer = (reply) => page.context().route('**/api/weather', (route) => route.fulfill(reply));
    await answer({ json: { warnings: [{ kind: 'typhoon', code: '8NW', text: { en: 'Signal No. 8 is hoisted.' } }], unread: ['tsunami'], readAt: new Date().toISOString(), forecast: null } });
    await x.go(page, '#/thoi-tiet');
    await page.locator('[data-alerts] h3').filter({ hasText: '8' }).waitFor();
    await x.go(page, '#/');
    await page.locator('[data-today-line=alert] .today-warn').waitFor();
    const other = await x.open('#/lich', { store: { alerts: { warnings: [], unread: [], readAt: Date.parse(readAt) } } });
    await other.context().route('**/api/weather', (route) => route.fulfill({ status: 502, json: {} }));
    await x.go(other, '#/thoi-tiet');
    await other.locator('[data-alerts]').getByText(x.t('weather.noWarningOld').split('{')[0].trim()).waitFor();
    x.same(await other.getByText(x.t('weather.noWarning')).count(), 0, 'Câu khẳng định không có cảnh báo');
  }],
];
