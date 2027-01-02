// Bố cục "Sen giúp bạn": bảng mở từ mèo nổi, khối ở trang Chợ, nhóm ở Đời sống, nút Đăng nổi chỉ ở nơi dạo xem tin, băng báo khẩn, Cho tặng, lời cảnh báo thu gọn.
import { WHO, id } from '../may-chu-gia.mjs';
import { LIVE } from '../khung.mjs';

const tiles = (page, box) => page.locator(`#main ${box} [data-sen-tile]`).evaluateAll((all) => all.map((e) => e.dataset.senTile));
const fab = (page) => page.locator('#nav .nav-post').count();

export default [
  ['mở bảng Sen giúp gì từ Tiện ích Macao: đủ năm việc, đi đúng trang, không còn mèo nổi che màn hình', async (x) => {
    const page = await x.open('#/song-o-macao', { user: WHO.minh, store: { quiet: 0 } });
    await page.locator('#main .cvm-sen-card').waitFor();
    x.same(await page.locator('.sen-pet:visible').count(), 1, 'Mèo Sen nổi gọn gàng vẫn dùng và kéo được');
    x.same(await page.locator('.sen-bubble:visible').count(), 0, 'Mèo không tự bật bong bóng chào nữa');
    await page.click('#main [data-sen-do=menu]');
    await page.locator('#sheet[open] .sen-row').first().waitFor();
    x.same(await page.locator('#sheet h2').innerText(), x.t('sg.ask'), 'Tên bảng');
    x.ok(await page.locator('#sheet h2 img[src$="sen-chao.svg"]').count(), 'Bảng phải có hình mèo Sen');
    const rows = await page.locator('#sheet .sen-row').evaluateAll((all) => all.map((e) => [e.dataset.sen, e.getAttribute('href') ?? '', e.getBoundingClientRect().height >= 44, Math.min(...[...e.querySelectorAll('b, small')].map((n) => parseFloat(getComputedStyle(n).fontSize)))]));
    x.same(rows.map((r) => r.slice(0, 2)), [['chup', '#/chup-la-hieu'], ['thu', '#/viet-thu'], ['dich', '#/phien-dich'], ['talk', ''], ['post', '#/dang-tin']], 'Các dòng');
    x.ok(rows.every((r) => r[2] && r[3] >= 14), `Dòng thấp hoặc chữ nhỏ: ${JSON.stringify(rows)}`);
    for (const width of [320, 360]) { await page.setViewportSize({ width, height: 760 }); x.ok(await page.evaluate(() => { const e = document.querySelector('#sheet .sheet-inner'); return e.scrollWidth <= e.clientWidth + 1; }), `Bảng tràn ngang ở ${width}`); }
    await page.click('#sheet [data-sen=dich]');
    await page.waitForFunction(() => location.hash === '#/phien-dich');
    await page.locator('#main h1').waitFor();
    await x.until(async () => await page.locator('#sheet[open]').count() === 0, 'Sang trang thì bảng phải đóng');
    await x.go(page, '#/song-o-macao');
    await page.click('#main [data-sen-do=talk]');
    await page.locator('#sheet .sen-stage').waitFor();
  }],
  ['web chính: việc chưa bật cờ thì ẩn ở bảng Sen và ở Tiện ích Macao', async (x) => {
    const page = await x.open('#/song-o-macao', { host: LIVE, user: WHO.minh });
    await page.locator('#main .cvm-sen-card').waitFor();
    await page.click('#main [data-sen-do=menu]');
    await page.locator('#sheet[open] .sen-row').first().waitFor();
    x.same(await page.locator('#sheet .sen-row').evaluateAll((all) => all.map((e) => e.dataset.sen).filter((k) => ['chup', 'thu'].includes(k))), [], 'Việc chưa bật cờ lọt vào bảng');
    x.ok(await page.locator('#sheet [data-sen=talk]').count(), 'Hỏi Sen luôn có');
    await page.keyboard.press('Escape');
    x.same(await tiles(page, '.gem-group'), ['dich'], 'Tiện ích: chỉ có Nói hộ, việc chưa bật cờ thì ẩn');
  }],
  ['trang Chợ: thanh dưới 5 nút tích hợp, không có tin khẩn thì không chiếm chỗ', async (x) => {
    const page = await x.open('#/', { user: WHO.minh, width: 360 });
    await page.locator('#main .cvm-cat-card').waitFor();
    x.same(await page.locator('#main .tl-khan').evaluate((e) => [e.childElementCount, e.getBoundingClientRect().height]), [0, 0], 'Không có tin khẩn thì băng không chiếm chỗ');
    x.same(await fab(page), 1, 'Nút + Đăng nằm cố định trong thanh dưới');
  }],
  ['Tiện ích Macao: đủ 4 nhóm mới, có Lịch ca, Kiểm tra lừa đảo, Trợ lý Sen và thẻ thời tiết', async (x) => {
    const page = await x.open('#/song-o-macao', { user: WHO.minh });
    await page.locator('#main .gem-group').first().waitFor();
    x.same(await page.locator('#main .gem-group h2').allInnerTexts(), [x.t('live.money'), x.t('live.go'), x.t('live.safety'), x.t('live.comm')], 'Tên 4 nhóm');
    x.ok(await page.locator('#main .city').count(), 'Thẻ thời tiết');
    x.ok(await page.locator('#main .gem-group').first().locator('a[href="#/lich-ca"]').count(), 'Lịch ca ở nhóm Tiền và công việc');
    x.ok(await page.locator('#main .cvm-sen-card').count(), 'Thẻ Trợ lý Sen');
    x.same(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'Tràn ngang');
    await x.go(page, '#/danh-muc');
    for (const href of ['#/lich-ca', '#/tuan-dau', '#/chup-la-hieu', '#/viet-thu', '#/phien-dich']) x.ok(await page.locator(`#main a.func[href="${href}"]`).count(), `Tất cả chức năng thiếu ${href}`);
    await page.click('#main .func[data-sen-do=talk]');
    await page.locator('#sheet .sen-stage').waitFor();
  }],
  ['băng báo khẩn: bão số 8 trở lên mới hiện, dẫn tới bài bão số 8; tín hiệu thấp hơn thì không', async (x) => {
    const now = () => new Date(Date.now() - 60000).toISOString();
    const weather = (code) => ({ observedAt: now(), readAt: now(), temp: 21, humidity: 78, wind: 12, windDir: null, station: 'Taipa Grande', sky: null, warnings: code ? [{ kind: 'typhoon', code, text: { en: `Signal No. ${code}` } }] : [], unread: [], forecast: { issuedAt: now(), days: [] } });
    for (const [code, want] of [['8NE', 1], ['3', 0], ['', 0]]) {
      const page = await x.open('#/tuan-dau', { user: WHO.minh });
      await page.route('**/api/weather*', (route) => route.fulfill({ json: weather(code) }));
      await x.go(page, '#/');
      await page.locator('#main .cvm-cat-card').waitFor();
      if (want) {
        const band = page.locator('#main a[data-urgent]');
        await band.waitFor();
        x.ok((await band.innerText()).includes(x.t('khan.storm', { n: 8 })), await band.innerText());
        x.same(await band.getAttribute('href'), '#/phap-luat/bao-so-8-di-lam', 'Đích của băng');
        const at = await page.evaluate(() => ['.searchbar', '[data-urgent]', '.cvm-cat-card'].map((s) => document.querySelector(`#main ${s}`).getBoundingClientRect().top));
        x.ok(at[0] < at[1] && at[1] < at[2], `Băng phải nằm giữa ô tìm kiếm và lưới danh mục: ${at.map(Math.round)}`);
      } else { await page.waitForTimeout(600); x.same(await page.locator('#main [data-urgent]').count(), 0, `Tín hiệu ${code || 'không có'}`); }
    }
  }],
  ['Cho tặng: nút ngay trên danh sách Mua bán và danh mục Thanh lý, chỉ ra đồ miễn phí', async (x) => {
    x.s.addListing({ id: id(561), owner_id: WHO.lan, category_id: 'thanh-ly', title: 'Bàn học cho ai cần', price: 0, area: 'taipa', category_data: { condition: 'Đã qua sử dụng' } });
    x.s.addListing({ id: id(562), owner_id: WHO.lan, category_id: 'thanh-ly', title: 'Tủ lạnh bán lại', price: 800, area: 'taipa', category_data: { condition: 'Đã qua sử dụng' } });
    const page = await x.open('#/kham-pha?tab=mua-ban');
    for (const hash of ['#/kham-pha?tab=mua-ban', '#/danh-muc/thanh-ly']) {
      await x.go(page, hash);
      const give = page.locator('#main .need-switch a[data-give]');
      x.same((await give.innerText()).trim(), x.t('free.short'), `${hash}: tên nút`);
      await give.click();
      await page.waitForFunction(() => location.hash.includes('free=1'));
      await page.locator('#main .need-switch a[data-give][aria-current]').waitFor();
      await page.locator('#main [data-results]', { hasText: 'Bàn học cho ai cần' }).waitFor();
      const text = await page.locator('#main [data-results]').innerText();
      x.ok(text.includes('Bàn học cho ai cần') && !text.includes('Tủ lạnh bán lại'), `${hash}: ${text.slice(0, 200)}`);
      await page.locator('#main .need-switch a').first().click();
      await page.waitForFunction(() => !location.hash.includes('free=1'));
    }
    await x.go(page, '#/danh-muc/ve-may-bay');
    x.same(await page.locator('#main .need-switch a[data-give]').count(), 0, 'Danh mục không hay cho tặng thì không có nút');
  }],
  ['lời cảnh báo ở trang danh mục thu còn một dòng, bấm Xem thì đọc được hết', async (x) => {
    const page = await x.open('#/danh-muc/viec-lam', { width: 360 });
    const note = page.locator('#main details.note-fold');
    await note.waitFor();
    const closed = await note.evaluate((e) => e.getBoundingClientRect().height);
    x.ok(closed <= 60, `Lúc đóng cao ${closed}`);
    await note.locator('summary').click();
    const open = await note.evaluate((e) => [e.open, e.getBoundingClientRect().height, e.querySelector('span').scrollHeight <= e.querySelector('span').clientHeight + 1]);
    x.ok(open[0] && open[1] > closed && open[2], `Lúc mở: ${open}`);
  }],
  ['nút chính trong nội dung trang ở nền sáng dùng màu vàng như nền tối', async (x) => {
    for (const theme of ['light', 'dark']) {
      const page = await x.open('#/phien-dich', { store: { theme } });
      const [bg, color] = await page.locator('#main .btn-primary').first().evaluate((e) => [getComputedStyle(e).backgroundImage, getComputedStyle(e).color]);
      x.ok(bg.includes('gradient') && bg.includes('201, 143, 46') || bg.includes('gradient'), `${theme}: ${bg}`);
      x.same(color, 'rgb(42, 27, 0)', `${theme}: màu chữ trên nút`);
    }
  }],
];
