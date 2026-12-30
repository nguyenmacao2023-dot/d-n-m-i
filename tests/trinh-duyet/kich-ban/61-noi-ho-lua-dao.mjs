// Nói hộ (#/phien-dich) và Kiểm tra lừa đảo (#/kiem-tra-lua-dao). Bộ giả làm lại supabase/proposals/scam_reports.sql; bài thử SQL thật ở supabase/proposals/scam_reports_test.sql.
import { WHO, TIN } from '../may-chu-gia.mjs';
import { LIVE } from '../khung.mjs';

const PHONE = '+85366120001';
const slides = (page) => page.evaluate(() => { scrollTo(40, 0); const moved = scrollX; scrollTo(0, 0); return moved; });
/** Chữ Trung đang giơ: cỡ chữ, có tràn khung không, có nằm trọn trong màn hình không. */
const hanOf = (page) => page.locator('[data-han]').evaluate((han) => {
  const card = han.closest('[data-card]').getBoundingClientRect(); const r = han.getBoundingClientRect();
  return { text: han.textContent, size: parseFloat(getComputedStyle(han).fontSize), fits: han.scrollWidth <= han.clientWidth + 1 && r.left >= card.left - 1 && r.right <= card.right + 1 && r.top >= card.top - 1 && r.bottom <= card.bottom + 1, inView: card.left >= -1 && card.right <= innerWidth + 1 && card.top >= -1 && card.bottom <= innerHeight + 1 };
});
const pick = async (page, han) => { await page.locator('.nh-row', { hasText: han }).first().locator('[data-pick]').click(); await page.locator('[data-han]', { hasText: han }).waitFor(); };
const scams = (x, phone = PHONE) => x.s.db.scam_reports.filter((r) => r.phone === phone);
const report = (x, who, kind, phone = PHONE) => x.s.rpc('scam_report', { p_phone: phone, p_kind: kind, p_details: 'Đòi cọc 2000 rồi chặn số, lời kể riêng' }, who);
const approve = (x, who, phone = PHONE) => x.s.rpc('scam_review', { p_id: scams(x, phone).find((r) => r.user_id === who).id, p_approve: true }, WHO.sep);
async function lookup(page, text) {
  await page.fill('[name=phone]', text);
  await page.click('[data-check] .btn');
  await page.locator('[data-verdict], [data-check] .error:not(:empty)').first().waitFor();
}

