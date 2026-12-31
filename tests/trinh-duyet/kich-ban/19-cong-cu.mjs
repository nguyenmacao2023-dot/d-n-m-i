// Tính lương, chia tiền phòng, câu tiếng Quảng Đông.
import { TIN, WHO } from '../may-chu-gia.mjs';
import { main, put, has, row } from '../thao-tac.mjs';

const text = async (page, sel) => (await main(page, sel).innerText()).replace(/\s+/g, ' ').trim();

export default [
  ['tỷ giá: đổi ra peso Philippines, rupiah Indonesia; máy nhớ lựa chọn; hỏi Sen đổi tiền ra peso', async (x) => {
    const page = await x.open('#/ty-gia', { store: { rates: null }, user: WHO.minh });
    await page.locator('[data-home-line]:not([hidden])').waitFor();
    x.ok(/1 MOP = 7,1 PHP · 1 MOP = 2\.050 IDR/.test(await page.locator('[data-home-line]').innerText()), await page.locator('[data-home-line]').innerText());
    await page.fill('[data-amount=foreign]', '1000');
    x.same(await page.inputValue('[data-amount=vnd]'), '3.180.000');
    await page.selectOption('[data-home]', 'PHP');
    x.same(await page.inputValue('[data-amount=vnd]'), '7.100,00');
    await page.selectOption('[data-home]', 'IDR');
    x.same(await page.inputValue('[data-amount=vnd]'), '2.050.000');
    await page.reload();
    await page.locator('[data-home-line]:not([hidden])').waitFor();
    x.same(await page.inputValue('[data-home]'), 'IDR');
    await page.click('.sen-pet');
    await page.click('.sen-menu [data-sen=talk]');
    await page.fill('.sen-form [name=q]', '500 pataca bằng bao nhiêu peso');
    await page.click('.sen-form button');
    await page.locator('.sen-bot [data-said]').last().waitFor();
    x.ok(/500 MOP khoảng 3\.550 PHP/.test(await page.locator('.sen-bot [data-said]').last().innerText()), await page.locator('.sen-bot [data-said]').last().innerText());
  }],
  ['tính lương: từ tin việc làm sang có sẵn số; đổi cách tính, làm thêm, thấp hơn mức tối thiểu thì báo', async (x) => {
    row(x, TIN.viec).category_data.payPer = 'tháng';
    const page = await x.open(`#/tin/${TIN.viec}`);
    await main(page, '.tool-link').click();
    const form = page.locator('[data-pay]');
    await form.waitFor();
    x.same([await form.locator('[name=amount]').inputValue(), await form.locator('[name=per]').inputValue()], ['9.000', 'tháng'], 'Điền sẵn từ tin');
    x.ok(has(await text(page, '[data-result]'), '9.000 MOP'), 'Kết quả thiếu lương tháng');
    await page.locator('[data-result] [data-verdict=ok]').waitFor();
    x.ok(has(await text(page, '[data-result]'), 'VND'), 'Chưa đổi ra tiền Việt');
    await put(form, 'per', 'giờ');
    await put(form, 'amount', '30');
    x.ok(has(await text(page, '[data-verdict=low]'), 'thiếu 5 MOP'), 'Không báo thấp hơn mức tối thiểu');
    await put(form, 'amount', '34.96');
    x.ok(has(await text(page, '[data-verdict=low]'), 'thiếu 0,04 MOP'), 'Thiếu vài xu mà ghi thiếu 0');
    x.ok(has(await text(page, '.pay-board .is-given'), '34,96 MOP'), 'Số đã nhập bị làm tròn');
    await put(form, 'amount', '30');
    await put(form, 'extra', '10');
    await put(form, 'times', '1.5');
    x.ok(has(await text(page, '.pay-extra'), '450 MOP'), 'Tiền làm thêm sai: 30 x 10 x 1,5');
    await put(form, 'hours', '25');
    x.same([await form.locator('#err-hours').innerText(), await page.locator('[data-result] .pay-board').count()], [x.t('pay.range', { from: '0,1', n: 24 }), 0], 'Giờ sai mà vẫn ra kết quả');
  }],
  ['tính lương, so chỗ gửi tiền: giao diện Filipino ra peso, Indonesia ra rupiah; đổi loại thì mọi trang nhớ; tỷ giá peso số lẻ đọc đúng', async (x) => {
    const page = await x.open('#/tinh-luong?luong=8000', { lang: 'tl', width: 320 });
    await x.until(async () => (await text(page, '.pay-board .is-given')).includes('PHP'), 'Chưa ra peso');
    x.ok(has(await text(page, '.pay-board .is-given'), '56,800 PHP'), await text(page, '.pay-board .is-given')); // 8000 x 7,1
    await x.go(page, '#/so-gui-tien');
    const f = page.locator('[data-remit]');
    const rateAt = (i) => f.locator('[name=rate]').nth(i);
    x.same(await f.locator('[name=home]').inputValue(), 'PHP');
    await put(f, 'amount', '1000');
    await rateAt(0).fill('7.135');
    await rateAt(1).fill('7.05');
    x.ok(has(await text(page, '[data-best]'), '7,135 PHP'), await text(page, '[data-result]'));
    x.ok(has(await text(page, '.remit-out li:nth-child(2)'), '85 PHP'), 'Chênh lệch sai');
    await rateAt(1).focus();
    x.same(await rateAt(0).inputValue(), '7.135', 'Rời ô mà tỷ giá bị viết lại');
    x.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Tràn ngang ở 320');
    await f.locator('[name=home]').selectOption('IDR');
    x.same(await rateAt(0).inputValue(), '', 'Đổi tiền quê nhà mà tỷ giá cũ còn nguyên');
    x.ok(has(await text(page, '[data-result]'), '2,050,000 IDR'), await text(page, '[data-result]'));
    await x.go(page, '#/tinh-luong');
    x.same(await page.locator('[data-pay] [name=home]').inputValue(), 'IDR', 'Tính lương không nhớ');
    const id = await x.open('#/tinh-luong?luong=8000', { lang: 'id' });
    await x.until(async () => (await text(id, '.pay-board .is-given')).includes('16.400.000 IDR'), 'Chưa ra rupiah');
  }],
  ['tính lương: mất tỷ giá thì vẫn tính, chỉ thiếu tiền Việt; tiền khác MOP thì không so mức tối thiểu; địa chỉ hỏng không sập', async (x) => {
    x.allow(/open\.er-api\.com|ERR_|Failed to load/);
    const page = await x.open('#/tinh-luong?luong=20&theo=gi%E1%BB%9D&tien=HKD', { store: { rates: null } });
    await page.locator('[data-result] .pay-board').waitFor();
    x.same(await page.locator('[data-verdict]').count(), 0, 'So lương HKD với mức MOP');
    const odd = await x.open('#/tinh-luong?luong=abc&theo=nam&tien=XYZ');
    x.same([await odd.locator('[name=amount]').inputValue(), await odd.locator('[name=per]').inputValue(), await odd.locator('[name=currency]').inputValue()], ['', 'tháng', 'MOP'], 'Địa chỉ hỏng');
  }],
  ['chia tiền phòng: chia theo ngày, cộng đúng tổng, chép được, mở lại còn nguyên; người khác trên cùng máy không thấy', async (x) => {
    const page = await x.open(`#/tin/${TIN.nha}`, { user: WHO.lan });
    await main(page, '.tool-link').click();
    const form = page.locator('[data-split]');
    await form.waitFor();
    x.same(await form.locator('[name=rent]').inputValue(), '3.200', 'Tiền phòng từ tin');
    await put(form, 'rent', '3000');
    await put(form, 'power', '250');
    await put(form, 'water', '50');
    await form.locator('[data-add-person]').click();
    const names = form.locator('[name=name]'); const days = form.locator('[name=days]');
    for (const [i, [name, day]] of [['Lan', '30'], ['Minh <b>', '15'], ['', '0']].entries()) { await names.nth(i).fill(name); await days.nth(i).fill(day); }
    const parts = await page.locator('.split-out strong').allInnerTexts();
    x.same(parts, ['1.200 MOP', '1.100 MOP', '1.000 MOP'], 'Mỗi người trả');
    await page.locator('[data-result] [data-action=copy]').click();
    x.same(await page.evaluate(() => navigator.clipboard.readText()), `${x.t('split.copyTitle', { total: '3.300' })}\nLan: 1.200 MOP\nMinh <b>: 1.100 MOP\nNgười 3: 1.000 MOP`, 'Chữ chép ra');
    await put(form, 'rent', '100.05'); await put(form, 'power', '100.05'); await put(form, 'water', '0');
    const cents = (await page.locator('.split-out strong').allInnerTexts()).map((v) => parseFloat(v.replace(',', '.')));
    x.same((await text(page, '.split-sum b')), `${cents.reduce((a, b) => a + b, 0).toFixed(1).replace('.', ',')} MOP`, 'Tiền lẻ: tổng phải bằng các phần cộng lại');
    await days.nth(1).fill('');
    x.same([await page.locator('.split-out').count(), await days.nth(1).getAttribute('aria-invalid')], [0, 'true'], 'Thiếu số ngày mà vẫn chia');
    await days.nth(1).fill('15');
    await page.waitForTimeout(400);
    await page.reload();
    await form.waitFor();
    x.same([await form.locator('[name=name]').evaluateAll((l) => l.map((e) => e.value)), (await page.locator('.split-out strong').allInnerTexts()).length], [['Lan', 'Minh <b>', ''], 3], 'Mở lại');
    const saved = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('split:')));
    x.same(saved, [`ctm17:split:${WHO.lan}`], 'Bảng phải gắn với đúng người');
  }],
  ['chia tiền phòng: không bỏ được khi còn hai người, tối đa mười hai người; tất cả 0 ngày thì nói rõ', async (x) => {
    const page = await x.open('#/chia-tien');
    const form = page.locator('[data-split]');
    x.same(await form.locator('[data-remove-person]:disabled').count(), 2, 'Hai người thì không bỏ được');
    await put(form, 'power', '100');
    for (const i of [0, 1]) await form.locator('[name=days]').nth(i).fill('0');
    x.same(await form.locator('#err-days').innerText(), x.t('split.noDays'), 'Lời báo');
    for (let i = 0; i < 10; i += 1) await form.locator('[data-add-person]').click();
    x.same([await form.locator('[data-person]').count(), await form.locator('[data-add-person]').isVisible()], [12, false], 'Mức tối đa');
    await form.locator('[data-remove-person]').first().click();
    x.same([await form.locator('[data-person]').count(), await form.locator('[data-add-person]').isVisible()], [11, true], 'Bỏ một người');
  }],
  ['câu tiếng Quảng Đông: máy không có giọng thì không có nút nghe và nói rõ; đổi nhóm, hiện chữ to', async (x) => {
    const page = await x.open('#/cau-noi');
    x.same([await page.locator('[data-say]:visible').count(), await page.locator('[data-no-voice]').isVisible()], [0, true], 'Không có giọng');
    x.ok(has(await text(page, '.phrase'), 'nẩy hẩu'), 'Thiếu cách đọc kiểu Việt');
    await page.locator('#main .chips-scroll a', { hasText: x.t('phrase.gap') }).click();
    await page.locator('#main .notice a[href="tel:999"]').waitFor();
    await page.locator('.phrase-open').first().click();
    x.ok(has(await page.locator('#sheet[open] .phrase-big b').innerText(), '救命'), 'Chữ to');
    const en = await x.open('#/cau-noi', { lang: 'en' });
    x.same(await en.locator('.say-vi').count(), 0, 'Bản tiếng Anh không cần cách đọc kiểu Việt');
  }],
  ['câu tiếng Quảng Đông: có giọng thì đọc đúng câu bằng giọng đó', async (x) => {
    const page = await x.open('#/');
    await page.evaluate(() => {
      window.said = [];
      const voices = [{ lang: 'vi-VN', name: 'v' }, { lang: 'zh-HK', name: 'hk' }];
      window.SpeechSynthesisUtterance = function (text) { this.text = text; };
      Object.defineProperty(speechSynthesis, 'getVoices', { value: () => voices });
      Object.defineProperty(speechSynthesis, 'speak', { value: (u) => window.said.push([u.text, u.voice.name, u.lang]) });
      Object.defineProperty(speechSynthesis, 'cancel', { value: () => {} });
    });
    await x.go(page, '#/cau-noi?nhom=mua');
    await page.locator('[data-say]').first().click();
    await page.locator('.phrase-open').nth(1).click();
    await page.locator('#sheet [data-say-big]').click();
    x.same(await page.evaluate(() => window.said), [['幾多錢？', 'hk', 'zh-HK'], ['平啲得唔得？', 'hk', 'zh-HK']], 'Câu đã đọc');
  }],
];
