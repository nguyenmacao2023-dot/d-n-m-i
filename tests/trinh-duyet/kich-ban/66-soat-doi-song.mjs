// Soát khu Đời sống (31/12/2026): kiểu số theo ngôn ngữ, để trang mở qua giao thừa, trang không tìm thấy chỉ đúng chỗ, chữ "Rất to", Sen không che chuông.
const NIGHT = Date.parse('2026-12-31T15:58:30Z'); // 23:58:30 giờ Macao
const GOAL = { name: 'Xây nhà cho bố mẹ', target: 400000000, currency: 'VND', sends: [{ id: 's1', date: '2026-11-01', amount: 16900000 }, { id: 's2', date: '2026-12-01', amount: 20000000 }] };
const BOOK = { days: { '2026-12-01': { k: 'ngay', h: 8, ot: 0 }, '2026-12-02': { k: 'dem', h: 8, ot: 2.5 } }, set: { per: 'giờ', rate: '1234.5', times: '1.2', shift: '8', week: '6', payDay: '5' }, paid: {} };
const store = { demo: true, 'papers:khach': [{ id: 'p1', kind: 'ho-chieu', date: '2027-01-05', name: '' }], 'goal:khach': GOAL, 'lich-ca': BOOK };

export default [
  ['Đời sống: để trang mở qua giao thừa thì ngày tự sang năm mới, đang gõ dở thì không bị giật mất ô', async (x) => {
    const page = await x.open('#/gioi-thieu', { store });
    await page.clock.install({ time: NIGHT });
    const origin = await page.evaluate(() => location.origin);
    const main = async () => (await page.locator('#main').innerText()).replace(/\s+/g, ' ').toLowerCase();
    for (const [path, before, after] of [
      ['#/giay-to', x.t('paper.left', { n: 5 }), x.t('paper.left', { n: 4 })],
      ['#/macao-cua-toi', x.t('paper.left', { n: 5 }), x.t('paper.left', { n: 4 })],
      ['#/muc-tieu', '01/12', x.t('mt.monthNone')],
    ]) {
      await page.clock.setFixedTime(NIGHT).catch(() => {});
      await page.goto(`${origin}/?${path.slice(2)}${path}`);
      await x.ready(page);
      await x.until(async () => (await main()).includes(before.toLowerCase()), `${path}: trước nửa đêm phải có "${before}"`);
      await page.clock.setFixedTime(NIGHT + 150000);
      await page.clock.runFor(31000);
      await x.until(async () => (await main()).includes(after.toLowerCase()), `${path}: sau nửa đêm phải có "${after}": ${await main()}`);
    }
    await page.clock.setFixedTime(NIGHT);
    await page.goto(`${origin}/?ca#/lich-ca`);
    await x.ready(page);
    const day = () => page.locator('#main .ca-day.is-today, #main .ca-day[aria-current]').count();
    x.same(await day(), 1, 'Tháng 12 có ô hôm nay');
    await page.locator('#main [name=rate]').fill('60');
    await page.clock.setFixedTime(NIGHT + 150000);
    await page.clock.runFor(31000);
    await x.until(async () => (await day()) === 0, 'Sang tháng 1 mà tháng 12 vẫn ghi hôm nay');
    x.same(await page.locator('#main [name=rate]').inputValue(), '60', 'Ô đang gõ');
  }],
  ['Công cụ tiền viết số theo ngôn ngữ: tiếng Việt, Indonesia 9.000; tiếng Anh 9,000; số thập phân đã lưu mở lại vẫn đúng', async (x) => {
    for (const [lang, whole, rate, money] of [['vi', '9.000', '1.234,5', '9.000 MOP'], ['id', '9.000', '1.234,5', '9.000 MOP'], ['en', '9,000', '1,234.5', '9,000 MOP']]) {
      const page = await x.open('#/tinh-luong?luong=9000', { lang, store });
      x.same(await page.locator('#main [name=amount]').inputValue(), whole, `${lang}: ô lương`);
      x.ok((await page.locator('#main [data-result]').innerText()).replace(/\s+/g, ' ').includes(money), `${lang}: kết quả`);
      await x.go(page, '#/lich-ca');
      x.same(await page.locator('#main [name=rate]').inputValue(), rate, `${lang}: mức lương trong lịch ca`);
      await page.locator('#main [name=rate]').focus();
      await page.locator('#main [name=shift]').focus();
      x.same(await page.locator('#main [name=rate]').inputValue(), rate, `${lang}: chạm vào rồi thôi thì số giữ nguyên`);
      await page.context().close();
    }
  }],
  ['Trang không tìm thấy trong khu Đời sống dẫn về đúng danh sách của nó', async (x) => {
    const page = await x.open('#/dia-diem/khong-co', { store });
    for (const [path, back] of [['#/dia-diem/khong-co', '#/dia-diem'], ['#/co-quan/khong-co', '#/co-quan'], ['#/phap-luat/khong-co', '#/phap-luat'], ['#/su-kien/khong-co', '#/su-kien'], ['#/xe-buyt/tuyen/khong-co', '#/xe-buyt']]) {
      await x.go(page, path);
      await page.locator(`#main .state a.btn[href="${back}"]`).waitFor({ timeout: 5000 });
    }
  }],
  ['Chữ Rất to ở máy 360px: không tràn ngang, ô tỷ giá không đè nhau, nút Chỉ đường còn trong màn hình', async (x) => {
    for (const lang of ['vi', 'id', 'tl']) {
      const page = await x.open('#/ty-gia', { lang, width: 360, store: { ...store, textSize: 'rat-to' } });
      await page.locator('#main .rates-board .rate').first().waitFor();
      const boxes = await page.locator('#main .rates-board .rate').evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); return [e.scrollWidth - e.clientWidth, Math.round(r.left), Math.round(r.right)]; }));
      x.ok(boxes.every(([over, left, right]) => over <= 1 && left >= 0 && right <= 360), `${lang} ô tỷ giá: ${JSON.stringify(boxes)}`);
      for (const path of ['#/song-o-macao', '#/tuan-dau', '#/co-quan/lao-dong', '#/thoi-tiet', '#/danh-muc']) {
        await x.go(page, path);
        await page.locator('#main h1, #main h2').first().waitFor();
        const right = await page.locator('#main a, #main button').evaluateAll((all) => Math.max(...all.filter((e) => e.offsetParent && !e.closest('.chips, .hot-row, .leaflet-container')).map((e) => Math.round(e.getBoundingClientRect().right))));
        x.ok(right <= 360, `${lang} ${path}: nút ra ngoài màn hình tới ${right}px`);
      }
      await page.context().close();
    }
  }],
  ['Bấm đúp nút Lưu ở đáy bảng: chỉ ghi một lần và ở lại trang, không rơi trúng thanh dưới', async (x) => {
    const page = await x.open('#/muc-tieu', { width: 360, store });
    await page.locator('#main [data-add]').click();
    await page.locator('.sheet [name=amount]').fill('5.000.000');
    await page.waitForTimeout(400);
    const box = await page.locator('.sheet [type=submit]').boundingBox();
    await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2, { delay: 40 });
    await x.until(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('ctm17:goal:khach')).sends.length)) === 3, 'Ghi đúng một lần');
    await page.waitForTimeout(500);
    x.same(await page.evaluate(() => location.hash), '#/muc-tieu', 'Bị đưa sang trang khác');
    await page.locator('nav a[href="#/song-o-macao"]').first().click();
    await page.waitForFunction(() => location.hash === '#/song-o-macao');
  }],
  ['Lương thật của nghề mình: Sen đứng yên, không che chuông thông báo', async (x) => {
    const page = await x.open('#/luong-nghe', { width: 360, store });
    const bell = page.locator('#main .page-head .icon-btn, #main .page-head a').last();
    await bell.waitFor();
    x.ok(await bell.evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.right - 6, r.top + r.height / 2)); }), 'Có thứ che chuông');
  }],
];
