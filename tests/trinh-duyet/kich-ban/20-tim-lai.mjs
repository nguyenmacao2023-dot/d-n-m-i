// Tin tương tự, tin đã xem, tìm kiếm đã lưu, đăng tin mới giống tin cũ.
import { TIN, WHO } from '../may-chu-gia.mjs';
import { main, put, has, saves, row, send, manage, filter, wrongFields, day } from '../thao-tac.mjs';

const ids = (page, sel) => page.locator(`#main ${sel} a.stretched`).evaluateAll((l) => l.map((a) => a.getAttribute('href').replace('#/tin/', '')));
const room = (x, title, more = {}) => x.s.addListing({ owner_id: WHO.minh, category_id: 'tim-tro', title, price: 3000, area: 'peninsula', category_data: { roomType: 'Phòng riêng', payPer: 'tháng' }, ...more });

export default [
  ['trang Cá nhân: khách chỉ thấy mục dùng được khi chưa đăng nhập; đăng nhập rồi thấy đủ', async (x) => {
    const links = (page) => page.locator('#main nav.me-list a, #main nav.menu-list a').evaluateAll((l) => l.map((a) => a.getAttribute('href')));
    const open = ['#/tim-kiem-da-luu', '#/da-xem', '#/moi-ban-be', '#/tai-khoan/cai-dat', '#/tai-khoan/tro-giup'];
    const guest = await x.open('#/tai-khoan');
    x.same((await links(guest)).sort(), [...open].sort(), 'Khách');
    const mine = await links(await x.open('#/tai-khoan', { user: WHO.lan }));
    x.ok([...open, '#/tai-khoan/bai-dang', '#/tai-khoan/da-luu', '#/tai-khoan/tin-nhan', '#/thong-bao'].every((h) => mine.includes(h)), `Đã đăng nhập: ${mine}`);
  }],
  ['tin tương tự: cùng loại chỗ ở lên trước, không có tin đã thuê hay tin của chính người đăng', async (x) => {
    const other = room(x, 'Căn hộ hai phòng', { category_data: { roomType: 'Căn hộ' } });
    const same = room(x, 'Phòng riêng gần trường');
    room(x, 'Phòng đã có người thuê', { is_available: false });
    room(x, 'Phòng khác của Lan', { owner_id: WHO.lan });
    const page = await x.open(`#/tin/${TIN.nha}`);
    await main(page, '[data-later=similar] a.stretched').waitFor();
    x.same(await ids(page, '[data-later=similar]'), [same, other], 'Tin tương tự');
  }],
  ['tin đã xem: tin mới xem đứng đầu, có ở trang chủ, xóa được; tin của mình không tính; đăng xuất thì hết', async (x) => {
    const page = await x.open(`#/tin/${TIN.nha}`, { user: WHO.quan });
    await x.go(page, `#/tin/${TIN.xe}`);
    await x.go(page, `#/tin/${TIN.pho}`); // tin của chính Quán
    await x.go(page, '#/da-xem');
    x.same(await ids(page, '.row-list'), [TIN.xe, TIN.nha], 'Thứ tự');
    row(x, TIN.nha).status = 'sold';
    await x.go(page, '#/');
    await main(page, '[data-later=seen] a.stretched').waitFor();
    x.same(await ids(page, '[data-later=seen]'), [TIN.xe], 'Trang chủ: tin đã bán tự biến mất');
    await x.go(page, '#/da-xem');
    await main(page, '[data-action=clear-seen]').click();
    await page.locator('#main').getByText(x.t('seen.none')).waitFor();
    await x.go(page, `#/tin/${TIN.xe}`);
    await x.go(page, '#/tai-khoan');
    await main(page, '[data-action=logout]').click();
    await x.toast(page, x.t('login.out'));
    x.same(await page.evaluate(() => Object.entries(localStorage).filter(([k, v]) => k.includes('seen:') && v !== '[]').length), 0, 'Còn dấu vết sau khi đăng xuất');
  }],
  ['lưu tìm kiếm: lưu bộ lọc, đếm tin mới, mở ra thì đếm lại từ đầu, bỏ được', async (x) => {
    const page = await x.open('#/danh-muc/tim-tro');
    await filter(page, { roomType: 'Phòng riêng', max: '4000' });
    await main(page, '[data-action=save-search]').click();
    await x.toast(page, x.t('saved.done'));
    x.same(await main(page, '[data-action=save-search]').getAttribute('aria-pressed'), 'true', 'Nút sau khi lưu');
    await page.waitForTimeout(20);
    const now = new Date(Date.now() + 1000).toISOString();
    room(x, 'Phòng mới đúng ý', { published_at: now }); room(x, 'Phòng mới quá đắt', { price: 9000, published_at: now });
    await x.go(page, '#/tim-kiem-da-luu');
    await page.locator('#main [data-new]:visible').waitFor();
    x.same([await page.locator('#main .saved-list li').count(), await page.locator('#main [data-new]').innerText()], [1, x.t('saved.new', { n: 1 })], 'Số tin mới');
    const name = await page.locator('#main .saved-list a').innerText();
    x.ok(has(name, 'Phòng trọ') && has(name, 'Phòng riêng') && has(name, '4.000 MOP'), `Tên tìm kiếm: ${name}`);
    await x.go(page, '#/');
    await page.locator('#main [data-searches] [data-new]:visible').waitFor();
    await main(page, '[data-searches] a.card').click();
    await main(page, '.result-count').waitFor();
    x.ok(has(await main(page, '.result-count').innerText(), '2'), 'Mở ra không đúng bộ lọc');
    x.same(await main(page, '[data-action=save-search]').getAttribute('aria-pressed'), 'true', 'Mở từ mục đã lưu thì nút phải là Đã lưu');
    x.ok(Date.parse(await page.evaluate(() => JSON.parse(localStorage.getItem('ctm17:searches:khach'))[0].at)) > Date.now() - 5000, 'Mốc đếm chưa đổi');
    await x.go(page, '#/tim-kiem-da-luu');
    await main(page, '[data-action=drop-search]').click();
    await page.locator('#main').getByText(x.t('saved.none')).waitFor();
  }],
  ['lưu tìm kiếm: cùng bộ lọc ở tab Mua bán và ở danh mục là một; không có tin nào vẫn lưu được; tối đa mười', async (x) => {
    const page = await x.open('#/kham-pha?tab=mua-ban&category=tim-tro&q=khongcotinnay');
    await main(page, '.save-wide [data-action=save-search]').click();
    await x.go(page, '#/danh-muc/tim-tro?q=khongcotinnay');
    x.same(await main(page, '[data-action=save-search]').getAttribute('aria-pressed'), 'true', 'Hai nơi phải là một tìm kiếm');
    await x.go(page, '#/kham-pha?tab=mua-ban');
    x.same(await page.locator('#main [data-action=save-search]').count(), 0, 'Chưa lọc gì thì không có gì để lưu');
    for (let i = 0; i < 9; i += 1) { await x.go(page, `#/danh-muc/thanh-ly?max=${50 + i}`); await main(page, '[data-action=save-search]').click(); await main(page, '[data-action=save-search][aria-pressed=true]').waitFor(); }
    await x.go(page, '#/danh-muc/thanh-ly?max=99');
    await main(page, '[data-action=save-search]').click();
    await x.toast(page, x.t('saved.full', { n: 10 }));
    x.same(await page.evaluate(() => JSON.parse(localStorage.getItem('ctm17:searches:khach')).length), 10, 'Số tìm kiếm đã lưu');
  }],
  ['chuông báo tin mới: lưu xong được hỏi, bật thì điều kiện nằm trong tài khoản, tắt và bỏ thì xóa; máy khác cũng thấy', async (x) => {
    const mine = () => x.s.db.saved_searches.filter((r) => r.user_id === WHO.quan);
    const page = await x.open('#/danh-muc/tim-tro', { user: WHO.quan });
    await filter(page, { roomType: 'Phòng riêng', max: '4000' });
    await main(page, '[data-action=save-search]').click();
    await page.locator('dialog[open] [data-action=tell-search]').click();
    await x.toast(page, x.t('saved.tellOnApp')); // Chromium trong bài thử không cho thông báo
    x.same(mine().map((r) => [r.hash, r.rule]), [['#/danh-muc/tim-tro?max=4000&currency=MOP&roomType=Ph%C3%B2ng+ri%C3%AAng', { cats: ['tim-tro'], currency: 'MOP', max: 4000, fields: [{ k: 'roomType', in: ['Phòng riêng'] }] }]], 'Điều kiện gửi lên');
    await x.go(page, '#/tim-kiem-da-luu');
    const bell = main(page, '[data-action=tell-search]');
    x.same(await bell.getAttribute('aria-checked'), 'true', 'Chuông');
    const other = await x.open('#/tim-kiem-da-luu', { user: WHO.quan });
    x.same([await other.locator('#main .saved-list li').count(), await main(other, '[data-action=tell-search]').getAttribute('aria-checked')], [1, 'true'], 'Máy khác');
    await bell.click();
    await x.toast(page, x.t('saved.tellOff'));
    x.same([mine().length, await page.locator('#main .saved-list li').count(), await main(page, '[data-action=tell-search]').getAttribute('aria-checked')], [0, 1, 'false'], 'Tắt chuông thì tìm kiếm vẫn còn');
    await main(page, '[data-action=tell-search]').click();
    await main(page, '[data-action=tell-search][aria-checked=true]').waitFor();
    await main(page, '[data-action=drop-search]').click();
    await page.locator('#main').getByText(x.t('saved.none')).waitFor();
    x.same(mine().length, 0, 'Bỏ tìm kiếm thì cũng thôi báo');
  }],
  ['chuông báo tin mới: không tắt được ở máy chủ thì không bỏ khỏi danh sách; khách được mời đăng nhập; database chưa có phần này thì không hiện chuông', async (x) => {
    const page = await x.open('#/danh-muc/tim-tro?max=4000', { user: WHO.quan });
    await main(page, '[data-action=save-search]').click();
    await page.locator('dialog[open] [data-action=tell-search]').click();
    await page.waitForFunction(() => !document.querySelector('dialog[open]'));
    x.allow(/Failed to load resource|Supabase 500/);
    x.s.fail(/^DELETE .*saved_searches/, 500);
    await main(page, '[data-action=save-search]').click();
    await x.toast(page, x.t('error.server'));
    x.same([await main(page, '[data-action=save-search]').getAttribute('aria-pressed'), x.s.db.saved_searches.length], ['true', 1], 'Còn reo thì phải còn nhìn thấy');
    const guest = await x.open('#/danh-muc/tim-tro?max=4000');
    await main(guest, '[data-action=save-search]').click();
    await x.go(guest, '#/tim-kiem-da-luu');
    x.same([await guest.locator('#main [data-action=tell-search]').count(), await guest.locator('#main .tell-guest [data-action=login]').count()], [0, 1], 'Khách');
    x.s.state.hasSearches = false;
    const old = await x.open('#/danh-muc/tim-tro?max=4000', { user: WHO.lan });
    await main(old, '[data-action=save-search]').click();
    await x.toast(old, x.t('saved.done'));
    await x.go(old, '#/tim-kiem-da-luu');
    x.same([await old.locator('#main .saved-list li').count(), await old.locator('#main [data-action=tell-search]').count(), await old.locator('dialog[open]').count()], [1, 0, 0], 'Database cũ');
  }],
  ['thông báo "có tin mới hợp với tìm kiếm" mở đúng tin', async (x) => {
    const post = x.s.db.posts.find((p) => p.listing_id === TIN.nha);
    x.s.db.notifications.push({ id: '00000000-0000-4000-8000-0000000000aa', recipient_id: WHO.quan, actor_id: WHO.lan, type: 'listing_match', post_id: post.id, comment_id: null, read_at: null, created_at: new Date().toISOString() });
    const page = await x.open('#/thong-bao', { user: WHO.quan });
    const item = page.locator('#main [data-notif]').filter({ hasText: x.t('notif.listing_match') });
    x.ok(has(await item.innerText(), row(x, TIN.nha).title), 'Phải có tên tin');
    await item.click();
    await page.waitForURL(`**/#/tin/${TIN.nha}`);
  }],
  ['đăng tin giống tin cũ: chép đủ chữ, giá và ảnh; ảnh là bản riêng; tin cũ giữ nguyên', async (x) => {
    const before = JSON.stringify(row(x, TIN.xe));
    const old = x.s.db.listing_images.filter((i) => i.listing_id === TIN.xe).map((i) => i.storage_path);
    x.ok(old.length > 0, 'Tin mẫu phải có ảnh');
    const page = await x.open('#/tai-khoan/bai-dang', { user: WHO.lan });
    await (await manage(page, TIN.xe)).locator('[data-action=copy-listing]').click();
    const form = page.locator('form[data-post]');
    await form.waitFor();
    x.same([await form.locator('[name=title]').inputValue(), await form.locator('[name=price]').inputValue(), await form.locator('[data-previews] img').count()], ['Xe đạp gấp còn tốt', '350', old.length], 'Điền sẵn');
    await put(form, 'title', 'Xe đạp thứ hai');
    const { id: made } = await send(x, page);
    x.ok(made !== TIN.xe && row(x, made).title === 'Xe đạp thứ hai', 'Phải là tin mới');
    x.same(JSON.stringify(row(x, TIN.xe)), before, 'Tin cũ');
    const fresh = x.s.db.listing_images.filter((i) => i.listing_id === made).map((i) => i.storage_path);
    x.ok(fresh.length === old.length && !fresh.some((p) => old.includes(p)), 'Hai tin dùng chung tệp ảnh');
  }],
  ['đăng tin giống tin trọ cũ: ngày đã qua và địa chỉ chính xác không chép sang; người khác mở địa chỉ này chỉ thấy form trống', async (x) => {
    const mine = room(x, 'Phòng có ghim', { owner_id: WHO.lan, category_data: { roomType: 'Phòng riêng', payPer: 'tháng', deposit: 'không cọc', utilities: 'Chia đều mỗi người', moveIn: day(-9), place: { name: '12 Rua Bí Mật', lat: 22.2, lng: 113.55 } } });
    const page = await x.open(`#/dang-tin?tu=${mine}`, { user: WHO.lan });
    const form = page.locator('form[data-post]');
    x.same(await form.evaluate((f) => [f.elements.title.value, f.elements.place.value, f.elements.moveIn.value]), ['Phòng có ghim', '', ''], 'Các ô phải trống');
    x.ok(!has(await page.locator('#main').innerText(), 'Bí Mật'), 'Còn địa chỉ cũ trên trang');
    await form.locator('[type=submit]').click();
    x.same([await wrongFields(form), saves(x).length], [['moveIn'], 0], 'Phải hỏi lại ngày vào ở');
    const other = await x.open(`#/dang-tin?tu=${mine}`, { user: WHO.minh });
    x.same(await other.locator('form[data-post] [name=title]').inputValue(), '', 'Người khác');
  }],
  ['đang có nháp: hỏi trước khi bỏ; mở thẳng địa chỉ thì nháp vẫn thắng', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.lan });
    await put(page.locator('form[data-post]'), 'title', 'Nháp quan trọng');
    await page.waitForTimeout(400);
    await x.go(page, `#/dang-tin?tu=${TIN.xe}`);
    x.same(await page.locator('form[data-post] [name=title]').inputValue(), 'Nháp quan trọng', 'Mở thẳng địa chỉ');
    await x.go(page, '#/tai-khoan/bai-dang');
    await (await manage(page, TIN.xe)).locator('[data-action=copy-listing]').click();
    const sheet = page.locator('#sheet[open]');
    await sheet.getByText('Nháp quan trọng').waitFor();
    await sheet.locator('[data-action=copy-listing-now]').click();
    await page.waitForFunction(() => document.querySelector('form[data-post] [name=title]')?.value === 'Xe đạp gấp còn tốt');
  }],
];
