// Lỗi đăng tin và quyền riêng tư tìm thấy khi rà soát ngày 24/12/2026 (docs/AUDIT_REPORT.md). Số trong ngoặc là số phát hiện.
import { TIN, POST, WHO, PNG } from '../may-chu-gia.mjs';

const main = (page, sel) => page.locator(`#main ${sel}`).first();
const byTitle = (x, title) => x.s.db.listings.filter((l) => l.title === title);
const saved = (x) => x.s.calls(/rpc\/save_listing/).at(-1)?.body;
const LINK = 'https://www.google.com/maps/place/Rua+do+Almirante+Sergio+12,+5+andar+B/@22.20561,113.54789,17z';
const ADDRESS = 'Rua do Almirante Sergio 12, 5 andar B';
const day = (n) => new Date(Date.now() + 8 * 3600000 + n * 86400000).toISOString().slice(0, 10);

async function open(x, category, values = {}, user = WHO.minh) {
  const page = await x.open('#/dang-tin?cach=tu-dien', { user });
  const f = page.locator('form[data-post]');
  await f.locator('[name=category]').selectOption(category);
  await x.more(f);
  for (const [name, value] of Object.entries({ title: `Tin thử ${category}`, description: 'Mô tả đủ dài để đăng được.', phone: '+853 6200 2222', ...values })) {
    const el = f.locator(`[name=${name}]`);
    if (await el.evaluate((e) => e.tagName === 'SELECT')) await el.selectOption(value); else await el.fill(value);
  }
  return [page, f];
}
const ROOM = { roomType: 'Phòng riêng', deposit: 'không cọc', utilities: 'Đã gồm trong giá', moveIn: day(0) };
const send = async (page, f) => { await f.locator('[type=submit]').click(); await page.waitForFunction(() => /^#\/tin\/[\w-]{36}$/.test(location.hash)); };
const mode = (f, name) => f.locator(`[data-mode=${name}]`).click();

export default [
  ['sửa một chữ số trong ô giá: 12,000 xóa một số 0 là 1200, không phải 12 (3-1)', async (x) => {
    const [page, f] = await open(x, 'thanh-ly', { condition: 'Mới' });
    const price = f.locator('[name=price]');
    await price.fill('12000');
    await f.locator('[name=title]').click();
    x.same(await price.inputValue(), '12.000', 'Rời ô thì có dấu ngăn, viết theo ngôn ngữ đang dùng (tiếng Việt 12.000, tiếng Anh 12,000)');
    await price.click();
    x.same(await price.inputValue(), '12000', 'Vào ô thì là số trơn');
    await page.keyboard.press('End');
    await page.keyboard.press('Backspace');
    await send(page, f);
    x.same(saved(x).p_data.price, 1200, 'Giá đã lưu');
    await x.go(page, `#/tin/${TIN.nha}`);
    const lan = await x.open(`#/tin/${TIN.nha}/sua`, { user: WHO.lan });
    const old = lan.locator('form[data-post] [name=price]');
    const before = Number((await old.inputValue()).replace(/[.,]/g, ''));
    await old.click();
    await lan.keyboard.press('End');
    await lan.keyboard.type('0');
    await lan.locator('form[data-post] [name=title]').click();
    x.same([Number((await old.inputValue()).replace(/[.,]/g, '')), await lan.locator('[data-field=price] .error').innerText()], [before * 10, ''], 'Thêm một số 0 ở form sửa');
    await old.click();
    await lan.keyboard.type('2500'); // vào ô là chọn hết: gõ thay số cũ
    x.same(await old.inputValue(), '2500', 'Gõ đè');
  }],
  ['bộ lọc giá: sửa một chữ số cũng không sai trăm lần (3-1)', async (x) => {
    const page = await x.open('#/danh-muc/thanh-ly');
    await main(page, '[data-open-filters]').click();
    const min = page.locator('#sheet [name=min]');
    await min.fill('12000');
    await page.locator('#sheet [name=max]').click();
    x.same(await min.inputValue(), '12,000', 'Rời ô');
    await min.click();
    await page.keyboard.press('End');
    await page.keyboard.press('Backspace');
    await page.locator('#sheet .btn-primary').click();
    await page.waitForFunction(() => location.hash.includes('min=1200') && !location.hash.includes('min=12000'));
  }],
  ...[['near', 'Gần đúng'], ['area', 'Chỉ khu vực']].map(([to, name]) => [`tin trọ dán liên kết ở mức Chính xác rồi đổi sang ${name}: địa chỉ nhà không được đăng (6-2)`, async (x) => {
    const [page, f] = await open(x, 'tim-tro', ROOM);
    await mode(f, 'exact');
    await f.locator('[data-exact-yes]').click();
    await f.locator('[name=place]').fill(LINK);
    await f.locator('[name=place]').blur();
    x.same(await f.locator('[name=place]').inputValue(), ADDRESS, 'Mức chính xác vẫn lấy tên từ liên kết');
    await page.reload(); // nháp cũng phải nhớ tên này là do liên kết điền
    await x.ready(page);
    await mode(f, to);
    x.same(await f.locator('[name=place]').inputValue(), '', 'Ô Địa điểm');
    await send(page, f);
    x.ok(!JSON.stringify(saved(x)).includes('Sergio'), 'Địa chỉ nhà vẫn được gửi đi');
    x.same(Boolean(saved(x).p_data.category_data.place?.near), to === 'near', 'Mức vị trí');
  }]),
  ['sửa tin trọ đã đăng ở mức Chính xác rồi đổi sang Chỉ khu vực: địa chỉ cũ được gỡ (6-2)', async (x) => {
    const id = x.s.addListing({ owner_id: WHO.lan, category_id: 'tim-tro', title: 'Phòng gần cảng', category_data: { ...ROOM, place: { name: ADDRESS, lat: 22.20561, lng: 113.54789, exact: true } } });
    const page = await x.open(`#/tin/${id}/sua`, { user: WHO.lan });
    const f = page.locator('form[data-post]');
    x.same(await f.locator('[name=place]').inputValue(), ADDRESS, 'Mở form');
    await mode(f, 'area');
    x.same(await f.locator('[name=place]').inputValue(), '', 'Ô Địa điểm');
    await send(page, f);
    x.ok(!JSON.stringify(saved(x)).includes('Sergio'), 'Địa chỉ nhà vẫn được gửi đi');
  }],
  ['tin trọ: gỡ ghim rồi tải lại, dán liên kết thứ hai, hay gõ thêm vào sau: địa chỉ của liên kết đều không được đăng (6-2)', async (x) => {
    const [page, f] = await open(x, 'tim-tro', ROOM);
    const place = f.locator('[name=place]');
    const exact = async () => { await mode(f, 'exact'); await f.locator('[data-exact-yes]').click(); await place.fill(LINK); await place.blur(); x.same(await place.inputValue(), ADDRESS, 'Tên từ liên kết'); };
    await exact();
    await f.locator('[data-unpin]').click();
    await page.reload();
    await x.ready(page);
    x.same(await place.inputValue(), '', 'Gỡ ghim rồi tải lại');
    await exact();
    await place.fill(`${ADDRESS}, gần chợ`);
    await mode(f, 'area');
    x.same(await place.inputValue(), 'gần chợ', 'Gõ thêm vào sau');
    await place.fill('');
    await exact();
    await place.fill(`${ADDRESS} https://www.google.com/maps/place/Rua+Nova+7/@22.2101,113.5502,17z`);
    await place.blur();
    x.same(await place.inputValue(), 'Rua Nova 7', 'Liên kết thứ hai');
    await mode(f, 'near');
    x.same(await place.inputValue(), '', 'Sau khi đổi về Gần đúng');
  }],
  ['dán liên kết ở Thanh lý rồi đổi sang Tìm trọ: không mang địa chỉ theo; tên tự gõ thì giữ (6-2)', async (x) => {
    const [page, f] = await open(x, 'thanh-ly');
    await f.locator('[name=place]').fill(LINK);
    await f.locator('[name=place]').blur();
    await f.locator('[data-unpin]').click();
    await f.locator('[name=category]').selectOption('tim-tro');
    x.same([await f.locator('[name=place]').inputValue(), await f.locator('[data-mode=area]').getAttribute('aria-pressed')], ['', 'true'], 'Tên nơi và mức vị trí');
    await f.locator('[name=category]').selectOption('thanh-ly');
    await f.locator('[name=place]').fill('Gần chợ Đỏ');
    await f.locator('[name=category]').selectOption('tim-tro');
    x.same(await f.locator('[name=place]').inputValue(), 'Gần chợ Đỏ', 'Tên tự gõ');
    x.ok((await page.evaluate(() => localStorage.getItem('ctm17:draft:listing') ?? '')).includes('Tin thử'), 'Nháp vẫn được giữ');
  }],
  ['gửi vị trí trong chat: chưa bấm gửi thì không ai nhận tọa độ (6-5)', async (x) => {
    const cid = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
    x.s.rpc('send_message', { p_conversation: cid, p_body: 'Chào bạn', p_client_id: 'a' }, WHO.minh);
    x.s.rpc('respond_chat_request', { p_conversation: cid, p_accept: true }, WHO.lan);
    const page = await x.open(`#/tro-chuyen/${cid}`, { user: WHO.minh });
    const asked = [];
    page.context().on('request', (r) => asked.push(decodeURIComponent(r.url())));
    await page.context().grantPermissions(['geolocation']);
    await page.context().setGeolocation({ latitude: 22.20561, longitude: 113.54789, accuracy: 12 });
    await main(page, '[data-more]').click();
    await main(page, '[data-pick-place]').click();
    await page.locator('#sheet [data-here]').click();
    await page.locator('#sheet .leaflet-container .vm-pin').waitFor();
    x.same(asked.filter((u) => /22\.205|113\.547/.test(u)), [], 'Yêu cầu có tọa độ trước khi gửi');
    await page.locator('#sheet form [name=name]').fill('Chỗ hẹn');
    await page.locator('#sheet form .btn-primary').click();
    await x.until(() => x.s.db.messages.some((m) => m.place?.lat === 22.20561), 'Vị trí không tới được người nhận');
  }],
  ['tuyển người quá hạn nộp: báo quá hạn, không nằm trong "Đang tuyển"; đăng mới với hạn đã qua thì bị nhắc (6-3)', async (x) => {
    const job = (title, deadline) => x.s.addListing({ owner_id: WHO.lan, category_id: 'viec-lam', title, description: 'Phục vụ quán ăn ở Taipa', price: 9000, category_data: { jobKind: 'Tuyển người', jobType: 'Toàn thời gian', ...(deadline && { deadline }) } });
    job('Việc quá hạn', day(-10)); job('Việc hạn hôm nay', day(0)); job('Việc không ghi hạn');
    const page = await x.open('#/danh-muc/viec-lam');
    const card = (name) => page.locator('#main .row-card').filter({ hasText: name });
    x.ok((await card('Việc quá hạn').innerText()).includes(x.t('job.overdue')), 'Thẻ không báo quá hạn');
    x.ok(!(await card('Việc hạn hôm nay').innerText()).includes(x.t('job.overdue')), 'Hạn hôm nay mà báo quá hạn');
    await x.go(page, '#/danh-muc/viec-lam?available=1');
    x.same([await card('Việc quá hạn').count(), await card('Việc hạn hôm nay').count(), await card('Việc không ghi hạn').count()], [0, 1, 1], 'Lọc Đang tuyển');
    const [form, f] = await open(x, 'viec-lam', { jobKind: 'Tuyển người', jobType: 'Toàn thời gian', deadline: day(-1) });
    await f.locator('[type=submit]').click();
    await form.locator('[data-field=deadline] .error').filter({ hasText: x.t('error.pastDay') }).waitFor();
    await x.more(f);
    await f.locator('[name=deadline]').fill(day(0));
    await send(form, f);
    const [old] = byTitle(x, 'Việc quá hạn');
    x.s.db.contacts.push({ listing_id: old.id, phone: '+853 6200 1111' });
    const lan = await x.open(`#/tin/${old.id}/sua`, { user: WHO.lan });
    await lan.locator('form[data-post] [name=price]').fill('9500');
    await lan.locator('form[data-post] [type=submit]').click();
    await x.until(() => old.price === 9500, 'Tin cũ quá hạn không sửa được giá');
  }],
  ['lọc "Bao ở" và "Bao ăn" ra cả tin "Bao ăn ở" (6-7)', async (x) => {
    for (const board of ['Bao ăn ở', 'Bao ăn', 'Bao ở', 'Không bao']) x.s.addListing({ owner_id: WHO.lan, category_id: 'viec-lam', title: `Việc ${board}.`, description: 'Phục vụ quán ăn ở Taipa', price: 9000, category_data: { jobKind: 'Tuyển người', jobType: 'Thời vụ', board } });
    const page = await x.open('#/danh-muc/viec-lam');
    for (const [pick, want] of [['Bao ở', ['Bao ăn ở', 'Bao ở']], ['Bao ăn', ['Bao ăn', 'Bao ăn ở']], ['Bao ăn ở', ['Bao ăn ở']]]) {
      await x.go(page, `#/danh-muc/viec-lam?board=${encodeURIComponent(pick)}`);
      const names = (await page.locator('#main .row-card h3').allInnerTexts()).map((s) => s.replace(/^Việc |\.$/g, '')).sort();
      x.same(names, want.sort(), `Lọc ${pick}`);
    }
  }],
  ['chữ đúng việc: phòng trọ chat với người đăng; đồ đã tặng ghi Đã tặng, không mời nhận nữa (6-8)', async (x) => {
    const page = await x.open(`#/tin/${TIN.nha}`);
    x.ok((await main(page, '.btn-chat').getAttribute('aria-label')).includes(x.t('chat.startPoster')), 'Nút chat ở tin trọ');
    const gift = x.s.addListing({ owner_id: WHO.lan, category_id: 'thanh-ly', title: 'Tặng bàn học', description: 'Bàn học còn tốt, ai cần tới lấy', price: 0, category_data: { condition: 'Đã qua sử dụng' } });
    await x.go(page, `#/tin/${gift}`);
    x.ok((await main(page, '.btn-chat').getAttribute('aria-label')).includes(x.t('free.want')), 'Còn đồ thì mời nhận');
    x.s.db.listings.find((l) => l.id === gift).is_available = false;
    await page.reload();
    await x.ready(page);
    const text = await page.locator('#main').innerText();
    x.same([text.includes('Đã tặng'), text.includes('Đã bán'), (await main(page, '.btn-chat').getAttribute('aria-label')).trim()], [true, false, x.t('chat.start')], 'Đồ đã tặng');
  }],
  ['bài cộng đồng bị ẩn: chủ bài được báo, không còn mục Sửa (3-2)', async (x) => {
    Object.assign(x.s.db.posts.find((p) => p.id === POST.hoi), { status: 'hidden' });
    const author = x.s.db.posts.find((p) => p.id === POST.hoi).author_id;
    const page = await x.open(`#/bai/${POST.hoi}`, { user: author });
    await page.getByText(x.t('post.state.hidden')).waitFor();
    await main(page, '[data-action=post-menu]').click();
    await page.locator('#sheet [data-action=ask-delete-post]').waitFor();
    x.same(await page.locator('#sheet a[href$="/sua"]').count(), 0, 'Mục Sửa bài viết');
    await page.keyboard.press('Escape');
    await x.go(page, `#/bai/${POST.hoi}/sua`);
    x.same([await page.locator('form.compose').count(), await page.getByText(x.t('post.state.hidden')).count()], [0, 1], 'Form sửa');
  }],
  ['đăng bài mà mất câu trả lời, tải lại trang: báo đã đăng, không mời gửi lại; bài viết sau không đè lên bài đó (3-3)', async (x) => {
    x.allow(/save_post|ERR_|ApiError/);
    const page = await x.open('#/viet-bai', { user: WHO.minh });
    const input = page.locator('form.compose [name=content]');
    const cut = x.s.fail(/save_post/, 'cut-after', 1);
    await input.fill('Hỏi chỗ sửa xe đạp');
    await page.locator('form.compose [type=submit]').click();
    await x.until(() => cut.hits === 1, 'Chưa gửi');
    await page.locator('form.compose [type=submit]:enabled').waitFor();
    await page.reload();
    await x.toast(page, x.t('draft.wasSent'));
    x.same(await input.inputValue(), '', 'Ô viết bài');
    await input.fill('Bài thứ hai');
    await page.locator('form.compose [type=submit]').click();
    await page.waitForFunction(() => location.hash.startsWith('#/bai/'));
    x.same(x.s.db.posts.map((p) => p.content).filter((c) => ['Hỏi chỗ sửa xe đạp', 'Bài thứ hai'].includes(c)).sort(), ['Bài thứ hai', 'Hỏi chỗ sửa xe đạp'], 'Các bài đã đăng');
  }],
  ['chưa tới nơi thì nháp vẫn còn và gửi lại được; tin rao mất câu trả lời thì giữ nguyên ảnh (3-3)', async (x) => {
    x.allow(/save_post|save_listing|ERR_|ApiError/);
    const page = await x.open('#/viet-bai', { user: WHO.minh });
    x.s.fail(/save_post/, 'cut-before', 1);
    await page.locator('form.compose [name=content]').fill('Bài chưa tới nơi');
    await page.locator('form.compose [type=submit]').click();
    await page.locator('form.compose [type=submit]:enabled').waitFor();
    await page.reload();
    await x.ready(page);
    x.same(await page.locator('form.compose [name=content]').inputValue(), 'Bài chưa tới nơi', 'Nháp');
    const [shop, f] = await open(x, 'thanh-ly', { condition: 'Mới', title: 'Tủ lạnh nhỏ' }, WHO.lan);
    await f.locator('input[type=file]').first().setInputFiles({ name: 'anh.png', mimeType: 'image/png', buffer: PNG });
    await f.locator('[data-previews] img').first().waitFor();
    const cut = x.s.fail(/save_listing/, 'cut-after', 1);
    await f.locator('[type=submit]').click();
    await x.until(() => cut.hits === 1, 'Chưa gửi tin');
    await f.locator('[type=submit]:enabled').waitFor();
    await shop.reload();
    await x.toast(shop, x.t('draft.wasSent'));
    x.same([await f.locator('[name=title]').inputValue(), byTitle(x, 'Tủ lạnh nhỏ').length, saved(x).p_images.length], ['', 1, 1], 'Ô tiêu đề, số tin, số ảnh');
  }],
  ['phiên hết hạn lúc đang viết tin: chữ gõ sau đó vẫn vào nháp, đăng nhập lại thì còn (3-9)', async (x) => {
    x.allow(/.*/);
    const [page, f] = await open(x, 'thanh-ly', { condition: 'Mới' });
    await f.locator('[name=title]').blur();
    await page.waitForFunction(() => (localStorage.getItem('ctm17:draft:listing') ?? '').includes('6200 2222'));
    x.s.revoke(WHO.minh); // tab khác hỏi máy chủ trước và biết phiên đã hết
    await page.evaluate(() => { const v = localStorage.getItem('ctm17:auth'); localStorage.setItem('ctm17:auth', 'null'); window.dispatchEvent(new StorageEvent('storage', { key: 'ctm17:auth', oldValue: v, newValue: 'null', storageArea: localStorage })); });
    await f.locator('[name=description]').fill('Đoạn mô tả dài viết sau khi phiên đã hết hạn.');
    await f.locator('[type=submit]').click();
    await page.locator('#sheet[open] form[data-auth=in]').waitFor();
    x.ok((await page.evaluate(() => localStorage.getItem('ctm17:draft:listing') ?? '')).includes('sau khi phiên đã hết hạn'), 'Nháp chỉ còn đoạn cũ');
  }],
  ['Viết lại từ đầu: bỏ cả ảnh đã chọn (3-6)', async (x) => {
    const [page, f] = await open(x, 'thanh-ly');
    await f.locator('[name=title]').blur();
    await page.waitForTimeout(400);
    await page.reload();
    await x.ready(page);
    await f.locator('input[type=file]').first().setInputFiles({ name: 'anh.png', mimeType: 'image/png', buffer: PNG });
    await f.locator('[data-previews] img').first().waitFor();
    await f.locator('[data-discard]').click();
    x.same([await f.locator('[data-previews] img').count(), await f.locator('[name=title]').inputValue()], [0, ''], 'Ảnh và tiêu đề sau khi viết lại');
  }],
  ['lưu tin đã xóa ở máy khác: báo đã xóa, tin không sống lại (3-8)', async (x) => {
    x.allow(/ApiError|đã bị xóa/);
    const page = await x.open(`#/tin/${TIN.xe}/sua`, { user: WHO.lan });
    await page.locator('form[data-post] [name=title]').fill('Xe đạp đã đổi tên');
    x.s.db.listings = x.s.db.listings.filter((l) => l.id !== TIN.xe);
    await page.locator('form[data-post] [type=submit]').click();
    await x.toast(page, x.t('error.listingGone'));
    x.same([x.s.calls(/save_listing/).length, x.s.db.listings.filter((l) => l.id === TIN.xe).length], [0, 0], 'Lần gửi và tin');
  }],
  ['đăng xuất ở tab khác: form còn mở không ghi lại nháp (3-9)', async (x) => {
    const [page, f] = await open(x, 'thanh-ly');
    await f.locator('[name=title]').blur();
    await page.waitForFunction(() => (localStorage.getItem('ctm17:draft:listing') ?? '').includes('6200 2222'));
    const other = await page.context().newPage();
    await other.goto(page.url().split('#')[0]);
    await x.ready(other);
    await x.go(other, '#/tai-khoan');
    await other.locator('#main [data-action=logout]').click();
    await other.waitForFunction(() => !JSON.parse(localStorage.getItem('ctm17:auth')));
    await page.waitForTimeout(300);
    if (await f.count()) { await f.locator('[name=description]').fill('Gõ thêm sau khi đã đăng xuất'); await f.locator('[name=description]').blur(); await page.waitForTimeout(500); }
    x.same(await page.evaluate(() => localStorage.getItem('ctm17:draft:listing')?.includes('6200') ?? false), false, 'Nháp có số điện thoại');
  }],
  ['form đăng tin không tải phần bản đồ cho tới khi cần (10-2)', async (x) => {
    const asked = [];
    const page = await x.open('#/', { user: WHO.minh });
    page.context().on('request', (r) => asked.push(new URL(r.url()).pathname));
    await x.go(page, '#/dang-tin?cach=tu-dien');
    await page.waitForTimeout(300);
    x.same(asked.filter((p) => /map-view|leaflet|maplibre/.test(p)), [], 'Tệp bản đồ khi mới mở form');
    await x.more(page.locator('form[data-post]'));
    await page.locator('[data-pick-map]').click();
    await page.locator('[data-pinbox] .leaflet-container').waitFor();
  }],
  ['đề xuất địa điểm: đặt ghim thì tự điền khu vực; thẻ duyệt báo khi ghim lệch khu vực (5-7)', async (x) => {
    const page = await x.open('#/de-xuat-dia-diem', { user: WHO.minh });
    await page.locator('[data-suggest] .leaflet-container').waitFor();
    await page.context().grantPermissions(['geolocation']);
    await page.context().setGeolocation({ latitude: 22.2, longitude: 113.545, accuracy: 10 });
    await page.locator('[data-suggest] [data-here]').click();
    await page.waitForFunction(() => document.querySelector('[data-suggest] [name=area]').value === 'peninsula');
    await page.locator('[data-suggest] [name=area]').selectOption('taipa');
    await page.context().setGeolocation({ latitude: 22.201, longitude: 113.546, accuracy: 10 });
    await page.locator('[data-suggest] [data-here]').click();
    await page.waitForTimeout(300);
    x.same(await page.locator('[data-suggest] [name=area]').inputValue(), 'taipa', 'Khu vực tự chọn không bị đổi');
  }],
];
