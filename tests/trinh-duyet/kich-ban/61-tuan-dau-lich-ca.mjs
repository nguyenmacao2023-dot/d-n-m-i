// Tuần đầu của bạn (thẻ ở Đời sống + trang #/tuan-dau) và Lịch ca, sổ công (#/lich-ca). Cả hai chỉ lưu trên máy.
import { WHO } from '../may-chu-gia.mjs';

const stored = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(`ctm17:${k}`)), key);
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Macau' }).format(new Date());

export default [
  ['Tuần đầu: thẻ ở Đời sống đếm việc, đánh dấu thì nhớ sau khi tải lại, liên kết nào cũng mở được trang thật', async (x) => {
    const page = await x.open('#/song-o-macao', { user: WHO.minh });
    const card = page.locator('#main .week-card');
    await card.waitFor();
    const at = await page.evaluate(() => ['.city', '.week-card', '.gem-group'].map((s) => document.querySelector(`#main ${s}`).getBoundingClientRect().top));
    x.ok(at[0] < at[1] && at[1] < at[2], `Thẻ phải nằm dưới thẻ thời tiết, trên các nhóm: ${at.map(Math.round)}`);
    x.ok((await card.innerText()).includes(x.t('td.count', { n: 0, total: 14 })), await card.innerText());
    await card.locator('a').click();
    await page.waitForFunction(() => location.hash === '#/tuan-dau');
    await page.locator('#main .td-week').first().waitFor();
    x.same(await page.locator('#main .td-week').count(), 2, 'Hai chặng');
    x.same(await page.locator('#main [data-task]').count(), 14, 'Số việc');
    await page.locator('#main [data-task="the-xanh"] [data-done]').check();
    await page.locator('#main [data-task="so-khan"] [data-done]').check();
    x.ok((await page.locator('#main [data-progress]').innerText()).includes(x.t('td.count', { n: 2, total: 14 })), 'Thanh tiến độ ở trang');
    x.same((await stored(page, 'tuan-dau')).done.sort(), ['so-khan', 'the-xanh'], 'Lưu trên máy');
    await page.reload();
    await page.locator('#main [data-task="the-xanh"].is-done').waitFor();
    x.same(await page.locator('#main [data-done]:checked').count(), 2, 'Sau khi tải lại');
    // Mọi liên kết trong trang phải tới một trang có thật (không phải trang "không tìm thấy").
    const links = [...new Set(await page.locator('#main .td-links a').evaluateAll((all) => all.map((a) => a.getAttribute('href'))))];
    x.ok(links.length >= 15, `Ít liên kết: ${links.length}`);
    for (const href of links) {
      await x.go(page, href);
      await page.locator('#main h1, #main h2').first().waitFor();
      x.ok(!(await page.locator('#main').innerText()).includes(x.t('error.notFound')), `${href}: không tìm thấy`);
    }
    await x.go(page, '#/song-o-macao');
    x.ok((await card.innerText()).includes(x.t('td.count', { n: 2, total: 14 })) && (await card.innerText()).includes(x.t('td.hop-dong.t')), await card.innerText());
    x.same(await card.locator('progress').evaluate((e) => [e.value, e.max]), [2, 14], 'Thanh tiến độ ở thẻ');
  }],
  ['Tuần đầu: bấm Ẩn thì thẻ biến mất, vẫn vào được từ Tất cả chức năng và bật lại được; làm xong hết thì thẻ tự ẩn', async (x) => {
    const page = await x.open('#/song-o-macao', { user: WHO.minh, width: 360 });
    await page.locator('#main .week-card [data-week-hide]').click();
    await page.locator('#main .week-card').waitFor({ state: 'detached' });
    await page.reload();
    await page.locator('#main .gem-group').first().waitFor();
    x.same(await page.locator('#main .week-card').count(), 0, 'Ẩn rồi mà tải lại vẫn hiện');
    await x.go(page, '#/danh-muc');
    await page.locator('#main a.func[href="#/tuan-dau"]').click();
    await page.locator('#main [data-card-switch] [data-card=show]').click();
    await page.locator('#main [data-card-switch] [data-card=hide]').waitFor();
    await x.go(page, '#/song-o-macao');
    await page.locator('#main .week-card').waitFor();
    await x.go(page, '#/tuan-dau');
    for (const box of await page.locator('#main [data-done]').all()) await box.check();
    x.ok((await page.locator('#main [data-progress]').innerText()).includes(x.t('td.allDone')), 'Lời chúc khi xong hết');
    x.same(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'Tràn ngang 360');
    await x.go(page, '#/song-o-macao');
    await page.locator('#main .gem-group').first().waitFor();
    x.same(await page.locator('#main .week-card').count(), 0, 'Xong hết thì thẻ tự ẩn');
  }],
  ['Lịch ca: ghi ca ngày, ca tự nhập có tăng ca và ngày nghỉ; tổng tháng và lương tạm tính đúng; so với số chủ trả', async (x) => {
    const page = await x.open('#/lich-ca', { user: WHO.minh });
    const iso = today();
    const [ym, d] = [iso.slice(0, 7), Number(iso.slice(8))];
    const days = [d, d > 3 ? d - 1 : d + 1, d > 3 ? d - 2 : d + 2].map((n) => `${ym}-${String(n).padStart(2, '0')}`);
    const set = async (day, kind, h, ot) => {
      await page.locator(`#main [data-day="${day}"]`).click();
      const form = page.locator('#sheet [data-ca-day]');
      await form.locator(`[name=k][value=${kind}]`).check();
      if (h !== undefined) await form.locator('[name=h]').fill(h);
      if (ot !== undefined) await form.locator('[name=ot]').fill(ot);
      await form.locator('[type=submit]').click();
      await page.locator('#sheet[open]').waitFor({ state: 'detached' });
    };
    x.ok((await page.locator('#main [data-result]').innerText()).includes(x.t('ca.start')), 'Chưa nhập lương thì chưa ra số');
    await set(days[0], 'ngay'); // điền sẵn 8 giờ
    await set(days[1], 'gio', '10', '2,5');
    await set(days[2], 'nghi');
    x.same(await page.locator('#main .ca-board b').allInnerTexts(), ['2', '1', '18', '2,5'], 'Ngày làm, ngày nghỉ, giờ thường, giờ tăng ca');
    x.same(await page.locator('#main .ca-day.is-ngay, #main .ca-day.is-gio, #main .ca-day.is-nghi').count(), 3, 'Ba ngày đã tô màu');
    await page.locator('#main [name=rate]').fill('50');
    // Chưa có hệ số tăng ca: chỉ tính giờ thường và nói rõ là chưa cộng tiền tăng ca. Không có sẵn hệ số nào.
    x.same(await page.locator('#main [name=times]').inputValue(), '', 'Hệ số tăng ca không được có sẵn');
    await page.locator('#main [data-need-times]').waitFor();
    x.same((await page.locator('#main [data-total]').innerText()).replace(/\s/g, ''), '900MOP', 'Chỉ giờ thường');
    await page.locator('#main [name=times]').fill('1,5');
    await page.waitForFunction(() => !document.querySelector('#main [data-need-times]'));
    x.same((await page.locator('#main [data-total]').innerText()).replace(/\s/g, ''), '1.087,5MOP', '18 × 50 + 2,5 × 50 × 1,5');
    await page.locator('#main [name=paid]').fill('1000');
    await page.locator('#main [data-gap=less]').waitFor();
    x.ok((await page.locator('#main [data-gap]').innerText()).includes('87,5'), await page.locator('#main [data-gap]').innerText());
    x.ok(await page.locator('#main [data-gap] a[href="#/co-quan/lao-dong"]').count(), 'Thiếu lương thì chỉ chỗ hỏi');
    for (const href of ['#/tinh-luong', '#/phap-luat/tang-ca']) x.ok(await page.locator(`#main a[href="${href}"]`).count(), `Thiếu liên kết ${href}`);
    x.ok((await page.locator('#main .only-here').innerText()).includes('chỉ nằm trên máy này'), 'Phải nói rõ chỉ lưu trên máy');
    // Tải lại: ca, lương và số chủ trả còn nguyên.
    await page.reload();
    await page.locator('#main .ca-day.is-gio').waitFor();
    x.same([await page.locator('#main [name=rate]').inputValue(), await page.locator('#main [name=times]').inputValue(), await page.locator('#main [name=paid]').inputValue()], ['50', '1,5', '1.000'], 'Các ô sau khi tải lại');
    x.same((await page.locator('#main [data-total]').innerText()).replace(/\s/g, ''), '1.087,5MOP', 'Lương tạm tính sau khi tải lại');
    x.same(Object.keys((await stored(page, 'lich-ca')).days).sort(), [...days].sort(), 'Sổ trên máy');
    // Xóa một ngày; sang tháng khác thì tổng về 0.
    await page.locator(`#main [data-day="${days[1]}"]`).click();
    await page.locator('#sheet [data-clear]').click();
    await x.until(async () => (await page.locator('#main .ca-board b').allInnerTexts()).join() === '1,1,8,0', 'Xóa ngày mà tổng không đổi');
    await page.locator('#main [data-step="1"]').click();
    await x.until(async () => (await page.locator('#main .ca-board b').allInnerTexts()).join() === '0,0,0,0', 'Tháng sau phải trống');
    x.same(await page.locator('#main [name=paid]').inputValue(), '', 'Số chủ trả là của từng tháng');
  }],
  ['Lịch ca: số giờ sai thì báo, không lưu; lương tháng tính được tiền tăng ca; không tràn ngang, cỡ chữ Rất to vẫn bấm được', async (x) => {
    const page = await x.open('#/lich-ca', { user: WHO.minh, width: 360, store: { textSize: 'rat-to' } });
    const iso = today();
    await page.locator(`#main [data-day="${iso}"]`).click();
    const form = page.locator('#sheet [data-ca-day]');
    await form.locator('[type=submit]').click();
    x.same(await form.locator('[data-problem]').innerText(), x.t('ca.needPick'), 'Chưa chọn ca');
    await form.locator('[name=k][value=gio]').check();
    await form.locator('[name=h]').fill('30');
    await form.locator('[type=submit]').click();
    x.same(await form.locator('[data-problem]').innerText(), x.t('ca.badHours'), 'Quá 24 giờ');
    x.same(await stored(page, 'lich-ca'), null, 'Sai mà vẫn lưu');
    await form.locator('[name=h]').fill('8');
    await form.locator('[name=ot]').fill('2');
    await form.locator('[type=submit]').click();
    await page.locator('#main .ca-day.is-gio').waitFor();
    await page.locator('#main [name=per]').selectOption('tháng');
    await page.locator('#main [name=rate]').fill('10400');
    await page.locator('#main [name=times]').fill('1,5');
    // 10.400 một tháng, 8 giờ × 6 ngày: 50 một giờ; 2 giờ tăng ca × 1,5 = 150.
    await x.until(async () => (await page.locator('#main [data-total]').innerText()).replace(/\s/g, '') === '10.550MOP', `Lương tháng: ${await page.locator('#main [data-result]').innerText()}`);
    for (const width of [320, 360]) { await page.setViewportSize({ width, height: 780 }); x.same(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Tràn ngang ${width}`); }
    x.same(await page.locator('#main .ca-day').evaluateAll((all) => all.filter((e) => e.getBoundingClientRect().height < 44 || e.getBoundingClientRect().width < 38).length), 0, 'Ô ngày quá nhỏ');
  }],
];
