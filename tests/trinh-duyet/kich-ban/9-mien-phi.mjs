// Đồ miễn phí: giá 0, tin Cho tặng, lọc, xin nhận qua chat, đánh dấu đã tặng.
import { TIN, WHO, id } from '../may-chu-gia.mjs';
import { main, has, put, putAll, seen, row, send, newPost, openEdit, shows, filter, clearFilters, queryOf, cardText, mainText, manage } from '../thao-tac.mjs';

const FREE = 'Miễn phí';
const WANT = 'Mình muốn nhận';
const DO = { ghe: id(541), tang: id(542), tangCoGia: id(543), viec: id(544), tro: id(545), sach: id(546) };
function gifts(x) {
  const add = (key, category_id, title, price, category_data, more = {}) => x.s.addListing({ id: DO[key], owner_id: WHO.lan, category_id, title, price, area: 'taipa', category_data, ...more });
  add('ghe', 'thanh-ly', 'Ghế văn phòng cũ', 0, { condition: 'Đã qua sử dụng' });
  add('sach', 'cho-viet', 'Sách học tiếng Bồ', 0, { productType: 'Khác', condition: 'Như mới' });
  add('tang', 'rao-vat', 'Tủ quần áo cần người lấy', null, { adType: 'Cho tặng' });
  add('tangCoGia', 'rao-vat', 'Xe đẩy em bé', 100, { adType: 'Cho tặng' });
  add('viec', 'viec-lam', 'Cần người dạy kèm', 0, { jobType: 'Thời vụ' });
  add('tro', 'tim-tro', 'Chỗ ở đổi việc nhà', 0, { roomType: 'Phòng riêng' });
}
const reader = (page) => page.locator('[data-chat-form] [name=body]');