export default [
  ['Nói hộ: sáu tình huống và Câu của tôi; chạm câu thì hiện chữ phồn thể to kèm nghĩa; câu dài tự co, không tràn ở 360px; ba ngôn ngữ', async (x) => {
    const page = await x.open('#/phien-dich', { width: 360 });
    x.same(await page.locator('.nh-chips .chip').allTextContents(), ['Khám bệnh', 'Cơ quan', 'Chủ, quản lý', 'Taxi', 'Cảnh sát', 'Thuê phòng', 'Câu của tôi']);
    x.same((await hanOf(page)).text, '我唔舒服', 'Mở ra là câu đầu của Khám bệnh');
    x.same(await page.locator('[data-mean]').innerText(), 'Tôi không khỏe');
    x.same(await page.locator('[data-han]').getAttribute('lang'), 'zh-Hant');
    await page.locator('.nh-chips [data-tab=chu]').click();
    await pick(page, '你哋請唔請人？');
    const short = await hanOf(page);
    await pick(page, '我唔舒服，今日返唔到工');
    const long = await hanOf(page);
    x.ok(short.fits && long.fits, `Chữ tràn khỏi thẻ: ${JSON.stringify([short, long])}`);
    x.ok(long.size <= short.size && long.size >= 20, `Câu dài không được to hơn câu ngắn: ${short.size} rồi ${long.size}`);
    x.same(await slides(page), 0, 'Trang trượt ngang');
    for (const sel of ['[data-flip]', '[data-full]:not(.nh-close)', '.nh-chips .chip', '[data-pick]']) x.ok((await page.locator(sel).first().boundingBox()).height >= 44, `${sel} thấp hơn 44px`);
    x.same(await page.evaluate(() => location.hash), '#/phien-dich?tinh=chu&cau=6', 'Địa chỉ đi theo câu đang giơ');
    await page.reload();
    await x.ready(page);
    x.same((await hanOf(page)).text, '我唔舒服，今日返唔到工', 'Tải lại vẫn đúng câu');
    for (const [lang, title, mean] of [['en', 'Say it for me', 'I am unwell and cannot come to work today'], ['zh-CN', '帮我说', '我不舒服，今天不能上班']]) {
      const other = await x.open('#/phien-dich?tinh=chu&cau=6', { lang, width: 360 });
      x.same([await other.locator('.page-head h1').innerText(), await other.locator('[data-mean]').innerText()], [title, mean], lang);
      x.ok((await hanOf(other)).fits && await slides(other) === 0, `${lang}: tràn`);
    }
  }],
  ['Nói hộ: "Xoay cho họ đọc" lật chữ 180°, bấm lần nữa thì quay lại; phóng hết màn hình thì chữ to hơn mà vẫn nằm gọn, Esc để thoát', async (x) => {
    const page = await x.open('#/phien-dich?tinh=taxi', { width: 390 });
    const turn = () => page.locator('[data-turn]').evaluate((e) => getComputedStyle(e).transform);
    x.same(await turn(), 'none');
    await page.click('[data-flip]');
    x.same([await turn(), await page.getAttribute('[data-flip]', 'aria-pressed'), await page.innerText('[data-flip]')], ['matrix(-1, 0, 0, -1, 0, 0)', 'true', x.t('nh.flipBack')], 'Chữ phải lật 180°');
    await page.click('[data-flip]');
    x.same([await turn(), await page.getAttribute('[data-flip]', 'aria-pressed')], ['none', 'false']);
    const small = await hanOf(page);
    await page.click('.nh-grow');
    const big = await hanOf(page);
    x.ok(big.size > small.size && big.fits && big.inView, `Hết màn hình: ${JSON.stringify([small, big])}`);
    x.ok(await page.locator('.nh-stage.is-full').evaluate((e) => { const r = e.getBoundingClientRect(); return r.width >= innerWidth - 1 && r.height >= innerHeight - 1; }), 'Phải phủ kín màn hình');
    await page.click('[data-flip]');
    x.same(await turn(), 'matrix(-1, 0, 0, -1, 0, 0)', 'Hết màn hình vẫn lật được');
    x.ok((await hanOf(page)).inView, 'Lật rồi chữ vẫn trong màn hình');
    await page.keyboard.press('Escape');
    await page.locator('.nh-stage:not(.is-full)').waitFor();
    await page.click('.nh-grow');
    await page.click('.nh-close');
    await page.locator('.nh-stage:not(.is-full)').waitFor();
    x.same(await page.locator('#nav').isVisible(), true, 'Thu nhỏ thì thanh dưới trở lại');
  }],
  ['Nói hộ: phần chỉ tay chỉ có ở câu mà kho có sẵn câu trả lời; cỡ chữ Rất to không tràn', async (x) => {
    const page = await x.open('#/phien-dich?tinh=chu', { width: 360, store: { textSize: 'rat-to' } });
    x.same(await page.locator('[data-point] li b').allTextContents(), ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '二十', '一百', '一千'], 'Hỏi lương: người kia chỉ vào số');
    x.same(await page.locator('[data-point] h2').innerText(), x.t('nh.point'));
    x.ok((await hanOf(page)).fits && await slides(page) === 0, 'Rất to: tràn');
    await pick(page, '我想請假');
    x.same(await page.locator('[data-point]').count(), 0, 'Kho không có câu trả lời thì không có phần chỉ tay');
    await page.locator('.nh-chips [data-tab=taxi]').click();
    await pick(page, '巴士站喺邊？');
    x.same(await page.locator('[data-point] li').evaluateAll((list) => list.map((li) => li.textContent.replace('👉', ''))), ['轉左Rẽ trái', '轉右Rẽ phải']);
    await page.click('.nh-grow');
    x.ok((await hanOf(page)).inView && await page.locator('[data-point]').evaluate((e) => { const r = e.getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0; }), 'Hết màn hình: chữ và phần chỉ tay cùng nằm trong màn hình');
  }],
  ['Nói hộ: Câu của tôi lưu trên máy, chữ rất dài vẫn không tràn, chữ lạ không thành mã, xóa được; có Wake Lock thì xin giữ màn hình sáng', async (x) => {
    const page = await x.open('#/phien-dich?tinh=cua-toi', { width: 360, before: () => { window.xinSang = 0; Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { window.xinSang += 1; return { release: async () => {}, addEventListener() {} }; } } }); } });
    x.ok(await page.evaluate(() => window.xinSang) >= 1, 'Phải xin giữ màn hình sáng');
    x.same(await page.locator('[data-stage]').count(), 0, 'Chưa có câu thì chưa có thẻ');
    await page.click('[data-mine] .btn-primary');
    x.same(await page.innerText('[data-mine] .error'), x.t('nh.mine.empty'));
    const long = '我的外僱證快到期，想查詢續期進度。'.repeat(7).slice(0, 120);
    await page.fill('[data-mine] [name=han]', long);
    await page.fill('[data-mine] [name=mean]', 'Thẻ lao động của tôi sắp hết hạn, tôi muốn hỏi tình hình gia hạn');
    await page.click('[data-mine] .btn-primary');
    await x.toast(page, x.t('nh.mine.saved'));
    const shown = await hanOf(page);
    x.ok(shown.text === long && shown.fits && shown.size >= 20 && shown.size < 40 && await slides(page) === 0, `Câu 120 chữ phải tự co cho vừa: ${JSON.stringify(shown)}`);
    await page.click('.nh-grow');
    const full = await hanOf(page);
    x.ok(full.fits && full.inView, `Câu 120 chữ, hết màn hình: ${JSON.stringify(full)}`);
    await page.click('.nh-close');
    await page.fill('[data-mine] [name=han]', '<img src=x onerror="window.hong=1">ABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMNOPQRSTUVWXYZ');
    await page.click('[data-mine] .btn-primary');
    await page.locator('[data-han]', { hasText: '<img src=x' }).waitFor();
    x.ok(await page.evaluate(() => !window.hong && !document.querySelector('#main img[src=x]')) && (await hanOf(page)).fits && await slides(page) === 0, 'Chữ người dùng dán phải hiện nguyên văn, từ dài không tràn');
    x.same(x.s.log.filter((r) => r.method !== 'GET').length, 0, 'Câu của tôi không gửi đi đâu');
    await page.reload();
    await x.ready(page);
    x.same(await page.locator('.nh-row').count(), 2, 'Tải lại còn nguyên');
    await page.locator('.nh-row [data-drop]').first().click();
    await x.toast(page, x.t('nh.mine.dropped'));
    x.same([await page.locator('.nh-row').count(), (await hanOf(page)).text], [1, long]);
  }],
  ['Nói hộ: máy không có Wake Lock và không có giọng Quảng Đông thì trang vẫn chạy, ẩn nút đọc và nói rõ', async (x) => {
    const page = await x.open('#/phien-dich', { before: () => { Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: undefined }); } });
    x.same([await page.locator('[data-say]').isVisible(), await page.locator('[data-no-voice]').isVisible()], [false, true]);
    await page.click('[data-flip]');
    x.same(await page.getAttribute('[data-flip]', 'aria-pressed'), 'true');
  }],
  ['Nói hộ: có giọng Quảng Đông thì nút "Đọc tiếng Quảng" đọc đúng chữ đang giơ', async (x) => {
    const page = await x.open('#/phien-dich?tinh=phong', { before: () => {
      window.daDoc = [];
      window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => [{ lang: 'zh-HK', name: 'Sin-ji' }], speak: (u) => window.daDoc.push([u.text, u.lang]), cancel() {}, addEventListener() {} } });
    } });
    x.same(await page.locator('[data-say]').innerText(), x.t('nh.say'));
    await page.click('[data-say]');
    x.same(await page.evaluate(() => window.daDoc), [['呢間房幾多錢一個月？', 'zh-HK']]);
  }],
  ['Lừa đảo: dưới ngưỡng (hai tài khoản đã duyệt, một đang chờ) thì KHÔNG hiện cảnh báo và nhắc là chưa chắc an toàn; đủ ba thì hiện số người và kiểu lừa, không hiện lời kể hay người báo', async (x) => {
    for (const [who, kind] of [[WHO.lan, 'coc'], [WHO.minh, 'coc'], [WHO.hoa, 'chuyen-khoan']]) report(x, who, kind);
    approve(x, WHO.lan); approve(x, WHO.minh);
    const page = await x.open('#/kiem-tra-lua-dao', { width: 360 });
    await lookup(page, '6612 0001');
    x.same(await page.getAttribute('[data-verdict]', 'data-verdict'), 'none', 'Hai lời đã duyệt, một lời chờ: chưa được cảnh báo');
    const calm = await page.innerText('[data-result]');
    x.ok(calm.includes(x.t('scam.none')) && calm.includes(x.t('scam.noneNote', { n: 3 })) && calm.includes('+853 6612 0001'), calm);
    x.ok(!/2 người|đòi cọc/.test(calm), 'Dưới ngưỡng không được lộ con số hay kiểu lừa');
    x.same(await page.inputValue('[name=phone]'), '+853 6612 0001', 'Ô nhập hiện số đã chuẩn hóa');
    approve(x, WHO.hoa);
    await lookup(page, '+853 6612-0001');
    x.same(await page.getAttribute('[data-verdict]', 'data-verdict'), 'warn');
    const warn = await page.innerText('[data-result]');
    for (const part of [x.t('scam.warn'), x.t('scam.count', { n: 3 }), x.t('scam.inDays', { days: 90 }), x.t('scam.kind.coc'), x.t('scam.kind.chuyen-khoan'), x.t('scam.tips'), x.t('scam.tip.coc.a'), x.t('scam.reportMore'), x.t('scam.dispute')]) x.ok(warn.includes(part), `Thiếu: ${part}`);
    x.ok(warn.indexOf(x.t('scam.kind.coc')) < warn.indexOf(x.t('scam.kind.chuyen-khoan')), 'Kiểu nhiều người báo đứng trước');
    x.ok(!/lời kể riêng|Lan|Minh|Hoa/.test(await page.innerText('#main')), 'Không được hiện lời kể hay tên người báo');
    x.same(await slides(page), 0, 'Trang trượt ngang');
    for (const sel of ['[data-check] .btn', '[data-report]', '[data-dispute]', '[name=phone]']) x.ok((await page.locator(sel).boundingBox()).height >= 44, `${sel} thấp hơn 44px`);
    await page.fill('[name=phone]', '6612 0002');
    x.same(await page.locator('[data-verdict]').count(), 0, 'Đổi số thì kết quả cũ phải biến mất');
    await lookup(page, '6612 0002');
    x.same(await page.getAttribute('[data-verdict]', 'data-verdict'), 'none', 'Số khác không bị vạ lây');
  }],
  ['Lừa đảo: số sai dạng không gửi đi; bốn mã nước đều tra được; hết lượt tra thì báo', async (x) => {
    x.allow(/429|scam_check/);
    const page = await x.open('#/kiem-tra-lua-dao');
    const asked = () => x.s.log.filter((r) => r.path.includes('scam_check')).length;
    for (const bad of ['', '12345', '+1 202 555 0100', 'abc 6612 0001']) {
      await lookup(page, bad);
      x.same([await page.innerText('[data-check] .error'), await page.getAttribute('[name=phone]', 'aria-invalid'), asked()], [x.t('scam.err.phone'), 'true', 0], `"${bad}"`);
    }
    for (const [typed, shown] of [['0912 345 678', '+84 912 345 678'], ['+86 138 0013 8000', '+86 138 0013 8000'], ['+852 5123 4567', '+852 5123 4567'], ['00853 28123456', '+853 2812 3456']]) {
      await lookup(page, typed);
      x.same([await page.inputValue('[name=phone]'), await page.getAttribute('[data-verdict]', 'data-verdict')], [shown, 'none'], typed);
    }
    x.s.state.scamLimit = true;
    await lookup(page, '6612 0009');
    x.same([await page.innerText('[data-check] .error'), await page.locator('[data-verdict]').count()], [x.t('scam.err.limit'), 0]);
  }],
  ['Lừa đảo: khách chưa đăng nhập bấm "Báo số này" thì được mời đăng nhập, không có lời báo nào được ghi', async (x) => {
    const page = await x.open('#/kiem-tra-lua-dao');
    await lookup(page, '6612 0001');
    await page.click('[data-report]');
    await page.getByText(x.t('scam.gate')).waitFor();
    x.same([await page.locator('[data-scam-report]').count(), x.s.db.scam_reports.length, x.s.log.filter((r) => /scam_report|scam_dispute/.test(r.path)).length], [0, 0, 0]);
    x.ok(await page.evaluate(async () => { const { reportScam } = await import('./js/services/lua-dao.js'); try { await reportScam({ phone: '+85366120001', kind: 'coc', details: 'Gọi thẳng hàm, không qua giao diện' }); return false; } catch (e) { return e.constructor.name === 'AuthRequiredError'; } }), 'Gọi thẳng hàm cũng phải bị chặn');
    x.same(x.s.db.scam_reports.length, 0);
  }],
  ['Lừa đảo: thành viên báo thì lời báo vào hàng chờ, chưa hiện cảnh báo; không báo hai lần; phải chọn kiểu lừa và kể đủ dài', async (x) => {
    x.allow(/409|scam_report/);
    const page = await x.open('#/kiem-tra-lua-dao', { user: WHO.minh, width: 360 });
    await lookup(page, '6612 0001');
    await page.click('[data-report]');
    const form = page.locator('[data-scam-report]');
    x.same(await form.locator('[name=kind]').count(), 6, 'Sáu kiểu lừa cố định');
    await form.locator('.btn-primary').click();
    x.same(await form.locator('.error').innerText(), x.t('scam.err.kind'));
    await form.locator('[name=kind][value=phi-viec]').check();
    await form.locator('[name=details]').fill('ngắn');
    await form.locator('.btn-primary').click();
    x.same(await form.locator('.error').innerText(), x.t('scam.err.short', { n: 10 }));
    x.same(x.s.db.scam_reports.length, 0);
    await form.locator('[name=details]').fill('  Thu 500 phí giới thiệu việc rồi chặn Zalo <b>  ');
    await form.locator('.btn-primary').click();
    await x.toast(page, x.t('scam.sent'));
    x.same(scams(x).map(({ user_id: by, kind, details, status }) => ({ by, kind, details, status })), [{ by: WHO.minh, kind: 'phi-viec', details: 'Thu 500 phí giới thiệu việc rồi chặn Zalo <b>', status: 'pending' }]);
    await page.getByText(x.t('scam.mine')).waitFor();
    x.same([await page.getAttribute('[data-verdict]', 'data-verdict'), await page.locator('[data-report]').count()], ['none', 0], 'Một lời báo chưa duyệt: không cảnh báo, không báo lần hai');
    x.ok(await page.evaluate(async () => { const { reportScam } = await import('./js/services/lua-dao.js'); try { await reportScam({ phone: '+85366120001', kind: 'coc', details: 'Báo lần hai cho cùng một số' }); return ''; } catch (e) { return e.message; } }) === x.t('scam.err.twice'), 'Báo lần hai phải bị từ chối');
    x.same(scams(x).length, 1);
  }],
  ['Lừa đảo: quản trị viên duyệt thì mới được tính; chủ số gửi "báo sai", quản trị viên gỡ thì cảnh báo mất; thành viên không thấy mục duyệt', async (x) => {
    for (const [who, kind] of [[WHO.lan, 'coc'], [WHO.minh, 'coc'], [WHO.hoa, 'hang']]) report(x, who, kind);
    const boss = await x.open('#/quan-tri?tab=lua-dao', { user: WHO.sep, width: 360 });
    x.same(await boss.locator('[data-scam]').count(), 3);
    const first = await boss.locator('[data-scam]').first().innerText();
    x.ok(first.includes('+853 •••001') && !first.includes('6612') && first.includes('lời kể riêng') && first.includes(x.t('scam.admin.same', { n: 3, ok: 0 })), first);
    x.same(await slides(boss), 0, 'Trang quản trị trượt ngang');
    for (let i = 0; i < 3; i++) { await boss.locator('[data-scam] [data-scam-ok]').first().click(); await boss.locator('[data-scam] [data-scam-ok]').nth(2 - i).waitFor({ state: 'detached' }); }
    x.same(scams(x).map((r) => r.status), ['approved', 'approved', 'approved']);
    x.same(await boss.locator('[data-scam] [data-scam-no]').count(), 3, 'Lời đang được tính vẫn gỡ được');

    const owner = await x.open('#/kiem-tra-lua-dao', { user: WHO.quan });
    await lookup(owner, '6612 0001');
    x.same(await owner.getAttribute('[data-verdict]', 'data-verdict'), 'warn');
    await owner.click('[data-dispute]');
    await owner.locator('[data-scam-dispute] [name=note]').fill('Số này tôi mới mua tháng trước, tôi không cho thuê phòng');
    await owner.locator('[data-scam-dispute] .btn-primary').click();
    await x.toast(owner, x.t('scam.disputeSent'));
    x.same(x.s.db.scam_disputes.map(({ user_id: by, note, status }) => ({ by, note, status })), [{ by: WHO.quan, note: 'Số này tôi mới mua tháng trước, tôi không cho thuê phòng', status: 'open' }]);
    await lookup(owner, '6612 0001');
    x.same(await owner.getAttribute('[data-verdict]', 'data-verdict'), 'warn', 'Khiếu nại chưa xử lý thì cảnh báo còn nguyên');

    await boss.reload();
    await x.ready(boss);
    const card = boss.locator('[data-scam-dispute]');
    x.ok((await card.innerText()).includes('tôi không cho thuê phòng') && (await card.innerText()).includes(x.t('scam.admin.has', { ok: 3, wait: 0 })), await card.innerText());
    await card.locator('[data-scam-clear]').click();
    await boss.getByText(x.t('scam.admin.none')).waitFor();
    x.same([scams(x).map((r) => r.status), x.s.db.scam_disputes[0].status], [['rejected', 'rejected', 'rejected'], 'closed']);
    await lookup(owner, '6612 0001');
    x.same(await owner.getAttribute('[data-verdict]', 'data-verdict'), 'none', 'Gỡ rồi thì hết cảnh báo');

    const member = await x.open('#/quan-tri?tab=lua-dao', { user: WHO.minh });
    x.same(await member.locator('[data-scam], [data-scam-dispute], .feed-tabs').count(), 0, 'Thành viên không vào được trang quản trị');
  }],
  ['Lối vào: Tất cả chức năng có cả hai; trang tin có dòng "Kiểm tra số này"; trang liên hệ điền sẵn số và tra luôn', async (x) => {
    const page = await x.open('#/danh-muc', { width: 360 });
    x.same([await page.locator('.func[href="#/phien-dich"]').innerText(), await page.locator('.func[href="#/kiem-tra-lua-dao"]').innerText()], [x.t('nh.title'), x.t('scam.title')]);
    await x.go(page, `#/tin/${TIN.xe}`);
    const link = page.locator('#main .scam-link');
    x.same([await link.innerText(), await link.getAttribute('href')], [x.t('scam.link'), '#/kiem-tra-lua-dao']);
    x.ok((await link.boundingBox()).height >= 44 && await slides(page) === 0, 'Dòng liên kết');
    const buyer = await x.open(`#/tin/${TIN.xe}/lien-he`, { user: WHO.minh });
    const phone = x.s.db.contacts.find((c) => c.listing_id === TIN.xe).phone;
    const to = await buyer.locator('#main .scam-link').getAttribute('href');
    x.ok(to.startsWith('#/kiem-tra-lua-dao?so='), to);
    await buyer.locator('#main .scam-link').click();
    await buyer.locator('[data-verdict]').waitFor();
    x.ok((await buyer.inputValue('[name=phone]')).replace(/\D/g, '').endsWith(phone.replace(/\D/g, '').slice(-8)), `Số điền sẵn: ${await buyer.inputValue('[name=phone]')} so với ${phone}`);
  }],
  ['Web chính: luaDao còn tắt nên không có trang, không có lối vào, không gọi hàm scam_*; Nói hộ thì có', async (x) => {
    const page = await x.open('#/danh-muc', { host: LIVE, user: WHO.sep });
    x.same([await page.locator('.func[href="#/phien-dich"]').count(), await page.locator('.func[href="#/kiem-tra-lua-dao"]').count()], [1, 0]);
    await x.go(page, `#/tin/${TIN.xe}`);
    x.same(await page.locator('#main .scam-link').count(), 0);
    await x.go(page, '#/kiem-tra-lua-dao');
    x.same(await page.locator('[data-check]').count(), 0, 'Trang chưa bật thì không mở được');
    await x.go(page, '#/quan-tri');
    x.ok(!(await page.locator('.feed-tabs').innerText()).includes(x.t('scam.admin.tab')), 'Quản trị chưa có mục Lừa đảo');
    await x.go(page, '#/phien-dich');
    x.same((await hanOf(page)).text, '我唔舒服');
    x.same(x.s.log.filter((r) => r.path.includes('scam_')).length, 0, 'Không được gọi hàm chưa có trên web chính');
  }],
  ['Xem thử: số mẫu giả +853 6000 0000 có cảnh báo, số mẫu hai người báo thì không; lời báo chỉ ghi trên máy; sáng và tối đều đọc được', async (x) => {
    for (const theme of ['light', 'dark']) {
      const page = await x.open('#/kiem-tra-lua-dao', { store: { demo: true, theme }, width: 360 });
      await lookup(page, '6000 0000');
      x.same(await page.getAttribute('[data-verdict]', 'data-verdict'), 'warn');
      x.ok((await page.innerText('[data-result]')).includes(x.t('scam.count', { n: 4 })), 'Bốn người báo');
      const [ink, paper] = await page.locator('.ld-warn h2').evaluate((h) => [getComputedStyle(h).color, getComputedStyle(h.parentElement).backgroundColor]);
      x.ok(ink !== paper, `${theme}: chữ trùng màu nền`);
      x.same(await slides(page), 0);
      await lookup(page, '6000 0001');
      x.same(await page.getAttribute('[data-verdict]', 'data-verdict'), 'none', 'Hai người báo: dưới ngưỡng');
      const say = await x.open('#/phien-dich?tinh=canh-sat', { store: { demo: true, theme }, width: 360 });
      x.ok((await hanOf(say)).fits && await slides(say) === 0, `${theme}: Nói hộ`);
      x.ok(await say.locator('.notice-warn a[href="tel:999"]').count() === 1, 'Tình huống khẩn cấp có số 999');
    }
    x.same(x.s.log.filter((r) => r.path.includes('scam_')).length, 0, 'Xem thử không gọi máy chủ');
  }],
];
