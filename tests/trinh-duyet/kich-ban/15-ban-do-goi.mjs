// Bản đồ, cuộc gọi khi xoay ngang, liên kết WhatsApp, liên kết đăng nhập và ô báo lỗi (docs/AUDIT_REPORT.md, số trong ngoặc là số phát hiện).
import { TIN, STORE, WHO } from '../may-chu-gia.mjs';
import { main } from '../thao-tac.mjs';

const OFFICES = '#/ban-do?lop=co-quan';
const hash = (page) => page.evaluate(() => decodeURIComponent(location.hash));
const names = (page) => page.locator('#main [data-card] .vm-name').allInnerTexts();
const drawn = (page) => page.locator('#main .leaflet-marker-icon').first().waitFor({ state: 'attached' }); // nhãn khu có khung 0x0 nên không tính là "đang hiện"
const focused = (page) => page.evaluate(() => { const { pin, zone } = document.activeElement.dataset; return pin ?? zone ?? ''; });
/** Phần tử có nhìn thấy và bấm được ở giữa nó không. */
const onTop = (loc) => loc.evaluate((el) => { const r = el.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && el.contains(hit); });

export default [
  ['ô tìm bản đồ: "quán ăn", "phở" không ra cơ quan; mã và tên tiếng Anh thì ra (5-1)', async (x) => {
    for (const [q, want] of [['quán ăn', 0], ['phở', 0], ['DSAL', 1], ['hospital', 1], ['benh vien', 1], ['blue card', 1]]) {
      const page = await x.open(`${OFFICES},du-lich&q=${encodeURIComponent(q)}`);
      const n = (await names(page)).length;
      x.ok(want ? n > 0 && n < 20 : n === 0, `"${q}" ra ${n} nơi`);
    }
  }],
  ['bản đồ dùng được bằng bàn phím: Enter trên khu, ghim; tiêu điểm ở lại chỗ cũ (5-2)', async (x) => {
    const page = await x.open(OFFICES, { width: 1280, height: 800 });
    await drawn(page);
    const zone = page.locator('#main .vm-zone[data-zone]:not([data-zone^="area:"])').first();
    const id = await zone.getAttribute('data-zone');
    await zone.focus();
    await page.keyboard.press('Enter');
    await x.until(async () => (await hash(page)).includes(`vung=${id}`), 'Enter trên khu không chọn khu');
    const pin = page.locator('#main .vm-pin[data-pin]').first();
    await pin.waitFor();
    const at = await pin.getAttribute('data-pin');
    await page.locator(`#main .vm-pin[data-pin="${at}"]`).focus();
    await page.keyboard.press(' ');
    await main(page, '[data-chosen]:not([hidden])').waitFor();
    await x.until(async () => await focused(page) === at, 'Tiêu điểm rời khỏi ghim vừa bấm');
  }],
  ['"Gần tôi" bị từ chối: lời báo nằm trong màn hình, đóng được (5-3)', async (x) => {
    for (const [width, height] of [[320, 568], [390, 800], [1280, 800]]) {
      const page = await x.open(OFFICES, { width, height });
      await drawn(page);
      await main(page, '[data-here]').click();
      const note = main(page, '[data-note]:not([hidden])');
      await note.waitFor();
      const [box, nav] = [await note.boundingBox(), await page.locator('nav.bottom-nav, .bottom-nav').first().boundingBox().catch(() => null)];
      x.ok(box.y >= 0 && box.y + box.height <= (nav && nav.y > height / 2 ? nav.y : height), `Lời báo ở ${width}x${height}: ${Math.round(box.y)} tới ${Math.round(box.y + box.height)}`);
      x.ok(await onTop(main(page, '.leaflet-control-zoom-in')) && await onTop(main(page, '[data-here]')), `Lời báo che nút của bản đồ ở ${width}x${height}`);
      await main(page, '[data-note-off]').click();
      x.same(await page.locator('#main [data-note]:not([hidden])').count(), 0, 'Lời báo sau khi đóng');
    }
  }],
  ['ba cơ quan cùng một tòa nhà: phóng gần thì ghim nào cũng bấm được (5-4)', async (x) => {
    const want = ['can-cuoc', 'dan-su-trung-hoa', 'du-lieu-ca-nhan'];
    const page = await x.open(OFFICES, { width: 1280, height: 800 });
    await main(page, `[data-pick="${want[0]}"]`).click();
    await page.locator(`#main .vm-pin[data-pin="${want[0]}"]`).waitFor();
    await page.locator('#main .leaflet-control-zoom-in').click(); // 16 lên 17: từ đây ghim thôi gộp thành con số
    await page.waitForTimeout(500);
    for (const id of want) {
      const pin = page.locator(`#main .vm-pin[data-pin="${id}"]`);
      const spot = await pin.evaluate((el) => { // điểm bất kỳ trên ghim mà không bị ghim khác che
        const r = el.getBoundingClientRect();
        for (let i = 1; i < 8; i += 1) for (let k = 1; k < 8; k += 1) { const [px, py] = [r.x + (r.width * i) / 8, r.y + (r.height * k) / 8]; if (el.contains(document.elementFromPoint(px, py))) return [px, py]; }
        return null;
      });
      x.ok(spot, `Ghim ${id} bị che khít, không bấm được`);
      await page.mouse.click(...spot);
      await page.locator(`#main [data-chosen] a[href*="${id}"]`).first().waitFor();
    }
  }],
  ['cửa khẩu ngoài bốn khu vực không ghi "Toàn Macao"; thẻ đọc đủ thông tin cho trình đọc màn hình (5-6, 10-6)', async (x) => {
    const page = await x.open('#/ban-do?lop=di-chuyen,co-quan&q=hoanh%20cam');
    const card = main(page, '[data-card]');
    x.ok(!(await card.innerText()).includes(x.t('area.all')), 'Thẻ ghi Toàn Macao');
    const button = card.locator('[data-pick]');
    const text = (await button.textContent()).replace(/\s+/g, ' ');
    x.ok(await button.getAttribute('aria-label') === null && text.includes(x.t('vm.status.checked')) && text.includes(x.t('vm.showOnMap')), `Nhãn nút: ${text}`);
  }],
  ['điện thoại xoay ngang: nút bản đồ và nút Nghe, Từ chối đều bấm được (7-2, 10-11)', async (x) => {
    for (const [width, height] of [[844, 390], [740, 360], [667, 375]]) {
      const page = await x.open(OFFICES, { width, height });
      await drawn(page);
      for (const sel of ['[data-here]', '[data-whole]', '.leaflet-control-zoom-out']) x.ok(await onTop(main(page, sel)), `${sel} bị che ở ${width}x${height}`);
    }
    const cid = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
    x.s.rings.push({ id: '00000000-0000-4000-8000-00000000c001', conversation_id: cid, offer: 'v=0' });
    for (const [width, height] of [[844, 390], [800, 360], [740, 360], [390, 740], [1280, 800]]) {
      const page = await x.open('#/', { user: WHO.lan, width, height });
      await page.locator('dialog.call[open]').waitFor();
      for (const key of ['accept', 'decline']) x.ok(await onTop(page.locator(`dialog.call [data-call=${key}]`)), `Nút ${key} ở ${width}x${height}`);
    }
  }],
  ['WhatsApp ghi số Macao 8 chữ số: liên kết có mã vùng 853 (2-2)', async (x) => {
    const shop = x.s.db.stores[0];
    shop.whatsapp = '6333 1111';
    const page = await x.open(`#/cua-hang/${shop.id}/lien-he`);
    const links = await page.locator('a[href^="https://wa.me/"]').evaluateAll((all) => all.map((a) => a.href));
    x.ok(links.length > 0 && links.every((h) => h === 'https://wa.me/85363331111'), `Liên kết: ${links}`);
  }],
  ['khách mở liên kết đăng nhập: phải bấm đồng ý mới vào tài khoản (8-4)', async (x) => {
    const { access_token: token, refresh_token: again } = x.s.storedSession(WHO.lan);
    const link = `#access_token=${token}&refresh_token=${again}&expires_in=3600&type=signup`;
    const signedIn = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('ctm17:auth') ?? 'null')?.user.id ?? null);
    const open = async () => { const page = await x.open('#/'); await page.goto(page.url().split('#')[0] + link); await page.reload(); await page.locator('#sheet [data-switch]').waitFor(); return page; };
    const no = await open();
    x.ok(!no.url().includes('access_token'), 'Mã phiên còn trên địa chỉ lúc hỏi');
    await no.locator('#sheet [data-action=close-sheet].btn').click();
    await x.toast(no, x.t('auth.linkKept'));
    x.same(await signedIn(no), null, 'Bấm Không phải của tôi mà vẫn đăng nhập');
    const yes = await open();
    await yes.locator('#sheet [data-switch]').click();
    await x.until(async () => await signedIn(yes) === WHO.lan, 'Bấm Vào tài khoản mà chưa đăng nhập');
  }],
  ['ô nhập sai và ô bắt buộc báo đúng cho trình đọc màn hình (10-5)', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const f = page.locator('form[data-post]');
    await f.locator('[name=category]').selectOption('thanh-ly');
    await f.locator('[type=submit]').click();
    const title = f.locator('[name=title]');
    await f.locator('[name=title][aria-invalid=true]').waitFor();
    x.same(await page.locator('[aria-invalid=""]').count(), 0, 'Thuộc tính aria-invalid để trống');
    x.ok((await f.locator('[data-field=title]').textContent()).includes(x.t('form.required')), 'Ô bắt buộc không có chữ "bắt buộc"');
    await title.fill('Bàn học');
    await title.blur();
    await f.locator('[type=submit]').click();
    x.same(await title.getAttribute('aria-invalid'), null, 'Ô đã sửa đúng');
  }],
];