export default [
  ['bật ô miễn phí rồi đăng: máy chủ nhận giá 0, thẻ, danh sách, chi tiết đều ghi Miễn phí', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'thanh-ly', { title: 'Nồi cơm cho ai cần', condition: 'Đã qua sử dụng', price: '500' });
    await put(form, 'free', true);
    x.ok(!await seen(form, 'price'), 'Bật miễn phí mà ô giá còn hiện');
    const { data, id: key } = await send(x, page);
    x.same(data.price, 0, 'Giá máy chủ nhận');
    x.ok(!('free' in data.category_data), 'Ô miễn phí lọt vào category_data');
    x.ok(has(await mainText(page), FREE), 'Trang tin không ghi Miễn phí');
    for (const hash of ['#/danh-muc/thanh-ly', '#/kham-pha?tab=mua-ban', '#/kham-pha?tab=moi-nhat', '#/tai-khoan/bai-dang', `#/nguoi-dung/${WHO.minh}?tab=tin`]) {
      await x.go(page, hash);
      const text = await cardText(page, key);
      x.ok(has(text, FREE) && !/\b0 MOP/.test(text), `Thẻ ở ${hash} không ghi Miễn phí: ${text}`);
    }
  }],
  ['tắt ô miễn phí: nhập giá lại được, máy chủ nhận giá mới', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'thanh-ly', { condition: 'Mới', price: '500' });
    await put(form, 'free', true);
    await put(form, 'free', false);
    x.ok(await seen(form, 'price'), 'Tắt miễn phí mà ô giá không hiện lại');
    await put(form, 'price', '350');
    const { data } = await send(x, page);
    x.same(data.price, 350, 'Giá máy chủ nhận');
    x.ok(!has(await cardOrDetail(page), FREE), 'Tin có giá mà ghi Miễn phí');
  }],
  ['ô miễn phí chỉ có ở bốn danh mục đồ dùng; đổi danh mục qua lại không để sót giá 0', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = page.locator('form[data-post]');
    const got = [];
    for (const slug of await form.locator('[name=category] option').evaluateAll((o) => o.map((e) => e.value).filter(Boolean))) {
      await form.locator('[name=category]').selectOption(slug);
      if (await form.locator('[name=free]').count() && await seen(form, 'free')) got.push(slug);
    }
    x.same(got.sort(), ['cho-viet', 'cong-nghe', 'rao-vat', 'thanh-ly'], 'Danh mục có ô miễn phí');
    // Bật ở Thanh lý rồi chuyển sang Việc làm: ô giá phải hiện lại, lương gõ vào phải được gửi.
    await newPost(x, page, 'thanh-ly', { condition: 'Mới' });
    await put(form, 'free', true);
    await form.locator('[name=category]').selectOption('viec-lam');
    x.ok(await seen(form, 'price'), 'Chuyển sang Việc làm mà ô lương bị ẩn');
    x.same(await form.locator('[name=price]').inputValue(), '', 'Ô lương không được có sẵn số 0');
    await putAll(form, { jobKind: 'Tuyển người', jobType: 'Thời vụ' });
    const { data } = await send(x, page);
    x.same(data.price, null, 'Lương để trống sau khi từng bật miễn phí');
  }],
  ['bật miễn phí rồi đổi sang danh mục không có ô đó: giá đã gõ trở lại, tin không thành Miễn phí', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'thanh-ly', { price: '500', condition: 'Mới' });
    await put(form, 'free', true);
    await form.locator('[name=category]').selectOption('am-thuc');
    x.same([await seen(form, 'price'), await form.locator('[name=price]').inputValue()], [true, '500'], 'Ô giá ở Ẩm thực');
    await put(form, 'dishType', 'Phở & Bún');
    x.same((await send(x, page)).data.price, 500, 'Giá máy chủ nhận');
  }],
  ['chọn nhầm Cho tặng rồi đổi sang Cần tìm: ô miễn phí tự bật thì cũng tự tắt', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'rao-vat', { price: '70', adType: 'Cho tặng' });
    x.same([await form.locator('[name=free]').isChecked(), await seen(form, 'price')], [true, false], 'Chọn Cho tặng: ô miễn phí bật, ô giá hiện');
    await put(form, 'adType', 'Cần tìm');
    x.same([await form.locator('[name=free]').isChecked(), await form.locator('[name=price]').inputValue()], [false, '70'], 'Đổi sang Cần tìm: ô miễn phí, giá đã gõ');
    x.same((await send(x, page)).data.price, 70, 'Giá máy chủ nhận');
  }],
  ['bật miễn phí, sang danh mục khác rồi quay lại: ô vẫn bật, giá vẫn ẩn, gửi giá 0', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'thanh-ly', { condition: 'Mới', price: '500' });
    await put(form, 'free', true);
    for (const slug of ['tim-tro', 'thanh-ly']) await form.locator('[name=category]').selectOption(slug);
    x.same([await form.locator('[name=free]').isChecked(), await seen(form, 'price'), await form.locator('[name=condition]').inputValue()], [true, false, 'Mới'], 'Ô miễn phí bật, ô giá hiện, tình trạng');
    await form.locator('[name=category]').selectOption('cho-viet');
    await put(form, 'productType', 'Gia dụng');
    const { data } = await send(x, page);
    x.same([data.category_id, data.price, data.category_data], ['cho-viet', 0, { condition: 'Mới', productType: 'Gia dụng' }], 'Dữ liệu gửi lên');
  }],
  ['tin việc làm, tìm trọ giá 0 không ghi Miễn phí, hiện như chưa ghi giá', async (x) => {
    gifts(x);
    const page = await x.open('#/');
    for (const [key, ask, slug] of [[DO.viec, 'listing.askPay', 'viec-lam'], [DO.tro, 'listing.askPrice', 'tim-tro']]) {
      await x.go(page, `#/tin/${key}`);
      const text = await cardOrDetail(page);
      x.ok(has(text, x.t(ask)) && !has(text, FREE) && !/\b0 MOP/.test(text), `Trang tin "${row(x, key).title}" ghi sai giá: ${text.slice(0, 200)}`);
      await x.go(page, `#/danh-muc/${slug}`);
      const card = await cardText(page, key);
      x.ok(has(card, x.t(ask)) && !has(card, FREE), `Thẻ ghi sai giá: ${card}`);
    }
    await x.go(page, `#/tin/${DO.tangCoGia}`);
    x.ok(!has(await cardOrDetail(page), FREE), 'Tin Cho tặng có ghi giá 100 mà hiện Miễn phí');
    await x.go(page, `#/tin/${DO.tang}`);
    x.ok(has(await cardOrDetail(page), FREE), 'Tin Cho tặng không ghi giá phải hiện Miễn phí');
    for (const hash of ['#/danh-muc/rao-vat', '#/kham-pha', '#/kham-pha?tab=moi-nhat', '#/kham-pha?tab=mua-ban']) { await x.go(page, hash); x.ok(has(await cardText(page, DO.tang), FREE), `Thẻ tin Cho tặng ở ${hash} không ghi Miễn phí`); }
  }],
  ['lọc Miễn phí ở danh mục và ở Mua bán: chỉ đồ miễn phí, không có việc làm hay phòng trọ giá 0', async (x) => {
    gifts(x);
    const page = await x.open('#/danh-muc/thanh-ly');
    await filter(page, { free: true });
    x.same((await queryOf(page)).free, '1', 'free trên địa chỉ');
    await shows(x, page, [DO.ghe], 'Thanh lý, miễn phí');
    await page.reload();
    await x.ready(page);
    await shows(x, page, [DO.ghe], 'Tải lại trang');
    await clearFilters(page);
    await main(page, `[data-results] a[href="#/tin/${TIN.xe}"]`).waitFor();
    await x.go(page, '#/danh-muc/rao-vat');
    await filter(page, { free: true });
    await shows(x, page, [DO.tang], 'Rao vặt, miễn phí');
    await x.go(page, '#/kham-pha?tab=mua-ban');
    await filter(page, { free: true });
    await shows(x, page, [DO.ghe, DO.sach, DO.tang], 'Mua bán, miễn phí');
    await main(page, '[data-category=cho-viet]').click();
    await x.until(async () => (await queryOf(page)).category === 'cho-viet', 'Chưa chuyển danh mục');
    await x.ready(page);
    await shows(x, page, [DO.sach], 'Đang lọc miễn phí rồi chọn Chợ Việt');
    await x.go(page, '#/kham-pha?tab=mua-ban&free=1&q=tu%20quan%20ao');
    await shows(x, page, [DO.tang], 'Miễn phí kèm từ khóa');
  }],
  ['ô Đồ miễn phí trong Tất cả chức năng mở đúng danh sách', async (x) => {
    gifts(x);
    const page = await x.open('#/danh-muc');
    await page.locator('#main').getByRole('link', { name: 'Đồ miễn phí' }).click();
    await page.waitForFunction(() => location.hash.includes('free=1'));
    await x.ready(page);
    await shows(x, page, [DO.ghe, DO.sach, DO.tang], 'Danh sách đồ miễn phí');
  }],
  ['bấm Mình muốn nhận: mở chat, ô soạn có sẵn chữ, chưa gửi gì; bấm Gửi mới gửi', async (x) => {
    gifts(x);
    const page = await x.open(`#/tin/${DO.ghe}`, { user: WHO.minh });
    const button = main(page, '[data-action=chat]');
    x.ok(has(await button.innerText(), WANT), `Nút ghi "${await button.innerText()}"`);
    await button.click();
    await reader(page).waitFor();
    await x.until(async () => has(await reader(page).inputValue(), WANT), 'Ô soạn không có sẵn câu muốn nhận', 3000);
    await page.waitForTimeout(300);
    const quiet = () => x.same([x.s.db.messages.length, x.s.calls(/send_message/).length], [0, 0], 'Tin nhắn đã gửi khi chưa bấm');
    quiet();
    x.ok(!/soan/.test(await page.evaluate(() => location.href)), 'Địa chỉ vẫn còn câu soạn sẵn');
    const chat = await page.evaluate(() => location.hash);
    await page.reload();
    await x.ready(page);
    await reader(page).waitFor();
    x.same(await reader(page).inputValue(), '', 'Tải lại trang thì không điền lần nữa');
    await x.go(page, `#/tin/${DO.ghe}`);
    await page.goBack();
    await page.waitForFunction((h) => location.hash === h, chat);
    await x.ready(page);
    await reader(page).waitFor();
    x.same(await reader(page).inputValue(), '', 'Quay lại thì không điền lần nữa');
    await x.go(page, `#/tin/${DO.ghe}`);
    await main(page, '[data-action=chat]').click();
    await reader(page).waitFor();
    await x.until(async () => has(await reader(page).inputValue(), WANT), 'Bấm lần nữa mà ô soạn trống', 3000);
    x.same((await reader(page).inputValue()).toLowerCase().split(WANT.toLowerCase()).length - 1, 1, 'Số lần câu đó có trong ô soạn');
    x.same([await page.evaluate(() => location.hash), x.s.db.conversations.length], [chat, 1], 'Vẫn là cuộc trò chuyện cũ');
    quiet();
    await page.locator('[data-chat-form] [data-write] button.send').click();
    await x.until(() => x.s.db.messages.length === 1, 'Bấm Gửi mà không gửi');
    x.ok(has(x.s.db.messages[0].body, WANT), 'Nội dung tin nhắn');
    await x.until(async () => await reader(page).inputValue() === '', 'Gửi xong mà ô soạn còn chữ');
    await page.reload();
    await x.ready(page);
    await reader(page).waitFor();
    x.same([await reader(page).inputValue(), x.s.db.messages.length], ['', 1], 'Đã gửi rồi, tải lại trang: ô soạn và số tin nhắn');
  }],
  ['đã nhắn hết lượt chờ trả lời, hoặc liên kết soạn sẵn có HTML: mở chat bình thường, không tự gửi, không chạy mã', async (x) => {
    gifts(x);
    const chat = x.s.rpc('start_conversation', { p_listing: DO.ghe }, WHO.minh);
    const page = await x.open(`#/tro-chuyen/${chat}?soan=${encodeURIComponent('<img src=x onerror="window.__xss=1">'.repeat(200))}`, { user: WHO.minh });
    await reader(page).waitFor();
    x.ok((await reader(page).inputValue()).startsWith('<img') && !await page.evaluate(() => window.__xss), 'Câu soạn sẵn phải nằm nguyên chữ trong ô');
    for (const n of [1, 2]) x.s.rpc('send_message', { p_conversation: chat, p_body: `Tin ${n}`, p_client_id: `k${n}` }, WHO.minh);
    await x.go(page, `#/tin/${DO.ghe}`);
    await main(page, '[data-action=chat]').click();
    await page.locator('[data-chat]').getByText('Tin 2').waitFor();
    x.same([x.s.db.messages.length, await page.locator('#main [data-action=retry]').count()], [2, 0], 'Số tin nhắn và trang báo lỗi');
  }],
  ['khách bấm Mình muốn nhận, đăng nhập xong vẫn có sẵn chữ; tin có giá thì ô soạn trống', async (x) => {
    gifts(x);
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.minh });
    x.ok(has(await main(page, '[data-action=chat]').getAttribute('aria-label'), x.t('chat.start')), 'Nút chat ở tin có giá');
    await main(page, '[data-action=chat]').click();
    await reader(page).waitFor();
    x.same(await reader(page).inputValue(), '', 'Ô soạn ở tin có giá');
    const guest = await x.open(`#/tin/${DO.tang}`);
    await main(guest, '[data-action=chat]').click();
    await guest.locator('#sheet[open] [data-gate=in], #sheet[open] form[data-auth=in]').first().waitFor();
    if (await guest.locator('#sheet [data-gate=in]').count()) await guest.locator('#sheet [data-gate=in]').click();
    await guest.locator('#sheet form[data-auth=in] [name=username]').fill('chu_quan');
    await guest.locator('#sheet form[data-auth=in] [name=password]').fill('mat-khau-chu_quan');
    await guest.locator('#sheet form[data-auth=in] [name=password]').press('Enter');
    await reader(guest).waitFor();
    await x.until(async () => has(await reader(guest).inputValue(), WANT), 'Đăng nhập xong mà ô soạn không có sẵn chữ', 3000);
    x.same(x.s.db.messages.length, 0, 'Tin nhắn đã gửi');
  }],
  ['chủ tin: Đánh dấu đã tặng, người khác hết thấy; tin có giá vẫn ghi đã bán', async (x) => {
    gifts(x);
    const page = await x.open(`#/tin/${DO.ghe}`, { user: WHO.lan });
    const sold = (await manage(page, DO.ghe)).locator('[data-action=set-status][data-to=sold]');
    x.ok(has(await sold.innerText(), 'Đánh dấu đã tặng') && !has(await sold.innerText(), 'đã bán'), `Nút ghi "${await sold.innerText()}"`);
    await sold.click();
    await x.until(() => row(x, DO.ghe).status === 'sold', 'Chưa ghi đã tặng');
    const guest = await x.open('#/danh-muc/thanh-ly?free=1');
    await shows(x, guest, [], 'Đồ đã tặng');
    await x.go(page, `#/tin/${TIN.xe}`);
    x.ok(has(await (await manage(page, TIN.xe)).locator('[data-to=sold]').innerText(), 'đã bán'), 'Tin có giá phải ghi đã bán');
  }],
  ['sửa tin miễn phí: ô đã bật sẵn, lưu vẫn giá 0; đổi sang có giá được; tin Cho tặng cũ giữ nguyên', async (x) => {
    gifts(x);
    const page = await x.open(`#/tin/${DO.ghe}`, { user: WHO.lan });
    let form = await openEdit(page, DO.ghe);
    x.same([await form.locator('[name=free]').isChecked(), await seen(form, 'price')], [true, false], 'Ô miễn phí bật, ô giá hiện');
    await put(form, 'title', 'Ghế văn phòng còn tốt');
    x.same((await send(x, page)).data.price, 0, 'Giá sau khi sửa tiêu đề');
    form = await openEdit(page, DO.ghe);
    await put(form, 'free', false);
    x.same(await form.locator('[name=price]').inputValue(), '', 'Tắt miễn phí thì ô giá trống, không phải số 0');
    await put(form, 'price', '80');
    x.same((await send(x, page)).data.price, 80, 'Giá sau khi tắt miễn phí');
    await x.go(page, `#/tin/${DO.tang}`);
    await put(await openEdit(page, DO.tang), 'title', 'Tủ quần áo tặng người cần');
    const { data } = await send(x, page);
    x.ok([null, 0].includes(data.price) && data.category_data.adType === 'Cho tặng', `Tin Cho tặng sau khi sửa: ${JSON.stringify(data)}`);
    x.ok(has(await cardOrDetail(page), FREE), 'Tin Cho tặng sửa xong mất chữ Miễn phí');
    await x.go(page, `#/tin/${TIN.xe}`);
    form = await openEdit(page, TIN.xe);
    x.same([await form.locator('[name=free]').isChecked(), await form.locator('[name=price]').inputValue()], [false, '350'], 'Tin có giá: ô miễn phí tắt, giá điền sẵn');
  }],
  ['báo cáo tin miễn phí gửi được', async (x) => {
    gifts(x);
    const page = await x.open(`#/tin/${DO.ghe}`, { user: WHO.minh });
    await main(page, '[data-action=report]').click();
    const sheet = page.locator('#sheet[open]');
    await sheet.locator('label').filter({ hasText: x.t('reason.spam') }).click();
    await sheet.locator('button').filter({ hasText: x.t('report.send') }).click();
    await x.toast(page, x.t('report.saved'));
    x.same(x.s.db.reports.map((r) => [r.target_type, r.target_id, r.reason]), [['listing', DO.ghe, 'spam']], 'Báo cáo trên máy chủ');
  }],
  ['chế độ Xem thử: đăng đồ miễn phí, lọc free=1 ra tin đó và chỉ ra tin miễn phí', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { store: { demo: true, session: 'demo-user' } });
    const form = await newPost(x, page, 'thanh-ly', { title: 'Đồ tặng thử trên máy', condition: 'Mới' });
    await put(form, 'free', true);
    await form.locator('[type=submit]').click();
    await page.waitForFunction(() => location.hash.startsWith('#/tin/'));
    const key = await page.evaluate(() => location.hash.slice(6));
    await x.go(page, '#/kham-pha?tab=mua-ban&free=1');
    await main(page, `[data-results] a[href="#/tin/${key}"]`).waitFor();
    const list = await page.locator('#main [data-results] article').allInnerTexts();
    x.same(list.filter((text) => !has(text, FREE)), [], 'Tin không miễn phí trong danh sách miễn phí');
  }],
];
/** Phần thân trang tin, bỏ danh sách tin khác của người bán ở dưới. */
async function cardOrDetail(page) { return page.locator('#main').evaluate((m) => { const c = m.querySelector('h1').closest('article, section, #main > *') ?? m; const more = [...c.querySelectorAll('[data-later]')]; more.forEach((e) => { e.style.display = 'none'; }); return c.innerText; }); }
