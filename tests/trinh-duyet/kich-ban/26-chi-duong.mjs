// Chỉ đường ngay trong ứng dụng, đi như người dùng thật: không phải mở Google Maps mới thấy đường.
const TO = { lat: 22.19363, lng: 113.53995, name: 'Quảng trường Senado' };
const FAR = { lat: 22.129, lng: 113.588, name: 'Ká-Hó' };
const open = async (x, { to = TO, mode = 'transit', ...options } = {}) => {
  const page = await x.open('#/xe-buyt', options);
  await page.evaluate(async ([a, m]) => { (await import('/js/ui/directions.js')).openDirections(a, { mode: m }); }, [to, mode]);
  await page.locator('#sheet .rm-to').waitFor();
  return page;
};
const gate = (page) => page.locator('.dir-starts [data-lat]').first().click();
const lines = (page) => page.locator('#sheet .rm-line').evaluateAll((l) => l.map((p) => p.getAttribute('class').match(/is-(\w+)/)[1]));

export default [
  ['đi từ trang địa điểm: bấm Chỉ đường, chọn điểm đi, đổi cách đi; đường vẽ ngay trong bảng, không rời ứng dụng', async (x) => {
    const page = await x.open('#/dia-diem/tan-tich-thanh-phaolo');
    await page.locator('#main button, #main a').filter({ hasText: x.t('contact.directions') }).first().click();
    await page.locator('#sheet .rm-to').waitFor();
    await gate(page);
    await page.locator('.dir-trips .is-on').waitFor();
    await x.until(async () => (await lines(page)).includes('bus'), 'Chưa vẽ đường xe buýt');
    await page.locator('[data-dir-mode=walking]').click();
    await page.locator('.dir-steps li').nth(3).waitFor();
    x.ok((await lines(page)).includes('walk'), 'Chưa vẽ đường đi bộ');
    x.ok(/km/.test(await page.locator('.dir-sum').innerText()) && /phút/.test(await page.locator('.dir-sum').innerText()), 'Thiếu quãng đường và giờ đi bộ');
    await page.locator('[data-dir-mode=driving]').click();
    await x.until(async () => (await lines(page)).includes('car'), 'Chưa vẽ đường ô tô');
    x.same([page.context().pages().length, await page.evaluate(() => location.hash)], [1, '#/dia-diem/tan-tich-thanh-phaolo'], 'Vẫn ở trong ứng dụng');
    const google = new URL(await page.locator('[data-dir-go]').getAttribute('href')).searchParams;
    x.ok(google.get('origin') && google.get('destination') && google.get('travelmode') === 'driving', 'Google Maps vẫn là lựa chọn thêm');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('#sheet[open]') && !document.querySelector('.leaflet-container'));
  }],
  ['xe buýt: bấm chuyến khác thì đường vẽ đổi theo; không có tuyến thẳng thì chỉ chỗ đổi xe', async (x) => {
    const page = await open(x);
    await gate(page);
    await page.locator('[data-dir-trip="1"]').waitFor();
    const path = () => page.locator('#sheet .rm-line.is-bus').first().getAttribute('d');
    await x.until(path, 'Đường xe buýt');
    const before = await page.locator('.dir-trips .is-on .bus-no').innerText();
    await page.locator('[data-dir-trip="2"]').click();
    x.ok(await page.locator('.dir-trips .is-on .bus-no').innerText() !== before && await page.locator('.dir-trips .is-on').count() === 1, 'Chọn chuyến khác');
    await page.locator('.dir-links a').first().click();
    await page.waitForFunction(() => location.hash.startsWith('#/xe-buyt/tuyen/') && !document.querySelector('#sheet[open]'));
    const two = await open(x, { to: FAR });
    await two.locator('[data-dir-q]').fill('Tháp Macao');
    await two.locator('[data-dir-found] button').first().click();
    await two.locator('.dir-trips .bus-no.is-2').first().waitFor();
    await x.until(async () => { const l = await lines(two); return l.includes('bus') && l.includes('bus2'); }, 'Vẽ đủ hai chặng xe');
  }],
  ['chạm bản đồ là chọn được điểm đi; nơi gần thì mở sẵn cách đi bộ; phóng to bản đồ được', async (x) => {
    const page = await open(x);
    const map = page.locator('#sheet [data-route-map]');
    const box = await map.boundingBox();
    await page.mouse.click(box.x + box.width / 2 - 70, box.y + box.height / 2 + 20);
    await page.locator('.dir-start').filter({ hasText: x.t('dir.mapPoint') }).waitFor();
    await page.locator('[data-dir-mode=walking][aria-current]').waitFor();
    await page.locator('.dir-steps li').first().waitFor();
    await page.locator('[data-map-size]').click();
    x.ok((await map.boundingBox()).height > box.height + 100, 'Bản đồ to ra');
  }],
  ['vị trí của tôi: chỉ hỏi khi bấm; được phép rồi thì lần sau tự lấy; máy ở ngoài Macao thì nói rõ', async (x) => {
    const page = await open(x);
    x.same(await page.locator('[data-dir-here]').getAttribute('aria-pressed'), 'false', 'Chưa cho phép thì chưa lấy vị trí');
    await page.context().grantPermissions(['geolocation']);
    await page.context().setGeolocation({ latitude: 21.03, longitude: 105.85 });
    await page.locator('[data-dir-here]').click();
    await page.locator('#sheet .notice-warn').filter({ hasText: x.t('dir.outside') }).waitFor();
    await page.context().setGeolocation({ latitude: 22.19755, longitude: 113.54092 });
    await page.locator('[data-dir-here]').click();
    await page.locator('[data-dir-here][aria-pressed=true]').waitFor();
    await page.locator('#sheet .vm-me').waitFor();
    await page.locator('.dir-sum').waitFor();
    await page.reload();
    await x.ready(page);
    await page.evaluate(async (a) => { (await import('/js/ui/directions.js')).openDirections(a); }, TO);
    await page.locator('[data-dir-here][aria-pressed=true]').waitFor();
    await page.locator('.dir-sum').waitFor();
  }],
  ['không tải được mạng đường: nói rõ và vẫn còn xe buýt, Google Maps', async (x) => {
    x.allow(/duong-di\.json/, /Failed to load resource/);
    const page = await x.open('#/xe-buyt');
    await page.route('**/duong-di.json', (r) => r.fulfill({ status: 503, body: '' }));
    await page.evaluate(async (a) => { (await import('/js/ui/directions.js')).openDirections(a, { mode: 'walking' }); }, TO);
    await gate(page);
    await page.locator('[data-dir-out]').filter({ hasText: x.t('dir.failed') }).waitFor();
    x.ok((await page.locator('[data-dir-go]').getAttribute('href')).includes('origin='), 'Google Maps vẫn mở được');
    await page.locator('[data-dir-mode=transit]').click();
    await page.locator('.dir-trips li').first().waitFor();
  }],
  ['bảng chỉ đường gọn trên màn hẹp, ba ngôn ngữ, sáng và tối; bản đồ thấy ngay không phải cuộn', async (x) => {
    for (const [lang, width, theme] of [['vi', 320, 'dark'], ['en', 320, 'light'], ['zh-CN', 360, 'dark'], ['vi', 360, 'light']]) {
      const page = await open(x, { lang, width, height: 729, store: { theme, mode: 'basic' } });
      await gate(page);
      for (const mode of ['transit', 'walking', 'driving']) {
        await page.locator(`[data-dir-mode=${mode}]`).click();
        await page.locator('#sheet .rm-line').first().waitFor({ state: 'attached' });
        const bad = await page.evaluate(() => {
          const sheet = document.querySelector('#sheet');
          const map = document.querySelector('.dir-map').getBoundingClientRect();
          const wide = [...sheet.querySelectorAll('.dir-steps *, .dir-trips *, .dir-apps *, .chips-fit *')].filter((e) => e.getBoundingClientRect().right > sheet.getBoundingClientRect().right + 0.5).length;
          return [sheet.scrollWidth > sheet.clientWidth && 'tràn ngang', wide && `${wide} phần thò ra`, Math.min(map.bottom, innerHeight) - map.top < 200 && 'bản đồ bị khuất'].filter(Boolean);
        });
        x.same(bad, [], `${lang} ${width} ${mode}`);
      }
      await page.context().close();
    }
  }],
];
