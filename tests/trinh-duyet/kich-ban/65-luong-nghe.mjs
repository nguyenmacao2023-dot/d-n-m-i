// Lương thật của nghề mình (#/luong-nghe). Bộ giả làm lại supabase/proposals/luong_nghe.sql bằng chính phép tính trong js/core/luong-nghe.js; bài thử SQL thật ở supabase/proposals/luong_nghe_test.sql.
// Bộ số ở bài "đủ người" trùng với bài thử SQL và tests/luong-nghe.test.mjs: ba nơi phải ra cùng con số.
import { WHO } from '../may-chu-gia.mjs';
import { LIVE } from '../khung.mjs';

const slides = (page) => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
const row = (i, job, area, pay, fee = null, meals = true, housing = false, overtime = true) => ({ user_id: `00000000-0000-4000-8000-0000000009${String(i).padStart(2, '0')}`, job, area, pay, meals, housing, overtime, fee });
/** Phục vụ ở Cotai: 8000, 8500, 9000, 9500, 10450, 12000 (năm người có ghi phí). Ở Taipa: 7000, 7200. */
const COTAI = [row(1, 'phuc-vu', 'cotai', 8000, 9000, true, true, true), row(2, 'phuc-vu', 'cotai', 8500, 12000, true, true, false), row(3, 'phuc-vu', 'cotai', 9000, 15000, true, false, true), row(4, 'phuc-vu', 'cotai', 9500, 8000, false, true, false),
  row(5, 'phuc-vu', 'cotai', 10450, null, true, true, true), row(6, 'phuc-vu', 'cotai', 12000, 20000, true, false, true)];
const TAIPA = [row(7, 'phuc-vu', 'taipa', 7000, null, false, false, false), row(8, 'phuc-vu', 'taipa', 7200, null, false, false, false)];
const state = (page) => page.locator('[data-result] [data-state]').first();
async function choose(page, job, area = '') {
  await page.selectOption('[data-pick] [name=job]', job);
  await page.selectOption('[data-pick] [name=area]', area);
  await page.locator(`[data-result] h2:has-text("${job === 'phuc-vu' ? 'Phục vụ' : ''}")`).first().waitFor();
}
const shown = (page) => page.innerText('[data-result]');
const asked = (x, name) => x.s.log.filter((r) => r.path.includes(`rpc/${name}`));
async function fill(form, { job, area, pay, meals, housing, overtime, fee }) {
  if (job) await form.locator('[name=job]').selectOption(job);
  if (area) await form.locator('[name=area]').selectOption(area);
  if (pay !== undefined) await form.locator('[name=pay]').fill(String(pay));
  for (const [name, v] of [['meals', meals], ['housing', housing], ['overtime', overtime]]) if (v !== undefined) await form.locator(`[name=${name}][value=${v ? 'co' : 'khong'}]`).check();
  if (fee !== undefined) await form.locator('[name=fee]').fill(String(fee));
}

