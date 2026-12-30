// Chợ chưa có tin thì vẫn giữ được người đi tìm; đem tin đi rao: bài soạn sẵn, tờ rơi có mã QR, mời bạn bè; địa chỉ thật cho Google.
import { TIN, WHO } from '../may-chu-gia.mjs';
import { main, has, row, manage } from '../thao-tac.mjs';

const wipe = (x) => { for (const table of ['listings', 'listing_images', 'favorites']) x.s.db[table].length = 0; };
const told = (x, who) => x.s.db.saved_searches.filter((r) => r.user_id === who);
/** So mã trong ảnh tờ rơi với mã của địa chỉ phải có: đọc màu ở giữa từng ô. */
const qrIn = (page, url) => page.evaluate(async (text) => {
  const { qrMatrix } = await import('/js/core/qr.js');
  const img = document.querySelector('#main [data-flyer] img');
  await img.decode();
  const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight }).getContext('2d');
  c.drawImage(img, 0, 0);
  const m = qrMatrix(text);
  const [side, n] = [270, m.length + 8];
  const cell = Math.floor(side / n);
  const at = Math.floor((side - cell * n) / 2) + 4 * cell + cell / 2;
  const wrong = m.flatMap((r, y) => r.filter((on, x) => (c.getImageData(50 + at + x * cell, img.naturalHeight - 295 + at + y * cell, 1, 1).data[1] < 128) !== Boolean(on))).length;
  return [img.naturalWidth, img.naturalHeight, wrong];
}, url);

