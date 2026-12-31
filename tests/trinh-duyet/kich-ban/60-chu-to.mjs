// Cỡ chữ tự chọn trong Cài đặt (js/core/text-size.js, css/modes.css).
const zoomOf = (page, pick = '#main') => page.evaluate((s) => Number(getComputedStyle(document.querySelector(s)).zoom), pick);
const pages = ['#/', '#/danh-muc/viec-lam', '#/song-o-macao', '#/kham-pha', '#/ban-do', '#/tai-khoan/cai-dat'];

export default [
  ['Cài đặt: chọn To, Rất to thì nội dung phóng lên, thanh dưới giữ cỡ; tải lại vẫn giữ; chọn Thường thì về như cũ', async (x) => {
    const page = await x.open('#/tai-khoan/cai-dat', { width: 390 });
    x.same(await page.locator('#main [data-action=textSize]').allTextContents(), ['Thường', 'To', 'Rất to'], 'Ba nút cỡ chữ');
    x.same([await zoomOf(page), await page.locator('#main [data-action=textSize][aria-pressed=true]').getAttribute('data-id')], [1, 'thuong'], 'Mặc định');
    const navHeight = () => page.locator('#nav').evaluate((e) => e.getBoundingClientRect().height);
    const nav = await navHeight();
    for (const [id, zoom] of [['to', 1.12], ['rat-to', 1.25]]) {
      await page.locator(`#main [data-action=textSize][data-id=${id}]`).click();
      await page.locator(`#main [data-action=textSize][data-id=${id}][aria-pressed=true]`).waitFor();
      x.same([await zoomOf(page), await navHeight()], [zoom, nav], `Chọn ${id}`);
    }
    await page.reload();
    await x.ready(page);
    x.same([await zoomOf(page), await page.evaluate(() => document.documentElement.dataset.chu)], [1.25, 'rat-to'], 'Sau khi tải lại');
    await page.locator('#main [data-action=textSize][data-id=thuong]').click();
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-chu'));
    x.same(await zoomOf(page), 1, 'Về cỡ thường');
  }],
  ['máy hẹp 320px: Rất to chỉ phóng như To; ba ngôn ngữ, hai cỡ, các trang chính không trượt ngang', async (x) => {
    for (const [lang, width, size, zoom] of [['vi', 320, 'rat-to', 1.12], ['vi', 360, 'rat-to', 1.25], ['en', 360, 'rat-to', 1.25], ['zh-CN', 360, 'to', 1.12], ['en', 320, 'to', 1.12]]) {
      const page = await x.open('#/', { lang, width, store: { textSize: size } });
      x.same(await zoomOf(page), zoom, `${width}px ${size}`);
      for (const path of pages) {
        await x.go(page, path);
        const wide = await page.evaluate(() => { scrollTo(40, 0); const moved = scrollX; scrollTo(0, 0); return moved; });
        x.same(wide, 0, `Trượt ngang được ở ${path}, ${lang} ${width}px ${size}`);
      }
      await page.context().close();
    }
  }],
  ['bảng trượt cũng phóng theo; bản đồ giữ đúng cỡ để chạm ghim không lệch', async (x) => {
    const page = await x.open('#/tai-khoan/cai-dat', { store: { textSize: 'to' } });
    await page.locator('#main [data-action=lang]').click();
    await page.locator('#sheet[open]').waitFor();
    x.same(await zoomOf(page, '#sheet'), 1.12, 'Bảng chọn ngôn ngữ');
    await page.keyboard.press('Escape');
    await x.go(page, '#/ban-do');
    await page.locator('.leaflet-container').first().waitFor();
    const net = await page.locator('.leaflet-container').first().evaluate((e) => { let z = 1; for (let n = e; n; n = n.parentElement) z *= Number(getComputedStyle(n).zoom) || 1; return Math.round(z * 100) / 100; });
    x.same(net, 1, 'Độ phóng thật của bản đồ');
  }],
];
