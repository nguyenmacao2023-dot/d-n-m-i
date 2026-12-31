// Trạm xe buýt trên bản đồ: bật lên thì thấy chấm trạm, bấm vào ra tên, mã trạm, các tuyến và đường đi tới đó.
const at = async (page) => { await page.context().grantPermissions(['geolocation']); await page.context().setGeolocation({ latitude: 22.2147, longitude: 113.5494, accuracy: 10 }); };

export default [
  ['bản đồ: nút Xe buýt hiện trạm, bấm trạm thấy tên, mã, tuyến; chỉ đường được; tải lại vẫn còn', async (x) => {
    const page = await x.open('#/ban-do');
    x.same(await page.locator('.vm-stop').count(), 0, 'Chưa bật mà đã có trạm');
    await page.click('[data-bus]');
    await x.until(async () => await page.locator('.vm-stop').count() > 0, 'Bật Xe buýt mà không thấy trạm');
    x.same(await page.locator('[data-bus]').getAttribute('aria-pressed'), 'true', 'Nút không báo đang bật');
    await page.locator('.vm-stop').first().press('Enter');
    const card = page.locator('[data-chosen]');
    await card.locator('[data-stop-go]').waitFor();
    const code = (await card.locator('[data-stop-code]').innerText()).trim();
    x.ok(/[MTC]\d+/.test(code), `Không có mã trạm: ${code}`);
    x.ok(await card.locator('.vm-lines .bus-no').count() > 0, 'Không có tuyến nào');
    const id = code.match(/[MTC]\d+/)[0];
    x.same(await card.locator('a[href^="#/xe-buyt/tram/"]').getAttribute('href'), `#/xe-buyt/tram/${id}`, 'Liên kết trạm sai');
    await page.reload(); await x.ready(page);
    await x.until(async () => (await page.locator('[data-chosen] [data-stop-code]').count()) > 0 && (await page.locator('[data-chosen] [data-stop-code]').innerText()).includes(id), 'Tải lại mất trạm đang chọn');
    await page.click('[data-chosen] [data-stop-go]');
    await page.locator('dialog[open] [data-dir]').waitFor();
    await page.keyboard.press('Escape'); await page.locator('dialog[open]').waitFor({ state: 'detached' });
    await page.click('[data-chosen] [data-unpick]');
    await page.click('[data-bus]');
    await x.until(async () => await page.locator('.vm-stop').count() === 0, 'Tắt rồi mà còn trạm');
    x.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Tràn ngang');
  }],
  ['bản đồ: đã cho xem vị trí thì bật Xe buýt chỉ ngay trạm gần nhất, ghi còn bao xa', async (x) => {
    const page = await x.open('#/ban-do');
    await at(page);
    await page.click('[data-here]');
    await page.locator('.vm-me').waitFor();
    await page.click('[data-bus]');
    const card = page.locator('[data-chosen]');
    await card.locator('[data-stop-go]').waitFor();
    const text = await card.innerText();
    x.ok(text.includes(x.t('vm.busNearest')) && /\d+ m/.test(text), `Không nói trạm gần nhất: ${text}`);
  }],
  // Ảnh trạm lấy thẳng từ máy chủ Cục Giao thông (bộ khung trả một ảnh giả thay cho họ).
  ['bản đồ: bấm một trạm thấy ảnh trạm của Cục Giao thông, ghi nguồn; trang trạm cũng có; trạm thiếu ảnh thì không để khung trống', async (x) => {
    const page = await x.open('#/ban-do');
    await page.click('[data-bus]');
    await x.until(async () => await page.locator('.vm-stop').count() > 0, 'Bật Xe buýt mà không thấy trạm');
    await page.locator('.vm-stop').first().press('Enter');
    const card = page.locator('[data-chosen]');
    const id = (await card.locator('[data-stop-code]').innerText()).match(/[MTC]\d+/)[0];
    await card.locator('.stop-photo img').waitFor();
    x.same(await card.locator('.stop-photo img').getAttribute('src'), `https://www.dsat.gov.mo/bres/bus_stop_img/${id.toLowerCase()}_1.jpg`, 'Sai địa chỉ ảnh');
    x.ok((await card.locator('.stop-photo figcaption').innerText()).includes('DSAT'), 'Không ghi nguồn');
    x.same(await card.locator('.stop-photo figcaption a').getAttribute('href'), 'https://www.dsat.gov.mo', 'Không dẫn về trang của Cục');
    await x.go(page, `#/xe-buyt/tram/${id}`);
    await page.locator('.bus-stop .stop-photo img').waitFor();
    await page.route('**/bres/bus_stop_img/**', (route) => route.fulfill({ contentType: 'image/jpeg', body: 'không phải ảnh' }));
    await x.go(page, '#/xe-buyt/tram/M109');
    await x.until(async () => await page.locator('.bus-stop .stop-photo').count() === 1 && !(await page.locator('.bus-stop .stop-photo').isVisible()), 'Ảnh hỏng mà khung vẫn hiện');
  }],
];
