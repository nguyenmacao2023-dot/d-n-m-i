// Máy chủ dữ liệu ở xa (docs/DO-CHAM.md): bấm là phải thấy phản hồi ngay, nội dung đã có thì hiện trước rồi mới làm mới.
// Mỗi bài tự giữ câu trả lời của máy chủ lại ("máy chủ chưa trả lời") rồi mới thả, nên không phụ thuộc máy thử nhanh hay chậm.
import { LIVE } from '../khung.mjs';
import { WHO, TIN, PRODUCTION, STAGING } from '../may-chu-gia.mjs';

/** Từ lúc gọi, mọi lượt hỏi máy chủ đứng chờ; gọi hàm trả về thì thả hết, các lượt sau đi qua như thường. */
async function hold(page) {
  let open;
  let closed = true;
  const gate = new Promise((done) => { open = done; });
  // Không gỡ bộ chặn này giữa chừng (unroute): lượt đang chờ sẽ không còn qua bộ giả mà đi thẳng ra mạng thật.
  await page.route((u) => [PRODUCTION, STAGING].includes(u.host), async (route) => { if (closed) await gate; await route.fallback(); });
  return () => { closed = false; open(); };
}
const noIdle = () => { globalThis.requestIdleCallback = () => 0; }; // không hỏi sẵn lúc rảnh: thử riêng từng việc
const text = (page) => page.evaluate(() => document.getElementById('main').innerText);
const asked = (x, part) => x.s.log.some((e) => e.path.includes(part));
function talk(x) {
  const c = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
  x.s.rpc('send_message', { p_conversation: c, p_body: 'Xe còn không chị?', p_client_id: 's1' }, WHO.minh);
  x.s.rpc('respond_chat_request', { p_conversation: c, p_accept: true }, WHO.lan);
  return c;
}
/** Các tab đã được hỏi sẵn xong (tab Tôi hỏi sau cùng). */
const tabsReady = async (x, page) => { await x.until(() => asked(x, 'my_conversations') && asked(x, 'follower_count'), 'Lúc rảnh mà chưa hỏi sẵn các tab', 15000); await page.waitForTimeout(400); };

