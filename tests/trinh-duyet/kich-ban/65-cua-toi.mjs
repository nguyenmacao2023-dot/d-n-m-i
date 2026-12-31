// Mục tiêu của tôi (#/muc-tieu) và Macao của tôi (#/macao-cua-toi). Cả hai chỉ đọc ghi trên máy, không gọi database.
import { LIVE } from '../khung.mjs';

const stored = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(`ctm17:${k}`)), key);
const overflows = (page) => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Macau' }).format(new Date());
const plus = (n, from = today()) => new Date(Date.parse(from) + n * 86400000).toISOString().slice(0, 10);
const ym = () => today().slice(0, 7);
const monthBack = (n) => { const d = new Date(Date.parse(`${ym()}-01`)); d.setUTCMonth(d.getUTCMonth() - n); return d.toISOString().slice(0, 7); };
/** Mười một tháng liền, mỗi tháng một lần vào ngày 01 (không bao giờ là ngày tương lai): 186 triệu trên 400 triệu như ảnh mẫu. */
const sends = () => Array.from({ length: 11 }, (_, i) => ({ id: `s${i}`, date: `${monthBack(10 - i)}-01`, amount: i === 10 ? 17000000 : 16900000 }));
const goal = (more = {}) => ({ name: 'Xây nhà cho bố mẹ', target: 400000000, currency: 'VND', sends: sends(), ...more });
const papers = () => [{ id: 'p1', kind: 'the-lao-dong', date: plus(46), name: '' }, { id: 'p2', kind: 'hop-dong-lam', date: plus(212), name: '' }, { id: 'p3', kind: 'hop-dong-nha', date: plus(3), name: 'Taipa' }];
/** Tháng này: 3 ngày đầu tháng, 2 ca ngày 8 giờ (một ca có 2 giờ tăng ca) và 1 ngày nghỉ. Lương 50 MOP một giờ, tăng ca hệ số 1.2. */
const book = (payDay = '') => ({ days: { [`${ym()}-01`]: { k: 'ngay', h: 8, ot: 2 }, [`${ym()}-02`]: { k: 'ngay', h: 8, ot: 0 }, [`${ym()}-03`]: { k: 'nghi', h: 0, ot: 0 } }, set: { per: 'giờ', rate: '50', times: '1.2', shift: '8', week: '6', payDay }, paid: {} });
const FULL = () => ({ 'goal:khach': goal(), 'papers:khach': papers(), 'lich-ca': book(String(Number(plus(9).slice(8)))) });
const fillGoal = async (scope, name, target, currency = null) => { await scope.locator('[name=name]').fill(name); await scope.locator('[name=target]').fill(target); if (currency) await scope.locator('[name=currency]').selectOption(currency); };
const submit = (scope) => scope.locator('[type=submit]').click();

