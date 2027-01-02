// Bản trên web chính: phần nào database thật chưa có (LIVE_READY trong js/core/config.js) thì không hiện và không gọi tới. Mạng vẫn do bộ giả trả lời.
import { readFile } from 'node:fs/promises';
import { WHO, TIN } from '../may-chu-gia.mjs';
import { LIVE } from '../khung.mjs';

const MISSING = /room_record|room-records/;
const QUICK = /quick_post|quick_draft/;
const clean = (x, not = MISSING) => x.same(x.s.log.map((r) => `${r.method} ${r.path}`).filter((r) => not.test(r)), [], 'Lệnh mà database thật chưa có');
/** [thẻ Đăng tin nhanh, câu nói về AI, ô đăng ẩn danh]. */
const shown = (page) => page.evaluate(() => [document.querySelectorAll('#main :is(.qk, .pw)').length, document.querySelectorAll('#main [data-ai]').length, document.querySelectorAll('#main [name=anonymous]').length]);

/** Tắt Đăng tin nhanh như khi phải gỡ gấp: chỉ đổi một chữ trong config.js. */
async function openOff(x, options) {
  const page = await x.open('#/quyen', { host: LIVE, ...options });
  const code = await readFile(new URL('../../../js/core/config.js', import.meta.url), 'utf8');
  x.ok(code.includes('dangNhanh: true'), 'config.js phải đang bật dangNhanh');
  await page.route('**/js/core/config.js*', (route) => route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: code.replace('dangNhanh: true', 'dangNhanh: false') }));
  await page.evaluate(() => { location.hash = '#/'; });
  await page.reload();
  await page.locator('#main .qp').waitFor();
  return page;
}