export default [
  ['danh mục trống: khách bấm báo khi có tin, đăng nhập nhanh xong là chuông bật luôn', async (x) => {
    wipe(x);
    const page = await x.open('#/danh-muc/tim-tro');
    x.same(await main(page, '.seek [data-action=save-search]').getAttribute('aria-pressed'), 'false', 'Khách không đăng nhập vẫn lưu được trên máy');
    await main(page, '.seek [data-action=watch]').click();
    const gate = page.locator('#sheet[open]');
    x.ok(has(await gate.innerText(), x.t('seek.gate')), 'Phải nói vì sao cần đăng nhập');
    await gate.locator('[data-quick]').click();
    await x.toast(page, x.t('saved.tellOnApp')); // Chromium trong bài thử không cho thông báo
    await main(page, '.seek a[href="#/tim-kiem-da-luu"]').waitFor();
    x.same(x.s.db.saved_searches.map((r) => [r.hash, r.rule]), [['#/danh-muc/tim-tro', { cats: ['tim-tro'] }]], 'Điều kiện gửi lên');
    await x.go(page, '#/tim-kiem-da-luu');
    x.same([await page.locator('#main .saved-list li').count(), await main(page, '[data-action=tell-search]').getAttribute('aria-checked')], [1, 'true'], 'Tìm kiếm đã lưu');
  }],
  ['không có tin phù hợp: bật chuông cho đúng bộ lọc đang xem; đã đủ mười tìm kiếm thì nói rõ, không bật dở dang', async (x) => {
    const page = await x.open('#/danh-muc/am-thuc?q=bunmam&khu=taipa', { user: WHO.quan });
    await main(page, '.seek [data-action=watch]').click();
    await main(page, '.seek a[href="#/tim-kiem-da-luu"]').waitFor();
    x.same(told(x, WHO.quan).map((r) => r.rule), [{ cats: ['am-thuc'], area: 'taipa', fields: [{ k: 'needKind', in: ['Cần bán', 'Cung cấp dịch vụ'], orNone: true }], words: [{ w: 'bunmam' }] }], 'Điều kiện: không báo tin của người khác cũng đang cần mua');
    await x.go(page, '#/danh-muc/am-thuc?q=%3F%3F%3F');
    x.same(await page.locator('#main .seek, #main [data-action=save-search]').count(), 0, 'Chỉ gõ dấu câu thì không mời chờ tin');
    const full = Array.from({ length: 10 }, (_, i) => ({ hash: `#/danh-muc/am-thuc?q=mon${i}`, at: new Date().toISOString() }));
    const other = await x.open('#/danh-muc/am-thuc?q=bunmam', { user: WHO.lan, store: { [`searches:${WHO.lan}`]: full } });
    await main(other, '.seek [data-action=watch]').click();
    await x.toast(other, x.t('saved.full', { n: 10 }));
    x.same(told(x, WHO.lan).length, 0, 'Không gửi gì lên');
  }],
  ['database chưa có phần báo tin: vẫn lưu được tìm kiếm và đăng được tin cần thuê', async (x) => {
    wipe(x);
    x.s.state.hasSearches = false;
    x.allow(/Failed to load resource.*404.*saved_searches/);
    const page = await x.open('#/danh-muc/tim-tro', { user: WHO.lan });
    x.same([await page.locator('#main [data-action=watch]').count(), await page.locator('#main .seek [data-action=save-search]').count()], [0, 1], 'Nút');
    await main(page, '.seek a[href*="can=1"]').click();
    const form = page.locator('form[data-post]');
    await form.waitFor();
    x.same([await form.locator('[name=category]').inputValue(), await form.locator('[name=roomKind]').inputValue(), await form.locator('[name=wantPeople]').isVisible(), await form.locator('[name=deposit]').isVisible()], ['tim-tro', 'Cần thuê', true, false], 'Điền sẵn');
    await x.go(page, '#/dang-tin?category=rao-vat&can=1');
    x.same(await form.locator('[name=adType]').inputValue(), 'Cần tìm', 'Rao vặt');
  }],
  ['bài rao: đủ tên, giá, khu vực, liên kết; không lộ số điện thoại hay địa điểm; sửa rồi chép được; người khác không thấy ô này', async (x) => {
    const l = row(x, TIN.nha);
    l.category_data = { ...l.category_data, place: { name: '12 Rua Bí Mật' } };
    x.s.db.contacts.find((c) => c.listing_id === TIN.nha).phone = '+853 6200 9999';
    const page = await x.open(`#/tin/${TIN.nha}`, { user: WHO.lan });
    await main(page, '.spread [data-action=advert]').click();
    const box = page.locator('dialog[open] [data-advert]');
    const text = await box.inputValue();
    for (const part of [l.title, '3.200 MOP / tháng', 'Bán đảo Macao', 'Phòng riêng', l.description, `#/tin/${TIN.nha}`]) x.ok(text.includes(part), `Thiếu "${part}" trong:\n${text}`);
    x.ok(!/6200|Bí Mật/.test(text), `Lộ thông tin riêng:\n${text}`);
    x.ok(has(await page.locator('dialog[open]').innerText(), 'trong phần mô tả thì vẫn hiện'), 'Phải nhắc xem lại phần mô tả');
    await box.fill(`Gấp!\n${text}`);
    await page.locator('dialog[open] [data-ad-copy]').click();
    await x.toast(page, x.t('ad.copied'));
    x.same((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, ''), `Gấp!\n${text}`, 'Chữ đã chép');
    const guest = await x.open(`#/tin/${TIN.nha}`);
    x.same(await guest.locator('#main .spread').count(), 0, 'Khách');
  }],
  ['tin đã ẩn hoặc đã bán: không mời đem đi rao, không làm được tờ rơi', async (x) => {
    row(x, TIN.nha).status = 'sold';
    const page = await x.open(`#/tin/${TIN.nha}`, { user: WHO.lan });
    x.same(await page.locator('#main .spread').count(), 0, 'Ô rao tin');
    x.same(await (await manage(page, TIN.nha)).locator('[data-action=advert], a[href^="#/to-roi/"]').count(), 0, 'Quản lý tin');
    for (const path of [`tin/${TIN.nha}`, 'cua-hang/khong-co', 'constructor/x']) {
      await x.go(page, `#/to-roi/${path}`);
      await page.locator('#main').getByText(x.t('flyer.gone')).waitFor();
    }
  }],
  ['tờ rơi: ảnh đúng cỡ, mã QR mở đúng tin và đúng cửa hàng; ảnh của tin hỏng thì vẫn ra tờ rơi và nói rõ', async (x) => {
    const page = await x.open(`#/to-roi/tin/${TIN.nha}`, { user: WHO.lan });
    const site = await page.evaluate(() => location.origin);
    const image = page.locator('#main [data-flyer] img');
    await image.waitFor();
    x.same(await qrIn(page, `${site}/#/tin/${TIN.nha}`), [1080, 1350, 0], 'Tin không ảnh');
    x.same([await main(page, '[data-save]').getAttribute('download'), (await main(page, '[data-save]').getAttribute('href')).slice(0, 5)], ['cho-viet-macao.jpg', 'blob:'], 'Nút lưu');
    const shop = x.s.db.stores.find((s) => !s.is_hidden).id;
    await x.go(page, `#/to-roi/cua-hang/${shop}`);
    await image.waitFor();
    x.same(await qrIn(page, `${site}/#/cua-hang/${shop}`), [1080, 1350, 0], 'Cửa hàng');
    await x.go(page, `#/to-roi/tin/${TIN.xe}`);
    await image.waitFor();
    x.same((await qrIn(page, `${site}/#/tin/${TIN.xe}`))[2], 0, 'Tin có ảnh');
    x.allow(/Failed to load resource|HTTP 500|TypeError/);
    x.s.fail(/listing-images/, 500);
    await page.reload();
    await image.waitFor();
    x.ok(has(await main(page, '[data-flyer-note]').innerText(), x.t('flyer.noPhoto')), 'Phải nói là thiếu ảnh');
  }],
  ['mời bạn bè: khách cũng mở được, chép được lời mời; máy cho cài thì hỏi đúng một lần, không cho thì chỉ cách làm', async (x) => {
    const page = await x.open('#/tai-khoan');
    await main(page, 'a[href="#/moi-ban-be"]').click();
    await main(page, '.invite [data-action=copy]').click();
    await x.toast(page, x.t('action.copied'));
    x.same(await page.evaluate(() => navigator.clipboard.readText()), `${x.t('invite.message')} ${await page.evaluate(() => `${location.origin}/`)}`, 'Lời mời');
    await main(page, '[data-action=install]').click();
    await page.locator('dialog[open]').getByText(x.t('install.other')).waitFor();
    await page.keyboard.press('Escape');
    await page.evaluate(() => { window.asked = 0; const e = new Event('beforeinstallprompt'); Object.assign(e, { prompt: async () => { window.asked += 1; }, userChoice: Promise.resolve({ outcome: 'accepted' }) }); dispatchEvent(e); });
    await main(page, '[data-action=install]').click();
    await x.toast(page, x.t('install.done'));
    x.same(await page.evaluate(() => window.asked), 1, 'Số lần hỏi');
    await x.go(page, '#/to-roi/ung-dung/moi');
    await page.locator('#main [data-flyer] img').waitFor();
    x.same((await qrIn(page, await page.evaluate(() => `${location.origin}/`)))[2], 0, 'Mã của ứng dụng');
  }],
  ['địa chỉ thật từ Google hoặc Facebook mở đúng trang trong ứng dụng, giữ nguyên tên và mô tả riêng', async (x) => {
    for (const [path, hash, text] of [['ty-gia', '#/ty-gia', x.t('rates.short')], ['danh-muc/tim-tro', '#/danh-muc/tim-tro', 'Phòng trọ'], ['phap-luat/phep-nam-thai-san', '#/phap-luat/phep-nam-thai-san', 'Nghỉ thai sản 90 ngày'], ['phap-luat/', '#/phap-luat', x.t('dc.law.title')], [`tin/${TIN.nha}?fbclid=abc`, `#/tin/${TIN.nha}`, 'Phòng riêng']]) {
      const page = await x.open(path);
      x.same(await page.evaluate(() => location.pathname + location.search + location.hash), `/${hash}`, path);
      x.ok(has(await page.locator('#main').innerText(), text), `${path}: không thấy "${text}"`);
    }
    const page = await x.open('danh-muc/viec-lam');
    x.ok(has(await page.locator('meta[name=description]').getAttribute('content'), 'nhắn trực tiếp'), 'Mô tả riêng');
    const share = (hash, hostname) => page.evaluate(async ([h, name]) => (await import('/js/ui/actions.js')).shareUrl(h, { origin: 'https://a', hostname: name, pathname: '/' }), [hash, hostname]);
    const live = 'd-n-m-i-tau.vercel.app';
    x.same([await share('#/ty-gia', live), await share('#/danh-muc/tim-tro', live), await share('#/danh-muc/tim-tro?max=4000', live), await share('#/tinh-luong?luong=45', live), await share('#/tin/abc?x=1', live), await share('#/tai-khoan', live), await share('#/ty-gia', 'localhost')],
      ['https://a/ty-gia', 'https://a/danh-muc/tim-tro', 'https://a/#/danh-muc/tim-tro?max=4000', 'https://a/#/tinh-luong?luong=45', 'https://a/tin/abc', 'https://a/#/tai-khoan', 'https://a/#/ty-gia'], 'Địa chỉ để gửi');
  }],
];
