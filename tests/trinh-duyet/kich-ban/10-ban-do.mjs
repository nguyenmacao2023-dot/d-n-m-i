// Bản đồ Macao, Bản đồ người Việt và vị trí của tin trọ.
import { TIN, WHO, id } from '../may-chu-gia.mjs';
import { main, mainText, newPost, send, openEdit, day, row } from '../thao-tac.mjs';

const S = { viet: id(601), an: id(602), chua: id(603), nha: id(604), giau: id(605) };
const P = { duyet: id(611), ktra: id(612), cho: id(613), tuchoi: id(614), giau: id(615) };
function fill(x) {
  const db = x.s.db;
  const pin = { latitude: 22.1935, longitude: 113.5432, area: 'peninsula' };
  const base = db.stores[0];
  const shop = (key, name, store_type, more = {}) => db.stores.push({ ...base, id: S[key], owner_id: WHO.lan, name, store_type, ...pin, is_verified: true, is_hidden: false, ...more });
  shop('viet', 'Quán đã xác minh Việt', 'Nhà hàng Việt Nam'); shop('an', 'Quán đã xác minh thường', 'Quán ăn');
  shop('chua', 'Quán chưa xác minh', 'Nhà hàng Việt Nam', { is_verified: false }); shop('nha', 'Thợ tới tận nhà', 'Dịch vụ tại nhà'); shop('giau', 'Quán bị ẩn', 'Nhà hàng Việt Nam', { is_hidden: true });
  const place = (key, name, more = {}) => db.places.push({ id: P[key], user_id: WHO.lan, name, kind: 'cho-viet', about: '', area: 'taipa', address: 'Rua 1', latitude: 22.1545, longitude: 113.5569, checked_at: null, status: 'approved', reply: '', created_at: new Date().toISOString(), is_hidden: false, ...more });
  place('duyet', 'Chợ đã duyệt'); place('ktra', 'Chợ đã kiểm tra', { checked_at: new Date().toISOString(), latitude: 22.16 }); place('cho', 'Chợ chờ duyệt', { status: 'pending' }); place('tuchoi', 'Chợ bị từ chối', { status: 'rejected' }); place('giau', 'Chợ tạm ẩn', { is_hidden: true });
}
const search = async (page, q) => { await main(page, '[data-vm-search] input').fill(q); await page.waitForTimeout(260); };
const names = (page) => page.locator('#main [data-card] .vm-name').allInnerTexts();
const count = async (page) => Number((await main(page, '[data-count]').innerText()).match(/\d+/)[0]);
const onMap = async (page, name) => { await search(page, name); return (await names(page)).includes(name); };
const place = (page) => page.locator('form[data-post] [data-field=place]');
const mode = (page, m) => place(page).locator(`[data-mode=${m}]`).click();
const ROOM = { roomType: 'Phòng riêng', deposit: '1 tháng', utilities: 'Đã gồm trong giá', moveIn: day(3) };
const EXACT = /22\.2056|113\.5478/;
const sentText = (x) => JSON.stringify(x.s.calls(/./).map((c) => [c.path, c.query, c.url, c.body]));