export default [
  ['web chính: khách đăng nhập một chạm rồi gửi tin nhanh, trang gửi nói có AI và máy chủ được nhờ viết', async (x) => {
    const page = await x.open('#/', { host: LIVE });
    x.same([...await shown(page), await page.locator('#main .sen-giup [data-sen-tile]').count()], [0, 0, 0, 4], 'Trang Chợ: khối Sen giúp bạn đủ bốn ô');
    for (const [hash, want] of [['#/viet-bai', [1, 0, 1]], ['#/de-xuat-dia-diem', [1, 0, 0]]]) { await x.go(page, hash); x.same(await shown(page), want, hash); }
    await x.go(page, '#/dang-tin');
    x.same(await shown(page), [0, 1, 0], 'Trang Đăng tin');
    await x.go(page, '#/dang-nhanh?cach=chu');
    x.same(await shown(page), [0, 1, 0], 'Trang gửi tin nhanh');
    await x.compose(page, 'Thanh lý nồi cơm còn mới 100 mop, lấy tại Taipa', '6612 3456');
    await page.click('[data-quick] [type=submit]');
    await page.locator('#main [role=status]').getByText(x.t('quick.done')).waitFor();
    x.same(x.s.quick.map((r) => [r.body.endsWith('Nội dung:\nThanh lý nồi cơm còn mới 100 mop, lấy tại Taipa'), r.phone]), [[true, '66123456']], 'Tin máy chủ nhận');
    x.ok(x.s.quick[0].user_id, 'Tin gửi lên phải có người gửi');
    await x.until(() => x.s.log.some((r) => r.path.includes('/functions/v1/viet-tin')), 'Gửi xong phải nhờ AI viết');
    clean(x);
  }],
  ['web chính: quản trị viên mở tin chờ thì AI viết sẵn, đăng xong thì rời hàng chờ', async (x) => {
    x.s.quick.push({ id: crypto.randomUUID(), body: 'Thanh lý nồi cơm còn mới 100 mop, lấy tại Taipa', phone: '66123456', images: [], shots: [], seller: '', source: '', created_at: new Date().toISOString() });
    const page = await x.open('#/quan-tri', { host: LIVE, user: WHO.sep });
    x.same(await page.locator('a[href="#/duyet-tin"] .badge').innerText(), '1', 'Số tin chờ');
    await x.go(page, '#/duyet-tin');
    x.same(await shown(page), [0, 1, 0], 'Trang duyệt báo AI đang viết');
    await page.click(`a[href="#/dang-tin?nhanh=${x.s.quick[0].id}"]`);
    await page.locator('[data-post] .notice-warn').first().waitFor();
    x.same(await page.locator('[data-post]').getByText(x.t('quick.aiFailed')).count(), 0, 'Vẫn báo chưa có AI');
    x.same(await page.inputValue('[data-post] [name=title]'), 'Thanh lý nồi cơm điện còn mới', 'Tiêu đề AI viết');
    for (const [name, want] of [['category', 'thanh-ly'], ['price', '100'], ['area', 'taipa'], ['phone', '66123456']]) x.same(await page.inputValue(`[data-post] [name=${name}]`), want, `Ô ${name} đoán sẵn`);
    if (await page.locator('[data-post] [name=condition]').count()) await page.selectOption('[data-post] [name=condition]', { index: 1 });
    await page.click('[data-post] [type=submit]');
    await x.until(() => x.s.quick.length === 0, 'Tin chờ chưa được gỡ sau khi đăng');
    clean(x);
  }],
  ['web chính: thành viên và quản trị viên dùng các trang bình thường, không gọi phần database chưa có', async (x) => {
    for (const user of [WHO.lan, WHO.sep]) {
      const page = await x.open('#/', { host: LIVE, user });
      for (const hash of ['#/tai-khoan', '#/tai-khoan/bai-dang', '#/kham-pha', '#/dang-tin', '#/viet-bai', `#/tin/${TIN.nha}`, ...(user === WHO.sep ? ['#/quan-tri', '#/duyet-tin'] : [])]) { await x.go(page, hash); x.same((await shown(page)).slice(1), [hash === '#/dang-tin' ? 1 : 0, hash === '#/viet-bai' ? 1 : 0], hash); }
    }
    clean(x);
  }],
  ['tắt Đăng tin nhanh: khối chọn loại tin lên thay đúng chỗ, địa chỉ cũ mở biểu mẫu thường', async (x) => {
    const page = await openOff(x);
    x.same(await shown(page), [0, 0, 0], 'Trang Chợ');
    const [tiles, post, news, count] = await page.evaluate(() => [...['.big-tiles', '.qp', '[data-listings]'].map((s) => document.querySelector(`#main ${s}`).getBoundingClientRect().top), document.querySelectorAll('#main .qp').length]);
    // Có khối Sen giúp bạn (js/ui/sen-giup.js) thì khối chọn loại tin lùi xuống dưới tin mới; không có thì đứng trước.
    const senHelps = await page.locator('#main .sen-giup').count();
    x.ok(count === 1 && tiles < post && (senHelps ? news < post : post < news), `Khối đăng tin phải có một lần, đúng chỗ: ${[tiles, post, news, count, senHelps]}`);
    const fab = () => page.evaluate(() => { const b = document.querySelector('#nav .nav-post'); return getComputedStyle(b).visibility !== 'hidden' && getComputedStyle(b).opacity !== '0' && b.getBoundingClientRect().height > 0; });
    await page.locator('#main .qp').scrollIntoViewIfNeeded();
    await x.until(async () => !(await fab()), 'Khối đăng tin còn trên màn hình thì nút Đăng nổi phải ẩn');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await x.until(fab, 'Cuộn qua khối đăng tin thì nút Đăng nổi phải hiện lại');
    for (const [hash, want] of [['#/dang-nhanh', [0, 0, 1]], ['#/dang-tin', [0, 0, 1]], ['#/viet-bai', [0, 0, 1]], ['#/de-xuat-dia-diem', [0, 0, 0]]]) { await x.go(page, hash); x.same(await shown(page), want, hash); }
    await x.go(page, '#/dang-nhanh?cach=anh');
    await page.locator('#main form[data-post]').waitFor();
    clean(x, QUICK); clean(x);
  }],
  ['web chính: nút Viết hộ mình gọi AI; AI chưa sẵn sàng thì đoán bằng quy tắc có sẵn', async (x) => {
    x.allow(/503/);
    const page = await x.open('#/dang-tin?cach=tu-dien', { host: LIVE, user: WHO.lan });
    await page.locator('#main [name=description]').fill('cho thue phong gan cho Do 3200 mop mot thang');
    await page.locator('#main [data-help-write]').click(); await page.locator('[data-write]').click();
    await page.locator('#main [data-help-note]').getByText(x.t('help.basic')).waitFor();
    x.s.state.help = { category: 'tim-tro', title: 'Cho thuê phòng gần chợ Đỏ', description: 'Phòng gần chợ Đỏ.', price: '3200', currency: 'MOP', area: 'peninsula', attributes: [], warnings: [] };
    await page.locator('#main [data-help-write]').click(); await page.locator('[data-write]').click();
    await page.locator('[data-use]').click();
    await page.locator('#main [data-help-note]').getByText(x.t('help.done')).waitFor();
    x.same(await page.locator('#main [name=title]').inputValue(), 'Cho thuê phòng gần chợ Đỏ', 'Tiêu đề AI viết');
    clean(x);
  }],
  ['web chính: nút Facebook đăng nhập thật, chuyển sang trang của nhà cung cấp', async (x) => {
    x.s.state.providers = { google: true, facebook: true };
    const page = await x.open('#/tai-khoan', { host: LIVE });
    await page.locator('#main [data-action=login]:not([data-start])').click();
    const button = page.locator('#sheet[open] [data-oauth=facebook]');
    x.same((await button.innerText()).trim(), x.t('auth.continueWith', { name: 'Facebook' }), 'Nút Facebook còn ghi đang phát triển');
    const asked = page.waitForRequest((r) => r.url().includes('/auth/v1/authorize'), { timeout: 5000 });
    await button.click();
    const url = new URL((await asked).url());
    x.same([url.searchParams.get('provider'), url.searchParams.get('code_challenge_method')], ['facebook', 's256'], 'Chưa chuyển sang Facebook');
  }],
  ['web chính: đã bật Sauna trong bảng đủ loại, không nằm ở hàng ngoài và mở thẳng địa chỉ được', async (x) => {
    const page = await x.open('#/ban-do', { host: LIVE });
    await page.locator('[data-muc=nha-tro]').waitFor();
    x.same(await page.locator('.vm-chips [data-muc=sauna]').count(), 0, 'Không đặt nút Sauna ở hàng ngoài');
    await page.click('[data-kinds]');
    await page.locator('dialog[open] [data-kind=sauna]').waitFor();
    await x.go(page, '#/ban-do/sauna-cu-hanh');
    await page.locator('#main .law-title').filter({ hasText: 'Quầy Hăng' }).waitFor();
    const text = await page.locator('#main').innerText();
    x.ok(text.includes('巨亨桑拿') && text.includes(x.t('vm.saunaNote')), `Thiếu chữ đưa tài xế: ${text.slice(0, 400)}`);
  }],
];
