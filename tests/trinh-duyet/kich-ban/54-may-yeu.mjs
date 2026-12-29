// Máy yếu và mạng yếu: rơi tệp lúc mở ứng dụng, và bộ nhớ khi đi qua lại giữa các trang.
export default [
  ['rơi mất js/boot.js: khung chờ đổi thành lời báo có nút Tải lại, bấm là vào được', async (x) => {
    x.allow(/boot\.js/);
    const page = await x.open('#/');
    let down = true;
    await page.context().route('**/js/boot.js', (route) => (down ? route.abort('failed') : route.fallback()));
    await page.reload();
    const button = page.locator('#main [role=alert] button');
    await button.waitFor();
    x.same(await page.locator('#main [data-cho]').count(), 0, 'Khung chờ còn đứng đó');
    down = false;
    await button.click();
    await x.ready(page);
  }],
  ['vào ra trang Chợ nhiều lần: trang cũ được giải phóng, không dồn trong bộ nhớ', async (x) => {
    const page = await x.open('#/');
    await page.evaluate(() => { window.__old = []; });
    for (let i = 0; i < 5; i += 1) {
      await page.locator('#main [data-day-banner]').waitFor();
      await page.evaluate(() => window.__old.push(new WeakRef(document.querySelector('#main [data-day-banner]'))));
      await x.go(page, '#/cau-noi');
      await x.go(page, '#/');
    }
    const cdp = await page.context().newCDPSession(page);
    const alive = async () => { await cdp.send('HeapProfiler.collectGarbage'); return page.evaluate(() => window.__old.filter((r) => r.deref()).length); };
    // Được giữ tối đa một bản: khối "Hôm nay" còn nhớ trang Chợ vừa rời.
    await x.until(async () => await alive() <= 1, 'Trang Chợ cũ vẫn nằm trong bộ nhớ sau 5 lần vào ra');
    // Gỡ đúng người nghe cũ thôi: banner đang hiện vẫn đổi theo buổi.
    await page.evaluate(() => { document.querySelector('#main [data-day-banner] .db-track').dataset.cu = '1'; window.dispatchEvent(new Event('ctm17:period')); });
    x.same(await page.locator('#main .db-track[data-cu]').count(), 0, 'Banner đang hiện không đổi khi sang buổi khác');
  }],
  ['vào ra Câu nói nhiều lần: trang cũ được giải phóng, không dồn trong bộ nhớ', async (x) => {
    const page = await x.open('#/');
    await page.evaluate(() => { window.__old = []; });
    for (let i = 0; i < 4; i += 1) {
      await x.go(page, '#/cau-noi');
      await page.evaluate(() => window.__old.push(new WeakRef(document.querySelector('#main .phrases'))));
      await x.go(page, '#/');
    }
    const cdp = await page.context().newCDPSession(page);
    const alive = async () => { await cdp.send('HeapProfiler.collectGarbage'); return page.evaluate(() => window.__old.filter((r) => r.deref()).length); };
    await x.until(async () => await alive() === 0, 'Trang Câu nói cũ vẫn nằm trong bộ nhớ');
  }],
];

