// Rơi tệp của một trang: Safari nhớ lỗi cũ, nên "Thử lại" phải tải lại cả ứng dụng khi mạng đã về.
export default [
  ['rơi tệp một trang: còn mất mạng thì giữ ứng dụng, mạng về thì Thử lại mở được trang', async (x) => {
    x.allow(/pay\.js/, /dynamically imported module/, /ERR_FAILED/);
    const page = await x.open('#/');
    // Giả lập Safari: đã hỏng một lần thì lệnh import còn hỏng tới khi trang được tải lại, dù mạng đã về (fetch vẫn lấy được tệp).
    let down = true;
    let stuck = true;
    page.on('request', (r) => { if (r.resourceType() === 'document') stuck = false; });
    await page.context().route('**/js/pages/pay.js', (route) => (down || (stuck && route.request().resourceType() === 'script') ? route.abort('failed') : route.fallback()));
    await page.evaluate(() => { globalThis.chuaTaiLai = true; location.hash = '#/tinh-luong'; });
    const retry = page.locator('#main [data-action=retry]');
    await retry.waitFor();
    await retry.click(); // vẫn mất mạng: không được tải lại
    await page.waitForTimeout(400);
    await retry.waitFor();
    x.ok(await page.evaluate(() => globalThis.chuaTaiLai), 'Tải lại khi còn mất mạng');
    down = false;
    await retry.click();
    await page.waitForFunction(() => !globalThis.chuaTaiLai);
    await x.ready(page);
    await retry.waitFor({ state: 'detached' });
    await page.locator('#main form, #main input').first().waitFor();
  }],
];
