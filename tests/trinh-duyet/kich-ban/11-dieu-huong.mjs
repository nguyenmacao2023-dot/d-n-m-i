// Lỗi điều hướng và nút dùng chung tìm thấy khi rà soát ngày 24/12/2026 (docs/AUDIT_REPORT.md). Số trong ngoặc là số phát hiện.
import { TIN, POST, STORE, WHO } from '../may-chu-gia.mjs';

const main = (page, sel) => page.locator(`#main ${sel}`).first();
const rows = (page) => page.locator('#main [data-results] article').count();
/** Bấm như người thật: giữ một chút rồi mới nhả, để phần tải trước kịp chạy. */
async function press(page, sel) { await main(page, sel).scrollIntoViewIfNeeded(); await main(page, sel).click({ delay: 90 }); }
const focused = (page) => page.evaluate(() => document.activeElement?.dataset?.action ?? document.activeElement?.tagName);

export default [
  ['bấm nhầm rồi quay lại ngay khi mạng chậm: danh sách cũ hiện lại liền (1-1)', async (x) => {
    const page = await x.open('#/danh-muc/thanh-ly');
    x.s.fail(/GET \/rest\/v1\/listings/, 'slow', 99, 2500);
    await page.evaluate(() => { location.hash = '#/danh-muc/tim-tro'; });
    await page.locator('#main .sk').first().waitFor();
    await page.evaluate(() => history.back());
    await page.waitForTimeout(400);
    x.ok(await page.locator(`#main a[href="#/tin/${TIN.xe}"]`).count(), 'Quay lại mà vẫn là khung chờ');
  }],
  ['website vừa cập nhật khi tab đang mở: tự tải lại đúng một lần (1-2)', async (x) => {
    x.allow(/does not provide an export|SyntaxError/);
    const page = await x.open('#/');
    let asked = 0;
    const broken = (always) => page.context().route('**/js/pages/law.js', async (route) => { asked += 1; if (always || asked === 1) await route.fulfill({ contentType: 'text/javascript', body: "import { tenMoiChuaCo } from '../ui/components.js';\nexport const lawPage = () => tenMoiChuaCo;" }); else await route.fallback(); });
    await broken(false);
    await page.evaluate(() => { location.hash = '#/phap-luat'; });
    await page.locator('#main a[href^="#/phap-luat/"]').first().waitFor();
    x.same(asked, 2, 'Số lần hỏi tệp trang');
    const other = await x.open('#/');
    asked = 1;
    await other.context().route('**/js/pages/law.js', async (route) => { asked += 1; await route.fulfill({ contentType: 'text/javascript', body: "import { tenMoiChuaCo } from '../ui/components.js';\nexport const lawPage = () => tenMoiChuaCo;" }); });
    await other.evaluate(() => { location.hash = '#/phap-luat'; });
    await other.locator('#main [data-action=retry]').waitFor(); // tải lại rồi vẫn hỏng thì báo lỗi, không tải lại mãi
    await other.waitForTimeout(500);
    x.same(asked, 3, 'Số lần hỏi khi tệp hỏng hẳn');
  }],
  ['chip, tab, Tải thêm: mỗi lần chạm chỉ hỏi máy chủ một lần (1-3)', async (x) => {
    const page = await x.open('#/danh-muc/thanh-ly', { width: 1000 });
    const asks = () => x.s.calls(/GET \/rest\/v1\/listings/).length;
    let before = asks();
    await press(page, 'a.btn-block[data-replace]');
    await page.waitForFunction(() => location.hash.includes('page=2'));
    await page.waitForTimeout(400);
    x.same(asks() - before, 1, 'Tải thêm');
    await x.go(page, '#/danh-muc/tim-tro');
    before = asks();
    await press(page, '.chips-scroll a[data-replace]:not([aria-current])');
    await page.waitForFunction(() => location.hash.includes('roomType='));
    await page.waitForTimeout(400);
    x.same(asks() - before, 1, 'Chip loại chỗ ở');
  }],
  ['Tải thêm lúc mất mạng: giữ danh sách và chỗ đang đọc, bấm lại thì ra thêm (2-1)', async (x) => {
    x.allow(/listings|ERR_|ApiError/);
    const page = await x.open('#/danh-muc/thanh-ly');
    const more = main(page, 'a.btn-block[data-replace]');
    await more.scrollIntoViewIfNeeded();
    const [before, top] = [await rows(page), await page.evaluate(() => window.scrollY)];
    const cut = x.s.fail(/GET \/rest\/v1\/listings/, 'cut-before', 99);
    await more.click();
    await x.toast(page, x.t('error.stale'));
    x.same([await rows(page), await page.evaluate(() => window.scrollY), await page.evaluate(() => location.hash)], [before, top, '#/danh-muc/thanh-ly'], 'Số thẻ, chỗ cuộn, địa chỉ');
    cut.left = 0;
    await more.click();
    await x.until(async () => await rows(page) > before, 'Bấm lại không ra thêm');
  }],
  ['gõ tìm rồi Tải thêm lúc mất mạng: địa chỉ vẫn còn từ khóa (2-1)', async (x) => {
    x.allow(/listings|ERR_|ApiError/);
    const page = await x.open('#/danh-muc/thanh-ly?searching=1');
    await main(page, '[data-search] input').fill('thanh lý');
    const more = main(page, 'a.btn-block[data-replace][href*="q="]');
    await more.waitFor();
    const at = await page.evaluate(() => location.hash);
    x.s.fail(/GET \/rest\/v1\/listings/, 'cut-before', 99);
    await more.click();
    await x.toast(page, x.t('error.stale'));
    x.same(await page.evaluate(() => location.hash), at, 'Địa chỉ sau khi tải hỏng');
  }],
  ['gửi đơn mở cửa hàng xong thì mất mạng: có nút Thử lại, không phải trang trống (2-1)', async (x) => {
    x.allow(/.*/);
    const page = await x.open('#/xin-lam-thuong-gia', { user: WHO.minh });
    await main(page, '[name=shopName]').fill('Quán Bà Tư');
    await main(page, '[name=about]').fill('Bán bún riêu và bánh mì ở Taipa');
    x.s.fail(/GET \/rest\/v1\//, 'cut-before', 99);
    await main(page, '[data-merchant] .btn-primary').click();
    await main(page, '[data-action=retry]').waitFor();
  }],
  ['đăng xuất lúc mất mạng: không còn nội dung riêng của người vừa thoát (2-1)', async (x) => {
    x.allow(/.*/);
    const page = await x.open('#/tai-khoan/da-luu', { user: WHO.minh, store: {} });
    x.s.insert('favorites', { user_id: WHO.minh, listing_id: TIN.xe }, WHO.minh);
    await x.go(page, '#/');
    await x.go(page, '#/tai-khoan/da-luu');
    await main(page, `a[href="#/tin/${TIN.xe}"]`).waitFor();
    x.s.revoke(WHO.minh);
    x.s.fail(/GET \/rest\/v1\//, 'cut-before', 99);
    await page.evaluate(() => { const v = localStorage.getItem('ctm17:auth'); localStorage.removeItem('ctm17:auth'); window.dispatchEvent(new StorageEvent('storage', { key: 'ctm17:auth', oldValue: v, newValue: null, storageArea: localStorage })); });
    await page.waitForFunction((id) => !document.querySelector(`#main a[href="#/tin/${id}"]`), TIN.xe);
  }],
  ['theo dõi xong mà vẽ lại hỏng: vẫn thấy trang, lời báo nói rõ việc đã xong (2-1)', async (x) => {
    x.allow(/rest\/v1|ERR_|ApiError/);
    const page = await x.open(`#/cua-hang/${STORE}`, { user: WHO.minh });
    x.s.fail(/GET \/rest\/v1\/listings/, 'cut-before', 99);
    await main(page, '[data-action=follow]').click();
    await x.toast(page, x.t('error.stale'));
    x.ok((await page.locator('#toast').innerText()).includes('Phở Đậm Đà'), 'Lời báo che mất việc vừa làm xong');
    x.ok(x.s.db.store_follows.some((f) => f.user_id === WHO.minh), 'Chưa ghi theo dõi');
    x.same(await page.locator('#main [data-action=retry]').count(), 0, 'Trang lỗi thay cho cửa hàng');
  }],
  ['Menu ở trang Cộng đồng mở "Tất cả tin rao vặt": bảng tự đóng (2-5)', async (x) => {
    const page = await x.open('#/kham-pha?tab=mua-ban&category=thanh-ly');
    await main(page, '[data-action=menu]').click();
    await page.locator('#sheet a[href="#/kham-pha?tab=mua-ban"]').click();
    await page.waitForFunction(() => location.hash === '#/kham-pha?tab=mua-ban' && !document.getElementById('sheet').open);
  }],
  ['trang lỗi: có nút quay lại, máy chủ bận thì không đổ cho mạng, và không được giữ lại (2-6, 1-5)', async (x) => {
    x.allow(/500|ApiError/);
    const page = await x.open('#/');
    const cut = x.s.fail(/GET \/rest\/v1\/listings.*id=eq/, 500, 99);
    await page.evaluate((id) => { location.hash = `#/tin/${id}`; }, TIN.xe);
    await page.getByText(x.t('error.server')).waitFor();
    x.same(await page.locator('#main [data-action=back]').count(), 1, 'Nút quay lại');
    await x.go(page, '#/');
    cut.left = 0;
    x.s.fail(/GET \/rest\/v1\/listings.*id=eq/, 'slow', 9, 700);
    await page.evaluate((id) => { location.hash = `#/tin/${id}`; }, TIN.xe);
    await page.waitForTimeout(300);
    x.same(await page.getByText(x.t('error.server')).count(), 0, 'Trang lỗi cũ hiện lại');
    await main(page, '[data-action=chat]').waitFor();
  }],
  ['phiên bị hủy khi bảng đang mở: mời đăng nhập chứ không hiện bảng trống; báo cáo đang viết không mất (2-3)', async (x) => {
    x.allow(/.*/);
    x.s.fail(/rest\/v1\//, 'slow', 999, 60);
    const lan = await x.open(`#/tin/${TIN.xe}`, { user: WHO.lan });
    await main(lan, '[data-action=manage-listing]').click();
    await lan.locator('#sheet [data-action=set-available]').waitFor();
    x.s.revoke(WHO.lan);
    await lan.locator('#sheet [data-action=set-available]').click();
    await lan.locator('#sheet[open] [data-gate=in]').waitFor();
    const minh = await x.open(`#/tin/${TIN.xe}`, { user: WHO.minh });
    await main(minh, '[data-action=report]').click();
    await minh.locator('#sheet input[name=reason]').first().check();
    await minh.locator('#sheet textarea').fill('Đã lấy cọc rồi khóa máy');
    x.s.revoke(WHO.minh);
    await minh.locator('#sheet form .btn-primary').click();
    await minh.locator('#sheet[open] [data-gate=in]').click();
    const form = minh.locator('#sheet form[data-auth=in]');
    await form.locator('[name=username]').fill('minh_mua');
    await form.locator('[name=password]').fill('mat-khau-minh_mua');
    await form.locator('[name=password]').press('Enter');
    await minh.locator('#sheet textarea[name=details]').waitFor();
    x.same([await minh.locator('#sheet textarea[name=details]').inputValue(), await minh.locator('#sheet input[name=reason]:checked').count()], ['Đã lấy cọc rồi khóa máy', 1], 'Báo cáo đang viết');
    await minh.locator('#sheet form .btn-primary').click();
    await x.until(() => x.s.db.reports.some((r) => r.details === 'Đã lấy cọc rồi khóa máy'), 'Báo cáo không tới máy chủ');
  }],
  ['vẽ lại trang chủ: các dải ngang giữ nguyên chỗ (2-12)', async (x) => {
    for (let n = 0; n < 6; n += 1) x.s.addStore({ id: `00000000-0000-4000-8000-0000000007${10 + n}`, owner: WHO.lan, name: `Quán số ${n}` });
    const page = await x.open('#/', { user: WHO.minh });
    await page.locator('#main .shop-strip').waitFor();
    await page.evaluate(() => { document.querySelector('#main .shop-strip').scrollLeft = 120; });
    await page.evaluate(() => import('/js/core/router.js').then((m) => m.refresh()));
    await page.waitForTimeout(400);
    x.same(await page.evaluate(() => Math.round(document.querySelector('#main .shop-strip').scrollLeft)), 120, 'Chỗ của dải cửa hàng');
  }],
  ['đang gõ tìm thì trang vẽ lại: giữ đủ chữ, địa chỉ và kết quả khớp nhau (4-3)', async (x) => {
    const page = await x.open('#/danh-muc/thanh-ly?searching=1');
    x.s.fail(/GET \/rest\/v1\/listings/, 'slow', 1, 900);
    await main(page, '[data-sort]').selectOption('gia_tang');
    await main(page, '[data-search] input').click();
    await page.keyboard.type('xe dap', { delay: 60 });
    await page.waitForTimeout(1600);
    x.same([await main(page, '[data-search] input').inputValue(), await page.evaluate(() => new URLSearchParams(location.hash.split('?')[1]).get('q')), await rows(page)], ['xe dap', 'xe dap', 1], 'Ô tìm, địa chỉ, số tin');
  }],
  ['gõ từ khóa rồi bấm danh mục ngay: từ khóa đi theo; đang tải thì danh sách báo bận (4-4, 4-7)', async (x) => {
    const page = await x.open('#/kham-pha?tab=mua-ban&searching=1');
    x.s.fail(/GET \/rest\/v1\/listings/, 'slow', 9, 700);
    await main(page, '[data-search] input').fill('xe dap');
    await page.waitForFunction(() => location.hash.includes('q=xe'));
    await main(page, '[data-results][aria-busy=true]').waitFor();
    await main(page, 'a[data-category=thanh-ly]').click();
    await page.waitForFunction(() => location.hash.includes('category=thanh-ly'));
    x.ok(await page.evaluate(() => location.hash.includes('q=xe')), 'Mất từ khóa');
    await x.until(async () => await rows(page) === 1, 'Kết quả không theo từ khóa');
    await x.until(async () => !await page.locator('#main[aria-busy], #main [data-results][aria-busy]').count(), 'Tải xong mà vẫn báo bận');
  }],
  ['khu vực trống: nút Đổi khu vực dùng được, kể cả khi mở từ bản đồ (2-10, 4-6)', async (x) => {
    const page = await x.open('#/kham-pha?tab=mua-ban&category=lam-dep', { store: { area: 'cotai' } });
    await main(page, '.state [data-action=area]').waitFor();
    await x.go(page, '#/danh-muc/tim-tro?khu=coloane');
    await main(page, '.state [data-action=area]').click();
    await page.locator('#sheet [data-action=set-area][data-id=""]').click();
    await main(page, `a[href="#/tin/${TIN.nha}"]`).waitFor();
  }],
  ['bấm nút bằng bàn phím: con trỏ vẫn ở nút đó, bấm liền tay chỉ gửi một lần (10-1)', async (x) => {
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.minh });
    for (const [hash, action] of [[`#/tin/${TIN.xe}`, 'favorite'], [`#/cua-hang/${STORE}`, 'follow'], [`#/bai/${POST.hoi}`, 'like']]) {
      await x.go(page, hash);
      await main(page, `[data-action=${action}]`).focus();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(500);
      x.same(await focused(page), action, `Con trỏ sau khi bấm ở ${hash.slice(0, 7)}`);
    }
    await x.go(page, `#/tin/${TIN.xe}`);
    x.s.fail(/rest\/v1\/favorites/, 'slow', 5, 200);
    const before = x.s.calls(/^(POST|DELETE) \/rest\/v1\/favorites/).length;
    await page.evaluate(() => { const b = document.querySelector('#main [data-action=favorite]'); b.click(); b.click(); });
    await page.waitForTimeout(700);
    x.same(x.s.calls(/^(POST|DELETE) \/rest\/v1\/favorites/).length - before, 1, 'Số lần gửi khi bấm đúp');
  }],
  ['xóa bình luận: hỏi trước, "Giữ lại" thì còn nguyên (2-11)', async (x) => {
    x.s.insert('post_comments', { post_id: POST.hoi, author_id: WHO.lan, parent_id: null, content: 'Ra sở lao động hỏi nhé', client_id: 'c1' }, WHO.lan);
    const page = await x.open(`#/bai/${POST.hoi}`, { user: WHO.lan });
    await main(page, '[data-action=ask-delete-comment]').click();
    await page.locator('#sheet [data-action=close-sheet].btn').click();
    x.same(x.s.db.post_comments.filter((c) => c.status !== 'deleted').length, 1, 'Bình luận sau khi bấm Giữ lại');
    await main(page, '[data-action=ask-delete-comment]').click();
    await page.locator('#sheet [data-action=delete-comment]').click();
    await x.toast(page, x.t('comment.deleted'));
    await x.until(async () => await page.getByText('Ra sở lao động hỏi nhé').count() === 0, 'Bình luận đã xóa vẫn còn trên trang');
  }],
  ['tin bị quản trị viên ẩn: không mời đăng lại, không hứa hiện trở lại (3-5)', async (x) => {
    Object.assign(x.s.db.listings.find((l) => l.id === TIN.daBan), { is_hidden: true });
    const page = await x.open(`#/tin/${TIN.daBan}`, { user: WHO.lan });
    await main(page, '[data-action=manage-listing]').click();
    await page.locator('#sheet [data-action=ask-delete]').waitFor();
    x.same(await page.locator('#sheet [data-to=published], #sheet [data-action=renew]').count(), 0, 'Nút đăng lại hoặc gia hạn');
  }],
  ['gõ tìm rồi sang trang khác ngay: địa chỉ của trang mới không bị ghi đè (1-4)', async (x) => {
    const page = await x.open('#/xe-buyt');
    for (const [hash, box] of [['#/xe-buyt', '[data-bus-search] input'], ['#/dia-diem', '[data-place-search] input'], ['#/co-quan', '[data-gov-search] input'], ['#/su-kien', '[data-evt-search] input']]) {
      await x.go(page, hash);
      await main(page, box).fill('taipa');
      await page.evaluate(() => { location.hash = '#/tai-khoan'; });
      await page.waitForTimeout(500);
      x.same(await page.evaluate(() => location.hash), '#/tai-khoan', `Địa chỉ sau khi rời ${hash}`);
    }
  }],
];
