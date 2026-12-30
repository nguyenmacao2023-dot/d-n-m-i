// Chữ và số trên màn chính theo đúng ngôn ngữ đang chọn.
export default [
  // Giao diện tiếng Filipino, Indonesia: chữ của ứng dụng đổi hết, số viết đúng kiểu, dữ liệu soạn sẵn đọc bản tiếng Anh, không thiếu khóa dịch.
  ...[['tl', 'Filipino', /1 MOP = 3,180 VND/, '7,100.00'], ['id', 'Bahasa Indonesia', /1 MOP = 3\.180 VND/, '7.100,00']].map(([lang, name, shape, peso]) => [`giao diện ${name}: màn chính, tỷ giá, luật, đổi ngôn ngữ`, async (x) => {
    const errors = [];
    const page = await x.open('#/', { lang });
    page.on('console', (m) => { if (m.type() === 'error' && /Thiếu bản dịch/.test(m.text())) errors.push(m.text()); });
    await x.until(async () => shape.test(await page.locator('#main').innerText()), `Trang Chợ (${lang}) không có tỷ giá dạng ${shape}`);
    x.same(await page.evaluate(() => document.documentElement.lang), lang);
    x.ok((await page.locator('body').innerText()).includes(x.t('nav.living', {}, lang)) || (await page.locator('body').innerText()).includes(x.t('nav.livingShort', {}, lang)), 'thanh dưới chưa đổi tiếng');
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/${lang}-cho.png` });
    await page.goto(page.url().replace(/#.*/, '#/ty-gia'));
    await page.locator('[data-home-line]:not([hidden])').waitFor();
    await page.fill('[data-amount=foreign]', '1000');
    await page.selectOption('[data-home]', 'PHP');
    x.same(await page.inputValue('[data-amount=vnd]'), peso);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/${lang}-ty-gia.png` });
    await page.goto(page.url().replace(/#.*/, '#/phap-luat/luong-toi-thieu'));
    await x.until(async () => /minimum wage/i.test(await page.locator('#main').innerText()), 'bài luật không hiện bản tiếng Anh');
    await page.goto(page.url().replace(/#.*/, '#/tai-khoan'));
    await page.locator('#main [data-action=lang]').first().click();
    x.same(await page.locator('[data-action=set-lang]').count(), 5);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/${lang}-ngon-ngu.png` });
    x.same(await page.locator('[data-action=set-lang][aria-pressed=true]').getAttribute('data-id'), lang);
    x.same(errors, []);
  }]),
  // Máy giả trả tỷ giá thật dạng: người đọc tiếng Trung, tiếng Anh hiểu "3.180" là ba phẩy một tám.
  ...[['vi', /1 MOP = \d{1,3}(\.\d{3})+đ/], ['zh-CN', /1 MOP = \d{1,3}(,\d{3})+ VND/], ['en', /1 MOP = \d{1,3}(,\d{3})+ VND/]].map(([lang, shape]) => [`tiền Việt ở dòng tỷ giá trang Chợ viết theo ${lang}`, async (x) => {
    const page = await x.open('#/', { lang });
    await x.until(async () => shape.test(await page.locator('#main').innerText()), `Trang Chợ (${lang}) không có tỷ giá dạng ${shape}`);
  }]),
  // Máy giả: 1 MOP = 3.180 VND, 1 USD = 25.440 VND.
  ...[['vi', ['3.180,0', '25.440', '318.000', '1.500,5', '4.771.590', '1 500,5 MOP']], ['zh-CN', ['3,180.0', '25,440', '318,000', '1,500.5', '4,771,590', '1 500.5 MOP']], ['en', ['3,180.0', '25,440', '318,000', '1,500.5', '4,771,590', '1 500.5 MOP']]].map(([lang, [mop, usd, hundred, typed, vnd, reading]]) => [`trang tỷ giá viết số theo ${lang}: bảng giá, ô quy đổi, số gõ vào; còn ghi nguồn`, async (x) => {
    const page = await x.open('#/ty-gia', { lang });
    const card = page.locator('#main [data-rates]');
    const value = (code) => card.locator(`[data-rate=${code}] [data-value]`).innerText();
    await x.until(async () => (await value('MOP')) !== '', 'Chưa có tỷ giá');
    x.same([await value('MOP'), await value('USD')], [mop, usd], 'Bảng giá');
    x.ok((await card.locator('[data-rate=MOP]').getAttribute('aria-label')).includes(`1 MOP = ${mop} VND`), 'Nhãn đọc của ô tỷ giá');
    const [from, to] = [card.locator('[data-amount=foreign]'), card.locator('[data-amount=vnd]')];
    x.same([await from.inputValue(), await to.inputValue()], ['100', hundred], 'Quy đổi 100 MOP');
    for (const text of ['1500,5', '1.500,5', '1,500.5']) { // gõ kiểu nào cũng hiểu, rời ô thì viết lại theo ngôn ngữ
      await from.fill(text);
      x.same(await to.inputValue(), vnd, `Gõ ${text}`);
      x.ok((await card.locator('[data-read]').innerText()).replaceAll('\u00a0', ' ').includes(reading), `Dòng đang tính khi gõ ${text}`);
      await from.blur();
      x.same([await from.inputValue(), await to.inputValue()], [typed, vnd], `Rời ô sau khi gõ ${text}`);
    }
    await from.fill('9999999999999');
    x.ok((await card.locator('[data-read]').innerText()).includes(lang === 'vi' ? '999.999.999.999 VND' : '999,999,999,999 VND'), 'Mức tối đa trong lời báo lỗi');
    x.same(await to.inputValue(), '', 'Số quá lớn thì không có kết quả');
    x.same(await card.locator('a[href="https://www.exchangerate-api.com"]').innerText(), 'Rates By Exchange Rate API', 'Dòng ghi nguồn');
  }]),
];