export default [
  ['Macao của tôi, người hoàn toàn mới: màn giới thiệu có mèo Sen và 3 lối bắt đầu, không có ô số 0 trống trơn; lối nào cũng tới trang nhập thật', async (x) => {
    const page = await x.open('#/macao-cua-toi', { width: 390 });
    await page.locator('#main [data-new]').waitFor();
    x.same(await page.locator('#main h1').innerText(), 'Macao của tôi');
    x.ok((await page.locator('#main [data-new] img').getAttribute('src')).endsWith('assets/brand/sen-chao.svg'), 'Phải là mèo Sen thật');
    x.same(await page.locator('#main .mm-start a').evaluateAll((l) => l.map((a) => a.getAttribute('href'))), ['#/giay-to', '#/lich-ca', '#/muc-tieu'], 'Ba lối bắt đầu');
    x.same(await page.locator('#main .mm-tile, #main [data-next], #main [data-month]').count(), 0, 'Người mới không thấy khối số liệu trống');
    x.ok((await page.locator('#main .only-here').innerText()).includes('Tất cả lưu trên máy này. Đổi máy hoặc xóa lịch sử duyệt web là mất.'), 'Lời nói rõ lưu trên máy');
    x.same(await page.locator('#nav a[aria-current]').getAttribute('href'), '#/song-o-macao', 'Thanh dưới sáng mục Đời sống');
    for (const href of ['#/giay-to', '#/lich-ca', '#/muc-tieu']) {
      await x.go(page, '#/macao-cua-toi');
      await page.locator(`#main .mm-start a[href="${href}"]`).click();
      await page.waitForFunction((h) => location.hash === h, href);
      await x.ready(page);
      x.ok(!(await page.locator('#main').innerText()).includes(x.t('error.notFound')), `${href}: không tìm thấy`);
    }
    // Đang ở trang Mục tiêu, chưa có mục tiêu: có biểu mẫu, không có số liệu.
    await page.locator('#main [data-goal-form]').waitFor();
    x.same(await page.locator('#main .mt-tiles, #main [data-hero]').count(), 0, 'Chưa có mục tiêu mà đã hiện số');
    x.same(await page.locator('#main [data-goal-form] [name=currency] option').allTextContents(), ['VND', 'PHP', 'IDR', 'CNY', 'MOP'], 'Năm loại tiền');
    x.same(await stored(page, 'goal:khach'), null, 'Chưa bấm gì mà đã ghi xuống máy');
  }],
  ['Macao của tôi, người có đủ dữ liệu: ba ô số đúng, việc sắp tới xếp gần trước xa sau (tối đa 5), tổng giờ và lương tạm tính của tháng, mục tiêu thu gọn mở được trang Mục tiêu', async (x) => {
    const page = await x.open('#/macao-cua-toi', { width: 390, store: FULL() });
    await page.locator('#main .mm-tiles').waitFor();
    x.same(await page.locator('#main .mm-tile b').allTextContents(), ['46', '212', '9'], 'Ba ô số');
    x.same(await page.locator('#main .mm-tile span').allTextContents(), ['ngày · thẻ lao động', 'ngày · hợp đồng', 'ngày · tới kỳ lương'], 'Nhãn ba ô');
    x.same(await page.locator('#main .mm-tile.is-empty, #main [data-new]').count(), 0, 'Đủ dữ liệu thì không còn lời mời');
    const rows = await page.locator('#main .mm-next li').evaluateAll((l) => l.map((li) => [li.dataset.ev, li.querySelector('span').textContent.trim(), li.querySelector('small').textContent.trim()]));
    x.ok(rows.length >= 3 && rows.length <= 5, `Việc sắp tới phải có 3 tới 5 mốc: ${rows.length}`);
    const left = rows.map(([, , small]) => (small === 'Hôm nay' ? 0 : small === 'Ngày mai' ? 1 : Number(small.match(/\d+/)[0])));
    x.same(left, [...left].sort((a, b) => a - b), 'Xếp gần trước xa sau');
    x.ok(rows.some(([type, text, small]) => type === 'paper' && text === 'Hợp đồng thuê nhà (Taipa) hết hạn' && small === 'Còn 3 ngày'), `Thiếu hạn hợp đồng nhà: ${JSON.stringify(rows)}`);
    x.ok(rows.some(([type, text, small]) => type === 'pay' && text === 'Kỳ lương' && small === 'Còn 9 ngày'), `Thiếu kỳ lương: ${JSON.stringify(rows)}`);
    const holidays = rows.filter(([type]) => type === 'holiday');
    x.ok(holidays.length >= 1 && holidays.length <= 2 && holidays.every(([, text]) => text.startsWith('Nghỉ lễ ')), `Ngày lễ: ${JSON.stringify(holidays)}`);
    x.same(await page.locator('#main [data-work]').innerText(), 'Đã làm 16 giờ + 2 giờ tăng ca.');
    x.same(await page.locator('#main [data-pay] b').innerText(), '920 MOP', 'Lương tạm tính: 16 × 50 + 2 × 50 × 1.2');
    const card = page.locator('#main [data-goal-card]');
    x.ok((await card.innerText()).includes('Xây nhà cho bố mẹ') && (await card.innerText()).includes('186 triệu / 400 triệu VND') && (await card.innerText()).includes('46%'), await card.innerText());
    x.same(await card.locator('progress').evaluate((e) => [e.value, e.max]), [46, 100], 'Thanh tiến độ thu gọn');
    x.same(await page.locator('#main input, #main select, #main textarea').count(), 0, 'Trang này không có ô nhập');
    x.same(await page.locator('#main [data-snaps], #main .mm-photos').count(), 0, 'Chưa có gì lưu từ Chụp là hiểu nên không có khối Giấy tờ đã chụp');
    x.same(await overflows(page), false, 'Tràn ngang 390');
    await page.locator('#main .mm-tile').first().click();
    await page.waitForFunction(() => location.hash === '#/giay-to');
    await x.go(page, '#/macao-cua-toi');
    await page.locator('#main [data-month] a.btn').click();
    await page.waitForFunction(() => location.hash === '#/lich-ca');
    await x.go(page, '#/macao-cua-toi');
    await card.click();
    await page.waitForFunction(() => location.hash === '#/muc-tieu');
    await page.locator('#main [data-hero]').waitFor();
    // Trang Mục tiêu với đúng dữ liệu đó, như ảnh mẫu.
    x.same(await page.locator('#main [data-goal-name]').innerText(), 'Xây nhà cho bố mẹ');
    x.same(await page.locator('#main [data-hero] .mt-sent').innerText(), 'Đã gửi về 186 triệu / 400 triệu VND');
    x.same(await page.locator('#main [data-pace]').innerText(), 'Với mức gửi hiện nay, còn khoảng 13 tháng nữa.');
    x.same(await page.locator('#main .mt-tiles dd').allTextContents(), ['11', '16,9', '46%'], 'Ba ô số của Mục tiêu');
    x.same(await page.locator('#main .mt-tiles dt').allTextContents(), ['tháng đã gửi', 'triệu VND / tháng', 'chặng đường']);
    x.ok((await page.locator('#main [data-month-line]').innerText()).startsWith('Đã gửi 17 triệu VND ngày 01/'), await page.locator('#main [data-month-line]').innerText());
    x.same(await page.locator('#main [data-hint]').innerText(), 'Gửi thêm 1 triệu VND mỗi tháng thì xong sớm 1 tháng.');
    const text = await page.locator('#main').innerText();
    x.ok(text.includes('Đây chỉ là sổ ghi của riêng bạn. Web không giữ tiền, không chuyển tiền và không khuyên đầu tư.') && text.includes('chỉ lưu trên máy này. Đổi máy hoặc xóa lịch sử duyệt web là mất.'), 'Thiếu lời nói rõ');
    x.same(await page.locator('#main a[href*="so-gui-tien"], #main a[href*="ty-gia"], #main a[href^="http"]').count(), 0, 'Trang Mục tiêu không dẫn tới so phí, tỷ giá hay nơi chuyển tiền');
  }],
  ['Macao của tôi, thiếu từng phần: ô chưa có số thành lời mời tới đúng trang nhập; đặt ngày lương ở Lịch ca rồi quay lại thì ô có số; thẻ quá hạn hiện màu báo', async (x) => {
    const page = await x.open('#/macao-cua-toi', { width: 390, store: { 'papers:khach': [{ id: 'old', kind: 'the-lao-dong', date: plus(-10), name: '' }] } });
    await page.locator('#main .mm-tiles').waitFor();
    x.same(await page.locator('#main .mm-tile').evaluateAll((l) => l.map((a) => [a.getAttribute('href'), a.classList.contains('is-empty'), a.classList.contains('is-past'), a.innerText.replace(/\s+/g, ' ').trim()])),
      [['#/giay-to', false, true, '10 ngày quá hạn · thẻ lao động'], ['#/giay-to?loai=hop-dong-lam', true, false, 'Ghi hạn hợp đồng'], ['#/lich-ca?dat=ngay-luong', true, false, 'Đặt ngày lương']], 'Ba ô');
    x.same(await page.locator('#main .mm-next li').first().evaluate((li) => [li.className, li.querySelector('small').textContent]), ['is-past', 'đã quá hạn 10 ngày'], 'Giấy tờ quá hạn đứng đầu');
    x.same(await page.locator('#main [data-work-none]').innerText(), 'Tháng này bạn chưa ghi ca nào.');
    x.same(await page.locator('#main [data-goal-none] a').getAttribute('href'), '#/muc-tieu', 'Lời mời đặt mục tiêu');
    x.ok(!(await page.locator('#main .mm').innerText()).match(/(^|\s)0 (giờ|MOP|ngày)/), 'Không hiện số 0 trống trơn');
    await page.locator('#main .mm-tile').nth(1).click();
    await page.locator('#main [data-paper]').waitFor();
    x.same(await page.locator('#main [data-paper] [name=kind]').inputValue(), 'hop-dong-lam', 'Trang Hạn giấy tờ chọn sẵn loại Hợp đồng lao động');
    await x.go(page, '#/macao-cua-toi');
    await page.locator('#main .mm-tile').nth(2).click();
    await page.locator('#main [data-set] [name=payDay]').waitFor();
    await x.until(async () => (await page.evaluate(() => document.activeElement?.name)) === 'payDay', 'Tới thẳng ô ngày lương');
    await page.fill('#main [name=payDay]', '40');
    x.same(await page.locator('#main #err-payDay').innerText(), 'Nhập một ngày từ 1 đến 31.');
    const day = String(Number(plus(5).slice(8)));
    await page.fill('#main [name=payDay]', day);
    x.same(await page.locator('#main #err-payDay').innerText(), '');
    await x.until(async () => (await stored(page, 'lich-ca'))?.set.payDay === day, 'Ngày lương chưa lưu');
    await x.go(page, '#/macao-cua-toi');
    x.same(await page.locator('#main .mm-tile').nth(2).innerText().then((s) => s.replace(/\s+/g, ' ').trim()), '5 ngày · tới kỳ lương', 'Ô kỳ lương sau khi đặt');
    x.ok((await page.locator('#main .mm-next').innerText()).includes('Kỳ lương'), 'Kỳ lương vào Việc sắp tới');
  }],
  ['Mục tiêu: đặt (tên trống, số âm, số quá lớn đều bị chặn tử tế), sửa, xóa; tải lại vẫn còn; xóa rồi là hết', async (x) => {
    const page = await x.open('#/muc-tieu', { width: 390 });
    const form = page.locator('#main [data-goal-form]');
    await form.waitFor();
    await submit(form);
    x.same([await form.locator('#err-mt-name').innerText(), await form.locator('#err-mt-target').innerText()], ['Bạn đặt tên cho mục tiêu nhé.', ''], 'Tên trống');
    await form.locator('[data-idea]').nth(1).click();
    x.same(await form.locator('[name=name]').inputValue(), 'Nuôi con học', 'Bấm gợi ý thì điền tên');
    for (const [typed, want] of [['', 'Nhập số tiền lớn hơn 0.'], ['0', 'Nhập số tiền lớn hơn 0.'], ['-500', x.t('rates.error.negative')], ['abc', x.t('rates.error.invalid')], ['9999999999999', 'Số tiền quá lớn. Tối đa 999.999.999.999.']]) {
      await form.locator('[name=target]').fill(typed);
      await submit(form);
      x.same(await form.locator('#err-mt-target').innerText(), want, `Số tiền đích "${typed}"`);
      x.same(await stored(page, 'goal:khach'), null, `"${typed}" mà vẫn lưu`);
    }
    await fillGoal(form, 'Nuôi con học', '60000', 'MOP');
    await submit(form);
    await x.toast(page, 'Đã lưu mục tiêu.');
    await page.locator('#main [data-hero]').waitFor();
    x.same(await stored(page, 'goal:khach'), { name: 'Nuôi con học', target: 60000, currency: 'MOP', sends: [] }, 'Lưu trên máy');
    x.same(await page.locator('#main [data-hero] .mt-sent').innerText(), 'Đã gửi về 0 / 60.000 MOP');
    x.same(await page.locator('#main .mt-tiles dd').allTextContents(), ['0', '–', '0%'], 'Chưa gửi lần nào');
    x.same(await page.locator('#main [data-pace]').innerText(), 'Ghi đủ 2 tháng thì Sen mới ước lượng được còn bao lâu.', 'Chưa đủ dữ liệu thì không đoán');
    x.same(await page.locator('#main [data-hint], #main [data-history]').count(), 0, 'Chưa có gì để gợi ý hay liệt kê');
    // Sửa: đổi tên, đích và loại tiền (chưa có lần gửi nên đổi loại tiền được).
    await page.locator('#main [data-edit]').click();
    const sheet = page.locator('#sheet[open] [data-goal-form]');
    x.same([await sheet.locator('[name=name]').inputValue(), await sheet.locator('[name=target]').inputValue(), await sheet.locator('[name=currency]').isDisabled()], ['Nuôi con học', '60.000', false], 'Bảng sửa điền sẵn');
    await sheet.locator('[name=name]').fill('');
    await submit(sheet);
    x.same(await sheet.locator('#err-mt-name').innerText(), 'Bạn đặt tên cho mục tiêu nhé.');
    await fillGoal(sheet, 'Học phí của con <b>', '2.500.000', 'PHP');
    await submit(sheet);
    await page.locator('#sheet[open]').waitFor({ state: 'detached' }).catch(() => {});
    await x.until(async () => (await stored(page, 'goal:khach'))?.currency === 'PHP', 'Sửa chưa lưu');
    x.same(await stored(page, 'goal:khach'), { name: 'Học phí của con <b>', target: 2500000, currency: 'PHP', sends: [] });
    x.same(await page.locator('#main [data-goal-name]').innerText(), 'Học phí của con <b>', 'Tên người dùng gõ hiện nguyên văn, không thành thẻ HTML');
    x.same(await page.locator('#main [data-goal-name] b').count(), 0);
    await page.reload();
    await x.ready(page);
    x.same(await page.locator('#main [data-hero] .mt-sent').innerText(), 'Đã gửi về 0 / 2,5 triệu PHP', 'Sau khi tải lại');
    // Xóa: hỏi lại; Giữ lại thì còn, Xóa thì hết.
    await page.locator('#main [data-drop]').click();
    x.ok((await page.locator('#sheet[open] .sheet-text').innerText()).includes('Học phí của con <b>'), 'Bảng hỏi lại ghi tên mục tiêu');
    await page.locator('#sheet[open] [data-action=close-sheet]').last().click();
    x.ok((await stored(page, 'goal:khach'))?.name, 'Bấm Giữ lại mà mất');
    await page.locator('#main [data-drop]').click();
    await page.locator('#sheet[open] [data-drop-yes]').click();
    await x.toast(page, 'Đã xóa mục tiêu.');
    await page.locator('#main [data-goal-form]').waitFor();
    x.same(await stored(page, 'goal:khach'), null, 'Xóa rồi mà còn trên máy');
    await x.go(page, '#/macao-cua-toi');
    await page.locator('#main [data-new]').waitFor();
  }],
  ['Mục tiêu: ghi lần gửi thì tiến độ đổi ngay; ngày tương lai, số âm, số 0, số quá lớn bị chặn; xóa một lần ghi nhầm; đã có lần gửi thì khóa loại tiền', async (x) => {
    const page = await x.open('#/muc-tieu', { width: 390, store: { 'goal:khach': goal({ name: 'Để dành', target: 100000, currency: 'MOP', sends: [{ id: 'a', date: `${monthBack(1)}-10`, amount: 20000 }] }) } });
    await page.locator('#main [data-hero]').waitFor();
    x.same([await page.locator('#main [data-hero] progress').evaluate((e) => e.value), await page.locator('#main .mt-tiles dd').allTextContents()], [20, ['1', '20.000', '20%']], 'Trước khi ghi');
    x.same(await page.locator('#main [data-pace]').innerText(), 'Ghi đủ 2 tháng thì Sen mới ước lượng được còn bao lâu.', 'Mới một tháng dữ liệu thì không đoán');
    x.same(await page.locator('#main [data-month-line]').innerText(), 'Tháng này chưa ghi lần gửi nào.');
    await page.locator('#main [data-add]').click();
    const form = page.locator('#sheet[open] [data-send-form]');
    x.same([await form.locator('[name=date]').inputValue(), await form.locator('[name=date]').getAttribute('max')], [today(), today()], 'Ngày mặc định là hôm nay ở Macao, không chọn được ngày sau');
    for (const [date, amount, where, want] of [[plus(1), '500', 'date', 'Ngày gửi không thể ở tương lai.'], ['', '500', 'date', 'Chọn một ngày hợp lệ.'], [today(), '', 'amount', 'Nhập số tiền lớn hơn 0.'], [today(), '0', 'amount', 'Nhập số tiền lớn hơn 0.'], [today(), '-300', 'amount', x.t('rates.error.negative')], [today(), '9999999999999', 'amount', 'Số tiền quá lớn. Tối đa 999.999.999.999.']]) {
      await form.locator('[name=date]').fill(date);
      await form.locator('[name=amount]').fill(amount);
      await submit(form);
      x.same(await form.locator(`#err-mt-${where}`).innerText(), want, `Ngày "${date}", số "${amount}"`);
      x.same((await stored(page, 'goal:khach')).sends.length, 1, `Ngày "${date}", số "${amount}" mà vẫn ghi`);
    }
    await form.locator('[name=date]').fill(today());
    await form.locator('[name=amount]').fill('10.000');
    await submit(form);
    await x.toast(page, 'Đã ghi lần gửi.');
    x.same([await page.locator('#main [data-hero] progress').evaluate((e) => e.value), await page.locator('#main .mt-tiles dd').allTextContents()], [30, ['2', '15.000', '30%']], 'Sau khi ghi: tiến độ đổi');
    x.same(await page.locator('#main [data-hero] .mt-sent').innerText(), 'Đã gửi về 30.000 / 100.000 MOP');
    x.same(await page.locator('#main [data-pace]').innerText(), 'Với mức gửi hiện nay, còn khoảng 5 tháng nữa.', 'Đủ 2 tháng thì mới đoán: còn 70.000, mỗi tháng 15.000');
    x.same(await page.locator('#main [data-hint]').innerText(), 'Gửi thêm 5.000 MOP mỗi tháng thì xong sớm 1 tháng.', 'Gợi ý tính thật: 70.000 còn lại, mỗi tháng 20.000 thì còn 4 tháng');
    x.ok((await page.locator('#main [data-month-line]').innerText()).startsWith('Đã gửi 10.000 MOP ngày '), await page.locator('#main [data-month-line]').innerText());
    const saved = await stored(page, 'goal:khach');
    x.same(saved.sends.map((s) => [s.date, s.amount]), [[`${monthBack(1)}-10`, 20000], [today(), 10000]], 'Sổ trên máy');
    // Trang Macao của tôi đọc chung đúng sổ này.
    await x.go(page, '#/macao-cua-toi');
    x.ok((await page.locator('#main [data-goal-card]').innerText()).includes('30%'), 'Macao của tôi chưa theo kịp');
    await x.go(page, '#/muc-tieu');
    // Đã có lần gửi: bảng sửa khóa loại tiền.
    await page.locator('#main [data-edit]').click();
    x.same(await page.locator('#sheet[open] [name=currency]').isDisabled(), true, 'Đã có lần gửi mà vẫn đổi được loại tiền');
    await page.locator('#sheet[open] [data-action=close-sheet]').click();
    // Xóa lần vừa ghi: về lại 20%.
    await page.locator('#main [data-history] summary').click();
    x.same(await page.locator('#main [data-history] li').count(), 2, 'Sổ các lần đã ghi');
    await page.locator('#main [data-history] li').first().locator('[data-drop-send]').click();
    await page.locator('#sheet[open] [data-drop-yes]').click();
    await x.toast(page, 'Đã xóa lần gửi.');
    x.same([await page.locator('#main [data-hero] progress').evaluate((e) => e.value), (await stored(page, 'goal:khach')).sends.length], [20, 1], 'Sau khi xóa');
    x.same(await page.locator('#main [data-history]').evaluate((d) => d.open), true, 'Sổ đang mở thì vẫn mở sau khi xóa');
  }],
  ['Mục tiêu: ghi lần gửi cuối cùng thì tới đích, có màn chúc mừng với mèo Sen thật; vẫn sửa và xóa được; Macao của tôi cũng báo đã tới đích', async (x) => {
    const page = await x.open('#/muc-tieu', { width: 390, store: { 'goal:khach': goal() } });
    await page.locator('#main [data-hero]').waitFor();
    x.same(await page.locator('#main [data-done]').count(), 0, 'Chưa đủ mà đã chúc mừng');
    await page.locator('#main [data-add]').click();
    await page.locator('#sheet[open] [name=amount]').fill('214.000.000');
    await submit(page.locator('#sheet[open] [data-send-form]'));
    const done = page.locator('#main [data-done]');
    await done.waitFor();
    await x.toast(page, 'Bạn đã tới đích!');
    x.ok((await done.locator('img').getAttribute('src')).endsWith('assets/brand/sen-chao.svg'), 'Màn chúc mừng phải có mèo Sen thật');
    x.same(await done.locator('img').evaluate((i) => i.complete && i.naturalWidth > 0), true, 'Ảnh mèo Sen không tải được');
    x.same(await done.locator('h2').innerText(), 'Bạn đã tới đích!');
    x.ok((await done.innerText()).includes('Bạn đã gửi về đủ 400 triệu VND cho “Xây nhà cho bố mẹ”.'), await done.innerText());
    x.same([await done.locator('progress').evaluate((e) => e.value), await page.locator('#main .mt-tiles dd').last().innerText()], [100, '100%'], 'Đủ 100%');
    x.same(await page.locator('#main [data-pace], #main [data-hint], #main [data-left]').count(), 0, 'Tới đích rồi thì không còn đoán và gợi ý');
    x.same(await page.locator('#main [data-edit], #main [data-drop], #main [data-add]').count(), 3, 'Tới đích vẫn sửa, xóa, ghi tiếp được');
    await page.reload();
    await x.ready(page);
    await page.locator('#main [data-done]').waitFor();
    await x.go(page, '#/macao-cua-toi');
    x.ok((await page.locator('#main [data-goal-card]').innerText()).includes('100%') && (await page.locator('#main [data-goal-card]').innerText()).includes('Bạn đã tới đích!'), await page.locator('#main [data-goal-card]').innerText());
    // Nâng đích lên thì quay về màn tiến độ.
    await x.go(page, '#/muc-tieu');
    await page.locator('#main [data-edit]').click();
    await page.locator('#sheet[open] [name=target]').fill('800.000.000');
    await submit(page.locator('#sheet[open] [data-goal-form]'));
    await page.locator('#main [data-hero]').waitFor();
    x.same(await page.locator('#main .mt-tiles dd').last().innerText(), '50%', 'Sau khi nâng đích');
  }],
  ['Mục tiêu và Macao của tôi: mỗi người một sổ riêng trên máy; dữ liệu hỏng trên máy không làm vỡ trang', async (x) => {
    const page = await x.open('#/muc-tieu', { width: 390, store: { 'goal:khach': { name: 'Hỏng', target: -5, currency: 'XYZ', sends: 'không phải danh sách' }, 'papers:khach': [{ id: 1, date: 'mai' }, null], 'lich-ca': { days: 'hỏng', set: { payDay: 'ba mươi', rate: 'abc' } } } });
    await page.locator('#main [data-goal-form]').waitFor();
    await x.go(page, '#/macao-cua-toi');
    await page.locator('#main [data-new]').waitFor();
    const mine = await x.open('#/muc-tieu', { width: 390, store: { 'goal:nguoi-khac': goal() } });
    await mine.locator('#main [data-goal-form]').waitFor();
    x.same(await mine.locator('#main [data-hero]').count(), 0, 'Thấy mục tiêu của người khác dùng chung máy');
  }],
  ['Mục tiêu và Macao của tôi: năm ngôn ngữ, màn 360px, cỡ chữ Rất to, sáng và tối đều không tràn ngang, không lọt khóa từ điển, chữ từ 14px, nút đủ 44px', async (x) => {
    for (const lang of ['vi', 'zh-CN', 'en', 'id', 'tl']) {
      const page = await x.open('#/macao-cua-toi', { lang, width: 360, store: { ...FULL(), textSize: 'rat-to', theme: lang === 'en' ? 'dark' : 'light' } });
      const check = async (where) => {
        x.same(await overflows(page), false, `${lang}: tràn ngang 360, chữ Rất to, ${where}`);
        const text = await page.locator('#main').innerText();
        x.ok(!/\b(mt|mm)\.[a-zA-Z.]+/.test(text) && !/\{\w+\}/.test(text), `${lang}: lọt khóa từ điển ở ${where}: ${text.match(/\b(mt|mm)\.[a-zA-Z.]+|\{\w+\}/)?.[0]}`);
        const small = await page.evaluate(() => [...document.querySelectorAll('#main .mt *, #main .mm *')].filter((e) => e.children.length === 0 && e.textContent.trim() && e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => `${e.tagName}.${e.className}: ${e.textContent.trim().slice(0, 30)}`));
        x.same(small, [], `${lang}: chữ nhỏ hơn 14px ở ${where}`);
        const low = await page.evaluate(() => [...document.querySelectorAll('#main .mt :is(a, button), #main .mm :is(a, button)')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().height < 43.5).map((e) => `${e.className}: ${Math.round(e.getBoundingClientRect().height)}`));
        x.same(low, [], `${lang}: vùng chạm thấp hơn 44px ở ${where}`);
      };
      await page.locator('#main .mm-tiles').waitFor();
      x.same(await page.locator('#main h1').innerText(), x.t('mm.title', {}, lang));
      await check('Macao của tôi, đủ dữ liệu');
      await x.go(page, '#/muc-tieu');
      await page.locator('#main [data-hero]').waitFor();
      x.same(await page.locator('#main [data-pace]').innerText(), x.t('mt.pace', { n: 13 }, lang), `${lang}: câu ước lượng`);
      await page.locator('#main [data-history] summary').click();
      await check('Mục tiêu, đủ dữ liệu');
      await page.locator('#main [data-add]').click();
      await page.locator('#sheet[open] [data-send-form]').waitFor();
      x.same(await page.evaluate(() => { const s = document.querySelector('#sheet'); return s.scrollWidth > s.clientWidth + 1; }), false, `${lang}: bảng ghi lần gửi tràn ngang`);
      await page.locator('#sheet[open] [name=amount]').fill('214000000');
      await submit(page.locator('#sheet[open] [data-send-form]'));
      await page.locator('#main [data-done]').waitFor();
      x.same(await page.locator('#main [data-done] h2').innerText(), x.t('mt.doneTitle', {}, lang));
      await check('Mục tiêu, màn chúc mừng');
      await page.locator('#main [data-drop]').click();
      await page.locator('#sheet[open] [data-drop-yes]').click();
      await page.locator('#main [data-goal-form]').waitFor();
      await check('Mục tiêu, chưa đặt');
      await page.evaluate(() => { localStorage.removeItem('ctm17:papers:khach'); localStorage.removeItem('ctm17:lich-ca'); });
      await x.go(page, '#/macao-cua-toi');
      await page.locator('#main [data-new]').waitFor();
      await check('Macao của tôi, người mới');
      await page.context().close();
    }
    // Màn 320px: Rất to chỉ phóng như To; tên mục tiêu rất dài và số rất lớn vẫn không tràn.
    const long = await x.open('#/muc-tieu', { lang: 'id', width: 320, store: { textSize: 'rat-to', 'papers:khach': [{ id: 'old', kind: 'the-lao-dong', date: plus(-400), name: '' }], 'goal:khach': goal({ name: 'Membangunrumahuntukorangtuadikampunghalaman', target: 999999999999, currency: 'IDR', sends: [{ id: 'a', date: `${monthBack(1)}-10`, amount: 123456789012 }, { id: 'b', date: `${ym()}-01`, amount: 99999999999.99 }] }) } });
    await long.locator('#main [data-hero]').waitFor();
    await long.locator('#main [data-history] summary').click();
    x.same(await overflows(long), false, 'Tên dài, số lớn ở 320px');
    await x.go(long, '#/macao-cua-toi');
    await long.locator('#main .mm-tiles').waitFor();
    x.same(await overflows(long), false, 'Macao của tôi ở 320px, thẻ quá hạn 400 ngày');
  }],
  ['Lối vào: thẻ ở trang Tôi (khách cũng thấy), dòng và ô ở Đời sống, hai ô trong Tất cả chức năng; web chính cũng có, không gọi database nào', async (x) => {
    const page = await x.open('#/tai-khoan', { width: 360 });
    const card = page.locator('#main a.me-mine');
    await card.waitFor();
    x.ok((await card.innerText()).includes('Macao của tôi') && (await card.innerText()).includes('Hạn thẻ, kỳ lương, giờ làm, mục tiêu'), await card.innerText());
    const at = await page.evaluate(() => ['.me-mine', '.me-list'].map((s) => document.querySelector(`#main ${s}`).getBoundingClientRect().top));
    x.ok(at[0] < at[1], 'Thẻ Macao của tôi phải đứng trên danh sách mục');
    x.same(await overflows(page), false, 'Trang Tôi tràn ngang 360');
    await card.click();
    await page.waitForFunction(() => location.hash === '#/macao-cua-toi');
    await x.go(page, '#/song-o-macao');
    x.same([await page.locator('#main .tl-list a[href="#/macao-cua-toi"]').count(), await page.locator('#main .gems a[href="#/muc-tieu"]').count()], [1, 1], 'Lối vào ở Đời sống');
    x.same(await page.locator('#main .tl-list a').first().getAttribute('href'), '#/macao-cua-toi', 'Dòng Macao của tôi đứng đầu');
    await page.locator('#main .gems a[href="#/muc-tieu"]').click();
    await page.waitForFunction(() => location.hash === '#/muc-tieu');
    x.same(await page.locator('#nav a[aria-current]').getAttribute('href'), '#/song-o-macao', 'Thanh dưới sáng mục Đời sống');
    await x.go(page, '#/danh-muc');
    x.same([await page.locator('#main a.func[href="#/macao-cua-toi"]').count(), await page.locator('#main a.func[href="#/muc-tieu"]').count()], [1, 1], 'Tất cả chức năng');
    x.same(await overflows(page), false, 'Tất cả chức năng tràn ngang 360');
    const live = await x.open('#/danh-muc', { host: LIVE, width: 390 });
    x.same([await live.locator('#main a.func[href="#/macao-cua-toi"]').count(), await live.locator('#main a.func[href="#/muc-tieu"]').count()], [1, 1], 'Web chính: cờ mucTieu, macaoCuaToi đang bật');
    await x.go(live, '#/muc-tieu');
    await live.locator('#main [data-goal-form]').waitFor();
    await fillGoal(live.locator('#main [data-goal-form]'), 'Trả nợ', '5000', 'CNY');
    await submit(live.locator('#main [data-goal-form]'));
    await live.locator('#main [data-hero]').waitFor();
    await x.go(live, '#/macao-cua-toi');
    await live.locator('#main [data-goal-card]').waitFor();
  }],
];
