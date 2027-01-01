// Bản đồ Macao (một bản đồ, bảy nhóm bật/tắt) và vị trí của tin trọ.
import { TIN, WHO, id } from '../may-chu-gia.mjs';
import { main, mainText, newPost, send, openEdit, day, row } from '../thao-tac.mjs';
import { fontsReady } from '../do-trang.mjs';

const S = { viet: id(601), an: id(602), chua: id(603), nha: id(604), giau: id(605) };
const PHOTO = 'assets/photos/macao/dd-mgm-nho.webp';
const P = { duyet: id(611), ktra: id(612), cho: id(613), tuchoi: id(614), giau: id(615) };
function fill(x) {
  const db = x.s.db;
  const pin = { latitude: 22.1935, longitude: 113.5432, area: 'peninsula' };
  const base = { ...db.stores[0], cover_url: PHOTO }; // bản đồ chỉ hiện chỗ có ảnh
  const shop = (key, name, store_type, more = {}) => db.stores.push({ ...base, id: S[key], owner_id: WHO.lan, name, store_type, ...pin, is_verified: true, is_hidden: false, ...more });
  shop('viet', 'Quán đã xác minh Việt', 'Nhà hàng Việt Nam'); shop('an', 'Quán đã xác minh thường', 'Quán ăn');
  shop('chua', 'Quán chưa xác minh', 'Nhà hàng Việt Nam', { is_verified: false }); shop('nha', 'Thợ tới tận nhà', 'Dịch vụ tại nhà'); shop('giau', 'Quán bị ẩn', 'Nhà hàng Việt Nam', { is_hidden: true });
  const place = (key, name, more = {}) => db.places.push({ id: P[key], user_id: WHO.lan, name, kind: 'cho-viet', about: '', area: 'taipa', address: 'Rua 1', latitude: 22.1545, longitude: 113.5569, photo: PHOTO, checked_at: null, status: 'approved', reply: '', created_at: new Date().toISOString(), is_hidden: false, ...more });
  place('duyet', 'Chợ đã duyệt'); place('ktra', 'Chợ đã kiểm tra', { checked_at: new Date().toISOString(), latitude: 22.16 }); place('cho', 'Chợ chờ duyệt', { status: 'pending' }); place('tuchoi', 'Chợ bị từ chối', { status: 'rejected' }); place('giau', 'Chợ tạm ẩn', { is_hidden: true });
}
const search = async (page, q) => { await main(page, '[data-vm-search] input').fill(q); await page.waitForFunction((want) => (new URLSearchParams(location.hash.split('?')[1]).get('q') ?? '') === want, q.trim()); }; // ô tìm đợi 200 ms rồi mới lọc; địa chỉ và danh sách đổi trong cùng một lượt
const names = (page) => page.locator('#main [data-card] .vm-name').allInnerTexts();
const count = async (page) => Number((await main(page, '[data-count]').innerText()).match(/\d+/)[0]);
const onMap = async (page, name) => { await search(page, name); return (await names(page)).includes(name); };
const group = (page, id) => page.locator(`#main [data-group=${id}]`);
const only = async (page, ...ids) => { for (const g of ['viet', 'du-lich', 'an-uong', 'mua-sam', 'luu-tru', 'giai-tri', 'di-chuyen', 'co-quan', 'cua-hang', 'dich-vu', 'nha-tro', 'viec-lam']) if ((await group(page, g).getAttribute('aria-checked') === 'true') !== ids.includes(g)) await group(page, g).click(); };
const lit = (page) => page.locator('#main [data-group][aria-checked=true]').evaluateAll((all) => all.map((x) => x.dataset.group).join());
const ALL = '#/ban-do?lop=viet,du-lich,an-uong,mua-sam,luu-tru,giai-tri,di-chuyen,co-quan,cua-hang,dich-vu,nha-tro,viec-lam';
const hash = (page) => page.evaluate(() => decodeURIComponent(location.hash));
const place = (page) => page.locator('form[data-post] [data-field=place]');
const mode = (page, m) => place(page).locator(`[data-mode=${m}]`).click();
const ROOM = { roomType: 'Phòng riêng', deposit: '1 tháng', utilities: 'Đã gồm trong giá', moveIn: day(3) };
const EXACT = /22\.2056|113\.5478/;
const sentText = (x) => JSON.stringify(x.s.calls(/./).map((c) => [c.path, c.query, c.url, c.body]));

