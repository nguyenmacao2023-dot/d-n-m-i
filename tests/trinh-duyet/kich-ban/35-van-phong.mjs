// Văn phòng (#/van-phong): số thật của chợ, mèo thức khi có việc, chỉ quản trị viên xem được.
import { WHO } from '../may-chu-gia.mjs';

const desk = (page, id) => page.locator(`[data-desk=${id}]`);

export default [
  ['quản trị viên thấy số việc chờ, bấm vào bàn thì tới đúng trang', async (x) => {
    x.s.db.reports.push({ id: crypto.randomUUID(), reporter_id: WHO.lan, target_type: 'profile', target_id: WHO.quan, reason: 'spam', details: null, status: 'open', created_at: new Date().toISOString() });
    const page = await x.open('#/van-phong', { user: WHO.sep });
    x.same(await page.locator('[data-sum]').innerText(), x.t('office.wait', { n: 1 }), 'Số việc chờ sai');
    x.same(await desk(page, 'guard').locator('small').innerText(), x.t('office.guard.n', { n: 1 }), 'Bảo vệ sai số');
    x.ok(await desk(page, 'guard').evaluate((e) => e.classList.contains('is-busy')), 'Có báo cáo mà mèo Bảo vệ vẫn ngủ');
    x.ok(!await desk(page, 'gate').evaluate((e) => e.classList.contains('is-busy')), 'Không có tin chờ mà mèo Gác cổng thức');
    const live = x.s.db.listings.filter((l) => l.status === 'published' && !l.is_hidden).length;
    x.same(await desk(page, 'shop').locator('small').innerText(), x.t('office.shop.n', { n: live }), 'Số tin đang hiện sai');
    x.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Trang tràn ngang');
    x.same(await page.locator('.sen-pet:visible, .nav-post:visible').count(), 0, 'Mèo nổi hoặc nút Đăng che bàn làm việc');
    await desk(page, 'guard').click();
    await page.click('dialog a[href="#/quan-tri"]');
    await page.waitForFunction(() => location.hash === '#/quan-tri');
  }],
  ['Bảo vệ đưa tin đáng nghi, bấm Tin này ổn thì hết; các bảng khác mở được', async (x) => {
    const bad = x.s.db.listings.find((l) => l.status === 'published'); bad.description = 'Chuyển khoản trước 500 nhé';
    const page = await x.open('#/van-phong', { user: WHO.sep });
    x.same(await desk(page, 'guard').locator('small').innerText(), x.t('office.guard.odd', { n: 1 }), 'Không báo tin đáng nghi');
    await desk(page, 'guard').click();
    x.ok((await page.locator('.office-odd').innerText()).includes(x.t('office.why.prepay')), 'Không nói lý do');
    await page.click('[data-fine]');
    await x.until(async () => await desk(page, 'guard').locator('small').innerText() === x.t('office.guard.none'), 'Đã nói ổn mà còn nhắc');
    x.same(bad.is_hidden, false, 'Tự ẩn tin');
    for (const id of ['notes', 'watch', 'money']) { await desk(page, id).click(); await page.waitForSelector('dialog[open] .office-facts'); await page.keyboard.press('Escape'); await page.waitForSelector('dialog[open]', { state: 'detached' }).catch(() => {}); }
  }],
  ['hỏi mèo: bấm câu gợi ý, gõ câu riêng, mèo nhớ chuyện; AI hỏng thì nói thật và giữ câu hỏi', async (x) => {
    x.s.state.cat = 'Chào cả nhà <b>Chợ Việt</b>';
    const page = await x.open('#/van-phong', { user: WHO.sep });
    await desk(page, 'invite').click();
    await page.locator('[data-hint]').first().click();
    await page.waitForSelector('.office-bubble [data-copy]');
    x.ok((await page.locator('.office-bubble').last().innerText()).includes('<b>Chợ Việt</b>'), 'Câu trả lời không hiện đúng dạng chữ');
    x.same([x.s.state.catAsked.desk, x.s.state.catAsked.question, x.s.state.catAsked.past.length], ['invite', x.t('office.invite.ask1'), 0], 'Gửi sai câu hỏi');
    await page.fill('[data-ask] textarea', 'Ngắn hơn đi'); await page.click('[data-ask] .btn');
    await x.until(async () => await page.locator('.office-bubble').count() === 4, 'Thiếu câu trả lời thứ hai');
    x.same(x.s.state.catAsked.past.length, 2, 'Mèo quên chuyện');
    x.s.state.cat = null; x.allow(/503/, /not_ready/);
    await page.fill('[data-ask] textarea', 'Câu nữa'); await page.click('[data-ask] .btn');
    await page.waitForSelector('.office-talk [role=alert]');
    x.same([await page.locator('.office-talk [role=alert]').innerText(), await page.inputValue('[data-ask] textarea')], [x.t('office.ask.failed'), 'Câu nữa'], 'Báo lỗi sai hoặc mất câu hỏi');
    x.ok(await page.evaluate(() => { const s = document.querySelector('dialog[open]'); return s.scrollWidth <= s.clientWidth; }), 'Bảng tràn ngang');
  }],
  ['có lối vào từ trang Tôi của quản trị viên', async (x) => {
    const page = await x.open('#/tai-khoan', { user: WHO.sep });
    await page.click('a[href="#/van-phong"]');
    await page.waitForSelector('.office-rooms');
  }],
  ['người thường và khách không xem được, không có lối vào', async (x) => {
    const page = await x.open('#/van-phong', { user: WHO.lan });
    x.same(await page.locator('.office').count(), 0, 'Người thường xem được văn phòng');
    await x.go(page, '#/tai-khoan');
    x.same(await page.locator('a[href="#/van-phong"]').count(), 0, 'Người thường thấy lối vào');
    const guest = await x.open('#/van-phong');
    x.same(await guest.locator('.office').count(), 0, 'Khách xem được văn phòng');
  }],
];
