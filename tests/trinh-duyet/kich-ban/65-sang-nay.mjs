// Sáng nay ở Macao (#/sang-nay): lời nhắn gom thời tiết, tỷ giá, hạn giấy tờ, ca làm, tin mới 24 giờ và ngày lễ thành tối đa năm thẻ; thẻ lối vào ở đầu trang Đời sống.
// Luật chọn thẻ và soạn câu kiểm ở tests/sang-nay.test.mjs; ở đây kiểm trang thật ghép với các nguồn sẵn có (bộ giả: 21°C, dự báo 17–23°C nhiều mây, 1 MOP = 3.180 đ).
import { LIVE } from '../khung.mjs';
import { WHO } from '../may-chu-gia.mjs';

const day = (n = 0) => new Date(Date.now() + 8 * 3600000 + n * 86400000).toISOString().slice(0, 10); // ngày theo giờ Macao
const part = () => { const h = new Date(Date.now() + 8 * 3600000).getUTCHours(); return h >= 4 && h < 12 ? 'sang' : h >= 12 && h < 18 ? 'chieu' : 'toi'; };
const ids = (page) => page.locator('#main [data-sn-card]').evaluateAll((all) => all.map((e) => e.dataset.snCard));
const text = (page, id) => page.locator(`#main [data-sn-card="${id}"] p`).innerText();
const overflows = (page) => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
const stored = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(`ctm17:${k}`)), key);
/** Chờ đủ ba nguồn: thời tiết, tỷ giá, tin mới. */
const ready = async (page, n = 3) => { await page.waitForFunction((min) => document.querySelectorAll('#main [data-sn-card]').length >= min && document.querySelector('#main [data-sn-card="listings"]'), n); };
const rates = (VND) => ({ HKD: 0.97, CNY: 0.9, USD: 0.125, VND, PHP: 7.1, IDR: 2050 });
/** Người đã dùng web một thời gian: có hạn thẻ lao động còn 46 ngày, hộ chiếu còn 20 ngày... chưa tới, ca hôm nay, khu vực Cotai, sổ tỷ giá sáu ngày liền. */
const full = (userId) => ({ area: 'cotai', ratesView: { code: 'HKD', to: 'VND', open: false },
  [`papers:${userId}`]: [{ id: 'a', kind: 'the-lao-dong', date: day(46), name: '' }, { id: 'b', kind: 'ho-chieu', date: day(90), name: '' }],
  'lich-ca': { days: { [day(0)]: { k: 'dem', h: 10, ot: 2 }, [day(1)]: { k: 'nghi' } } },
  sangNayRates: [3100, 3110, 3120, 3115, 3130, 3141].map((v, i) => ({ d: day(i - 6), r: rates(v) })) });
// Đẩy đồng hồ của trang sang giữa tháng 3/2027: số đo, dự báo, tỷ giá của bộ giả đều thành cũ, không có tin nào trong 24 giờ và không có ngày lễ nào trong 7 ngày.
const farDay = () => { const gap = Date.UTC(2027, 2, 10, 1) - Date.now(); const Real = Date; class Late extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + gap); } static now() { return Real.now() + gap; } } window.Date = Late; };

