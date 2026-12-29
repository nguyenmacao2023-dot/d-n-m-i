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
];