export default [
  ['bấm là hiện: máy chủ chưa trả lời thì tab dưới đã đổi, liên kết vừa bấm mờ đi, có khung chờ', async (x) => {
    const page = await x.open('#/', { user: WHO.lan, before: noIdle });
    let free = await hold(page);
    await page.locator('#nav a.nav-explore').tap();
    await page.waitForFunction(() => document.querySelector('#nav [aria-current]')?.classList.contains('nav-explore'));
    await page.locator('#main .sk').first().waitFor();
    await free();
    await x.ready(page);
    await x.go(page, '#/');
    await page.evaluate(() => { window.__mo = false; new MutationObserver(() => { if (document.querySelector('#main a.dang-mo')) window.__mo = true; }).observe(document.getElementById('main'), { attributes: true, subtree: true }); });
    free = await hold(page);
    await page.locator('#main a[href^="#/danh-muc/"]').locator('visible=true').first().tap();
    await page.locator('#main .sk').first().waitFor();
    x.ok(await page.evaluate(() => window.__mo), 'Liên kết vừa bấm không đổi trạng thái trước khi khung chờ hiện');
    await free();
    await x.ready(page);
    x.same(await page.locator('#main a.dang-mo').count(), 0, 'Trang đã mở mà liên kết còn mờ');
  }],
  ['bấm là hiện: các tab được hỏi sẵn lúc rảnh, bấm Tin nhắn và Tôi là có ngay, tin mới về thì thay', async (x) => {
    const c = talk(x);
    const page = await x.open('#/', { user: WHO.lan });
    await tabsReady(x, page);
    const free = await hold(page);
    x.s.rpc('send_message', { p_conversation: c, p_body: 'Tối em qua xem xe nhé', p_client_id: 's2' }, WHO.minh);
    await page.locator('#nav a.nav-messages').tap();
    await page.locator('#main .inbox').getByText('Xe còn không chị?').first().waitFor();
    await page.locator('#nav a.nav-profile').tap();
    await page.locator('#main .me').getByText('Nguyễn Thị Lan').first().waitFor();
    x.same(await page.locator('#main .sk').count(), 0, 'Tab đã hỏi sẵn mà vẫn hiện khung chờ');
    await page.locator('#nav a.nav-messages').tap();
    await free();
    await page.locator('#main .inbox').getByText('Tối em qua xem xe nhé').first().waitFor();
  }],
  ['bấm là hiện: người bật tiết kiệm dữ liệu thì không hỏi sẵn gì', async (x) => {
    talk(x);
    const page = await x.open('#/', { user: WHO.lan, before: () => { Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true }); } });
    await page.waitForTimeout(4500);
    x.ok(!asked(x, 'my_conversations'), 'Đã bật tiết kiệm dữ liệu mà vẫn hỏi sẵn tab Tin nhắn');
  }],
  ['bấm là hiện: đăng xuất rồi thì bản hỏi sẵn và bản giữ của người cũ không hiện lại', async (x) => {
    x.allow(/.*/);
    talk(x);
    const page = await x.open('#/', { user: WHO.lan });
    await tabsReady(x, page);
    await x.go(page, '#/tai-khoan');
    await x.go(page, '#/tai-khoan/tin-nhan');
    await x.go(page, '#/');
    x.s.revoke(WHO.lan);
    const free = await hold(page);
    await page.evaluate(() => { const v = localStorage.getItem('ctm17:auth'); localStorage.removeItem('ctm17:auth'); window.dispatchEvent(new StorageEvent('storage', { key: 'ctm17:auth', oldValue: v, newValue: null, storageArea: localStorage })); });
    for (const hash of ['#/tai-khoan', '#/tai-khoan/tin-nhan', '#/tai-khoan']) {
      await page.evaluate((h) => { location.hash = h; }, hash);
      await page.waitForTimeout(350);
      const seen = await text(page);
      for (const secret of ['Nguyễn Thị Lan', 'Xe còn không chị?']) x.ok(!seen.includes(secret), `Đã đăng xuất mà ${hash} còn hiện "${secret}"`);
    }
    await free();
    await page.locator('#main').getByText(x.t('account.guest')).first().waitFor();
  }],
  ['bấm là hiện: tin vừa thấy trong danh sách mở ra ngay, bản mới về thì thay, tin đã gỡ thì báo không còn', async (x) => {
    const page = await x.open('#/danh-muc/thanh-ly', { user: WHO.minh, before: noIdle });
    const link = page.locator('#main a[href^="#/tin/"]').first();
    const id = (await link.getAttribute('href')).slice(6);
    const row = x.s.db.listings.find((l) => l.id === id);
    const old = row.title;
    let free = await hold(page);
    row.title = 'Tên mới vừa sửa trên máy khác';
    await link.tap();
    await page.locator('#main .detail').getByText(old).first().waitFor(); // máy chủ chưa trả lời mà đã thấy tin
    await free();
    await page.locator('#main .detail').getByText(row.title).first().waitFor();
    await page.goBack();
    await page.locator(`#main a[href="#/tin/${id}"]`).getByText(row.title).first().waitFor();
    await page.waitForTimeout(300);
    free = await hold(page);
    row.is_hidden = true; // quản trị viên vừa ẩn tin
    await page.locator(`#main a[href="#/tin/${id}"]`).first().tap();
    await page.locator('#main .detail').getByText(row.title).first().waitFor();
    await free();
    await page.waitForFunction(() => !document.querySelector('#main .detail'));
    x.ok(!(await text(page)).includes(row.title), 'Tin đã gỡ mà trang vẫn hiện bản cũ');
  }],
  ['bấm là hiện: mở tin từ danh sách lúc mất mạng thì thấy bản vừa xem và được báo là chưa có bản mới', async (x) => {
    x.allow(/.*/);
    const page = await x.open('#/danh-muc/thanh-ly', { user: WHO.minh, before: noIdle });
    const link = page.locator('#main a[href^="#/tin/"]').first();
    const id = (await link.getAttribute('href')).slice(6);
    const { title } = x.s.db.listings.find((l) => l.id === id);
    x.s.fail(/GET \/rest\/v1\/listings/, 'cut-before', 99);
    await link.tap();
    await page.locator('#main .detail').waitFor();
    await x.toast(page, x.t('error.stale'));
    x.ok((await text(page)).includes(title), 'Bản vừa xem của tin không còn trên màn hình');
  }],
  ['bấm là hiện: ghé trang Chợ, đọc tin nhắn không làm mất bản giữ, quay lại tab là có ngay', async (x) => {
    const c = talk(x);
    const page = await x.open('#/kham-pha?tab=cong-dong', { user: WHO.lan, before: noIdle });
    await x.go(page, '#/tai-khoan/tin-nhan');
    await x.go(page, `#/tro-chuyen/${c}`); // đánh dấu đã đọc
    await x.until(() => asked(x, 'mark_conversation_read'), 'Chưa đánh dấu đã đọc');
    await x.go(page, '#/'); // hỏi ai ở quanh đây
    await x.until(() => asked(x, 'near_list'), 'Trang Chợ chưa hỏi Quanh đây');
    await page.waitForTimeout(400);
    const free = await hold(page);
    await page.locator('#nav a.nav-explore').tap();
    await page.locator('#main').getByText('Gia hạn thẻ lao động cần giấy tờ gì?').first().waitFor();
    await page.locator('#nav a.nav-messages').tap();
    await page.locator('#main .inbox').getByText('Xe còn không chị?').first().waitFor();
    x.same(await page.locator('#main .sk').count(), 0, 'Còn bản giữ mà vẫn hiện khung chờ');
    await free();
  }],
  ['bấm là hiện: nối sẵn tới đúng database của từng địa chỉ, địa chỉ lạ và máy lập trình không nối sẵn đâu cả', async (x) => {
    x.allow(/./); // địa chỉ lạ không có dữ liệu nên có báo lỗi
    const to = async (host) => { const page = await x.open('#/', { host }); const list = await page.evaluate(() => [...document.querySelectorAll('link[rel=preconnect]')].map((l) => `${l.href}|${l.crossOrigin}`)); await page.context().close(); return list; };
    x.same(await to(LIVE), [`https://${PRODUCTION}/|anonymous`], 'Web chính');
    x.same(await to('d-n-m-i-git-preview-ui-nguyenmacao.vercel.app'), [`https://${STAGING}/|anonymous`], 'Bản xem trước');
    x.same(await to('d-n-m-i-git-main-nguyenmacao.vercel.app'), [], 'Địa chỉ ngoài danh sách');
    x.same(await to(null), [], 'Máy lập trình');
  }],
];