export default [
  ['Lương nghề: khách xem được; nhóm 4 người thì CHƯA hiện con số nào, chỉ nói cần thêm 1 người; khách bấm báo thì được mời đăng nhập, không ghi gì', async (x) => {
    x.s.db.luong_nghe.push(...COTAI.slice(0, 4));
    const page = await x.open('#/luong-nghe?nghe=phuc-vu&khu=cotai', { width: 360 });
    await state(page).waitFor();
    x.same(await state(page).getAttribute('data-state'), 'few');
    const text = await shown(page);
    x.ok(text.includes(x.t('lg.few')) && text.includes(x.t('lg.need', { n: 1 })) && text.includes(x.t('lg.fewNote', { n: 5 })), text);
    x.ok(!/8[.,]?000|8[.,]?500|9[.,]?000|9[.,]?500|MOP|%/.test(text), `Dưới ngưỡng không được lộ con số lương hay tỷ lệ nào: ${text}`);
    x.same(await page.locator('[data-perks], [data-fee], .lg-bar, [data-me]').count(), 0);
    const about = await page.innerText('[data-about]');
    x.same(about, x.t('lg.about', { n: 5 }), 'Lời nói thật: tự báo, chỉ để tham khảo, ít người thì chưa tin được, không nêu tên chủ hay công ty');
    x.same(await slides(page), false, 'Trang trượt ngang');
    for (const sel of ['[data-pick] [name=job]', '[data-pick] [name=area]', '[data-report]']) x.ok((await page.locator(sel).boundingBox()).height >= 44, `${sel} thấp hơn 44px`);
    await page.click('[data-report]');
    await page.getByText(x.t('lg.gate')).waitFor();
    x.same([await page.locator('[data-pay-report]').count(), x.s.db.luong_nghe.length, asked(x, 'luong_bao').length, asked(x, 'luong_cua_toi').length], [0, 4, 0, 0], 'Khách không ghi được và không hỏi "bản của tôi"');
    x.ok(await page.evaluate(async () => { const { savePay } = await import('./js/services/luong-nghe.js'); try { await savePay({ job: 'phuc-vu', area: 'cotai', pay: '9000', meals: 'co', housing: 'co', overtime: 'co' }); return false; } catch (e) { return e.constructor.name === 'AuthRequiredError'; } }), 'Gọi thẳng hàm cũng phải bị chặn');
    x.same(x.s.db.luong_nghe.length, 4);
    await page.click('#sheet [data-quick]'); // tạo tài khoản nhanh ngay trong bảng mời: vào được thì biểu mẫu mở tiếp, không phải bấm lại
    await page.locator('[data-pay-report]').waitFor();
    x.same([await page.locator('[data-pay-report] [name=job]').inputValue(), await page.locator('[data-pay-report] [name=area]').inputValue()], ['phuc-vu', 'cotai']);
  }],
  ['Lương nghề: đủ 5 người thì hiện khoảng 25–75 làm tròn 100, mức giữa, số người, ba tỷ lệ, phí môi giới; khu chưa đủ thì lùi về cả Macao; không có tên hay mã của ai', async (x) => {
    x.s.db.luong_nghe.push(...COTAI.slice(0, 5));
    const page = await x.open('#/luong-nghe?nghe=phuc-vu&khu=cotai', { width: 360 });
    await state(page).waitFor();
    x.same(await state(page).getAttribute('data-state'), 'enough');
    let text = await shown(page);
    for (const part of ['Phục vụ nhà hàng · Cotai', x.t('lg.count', { n: 5 }), '8.500 – 9.500', x.t('lg.most'), x.t('lg.mid', { n: '9.000' }), x.t('lg.perksFew', { n: 10 }), x.t('lg.feeFew', { n: 5 }), x.t('lg.thin', { n: 5 })]) x.ok(text.includes(part), `Thiếu "${part}" trong: ${text}`);
    x.ok(!text.includes('%'), `Nhóm dưới 10 bản không được hiện tỷ lệ nào: ${text}`);
    x.same(await page.locator('[data-me], [data-fallback]').count(), 0, 'Khách không có chấm lương của mình');
    x.s.db.luong_nghe.push(COTAI[5], ...TAIPA);
    await page.selectOption('[data-pick] [name=area]', '');
    await page.getByText(x.t('lg.count', { n: 8 })).waitFor();
    await page.selectOption('[data-pick] [name=area]', 'cotai');
    await page.getByText(x.t('lg.count', { n: 6 })).waitFor();
    text = await shown(page);
    for (const part of ['8.600 – 10.200', x.t('lg.mid', { n: '9.300' }), `${x.t('lg.feeMost')} 9.000 – 15.000 MOP`, x.t('lg.feeCount', { n: 5 })]) x.ok(text.includes(part), `Thiếu "${part}" trong: ${text}`);
    x.ok(!/8[.,]?625|9[.,]?250|10[.,]?450|12[.,]?000/.test(text), 'Không được lộ con số lẻ hay lương của một người');
    const bar = await page.locator('.lg-bar i').evaluate((i) => { const b = i.parentElement.getBoundingClientRect(); const r = i.getBoundingClientRect(); return r.left >= b.left - 1 && r.right <= b.right + 1 && r.width > 10; });
    x.ok(bar, 'Đoạn xanh phải nằm trọn trong thanh');
    await page.selectOption('[data-pick] [name=area]', 'taipa');
    await page.locator('[data-fallback]').waitFor();
    text = await shown(page);
    for (const part of ['Phục vụ nhà hàng · Macao', x.t('lg.fallback', { area: 'Taipa', n: 5 }), x.t('lg.count', { n: 8 }), '7.800 – 9.700', x.t('lg.mid', { n: '8.800' })]) x.ok(text.includes(part), `Thiếu "${part}" trong: ${text}`);
    x.ok(!/7[.,]?000|7[.,]?200/.test(text), 'Lùi về cả Macao thì không được lộ con số riêng của Taipa');
    await page.selectOption('[data-pick] [name=job]', 'bep');
    await page.getByText(x.t('lg.need', { n: 5 })).waitFor();
    x.same(await state(page).getAttribute('data-state'), 'few', 'Nghề khác không bị vạ lây');
    // Ba tỷ lệ chỉ hiện từ 10 bản, làm tròn 10%. Dọn phòng: 9 bản rồi thêm bản thứ 10 và 11 (cùng số với bài thử SQL).
    x.s.db.luong_nghe.push(...Array.from({ length: 9 }, (_, k) => row(20 + k, 'don-phong', 'cotai', 7100 + 100 * k, null, k < 3, k < 8, k < 5)));
    await page.selectOption('[data-pick] [name=job]', 'don-phong');
    await page.getByText(x.t('lg.count', { n: 9 })).waitFor();
    text = await shown(page);
    x.ok(text.includes('7.300 – 7.700') && text.includes(x.t('lg.perksFew', { n: 10 })) && !text.includes('%'), `9 bản: có khoảng lương, chưa có tỷ lệ: ${text}`);
    x.s.db.luong_nghe.push(row(29, 'don-phong', 'cotai', 8000, null, false, false, false), row(30, 'don-phong', 'cotai', 8100, null, true, true, true));
    await page.selectOption('[data-pick] [name=area]', 'cotai');
    await page.getByText(x.t('lg.count', { n: 11 })).waitFor();
    text = await page.innerText('[data-perks]');
    for (const part of [`${x.t('lg.meals')} 40%`, `${x.t('lg.housing')} 80%`, `${x.t('lg.overtime')} 50%`, x.t('lg.perksAbout')]) x.ok(text.includes(part), `Thiếu "${part}" trong: ${text}`);
    x.ok(!/0000-4000|user_id|nation/.test(await page.content()), 'Trang không được chứa mã tài khoản của người báo');
    x.ok(asked(x, 'luong_xem').every((r) => r.status === 200) && x.s.log.every((r) => !/rest\/v1\/luong_nghe/.test(r.path)), 'Chỉ hỏi hàm gộp, không đọc bảng');
    x.same(await slides(page), false, 'Trang trượt ngang');
  }],
  ['Lương nghề: biểu mẫu KHÔNG có ô chữ tự do; thiếu ô hay lương ngoài khoảng thì không gửi; báo xong thấy chấm lương của mình; sửa vẫn một bản; xóa thì mất', async (x) => {
    x.s.db.luong_nghe.push(...COTAI);
    const page = await x.open('#/luong-nghe?nghe=phuc-vu&khu=cotai', { user: WHO.minh, width: 360 });
    await state(page).waitFor();
    x.same(await page.locator('[data-mine] li').count(), 0);
    await page.click('[data-report]');
    const form = page.locator('[data-pay-report]');
    await form.waitFor();
    const fields = await form.locator('input, select, textarea, [contenteditable]').evaluateAll((all) => all.map((e) => `${e.tagName.toLowerCase()}:${e.type}:${e.name}:${e.inputMode}`));
    x.same(fields, ['select:select-one:job:', 'select:select-one:area:', 'input:text:pay:numeric', 'input:radio:meals:', 'input:radio:meals:', 'input:radio:housing:', 'input:radio:housing:', 'input:radio:overtime:', 'input:radio:overtime:', 'input:text:fee:numeric'],
      'Chỉ có danh sách chọn, câu có-không và hai ô số: không có ô tên công ty, không hỏi quốc tịch, không có ô chữ tự do');
    x.same([await form.locator('[name=job] option').count(), await form.locator('[name=nation]').count(), await form.locator('[name=job]').inputValue(), await form.locator('[name=area]').inputValue()], [9, 0, 'phuc-vu', 'cotai'], 'Nghề và khu đang xem được chọn sẵn');
    await form.locator('[name=pay]').pressSequentially('Cty ABC 88oo');
    x.same(await form.locator('[name=pay]').inputValue(), '88', 'Ô số chỉ giữ chữ số');
    await form.locator('[name=fee]').pressSequentially('ông chủ Trần');
    x.same(await form.locator('[name=fee]').inputValue(), '');
    await form.locator('.btn-primary').click();
    x.same(await form.locator('.error').innerText(), x.t('lg.err.pay', { from: '3.000', to: '60.000' }));
    for (const bad of ['2999', '60001']) {
      await fill(form, { pay: bad, meals: true, housing: false, overtime: false });
      await form.locator('.btn-primary').click();
      x.same([await form.locator('.error').innerText(), await form.locator('[name=pay]').getAttribute('aria-invalid')], [x.t('lg.err.pay', { from: '3.000', to: '60.000' }), 'true'], bad);
    }
    await fill(form, { pay: 8800, fee: 150001 });
    await form.locator('.btn-primary').click();
    x.same(await form.locator('.error').innerText(), x.t('lg.err.fee', { to: '150.000' }));
    x.same([asked(x, 'luong_bao').length, x.s.db.luong_nghe.length], [0, 6], 'Ô sai thì không gửi gì');
    await fill(form, { fee: 10000 });
    await form.locator('.btn-primary').click();
    await x.toast(page, x.t('lg.sent'));
    const mine = () => x.s.db.luong_nghe.filter((r) => r.user_id === WHO.minh);
    x.same(mine(), [{ user_id: WHO.minh, job: 'phuc-vu', area: 'cotai', pay: 8800, meals: true, housing: false, overtime: false, fee: 10000 }]);
    x.same(Object.keys(asked(x, 'luong_bao')[0].body).sort(), ['p_area', 'p_fee', 'p_housing', 'p_job', 'p_meals', 'p_overtime', 'p_pay'], 'Chỉ gửi bảy ô cố định');
    await page.locator('[data-me]').waitFor();
    x.same(await page.locator('[data-me]').innerText(), `▲ ${x.t('lg.me.below', { n: '8.800' })}`);
    x.ok((await shown(page)).includes(x.t('lg.count', { n: 7 })), 'Bản vừa báo được tính ngay vì tài khoản cũ');
    const mark = await page.locator('.lg-bar b').evaluate((b) => { const bar = b.parentElement.getBoundingClientRect(); const r = b.getBoundingClientRect(); return r.left >= bar.left - 1 && r.right <= bar.right + 1; });
    x.ok(mark, 'Chấm lương của mình phải nằm trong thanh');
    x.same([await page.locator('[data-mine] li').count(), await page.locator('[data-report-text]').innerText()], [1, x.t('lg.editMine')]);
    x.ok((await page.innerText('[data-mine]')).includes(x.t('lg.payOf', { n: '8.800' })) && !(await page.innerText('[data-mine]')).includes(x.t('lg.notYet', { h: 24 })), await page.innerText('[data-mine]'));
    for (const sel of ['[data-edit]', '[data-drop]']) { const b = await page.locator(sel).boundingBox(); x.ok(b.height >= 44 && b.width >= 44, `${sel} nhỏ hơn 44px`); }

    await page.click('[data-edit]');
    await form.waitFor();
    x.same([await form.locator('[name=pay]').inputValue(), await form.locator('[name=fee]').inputValue(), await form.locator('[name=meals]:checked').inputValue(), await form.locator('[name=housing]:checked').inputValue()], ['8800', '10000', 'co', 'khong'], 'Sửa thì các ô điền sẵn');
    await fill(form, { pay: 11000, housing: true, fee: '' });
    await form.locator('.btn-primary').click();
    await page.getByText(x.t('lg.me.above', { n: '11.000' })).waitFor();
    x.same(mine(), [{ user_id: WHO.minh, job: 'phuc-vu', area: 'cotai', pay: 11000, meals: true, housing: true, overtime: false, fee: null }], 'Sửa là thay bản cũ, không thêm bản thứ hai');

    await page.click('[data-drop]');
    await page.getByText(x.t('lg.dropAsk', { job: 'Phục vụ nhà hàng' })).waitFor();
    await page.click('#sheet [data-yes]');
    await x.toast(page, x.t('lg.dropped'));
    await page.getByText(x.t('lg.count', { n: 6 })).waitFor();
    x.same([mine().length, await page.locator('[data-mine] li').count(), await page.locator('[data-me]').count(), await page.locator('[data-report-text]').innerText()], [0, 0, 0, x.t('lg.report')]);
    x.same(await slides(page), false, 'Trang trượt ngang');
  }],
  ['Lương nghề: tài khoản mới tạo báo được nhưng chưa được tính và được nói rõ; hết lượt thì báo ngay trong biểu mẫu; bản của người khác không ai xem hay xóa được', async (x) => {
    x.allow(/429|luong_bao|luong_xoa|404/);
    x.s.db.luong_nghe.push(...COTAI);
    x.s.state.newUsers = [WHO.hoa];
    const page = await x.open('#/luong-nghe?nghe=phuc-vu&khu=cotai', { user: WHO.hoa });
    await state(page).waitFor();
    await page.click('[data-report]');
    const form = page.locator('[data-pay-report]');
    await fill(form, { pay: 59000, meals: false, housing: false, overtime: false });
    await form.locator('.btn-primary').click();
    await x.toast(page, x.t('lg.sent'));
    await page.locator('[data-me]').waitFor();
    const text = await shown(page);
    x.ok(text.includes(x.t('lg.count', { n: 6 })) && text.includes('8.600 – 10.200'), `Bản của tài khoản mới chưa được tính: ${text}`);
    x.ok((await page.innerText('[data-mine]')).includes(x.t('lg.notYet', { h: 24 })), 'Phải nói rõ là bản này chưa được tính');
    x.s.state.luongLimit = true;
    await page.click('[data-edit]');
    await form.locator('[name=pay]').fill('58000');
    await form.locator('.btn-primary').click();
    await form.locator('.error:not(:empty)').waitFor();
    x.same([await form.locator('.error').innerText(), x.s.db.luong_nghe.find((r) => r.user_id === WHO.hoa).pay], [x.t('lg.err.limit'), 59000]);
    x.s.state.luongLimit = false;
    const other = await x.open('#/luong-nghe?nghe=phuc-vu', { user: WHO.lan });
    await state(other).waitFor();
    x.same(await other.locator('[data-mine] li, [data-me]').count(), 0, 'Người khác không thấy bản của Hoa');
    x.same(await other.evaluate(async () => { const { myPay } = await import('./js/services/luong-nghe.js'); return myPay(); }), []);
    x.same(await other.evaluate(async () => { const { dropPay } = await import('./js/services/luong-nghe.js'); try { await dropPay('phuc-vu'); return 'xóa được'; } catch (e) { return e.message; } }), x.t('lg.err.gone'), 'Không xóa được bản của người khác');
    x.same(x.s.db.luong_nghe.length, 7);
  }],
  ['Lương nghề: lối vào ở Đời sống (nhóm Tiền và công việc), Tất cả chức năng và trang Tính lương; thanh dưới sáng mục Đời sống', async (x) => {
    const page = await x.open('#/song-o-macao', { width: 360 });
    const gem = page.locator('.gem-group', { hasText: x.t('live.money') }).locator('a[href="#/luong-nghe"]');
    x.same(await gem.innerText(), x.t('lg.short'));
    x.same(await slides(page), false, 'Đời sống trượt ngang');
    await x.go(page, '#/danh-muc');
    x.same(await page.locator('.func[href="#/luong-nghe"]').innerText(), x.t('lg.title'));
    await x.go(page, '#/tinh-luong');
    const link = page.locator('[data-pay-reports]');
    x.same([await link.innerText(), await link.getAttribute('href')], [x.t('lg.link'), '#/luong-nghe']);
    x.ok((await link.boundingBox()).height >= 44 && !(await slides(page)), 'Dòng liên kết ở trang Tính lương');
    await link.click();
    await state(page).waitFor();
    x.same(await page.locator('#main h1').innerText(), x.t('lg.title'));
  }],
  ['Web chính: luongNghe còn tắt nên không có trang, không có lối vào nào, không gọi hàm luong_*', async (x) => {
    const page = await x.open('#/song-o-macao', { host: LIVE, user: WHO.minh });
    x.same(await page.locator('a[href="#/luong-nghe"]').count(), 0, 'Đời sống');
    await x.go(page, '#/danh-muc');
    x.same(await page.locator('a[href="#/luong-nghe"]').count(), 0, 'Tất cả chức năng');
    await x.go(page, '#/tinh-luong');
    x.same(await page.locator('[data-pay-reports], a[href="#/luong-nghe"]').count(), 0, 'Tính lương');
    await x.go(page, '#/luong-nghe');
    x.same(await page.locator('[data-pick], [data-report]').count(), 0, 'Trang chưa bật thì không mở được');
    x.same(x.s.log.filter((r) => r.path.includes('luong_')).length, 0, 'Không được gọi hàm chưa có trên web chính');
  }],
  ['Xem thử: số mẫu đủ người thì hiện khoảng lương, nghề 3 người thì không; Taipa lùi về cả Macao; bản báo chỉ ghi trên máy; sáng và tối đều đọc được', async (x) => {
    for (const theme of ['light', 'dark']) {
      const page = await x.open('#/luong-nghe?nghe=phuc-vu&khu=cotai', { store: { demo: true, session: 'demo-user', theme }, width: 390 });
      await state(page).waitFor();
      let text = await shown(page);
      for (const part of [x.t('lg.count', { n: 47 }), '8.500 – 10.500', x.t('lg.mid', { n: '9.500' }), x.t('lg.feeMost')]) x.ok(text.includes(part), `${theme}: thiếu "${part}" trong: ${text}`);
      x.same(await page.innerText('[data-about]'), x.t('lg.aboutDemo', { n: 5 }), 'Xem thử phải nói rõ là số mẫu');
      const [ink, paper] = await page.locator('.lg-range b').evaluate((b) => [getComputedStyle(b).color, getComputedStyle(b.closest('.card')).backgroundColor]);
      x.ok(ink !== paper, `${theme}: chữ trùng màu nền`);
      await page.click('[data-report]');
      const form = page.locator('[data-pay-report]');
      await form.waitFor(); // tài khoản mẫu của chế độ Xem thử
      x.ok((await form.innerText()).includes(x.t('lg.demoNote')), 'Biểu mẫu nói rõ bản báo chỉ lưu trên máy');
      if (process.env.CHUP) await page.screenshot({ path: `${process.env.CHUP}/luong-3-bieu-mau-${theme}.png` });
      await fill(form, { pay: 8800, meals: true, housing: true, overtime: false });
      await form.locator('.btn-primary').click();
      await x.toast(page, x.t('lg.sentDemo'));
      await page.locator('[data-me]').waitFor();
      text = await shown(page);
      x.ok(text.includes(x.t('lg.count', { n: 48 })) && text.includes(x.t('lg.me.below', { n: '8.800' })), text);
      x.same(await slides(page), false, `${theme}: trượt ngang`);
      await page.locator('#toast').waitFor({ state: 'hidden' }).catch(() => {});
      if (process.env.CHUP) await page.screenshot({ path: `${process.env.CHUP}/luong-1-du-nguoi-${theme}.png`, fullPage: true });
      await page.selectOption('[data-pick] [name=area]', 'taipa');
      await page.locator('[data-fallback]').waitFor();
      x.ok((await shown(page)).includes(x.t('lg.fallback', { area: 'Taipa', n: 5 })));
      await page.selectOption('[data-pick] [name=job]', 'bao-ve');
      await page.getByText(x.t('lg.need', { n: 2 })).waitFor();
      x.same(await state(page).getAttribute('data-state'), 'few', 'Ba bản mẫu: dưới ngưỡng');
      if (process.env.CHUP) await page.screenshot({ path: `${process.env.CHUP}/luong-2-chua-du-${theme}.png`, fullPage: true });
      await page.click('[data-drop]');
      await page.click('#sheet [data-yes]');
      await page.locator('[data-mine] li').waitFor({ state: 'detached' });
      await page.context().close();
    }
    x.same(x.s.log.filter((r) => r.path.includes('luong_')).length, 0, 'Xem thử không gửi gì lên máy chủ');
  }],
  ['Lương nghề: năm ngôn ngữ, nền tối, cỡ chữ Rất to ở 360px, cả trang lẫn biểu mẫu: không tràn, chữ từ 14px, không lọt khóa từ điển, nút không bị cắt chữ', async (x) => {
    x.s.db.luong_nghe.push(...COTAI, ...TAIPA, { ...row(9, 'phuc-vu', 'cotai', 8800), user_id: WHO.minh });
    for (const lang of ['vi', 'zh-CN', 'en', 'id', 'tl']) {
      const page = await x.open('#/luong-nghe?nghe=phuc-vu&khu=cotai', { lang, user: WHO.minh, width: 360, store: { theme: 'dark', textSize: 'rat-to' } });
      await page.locator('[data-me]').waitFor();
      x.same(await page.locator('#main h1').innerText(), x.t('lg.title', {}, lang), lang);
      const check = async (where, sel) => {
        x.ok(!/\blg\.[a-zA-Z]/.test(await page.locator(sel).innerText()), `${lang} ${where}: lọt khóa từ điển`);
        x.same(await slides(page), false, `${lang} ${where}: tràn ngang`);
        const small = await page.locator(`${sel} :is(p, span, small, button, a, h2, b, legend, label, option, select, input, li)`).evaluateAll((all) => all.filter((e) => e.offsetParent && e.innerText?.trim() && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => `${e.innerText.slice(0, 20)} ${getComputedStyle(e).fontSize}`));
        x.same(small, [], `${lang} ${where}: chữ nhỏ hơn 14px`);
        const cut = await page.locator(`${sel} :is(.btn, .lg-yn label, h2, .lg-range)`).evaluateAll((all) => all.filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText));
        x.same(cut, [], `${lang} ${where}: chữ bị cắt`);
        const out = await page.locator(`${sel} :is(.card, .btn, .field, .lg-yn, li, .notice)`).evaluateAll((all) => all.filter((e) => e.offsetParent && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)).map((e) => e.className));
        x.same(out, [], `${lang} ${where}: khối lòi ra ngoài màn hình`);
      };
      await check('trang', '#main .lg');
      if (process.env.CHUP) await page.screenshot({ path: `${process.env.CHUP}/luong-4-rat-to-${lang}.png`, fullPage: true });
      await page.selectOption('[data-pick] [name=area]', 'taipa');
      await page.locator('[data-fallback]').waitFor();
      await check('lùi khu', '#main .lg');
      await page.click('[data-report]');
      await page.locator('[data-pay-report]').waitFor();
      await check('biểu mẫu', '#sheet');
      await page.context().close();
    }
  }],
];