export default [
  ['ai được lên bản đồ nào: xác minh, duyệt, chờ, từ chối, ẩn, dịch vụ tại nhà', async (x) => {
    fill(x);
    const want = { 'Quán đã xác minh Việt': [1, 1], 'Quán đã xác minh thường': [0, 1], 'Quán chưa xác minh': [0, 0], 'Thợ tới tận nhà': [0, 0], 'Quán bị ẩn': [0, 0], 'Chợ đã duyệt': [1, 0], 'Chợ đã kiểm tra': [1, 1], 'Chợ chờ duyệt': [0, 0], 'Chợ bị từ chối': [0, 0], 'Chợ tạm ẩn': [0, 0] };
    for (const user of [null, WHO.lan]) for (const [i, path] of ['#/ban-do', '#/ban-do-macao'].entries()) { // chủ quán thấy được quán đang ẩn của mình qua API, bản đồ vẫn không hiện
      const page = await x.open(path, { user });
      for (const [name, on] of Object.entries(want)) x.same(Number(await onMap(page, name)), on[i], `${path} ${user ? 'chủ quán' : 'khách'}: ${name}`);
    }
  }],
  ['tin trọ và tin bán có tọa độ không lên bản đồ nào', async (x) => {
    const at = { lat: 22.1935, lng: 113.5432, name: 'Nhà ghim' };
    x.s.addListing({ id: id(621), owner_id: WHO.lan, category_id: 'tim-tro', title: 'Phòng có ghim', category_data: { roomType: 'Phòng riêng', place: at } });
    x.s.addListing({ id: id(622), owner_id: WHO.lan, category_id: 'thanh-ly', title: 'Tủ có ghim', category_data: { condition: 'Mới', place: at } });
    for (const path of ['#/ban-do', '#/ban-do-macao']) { const page = await x.open(path); for (const q of ['Phòng có ghim', 'Tủ có ghim', 'Nhà ghim']) x.ok(!await onMap(page, q), `${path}: ${q}`); }
    x.same(x.s.calls(/rest\/v1\/listings/).length, 0, 'Bản đồ không được đọc bảng tin');
  }],
  ['11 cơ quan: có hàng mở nhanh ở Bản đồ người Việt và cũng nằm ở Bản đồ Macao', async (x) => {
    const page = await x.open('#/ban-do');
    const quick = page.getByRole('navigation', { name: x.t('vm.quick') }).getByRole('link');
    x.same(await quick.count(), 11, 'Số lối mở nhanh');
    const list = await quick.allInnerTexts();
    await main(page, '[data-kind=ho-tro]').click();
    x.same(await count(page), 11, 'Lọc Cơ quan, bệnh viện');
    await quick.first().click(); await x.ready(page);
    x.ok((await page.evaluate(() => location.hash)).startsWith('#/co-quan/'), 'Mở nhanh không tới trang cơ quan');
    await x.go(page, '#/ban-do-macao');
    for (const name of list) x.ok(await onMap(page, name.trim()), `Bản đồ Macao thiếu ${name}`);
  }],
  ['bộ lọc loại, khu vực, từ khóa nằm trên địa chỉ của đúng bản đồ; tải lại vẫn giữ', async (x) => {
    fill(x);
    const page = await x.open('#/ban-do-macao');
    const all = await count(page);
    x.ok(all > 100, `Bản đồ Macao chỉ có ${all} nơi`);
    let sum = 0;
    for (const k of ['tham-quan', 'co-quan', 'y-te', 'di-lai', 'quan-an', 'cua-hang', 'dich-vu', 'cong-dong']) { await main(page, `[data-kind=${k}]`).click(); sum += await count(page); }
    x.same(sum, all, 'Tổng các loại');
    await main(page, '[data-kind=y-te]').click(); await main(page, '[data-area]').selectOption('taipa');
    const some = await count(page);
    x.ok(some > 0 && some < all, 'Lọc không đổi gì');
    x.ok(/^#\/ban-do-macao\?/.test(await page.evaluate(() => location.hash)), 'Bộ lọc nhảy sang bản đồ khác');
    await page.reload(); await x.ready(page);
    x.same(await count(page), some, 'Sau khi tải lại');
    await search(page, 'khongconoinaonhuthe');
    x.ok((await mainText(page)).includes(x.t('vm.noMatch')), 'Không báo trống');
    await main(page, '[data-clear]').click();
    x.same(await count(page), all, 'Xem tất cả');
  }],
  ['chưa có cửa hàng và đề xuất nào: hai bản đồ vẫn dùng được, mục trống nói rõ', async (x) => {
    x.s.db.stores.length = 0; x.s.db.places.length = 0;
    const page = await x.open('#/ban-do?loai=cua-hang');
    x.ok(!await page.locator('#main [data-waiting] a').count(), 'Báo chờ xác định khi không có gì');
    await main(page, '[data-kind=cong-dong]').click();
    x.ok((await mainText(page)).includes(x.t('vm.none')), 'Mục trống không có lời');
    await x.go(page, '#/ban-do-macao'); x.ok(await count(page) > 100, 'Bản đồ Macao trống theo');
  }],
  ['cửa hàng hỏng mạng: vẫn có cơ quan, báo chưa tải đủ', async (x) => {
    x.allow(/500|ApiError/); x.s.fail(/rest\/v1\/stores/, 500, 9);
    const page = await x.open('#/ban-do-macao');
    x.ok(await count(page) > 100 && (await mainText(page)).includes(x.t('vm.storesBad').trim()), 'Mất cả bản đồ hoặc không báo');
  }],
  ['nơi vừa bị ẩn hoặc xóa: trang đang mở tự bỏ ở cả hai bản đồ, liên kết cũ báo không còn', async (x) => {
    fill(x);
    const pages = [await x.open(`#/ban-do?chon=${S.viet}`), await x.open(`#/ban-do-macao?chon=${S.viet}`)];
    for (const page of pages) x.ok((await main(page, '[data-chosen]').innerText()).includes('Quán đã xác minh Việt'), 'Chưa chọn được quán');
    x.s.db.stores.find((s) => s.id === S.viet).is_hidden = true;
    x.s.db.places.splice(x.s.db.places.findIndex((p) => p.id === P.ktra), 1);
    for (const page of pages) {
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await main(page, '[data-chosen]').waitFor({ state: 'hidden' });
      x.ok((await mainText(page)).includes(x.t('vm.goneText')), 'Không báo nơi đang xem đã mất');
      for (const name of ['Quán đã xác minh Việt', 'Chợ đã kiểm tra']) x.ok(!await onMap(page, name), `Còn ${name}`);
    }
    for (const key of [S.viet, S.chua, P.ktra, P.cho, P.giau]) { await x.go(pages[0], `#/ban-do/${key}`); x.ok((await mainText(pages[0])).includes(x.t('place.none')), `Liên kết trực tiếp vẫn mở ${key}`); }
  }],
  ['đi lại giữa hai bản đồ và trang chi tiết: quay về đúng bản đồ', async (x) => {
    fill(x);
    const page = await x.open('#/danh-muc');
    await main(page, 'a[href="#/ban-do-macao"]').click(); await x.ready(page);
    x.ok(await onMap(page, 'Quán đã xác minh thường'), 'Không tìm thấy quán');
    await page.locator('#main [data-card] a', { hasText: x.t('vm.details') }).click(); await x.ready(page);
    x.same(await page.evaluate(() => location.hash), `#/ban-do/${S.an}?tu=macao`, 'Địa chỉ chi tiết');
    x.ok((await mainText(page)).includes(x.t('mm.title')) || (await page.locator('body').innerText()).includes(x.t('mm.title')), 'Tiêu đề không theo Bản đồ Macao');
    await page.goBack(); await x.ready(page);
    x.ok((await page.evaluate(() => location.hash)).startsWith('#/ban-do-macao'), 'Quay lại nhầm bản đồ');
    await page.locator('#main .all-link[href="#/ban-do"]').click(); await x.ready(page);
    await main(page, '[data-waiting] a').waitFor();
    x.ok((await main(page, '[data-waiting]').innerText()).includes(x.t('vm.waiting', { n: x.s.db.stores.filter((s) => s.is_verified && !s.is_hidden && !['Nhà hàng Việt Nam', 'Dịch vụ tại nhà'].includes(s.store_type)).length })), 'Không nói đúng số cửa hàng đang chờ xác định');
    await page.locator('#main [data-waiting] a').click(); await x.ready(page);
    x.same(await page.evaluate(() => location.hash), '#/ban-do-macao', 'Liên kết sang Bản đồ Macao');
  }],
  ...['vi', 'zh-CN', 'en'].map((lang) => [`giao diện hai bản đồ và form tin trọ, ${lang}: không tràn ngang, nút đủ 44px`, async (x) => {
    fill(x);
    for (const width of [320, 390, 1280]) for (const path of ['#/ban-do', '#/ban-do-macao', '#/dang-tin?category=tim-tro']) {
      const page = await x.open(path, { user: WHO.minh, lang, width });
      if (path.includes('dang-tin')) await page.locator('form[data-post] [name=category]').selectOption('tim-tro');
      const bad = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('.vm-kinds button, .vm-quick a, .vm-waiting, .vm-tools button, .place-mode button')].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 43.5).map((e) => e.textContent.trim()) }));
      x.same(bad, { over: 0, small: [] }, `${path} ${width}`);
    }
  }]),
  ['tin trọ gần đúng: điểm thật không có trong yêu cầu nào, trong nháp, trong API hay trang tin', async (x) => {
    const page = await x.open('#/dang-tin', { user: WHO.minh });
    const form = await newPost(x, page, 'tim-tro', ROOM);
    await mode(page, 'near');
    await form.locator('[name=place]').fill('22.20561, 113.54789'); await form.locator('[name=place]').blur();
    await place(page).getByText(x.t('room.nearSet')).waitFor();
    await page.waitForTimeout(400);
    x.ok(!EXACT.test(await page.evaluate(() => JSON.stringify(localStorage))), 'Nháp giữ điểm thật');
    const { id: key, data } = await send(x, page);
    x.same(data.category_data.place, { lat: 22.206, lng: 113.547, near: true }, 'Vị trí máy chủ nhận');
    x.ok(!EXACT.test(sentText(x)), 'Có yêu cầu chứa điểm thật');
    const guest = await x.open(`#/tin/${key}`);
    const html = await guest.content();
    x.ok(!EXACT.test(html) && html.includes(x.t('listing.near')), 'Trang tin lộ điểm thật hoặc không ghi gần đúng');
    x.ok(/map_action=map/.test(await guest.locator('.fact-place a').getAttribute('href')), 'Liên kết vẫn đặt ghim');
  }],
  ['tin trọ mặc định chỉ khu vực: dán ghim cũng không gửi; đổi mức thì bỏ ghim cũ', async (x) => {
    const page = await x.open('#/dang-tin', { user: WHO.minh });
    const form = await newPost(x, page, 'tim-tro', ROOM);
    x.same(await place(page).locator('[data-mode=area]').getAttribute('aria-pressed'), 'true', 'Mặc định');
    x.ok(!await place(page).locator('[data-here]').isVisible(), 'Vẫn hiện nút lấy vị trí');
    await form.locator('[name=place]').fill('gần chợ https://www.google.com/maps/place/So+12+Rua+X/@22.20561,113.54789,17z'); await form.locator('[name=place]').blur();
    x.same(await form.locator('[name=place]').inputValue(), 'gần chợ', 'Chữ còn lại');
    await mode(page, 'exact');
    await form.locator('[name=place]').fill('22.20561, 113.54789'); await form.locator('[name=place]').blur();
    await place(page).getByText(x.t('form.placePinned')).waitFor();
    await mode(page, 'area');
    const { data } = await send(x, page);
    x.same(data.category_data.place ?? null, null, 'Vị trí máy chủ nhận');
    x.same(data.area, 'peninsula', 'Khu vực đoán từ ghim');
  }],
  ['liên kết rút gọn ở mức gần đúng bị từ chối; mức chính xác thì nhận', async (x) => {
    const page = await x.open('#/dang-tin', { user: WHO.minh });
    const form = await newPost(x, page, 'tim-tro', ROOM);
    const link = 'https://maps.app.goo.gl/AbCdEf123';
    await mode(page, 'near');
    await form.locator('[name=place]').fill(link); await place(page).getByText(x.t('room.whereNoLink')).waitFor();
    await mode(page, 'exact');
    await form.locator('[name=place]').fill(link); await place(page).getByText(x.t('form.placeLinked')).waitFor();
    x.same((await send(x, page)).data.category_data.place, { url: link }, 'Vị trí máy chủ nhận');
  }],
  ['ghim cho đồ bán rồi đổi sang Tìm trọ: ghim không tự theo', async (x) => {
    const page = await x.open('#/dang-tin', { user: WHO.minh });
    const form = await newPost(x, page, 'thanh-ly');
    x.ok(!await place(page).locator('[data-place-mode]').isVisible(), 'Đồ bán không cần chọn mức');
    await form.locator('[name=place]').fill('22.20561, 113.54789'); await form.locator('[name=place]').blur();
    await form.locator('[name=category]').selectOption('tim-tro');
    for (const [k, v] of Object.entries(ROOM)) await (k === 'roomType' || k === 'utilities' ? form.locator(`[name=${k}]`).selectOption(v) : form.locator(`[name=${k}]`).fill(v));
    x.same((await send(x, page)).data.category_data.place ?? null, null, 'Vị trí máy chủ nhận');
  }],
  ['tin trọ cũ đã ghim: sửa giá thì ghim cũ còn nguyên; đổi sang gần đúng thì API mất điểm cũ', async (x) => {
    const at = { name: 'Cũ', lat: 22.20561, lng: 113.54789 };
    row(x, TIN.nha).owner_id = WHO.minh; row(x, TIN.nha).category_data = { roomType: 'Phòng riêng', place: at };
    const page = await x.open(`#/tin/${TIN.nha}`, { user: WHO.minh });
    let form = await openEdit(page, TIN.nha);
    x.same(await place(page).locator('[data-mode=exact]').getAttribute('aria-pressed'), 'true', 'Tin cũ giữ mức cũ');
    await form.locator('[name=price]').fill('2.500');
    x.same((await send(x, page)).data.category_data.place, at, 'Ghim cũ');
    form = await openEdit(page, TIN.nha);
    await mode(page, 'near');
    await send(x, page);
    x.ok(!EXACT.test(JSON.stringify(row(x, TIN.nha))), 'Database còn điểm cũ');
  }],
];