export default [
  ['Sáng nay: người mới chưa có dữ liệu riêng chỉ thấy thời tiết, tỷ giá hôm nay (không so sánh), tin mới; không có thẻ giấy tờ, ca làm; có mèo Sen và câu chào theo giờ Macao', async (x) => {
    const page = await x.open('#/sang-nay', { width: 360 });
    await ready(page);
    x.same(await page.locator('#main h1').innerText(), x.t('sn.title'));
    x.same([await page.locator('#main [data-sn-hi]').innerText(), await page.locator('#main .sn-hello').getAttribute('data-sn-part')], [x.t(`sn.hi.${part()}`), part()]);
    x.ok(await page.locator('#main .sn-hello img[src="assets/brand/sen-chao.svg"]').evaluate((img) => img.complete && img.naturalWidth > 0), 'Ảnh mèo Sen không tải được');
    const shown = await ids(page);
    x.same(shown.filter((id) => id !== 'holiday'), ['weather', 'rates', 'listings'], 'Thẻ của người mới');
    x.same(await page.locator('#main [data-sn-count]').innerText(), x.t('sn.count', { n: shown.length }));
    x.same(await text(page, 'weather'), `${x.t('sn.wx.sky', { sky: x.t('weather.sky.cloudy').toLowerCase(), range: '17–23°C' })} ${x.t('sn.wx.now', { temp: 21, n: 78 })}`);
    // Chưa có sổ tỷ giá: chỉ nêu số hôm nay, không có chữ "hôm qua", "cao nhất".
    x.same(await text(page, 'rates'), `${x.t('sn.fx.today', { rate: '1 MOP = 3.180 đ' })} ${x.t('sn.fx.ref')}`);
    x.same((await stored(page, 'sangNayRates')).map((d) => [d.d, d.r.VND]), [[day(0), 3180]], 'Máy ghi số hôm nay để mai có cái so');
    // Bộ giả có một việc ở Cotai (8 giờ trước) và một phòng ở bán đảo (7 giờ trước); người mới chưa chọn khu vực nên tính cả Macao.
    x.same(await text(page, 'listings'), `${x.t('sn.new.both', { jobs: 1, rooms: 1 })} ${x.t('sn.new.sub')}`);
    x.same(await page.locator('#main [data-sn-card="listings"] .sn-go a').evaluateAll((all) => all.map((a) => [a.getAttribute('href'), a.innerText.trim()])), [['#/danh-muc/viec-lam', x.t('sn.new.goJobs')], ['#/danh-muc/tim-tro', x.t('sn.new.goRooms')]]);
    x.same(await page.locator('#main [data-sn-none]').count(), 0);
    x.same(await overflows(page), false, 'Tràn ngang 360');
    x.same(await page.locator('#main a.sn-card, #main .sn-go a').evaluateAll((all) => all.filter((e) => e.getBoundingClientRect().height < 44).length), 0, 'Vùng chạm thấp hơn 44px');
    // Một lượt gọi danh sách tin, lọc theo 24 giờ; không có yêu cầu ghi nào.
    const asked = x.s.log.filter((r) => /\/listings\?/.test(r.path) && /published_at=gt\./.test(r.path));
    x.same(asked.length, 1, `Số lượt hỏi tin mới: ${asked.map((r) => r.path)}`);
    x.same(x.s.log.filter((r) => ['POST', 'PATCH', 'DELETE'].includes(r.method) && !/auth\/v1/.test(r.path)).map((r) => r.path), [], 'Trang chỉ đọc');
  }],
  ['Sáng nay: người có đủ dữ liệu thấy 5 thẻ đúng thứ tự (ngày lễ nhường chỗ), câu theo dữ liệu của họ; giấy tờ và lịch ca không rời khỏi máy', async (x) => {
    const page = await x.open('#/sang-nay', { user: WHO.minh, store: full(WHO.minh) });
    await ready(page, 5);
    x.same(await ids(page), ['weather', 'rates', 'papers', 'shift', 'listings']);
    x.same(await page.locator('#main [data-sn-count]').innerText(), x.t('sn.count', { n: 5 }));
    // Tỷ giá theo đồng tiền đã chọn ở trang Tỷ giá (HKD): 3180/0,97 = 3.278; hôm qua 3141/0,97 = 3.238; cao nhất 7 ngày liền.
    x.same(await text(page, 'rates'), `${x.t('sn.fx.high', { n: 7 })} ${x.t('sn.fx.vs', { rate: '1 HKD = 3.278 đ', old: '3.238 đ' })}`);
    x.ok(await page.locator('#main [data-sn-card="rates"].is-good').count(), 'Thẻ tỷ giá cao nhất có vạch xanh');
    const until = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${day(46)}T00:00:00Z`));
    x.same(await text(page, 'papers'), `${x.t('sn.pp.left', { name: x.t('paper.kind.the-lao-dong'), n: 46 })} ${x.t('sn.pp.boss', { date: until })}`, 'Hộ chiếu còn 90 ngày không được nhắc, không được đếm');
    x.same(await text(page, 'shift'), `${x.t('sn.ca.night', { h: 10 })} ${x.t('sn.ca.next.off', { h: 0 })}`);
    x.same(await text(page, 'listings'), `${x.t('sn.new.jobs', { n: 1 })} ${x.t('sn.new.subArea', { area: x.t('area.cotai') })}`, 'Chỉ tính khu vực đã chọn: phòng ở bán đảo không tính');
    x.same(await page.locator('#main [data-sn-card="listings"] .sn-go a').evaluateAll((all) => all.map((a) => a.getAttribute('href'))), ['#/danh-muc/viec-lam']);
    // Riêng tư: không yêu cầu nào mang hạn giấy tờ hay lịch ca, và chỉ có yêu cầu đọc.
    const sent = JSON.stringify(x.s.log);
    x.ok(!sent.includes(day(46)) && !sent.includes('the-lao-dong') && !sent.includes('lich-ca') && !/"k":"dem"/.test(sent), 'Dữ liệu trên máy bị gửi đi');
    x.same(x.s.log.filter((r) => ['POST', 'PATCH', 'DELETE'].includes(r.method) && !/auth\/v1|\/rpc\//.test(r.path)).map((r) => r.path), [], 'Trang không ghi gì vào bảng nào (các hàm rpc là phần chung của người đã đăng nhập: chuông, cuộc gọi)');
    // Tải lại: sổ tỷ giá không ghi trùng ngày.
    await page.reload();
    await ready(page, 5);
    x.same((await stored(page, 'sangNayRates')).map((d) => d.d), [-6, -5, -4, -3, -2, -1, 0].map(day));
  }],
  ['Sáng nay: bấm thẻ nào mở đúng trang gốc của thẻ đó', async (x) => {
    const page = await x.open('#/sang-nay', { user: WHO.minh, store: full(WHO.minh) });
    await ready(page, 5);
    const PAGES = { weather: ['#/thoi-tiet', 'weather.title'], rates: ['#/ty-gia', 'rates.short'], papers: ['#/giay-to', 'paper.title'], shift: ['#/lich-ca', 'ca.title'] };
    for (const [id, [hash, title]] of Object.entries(PAGES)) {
      await page.locator(`#main a[data-sn-card="${id}"]`).click();
      await page.waitForFunction((h) => location.hash === h, hash);
      await page.waitForFunction((want) => document.title.includes(want), x.t(title));
      await x.go(page, '#/sang-nay');
      await ready(page, 5);
    }
    await page.locator('#main [data-sn-card="listings"] .sn-go a').click();
    await page.waitForFunction(() => location.hash === '#/danh-muc/viec-lam');
    await page.locator('#main a[href^="#/tin/"]').first().waitFor();
    // Ngày lễ: bỏ ca làm cho còn chỗ; nếu tuần này có ngày lễ thì thẻ dẫn tới đúng ngày trong Lịch.
    const guest = await x.open('#/sang-nay');
    await ready(guest);
    const holiday = guest.locator('#main a[data-sn-card="holiday"]');
    if (await holiday.count()) {
      const href = await holiday.getAttribute('href');
      x.ok(/^#\/lich\?ngay=\d{4}-\d\d-\d\d$/.test(href), href);
      await holiday.click();
      await guest.waitForFunction((h) => location.hash === h, href);
      await guest.locator('#main .ev').first().waitFor();
    }
  }],
  ['Sáng nay: thẻ lối vào ở đầu trang Đời sống đếm đúng số điều, dẫn vào trang; có trong Tất cả chức năng; có trên web chính', async (x) => {
    const page = await x.open('#/song-o-macao', { user: WHO.minh, store: full(WHO.minh), width: 360 });
    const entry = page.locator('#main a.sn-entry');
    await page.waitForFunction((want) => document.querySelector('#main a.sn-entry b')?.innerText === want, x.t('sn.entry', { n: 5 }));
    x.same(await entry.locator('small').innerText(), x.t('sn.wx.sky', { sky: x.t('weather.sky.cloudy').toLowerCase(), range: '17–23°C' }), 'Dòng phụ là điều đầu tiên');
    const at = await page.evaluate(() => ['h1', '.sn-entry', '.city'].map((s) => document.querySelector(`#main ${s}`).getBoundingClientRect().top));
    x.ok(at[0] < at[1] && at[1] < at[2], `Thẻ phải ở đầu trang, trên thẻ thời tiết: ${at.map(Math.round)}`);
    x.ok(await entry.evaluate((e) => e.getBoundingClientRect().height >= 44), 'Thẻ lối vào thấp hơn 44px');
    x.same(await overflows(page), false, 'Tràn ngang 360 ở Đời sống');
    await entry.click();
    await page.waitForFunction(() => location.hash === '#/sang-nay');
    await ready(page, 5);
    x.same(await page.locator('#nav [aria-current="page"]').innerText(), x.t('nav.livingShort'), 'Thanh dưới đánh dấu Đời sống');
    await x.go(page, '#/danh-muc');
    x.same(await page.locator('#main a.func[href="#/sang-nay"] b').innerText(), x.t('sn.title'));
    const live = await x.open('#/song-o-macao', { host: LIVE });
    await live.locator('#main a.sn-entry').waitFor();
    await live.locator('#main a.sn-entry').click();
    await ready(live);
    x.same(await live.locator('#main h1').innerText(), x.t('sn.title'), 'Web chính');
  }],
  ['Sáng nay: hôm không có gì để nói thì chỉ có câu chào và lối sang Đời sống, không bịa thẻ; thẻ ở Đời sống ẩn', async (x) => {
    x.allow(/Không tải được|Failed to load resource/);
    const page = await x.open('#/sang-nay', { before: farDay });
    await page.locator('#main [data-sn-none]').waitFor();
    await page.waitForTimeout(1200); // chờ thời tiết, tỷ giá, tin mới trả lời xong: vẫn không có thẻ nào
    x.same([await ids(page), await page.locator('#main [data-sn-count]').innerText(), await page.locator('#main [data-sn-hi]').innerText()], [[], x.t('sn.none'), x.t('sn.hi.sang')]);
    x.same(await page.locator('#main [data-sn-none] p').innerText(), x.t('sn.noneText'));
    x.ok(await page.locator('#main .sn-hello img').evaluate((img) => img.complete && img.naturalWidth > 0), 'Ảnh mèo Sen');
    await page.locator('#main [data-sn-none] a').click();
    await page.waitForFunction(() => location.hash === '#/song-o-macao');
    await page.locator('#main .city').waitFor();
    await page.waitForTimeout(600);
    x.same([await page.locator('#main a.sn-entry').count(), await page.locator('#main [data-sn-entry]').evaluate((e) => e.getBoundingClientRect().height)], [0, 0], 'N = 0 thì thẻ lối vào ẩn, không chiếm chỗ');
    // Chỉ có hạn giấy tờ quá hạn: đúng một thẻ, màu cảnh báo.
    const due = await x.open('#/sang-nay', { before: farDay, store: { 'papers:khach': [{ id: 'a', kind: 'luu-tru', date: '2027-03-05', name: 'của vợ' }] } });
    await due.locator('#main [data-sn-card="papers"].is-warn').waitFor();
    x.same([await ids(due), (await text(due, 'papers')).startsWith(x.t('sn.pp.past', { name: `${x.t('paper.kind.luu-tru')} (của vợ)`, n: 5 }))], [['papers'], true]);
  }],
  ['Sáng nay: năm ngôn ngữ ở 360px, nền tối, cỡ chữ Rất to: không tràn, chữ từ 14px, không lọt khóa từ điển', async (x) => {
    for (const lang of ['vi', 'zh-CN', 'en', 'id', 'tl']) {
      const page = await x.open('#/sang-nay', { lang, width: 360, user: WHO.minh, store: { ...full(WHO.minh), theme: 'dark', textSize: 'rat-to' } });
      await ready(page, 5);
      x.same(await page.locator('#main h1').innerText(), x.t('sn.title', {}, lang), lang);
      x.same(await page.locator('#main [data-sn-count]').innerText(), x.t('sn.count', { n: 5 }, lang), lang);
      const all = await page.locator('#main').innerText();
      x.ok(!/\bsn\.[a-z]|[{}]/.test(all), `${lang}: lọt khóa từ điển hoặc tham số: ${all.match(/.{0,20}(\bsn\.[a-z]|[{}]).{0,20}/)?.[0]}`);
      x.same(await overflows(page), false, `${lang}: tràn ngang`);
      const small = await page.locator('#main .sn :is(p, span, small, b, a, h2)').evaluateAll((list) => list.filter((e) => e.offsetParent && e.innerText?.trim() && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => `${e.innerText.slice(0, 20)} ${getComputedStyle(e).fontSize}`));
      x.same(small, [], `${lang}: chữ nhỏ hơn 14px`);
      const cut = await page.locator('#main .sn :is(.btn, .sn-card p, .sn-hello h2)').evaluateAll((list) => list.filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText.slice(0, 30)));
      x.same(cut, [], `${lang}: chữ bị cắt`);
      x.same(await page.locator('#main a.sn-card, #main .sn-go a').evaluateAll((list) => list.filter((e) => e.getBoundingClientRect().height < 44).length), 0, `${lang}: vùng chạm thấp`);
      await x.go(page, '#/song-o-macao');
      await page.waitForFunction((want) => document.querySelector('#main a.sn-entry b')?.innerText === want, x.t('sn.entry', { n: 5 }, lang));
      x.same(await overflows(page), false, `${lang}: Đời sống tràn ngang`);
    }
  }],
];