export default [
  ['ai được lên bản đồ và ở nhóm nào: xác minh, duyệt, chờ, từ chối, ẩn, dịch vụ tại nhà', async (x) => {
    fill(x);
    const want = { 'Quán đã xác minh Việt': 'viet,cua-hang', 'Quán đã xác minh thường': 'viet,cua-hang', 'Quán chưa xác minh': '', 'Thợ tới tận nhà': '', 'Quán bị ẩn': '', 'Chợ đã duyệt': 'viet', // có ảnh thì hiện dù chưa kiểm tra
       'Chợ đã kiểm tra': 'viet,cua-hang', 'Chợ chờ duyệt': '', 'Chợ bị từ chối': '', 'Chợ tạm ẩn': '' };
    for (const user of [null, WHO.lan]) { // chủ quán thấy được quán đang ẩn của mình qua API, bản đồ vẫn không hiện
      const page = await x.open(ALL, { user });
      for (const [name, on] of Object.entries(want)) x.same(await onMap(page, name), Boolean(on), `${user ? 'chủ quán' : 'khách'}, bật hết: ${name}`);
      if (user) continue;
      await search(page, 'đã xác minh'); await only(page, 'viet'); x.same((await names(page)).sort().join(), 'Quán đã xác minh Việt,Quán đã xác minh thường', 'Chỉ Cộng đồng Việt');
      await only(page, 'cua-hang'); x.same((await names(page)).sort().join(), 'Quán đã xác minh Việt,Quán đã xác minh thường', 'Chỉ Cửa hàng');
      await only(page, 'viet', 'cua-hang'); x.same((await names(page)).length, 2, 'Quán thuộc hai nhóm chỉ hiện một lần');
      await search(page, 'Chợ đã'); await only(page, 'cua-hang'); x.same((await names(page)).filter((n) => n.startsWith('Chợ đã')).join(), 'Chợ đã kiểm tra', 'Nơi chưa kiểm tra không vào nhóm Cửa hàng');
    }
  }],
  ['tin có tọa độ không thành ghim; nhà trọ và việc làm chỉ là số tin theo khu vực', async (x) => {
    x.s.db.listings.splice(0); x.s.db.listing_images.splice(0);
    const at = { lat: 22.20561, lng: 113.54789, name: 'Nhà ghim', exact: true };
    const add = (n, category_id, area, more = {}) => x.s.addListing({ id: id(n), owner_id: WHO.lan, category_id, area, title: `Tin số ${n}`, category_data: { place: at }, ...more });
    add(621, 'tim-tro', 'taipa'); add(622, 'tim-tro', 'taipa'); add(623, 'tim-tro', null); add(624, 'tim-tro', 'cotai', { is_hidden: true }); add(625, 'tim-tro', 'cotai', { status: 'sold' }); add(626, 'viec-lam', 'peninsula'); add(627, 'thanh-ly', 'taipa');
    // Tắt phần tải sẵn các tab thanh dưới lúc máy rảnh (readyTabs trong js/main.js): nó mở sẵn trang Chợ và hỏi tin nổi bật kèm địa điểm.
    const page = await x.open(ALL, { before: () => { Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true }); } });
    await page.locator('#main .leaflet-pane').first().waitFor({ state: 'attached' });
    x.same(await page.locator('#main [data-ad]').evaluateAll((all) => all.map((e) => `${e.dataset.ad} ${e.textContent.trim()}`).sort().join()), 'nha-tro:taipa 2,viec-lam:peninsula 1', 'Số trên bản đồ');
    for (const q of ['Tin số', 'Nhà ghim']) x.ok(!await onMap(page, q) && !(await names(page)).length, q);
    const asked = x.s.calls(/rest\/v1\/listings/);
    x.ok(asked.length && !/place|category_data|title|\*/.test(JSON.stringify(asked.map((c) => decodeURIComponent(c.query ?? c.url ?? c.path)))), 'Bản đồ hỏi máy chủ địa điểm của tin');
    x.ok(!EXACT.test(await page.content()), 'Trang bản đồ có điểm chính xác');
    await main(page, '[data-x]').click();
    x.ok((await main(page, '[data-ads]').innerText()).includes(x.t('vm.adsNoArea', { n: 1 })), 'Không nói có tin chưa ghi khu vực');
    await main(page, '[data-whole]').click();
    await page.locator('#main [data-ad="nha-tro:taipa"]').click();
    x.ok((await main(page, '[data-chosen]').innerText()).includes(x.t('vm.adNote')), 'Thẻ không nói là số của cả khu vực');
    await page.locator('#main [data-chosen] a').click(); await x.ready(page);
    x.same(await hash(page), '#/danh-muc/tim-tro?khu=taipa', 'Mở danh sách');
    await page.locator('#main [data-results]').getByText('Tin số 621').first().waitFor();
    const text = await mainText(page);
    x.ok(text.includes('Tin số 621') && text.includes('Tin số 622') && !text.includes('Tin số 623'), `Danh sách không đúng khu vực: ${text.slice(0, 500)}`);
    x.same(await page.evaluate(() => localStorage.getItem('ctm17:area')), null, 'Đổi luôn khu vực của cả ứng dụng');
    await page.goBack(); await page.locator('#main [data-ad]').first().waitFor();
    await only(page, 'viet'); x.same(await page.locator('#main [data-ad]').count(), 0, 'Tắt nhóm mà số tin còn');
  }],
  ['đếm tin hỏng mạng: báo rõ, bấm thử lại thì có; không báo 0 tin', async (x) => {
    x.allow(/500|ApiError/); x.s.db.listings.splice(0); x.s.db.listing_images.splice(0); x.s.addListing({ id: id(621), owner_id: WHO.lan, category_id: 'tim-tro', area: 'taipa', title: 'Phòng' });
    x.s.fail(/rest\/v1\/listings/, 500, 9);
    const page = await x.open('#/ban-do?kieu=tat');
    x.ok((await main(page, '[data-ads]').innerText()).includes(x.t('vm.adsBad', { name: x.t('vm.group.nha-tro') })), 'Không báo');
    for (const f of [x.s.fail(/khong-co-gi/, 500, 0)]) f.left = 0;
    for (let i = 0; i < 9 && await page.locator('#main [data-ads-again]').count(); i += 1) { await page.locator('#main [data-ads-again]').click(); await page.waitForTimeout(250); }
    await main(page, '[data-ads] a').waitFor();
    x.ok((await main(page, '[data-ads]').innerText()).includes(x.t('vm.adCount', { n: 1 })), 'Thử lại không ra số');
  }],
  ['bật, tắt từng nhóm, bật hết, tắt hết; tải lại và lần sau vẫn nhớ; liên kết có nhóm thì theo liên kết', async (x) => {
    fill(x);
    const page = await x.open('#/ban-do?kieu=tat');
    x.same(await lit(page), 'viet,du-lich,an-uong,mua-sam,luu-tru,giai-tri,co-quan,cua-hang,nha-tro', 'Mặc định');
    const start = await count(page);
    for (const g of ['an-uong', 'mua-sam', 'luu-tru', 'giai-tri']) await group(page, g).click();
    const few = await count(page);
    x.ok(few < start, 'Tắt bốn nhóm mà không bớt nơi nào');
    await group(page, 'di-chuyen').click();
    x.ok(await count(page) > few, 'Bật Tàu, xe mà không thêm nơi nào');
    await group(page, 'di-chuyen').click();
    await group(page, 'co-quan').click();
    x.same(await lit(page), 'viet,du-lich,cua-hang,nha-tro', 'Sau khi đổi');
    const mid = await count(page);
    await page.reload(); await x.ready(page);
    x.same([await lit(page), await count(page)].join(), `viet,du-lich,cua-hang,nha-tro,${mid}`, 'Tải lại');
    await x.go(page, '#/'); await x.go(page, '#/ban-do?kieu=tat');
    x.same(await lit(page), 'viet,du-lich,cua-hang,nha-tro', 'Lần mở sau');
    await main(page, '[data-panel]').click();
    await main(page, '[data-none]').click();
    x.same([await lit(page), await page.locator('#main [data-pin], #main .vm-many, #main [data-ad]').count()].join(), ',0', 'Tắt hết');
    x.ok((await mainText(page)).includes(x.t('vm.allOff')) && (await main(page, '[data-on]').innerText()) === x.t('vm.onCount', { n: 0, all: 13 }), 'Không nói là đang tắt hết');
    await page.reload(); await x.ready(page); x.same(await lit(page), '', 'Tắt hết rồi tải lại');
    await main(page, '[data-panel]').click(); await page.locator('#main .vm-all [data-all]').click();
    x.same((await lit(page)).split(',').length, 13, 'Bật hết'); x.ok(await count(page) > 100, 'Bật hết mà thiếu nơi'); // chỉ tính chỗ đã xác minh và có ảnh, không phải cả danh mục
    await x.go(page, '#/ban-do?lop=du-lich'); x.same(await lit(page), 'du-lich', 'Theo liên kết');
    await x.go(page, '#/ban-do?kieu=tat'); x.same((await lit(page)).split(',').length, 13, 'Xem liên kết của người khác không đổi lựa chọn đã nhớ');
    await x.go(page, '#/ban-do?lop=la,%3Cb%3E'); x.same((await lit(page)).split(',').length, 13, 'Nhóm lạ trên địa chỉ');
    await page.evaluate(() => localStorage.setItem('ctm17:map-groups-2', '{"a":1}')); await x.go(page, '#/'); await x.go(page, '#/ban-do?kieu=tat'); x.same(await lit(page), 'viet,du-lich,an-uong,mua-sam,luu-tru,giai-tri,co-quan,cua-hang,nha-tro', 'Lựa chọn lưu bị hỏng');
  }],
  ['tìm kiếm: trong nhóm đang bật; có ở nhóm đang tắt thì nói ra; khu vực kết hợp được', async (x) => {
    const page = await x.open('#/ban-do?lop=viet');
    await search(page, 'senado');
    x.same((await names(page)).length, 0, 'Hiện nơi của nhóm đang tắt');
    x.ok((await mainText(page)).includes(x.t('vm.noMatch')) && /\d/.test(await main(page, '[data-list]').innerText()), 'Không nói có kết quả ở nhóm đang tắt');
    await page.locator('#main [data-list] [data-all]').click();
    x.ok((await names(page)).length > 0, 'Bật hết mà vẫn không thấy');
    await search(page, 'khongconoinaonhuthe');
    x.ok((await mainText(page)).includes(x.t('vm.noMatchText')), 'Không báo trống');
    await main(page, '[data-clear]').click();
    const all = await count(page);
    await main(page, '[data-area]').selectOption('taipa');
    x.ok(await count(page) > 0 && await count(page) < all, 'Lọc khu vực');
    x.ok(/khu=taipa/.test(await hash(page)), 'Khu vực không nằm trên địa chỉ');
    await search(page, 'benh vien'); x.ok((await names(page)).every((n) => /viện|hospital/i.test(n)) && (await names(page)).length, 'Tìm không dấu');
  }],
  ['11 điểm hỗ trợ: luôn có hàng mở nhanh, kể cả khi tắt hết nhóm; nằm ở Cộng đồng Việt và Cơ quan & y tế', async (x) => {
    x.s.db.stores.length = 0; x.s.db.places.length = 0;
    const page = await x.open('#/ban-do?lop=khong');
    const quick = page.getByRole('navigation', { name: x.t('vm.quick') }).getByRole('link');
    x.same(await quick.count(), 11, 'Số lối mở nhanh');
    const list = (await quick.allInnerTexts()).map((s) => s.trim());
    await only(page, 'viet'); x.same(await count(page), 16, 'Chỉ Cộng đồng Việt, chưa có cửa hàng nào: 11 cơ quan và 5 nơi mẫu của bản Preview; quán trong danh mục chưa có ảnh nên chưa hiện');
    await only(page, 'co-quan'); for (const name of list) x.ok(await onMap(page, name), `Cơ quan & y tế thiếu ${name}`);
    await quick.first().click(); await x.ready(page);
    x.ok((await hash(page)).startsWith('#/co-quan/'), 'Mở nhanh không tới trang cơ quan');
  }],
  ['chưa có dữ liệu: nhóm Cửa hàng trống nói rõ, nhà trọ ghi 0 tin, phần còn lại vẫn dùng được', async (x) => {
    x.s.db.stores.length = 0; x.s.db.places.length = 0; x.s.db.listings.splice(0); x.s.db.listing_images.splice(0);
    const page = await x.open('#/ban-do?lop=cua-hang');
    await search(page, 'phở'); x.same(await count(page), 0, 'Cửa hàng chưa có thật'); await search(page, '');
    x.ok((await names(page)).every((n) => /mẫu/.test(n)), 'Mục trống không có lời');
    await only(page, 'nha-tro'); await main(page, '[data-ads] a').waitFor();
    x.ok((await main(page, '[data-ads]').innerText()).includes(x.t('vm.adCount', { n: 0 })) && !(await mainText(page)).includes(x.t('vm.noneText')), 'Nhà trọ trống');
    await only(page, 'du-lich'); x.ok(await count(page) > 40, 'Du lịch trống theo');
  }],
  ['cửa hàng hỏng mạng: vẫn có cơ quan, báo chưa tải đủ', async (x) => {
    x.allow(/500|ApiError/); x.s.fail(/rest\/v1\/stores/, 500, 9);
    const page = await x.open(ALL);
    x.ok(await count(page) > 100 && (await mainText(page)).includes(x.t('vm.storesBad').trim()), 'Mất cả bản đồ hoặc không báo');
  }],
  ['nơi vừa bị ẩn hoặc xóa: trang đang mở tự bỏ, liên kết cũ báo không còn', async (x) => {
    fill(x);
    const page = await x.open(`#/ban-do?chon=${S.viet}`);
    x.ok((await main(page, '[data-chosen]').innerText()).includes('Quán đã xác minh Việt'), 'Chưa chọn được quán');
    x.s.db.stores.find((s) => s.id === S.viet).is_hidden = true;
    x.s.db.places.splice(x.s.db.places.findIndex((p) => p.id === P.ktra), 1);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await main(page, '[data-chosen]').waitFor({ state: 'hidden' });
    x.ok((await mainText(page)).includes(x.t('vm.goneText')), 'Không báo nơi đang xem đã mất');
    for (const name of ['Quán đã xác minh Việt', 'Chợ đã kiểm tra']) x.ok(!await onMap(page, name), `Còn ${name}`);
    for (const key of [S.viet, S.chua, P.ktra, P.cho, P.giau]) { await x.go(page, `#/ban-do/${key}`); x.ok((await mainText(page)).includes(x.t('place.none')), `Liên kết trực tiếp vẫn mở ${key}`); }
  }],
  ['bấm ghim ra thẻ, xem chi tiết rồi quay lại đúng chỗ; địa chỉ cũ vẫn mở được', async (x) => {
    fill(x);
    const page = await x.open('#/danh-muc');
    x.same(await page.locator('#main a[href^="#/ban-do"]').count(), 1, 'Phải còn đúng một lối vào bản đồ');
    await main(page, 'a[href="#/ban-do"]').click(); await x.ready(page); await x.go(page, '#/ban-do?kieu=tat');
    await only(page, 'cua-hang'); await search(page, 'xác minh thường');
    await page.locator(`#main [data-pin="${S.an}"]`).click();
    const card = main(page, '[data-chosen]');
    x.ok((await card.innerText()).includes('Quán đã xác minh thường') && (await card.innerText()).includes(x.t('vm.status.owner')), 'Thẻ thông tin');
    await card.getByRole('link', { name: x.t('vm.seeDetails') }).click(); await x.ready(page);
    x.same(await hash(page), `#/ban-do/${S.an}`, 'Địa chỉ chi tiết');
    await x.until(async () => (await mainText(page)).includes(x.t('vm.group.cua-hang')), 'Chi tiết không ghi nhóm');
    await page.goBack(); await page.locator('#main .vm-pin.is-on').waitFor();
    x.same([await lit(page), (await names(page)).join(), await main(page, '[data-chosen]').isVisible()].join(), 'cua-hang,Quán đã xác minh thường,true', 'Quay lại');
    await x.go(page, '#/ban-do-macao?khu=taipa'); x.ok((await hash(page)).startsWith('#/ban-do?') && /khu=taipa/.test(await hash(page)), 'Địa chỉ /ban-do-macao');
    await x.go(page, '#/ban-do?loai=tham-quan'); x.same([await lit(page), await hash(page)].join(), 'du-lich,#/ban-do?lop=du-lich', 'Địa chỉ ?loai=');
    await x.go(page, `#/ban-do?lop=du-lich&chon=${S.an}`); x.ok(await main(page, '[data-chosen]').isVisible(), 'Liên kết tới nơi ở nhóm đang tắt không mở được thẻ');
  }],
  ...['vi', 'zh-CN', 'en'].map((lang) => [`giao diện bản đồ và form tin trọ, ${lang}: không tràn ngang, nút đủ 44px, bản đồ không bị che`, async (x) => {
    fill(x);
    for (const width of [320, 360, 390, 768, 1280]) for (const path of ['#/ban-do?kieu=tat', '#/dang-tin?category=tim-tro']) {
      const page = await x.open(path, { user: WHO.minh, lang, width });
      const isMap = path.startsWith('#/ban-do');
      if (!isMap) { await page.locator('form[data-post] [name=category]').selectOption('tim-tro'); await mode(page, 'exact'); }
      const look = async () => (await page.evaluate(fontsReady), page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('.vm-layers button, .vm-quick a, .vm-tools button, .place-mode button')].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 43.5).map((e) => e.textContent.trim()),
        cut: [...document.querySelectorAll('.vm-layers.is-open .vm-group b')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth).map((e) => e.textContent) })));
      x.same(await look(), { over: 0, small: [], cut: [] }, `${path} ${width}`);
      // Đóng ngay từng cửa sổ: để cả 30 cửa sổ mở tới cuối bài thì máy 8 GB hết bộ nhớ và Chromium tự đóng, kéo theo các bài sau.
      if (!isMap) { await page.context().close(); continue; }
      const box = async (s) => page.locator(`#main ${s}`).boundingBox();
      x.same(await main(page, '[data-panel]').getAttribute('aria-expanded'), 'false', `Bảng nhóm lúc mở, ${width}`);
      x.ok((await box('.vm-layers')).height <= 70, `Hàng nhóm cao quá ở ${width}`);
      await main(page, '[data-panel]').click();
      x.same(await look(), { over: 0, small: [], cut: [] }, `đổi bảng nhóm ${width}`);
      const [map, panel, sheet] = [await box('.vm-mapbox'), await box('.vm-layers'), await box('.vm-sheet')];
      x.ok(panel.y + panel.height <= sheet.y + 1 && panel.x >= 0 && panel.x + panel.width <= width, `Bảng nhóm tràn khỏi bản đồ ở ${width}`);
      x.ok(Math.abs(map.width - width) < 20 && map.height >= 400 && sheet.y < 800 - 64, `Bản đồ không phủ kín hoặc che mất danh sách ở ${width}`);
      await main(page, '[data-panel]').click();
      const clash = await page.evaluate(() => { const all = [...document.querySelectorAll('#main .vm-zone > span, #main .vm-ad span')].map((e) => [e.textContent, e.getBoundingClientRect()]); return all.flatMap(([a, p], i) => all.slice(i + 1).filter(([, q]) => p.left < q.right - 1 && p.right > q.left + 1 && p.top < q.bottom - 3 && p.bottom > q.top + 3).map(([b]) => `${a}/${b}`)); });
      x.same(clash, [], `Tên khu đè nhau ở ${width}`);
      await page.context().close();
    }
  }]),
  ['khu theo cách gọi của người Việt: bấm vào thì lọc và hiện tên thật; tìm được bằng cả hai tên; tiếng khác thấy tên thật', async (x) => {
    const page = await x.open('#/ban-do?lop=du-lich,co-quan');
    const zone = (id) => page.locator(`#main [data-zone="${id}"] > span`);
    await zone('huu-han').waitFor();
    x.ok((await zone('huu-han').innerText()).startsWith('Chợ Già Hòn') && !await page.locator('#main [data-pin="cong-bien-gioi"]').count(), 'Tên khu, chưa hiện ghim');
    const n = Number((await zone('huu-han').innerText()).match(/\d+/)[0]); const all = await count(page);
    await zone('huu-han').click();
    const card = main(page, '[data-zone-card]');
    x.ok(/祐漢 · Iao Hon/.test(await card.innerText()), 'Không ghi tên thật');
    x.same([await count(page), /vung=huu-han/.test(await hash(page)), await page.locator('#main [data-zone]').count()], [n, true, 0], 'Chỉ còn nơi trong khu');
    x.ok(await page.locator('#main .vm-pin, #main .vm-many').count() > 0, 'Chọn khu mà không hiện ghim');
    await page.reload(); await x.ready(page); x.same(await count(page), n, 'Tải lại');
    await search(page, 'khongconoinao'); x.same([await count(page), await card.isVisible()], [0, true], 'Tìm không thấy vẫn giữ khu'); await search(page, '');
    await card.locator('[data-unzone]').click(); x.same([await count(page), await card.isVisible()], [all, false], 'Bỏ chọn khu');
    await search(page, 'cho gia hon'); const viet = await names(page); await search(page, 'iao hon');
    x.ok(viet.length >= n && viet.every((v) => v), 'Tìm theo cách gọi'); x.ok((await names(page)).length >= n, 'Tìm theo tên thật');
    await x.go(page, '#/ban-do?vung=la'); x.same(await card.isVisible(), false, 'Khu lạ trên địa chỉ');
    await main(page, '[data-whole]').click(); await zone('area:taipa').click(); await zone('pho-co').waitFor();
    for (const [lang, name] of [['zh-CN', '祐汉'], ['en', 'Iao Hon']]) { const p = await x.open('#/ban-do', { lang }); await p.locator('#main [data-zone="huu-han"] > span').waitFor(); x.ok((await p.locator('#main [data-zone="huu-han"] > span').innerText()).startsWith(name), lang); }
  }],
  ['đổi cỡ màn hình rồi rời bản đồ ngay: nền pastel đã gỡ thì không vẽ tiếp', async (x) => {
    const page = await x.open('#/');
    const drawn = await page.evaluate(async () => {
      const { createMap } = await import('/js/ui/map-view.js');
      const box = document.body.appendChild(Object.assign(document.createElement('div'), { style: 'width:300px;height:300px' }));
      let map;
      await new Promise((done) => { createMap(box, { onPick() {}, onTiles: done, onZone() {} }).then((m) => { map = m; }); });
      const pastel = Boolean(box.querySelector('.maplibregl-canvas, canvas'));
      box.style.width = '260px';
      window.dispatchEvent(new Event('resize')); // Leaflet đợi một khung hình rồi mới báo, thư viện nền lại hẹn thêm một khung
      await new Promise((done) => { requestAnimationFrame(done); });
      const gone = document.createElement('div'); // không nằm trong trang: chỉ gỡ bản đồ đang mở
      await createMap(gone, { onPick() {}, onTiles() {} });
      await new Promise((done) => { setTimeout(done, 300); });
      box.remove();
      return pastel;
    });
    x.ok(drawn, 'Nền pastel phải hiện thì bài này mới có nghĩa');
  }],
  ['nền pastel hỏng thì tự về ảnh nền OpenStreetMap, khu và ghim vẫn dùng được', async (x) => {
    x.allow(/openfreemap/, /AJAXError|Failed to fetch/);
    const page = await x.open('#/danh-muc');
    await page.context().route(/tiles\.openfreemap\.org/, (route) => route.abort('failed'));
    await x.go(page, '#/ban-do');
    await page.locator('#main .leaflet-tile-loaded').first().waitFor();
    x.same([await main(page, '[data-bad]').isVisible(), await main(page, '.leaflet-control-attribution').innerText()], [false, '© OpenStreetMap'], 'Nền dự phòng');
    await page.locator('#main [data-zone="huu-han"] > span').click(); await main(page, '[data-zone-card]').waitFor();
  }],
  ['tin trọ gần đúng: điểm thật không có trong yêu cầu nào, trong nháp, trong API hay trang tin', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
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
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'tim-tro', ROOM);
    x.same(await place(page).locator('[data-mode=area]').getAttribute('aria-pressed'), 'true', 'Mặc định');
    x.ok(!await place(page).locator('[data-here]').isVisible(), 'Vẫn hiện nút lấy vị trí');
    await form.locator('[name=place]').fill('gần chợ https://www.google.com/maps/place/So+12+Rua+X/@22.20561,113.54789,17z'); await form.locator('[name=place]').blur();
    x.same(await form.locator('[name=place]').inputValue(), 'gần chợ', 'Chữ còn lại');
    await mode(page, 'exact'); await place(page).locator('[data-exact-yes]').click();
    await form.locator('[name=place]').fill('22.20561, 113.54789'); await form.locator('[name=place]').blur();
    await place(page).getByText(x.t('form.placePinned')).waitFor();
    await mode(page, 'area');
    const { data } = await send(x, page);
    x.same(data.category_data.place ?? null, null, 'Vị trí máy chủ nhận');
    x.same(data.area, 'peninsula', 'Khu vực đoán từ ghim');
  }],
  ['liên kết rút gọn ở mức gần đúng bị từ chối; mức chính xác thì nhận', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'tim-tro', ROOM);
    const link = 'https://maps.app.goo.gl/AbCdEf123';
    await mode(page, 'near');
    await form.locator('[name=place]').fill(link); await place(page).getByText(x.t('room.whereNoLink')).waitFor();
    await mode(page, 'exact'); await place(page).locator('[data-exact-yes]').click();
    await form.locator('[name=place]').fill(link); await place(page).getByText(x.t('form.placeLinked')).waitFor();
    x.same((await send(x, page)).data.category_data.place, { url: link, exact: true }, 'Vị trí máy chủ nhận');
  }],
  ['chính xác phải bấm xác nhận: Thôi thì giữ mức cũ, đồng ý mới gửi điểm; nháp nhớ đã đồng ý', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'tim-tro', ROOM);
    const picked = (m) => place(page).locator(`[data-mode=${m}]`).getAttribute('aria-pressed');
    await mode(page, 'exact');
    x.ok(await place(page).getByText(x.t('room.exactAsk')).isVisible() && await picked('area') === 'true', 'Chưa đồng ý đã đổi mức');
    await place(page).locator('[data-exact-no]').click();
    x.ok(!await place(page).getByText(x.t('room.exactAsk')).isVisible() && await picked('area') === 'true', 'Thôi');
    await mode(page, 'exact'); await place(page).locator('[data-exact-yes]').click();
    await form.locator('[name=place]').fill('22.20561, 113.54789'); await form.locator('[name=place]').blur();
    await page.waitForTimeout(400);
    await page.reload(); await x.ready(page);
    x.same(await picked('exact'), 'true', 'Nháp quên mức');
    x.same((await send(x, page)).data.category_data.place, { lat: 22.20561, lng: 113.54789, exact: true }, 'Vị trí máy chủ nhận');
  }],
  ['ghim cho đồ bán rồi đổi sang Tìm trọ: ghim không tự theo', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'thanh-ly');
    await x.more(form);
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
    await form.locator('[name=place]').fill('22.19001, 113.54001'); await form.locator('[name=place]').blur();
    await page.locator('form[data-post] [type=submit]').click();
    x.ok(await place(page).getByText(x.t('room.exactNeed')).isVisible() && row(x, TIN.nha).category_data.place.lat === at.lat, 'Đổi ghim của tin cũ mà không hỏi xác nhận');
    await mode(page, 'near');
    await send(x, page);
    x.ok(!EXACT.test(JSON.stringify(row(x, TIN.nha))), 'Database còn điểm cũ');
  }],
  ['tin trọ cũ đã ghim: chỉ sửa tên địa điểm cũng hỏi xác nhận, đồng ý thì ghim còn và mang dấu xác nhận', async (x) => {
    const at = { name: 'Cũ', lat: 22.20561, lng: 113.54789 };
    row(x, TIN.nha).owner_id = WHO.minh; row(x, TIN.nha).category_data = { roomType: 'Phòng riêng', place: at };
    const page = await x.open(`#/tin/${TIN.nha}`, { user: WHO.minh });
    const form = await openEdit(page, TIN.nha);
    await form.locator('[name=place]').fill('Gần chợ Đỏ'); await form.locator('[name=place]').blur();
    await page.locator('form[data-post] [type=submit]').click();
    x.ok(await place(page).getByText(x.t('room.exactNeed')).isVisible() && row(x, TIN.nha).category_data.place.name === 'Cũ', 'Đổi tên mà không hỏi thì máy chủ sẽ bỏ ghim');
    await place(page).locator('[data-exact-yes]').click();
    x.same((await send(x, page)).data.category_data.place, { ...at, name: 'Gần chợ Đỏ', exact: true }, 'Vị trí máy chủ nhận');
  }],
];
