// Trang duyệt tin đăng nhanh: chia nhóm, nút hỏi lại người đăng.
import { WHO } from '../may-chu-gia.mjs';

const row = (body, draft) => ({ id: crypto.randomUUID(), body, phone: '66123456', user_id: WHO.lan, images: [], shots: [], created_at: new Date().toISOString(), draft });
const draft = (verdict, ask_message = '') => ({ verdict, ask_message, category: 'thanh-ly', title: `Tin ${verdict}`, description: 'Mô tả.', price: '', currency: 'MOP', area: '', attributes: [], warnings: [] });

export default [
  ['chia nhóm, nhắn người gửi trong web, bỏ cả nhóm không nên đăng', async (x) => {
    x.s.quick.push(row('a', draft('reject')), row('b', draft('ask', 'Bạn bán giá bao nhiêu?')), row('c', draft('ready')), row('d', draft('not_listing')), row('e'));
    const page = await x.open('#/duyet-tin', { user: WHO.sep });
    await page.locator('[data-group]').first().waitFor();
    x.same(await page.locator('[data-group]').evaluateAll((list) => list.map((g) => g.dataset.group)), ['ready', 'ask', 'waiting', 'skip'], 'Thứ tự nhóm');
    x.same(await page.locator('[data-group=ask] [data-action=chat]').getAttribute('data-text'), 'Bạn bán giá bao nhiêu?', 'Câu soạn sẵn');
    page.once('dialog', (d) => d.accept());
    await page.click('[data-drop-all]');
    await x.until(() => x.s.quick.length === 3, 'Chưa bỏ đúng hai tin');
    await page.locator('[data-group=skip]').waitFor({ state: 'detached' });
    await page.click('[data-group=ask] a[href^="#/dang-tin?nhanh="]');
    await page.click('form [data-action=chat]');
    await page.waitForFunction(() => location.hash.startsWith('#/tro-chuyen/'));
    await page.locator('.chat-write textarea').waitFor();
    x.same(await page.locator('.chat-write textarea').inputValue(), 'Bạn bán giá bao nhiêu?', 'Câu hỏi không nằm sẵn trong ô nhập');
  }],
  ['duyệt tin: đứng tên người gửi, bỏ chọn thì vẫn đăng hộ', async (x) => {
    for (const keep of [true, false]) {
      x.s.quick.push(row('nội dung', { ...draft('ready'), title: keep ? 'Bán quạt còn mới' : 'Bán ghế còn mới', description: 'Còn dùng tốt, lấy tại Taipa.', attributes: [{ key: 'condition', value: 'Đã qua sử dụng' }] }));
      const page = await x.open(`#/dang-tin?nhanh=${x.s.quick.at(-1).id}`, { user: WHO.sep });
      const box = page.locator('[data-post] [name=handover]');
      await box.waitFor();
      x.same(await box.isChecked(), true, 'Mặc định phải đứng tên người gửi');
      if (!keep) await box.uncheck();
      await page.click('[data-post] [type=submit]');
      await x.until(() => x.s.quick.length === 0, 'Tin chờ chưa được gỡ');
      const made = x.s.db.listings.find((l) => l.title === (keep ? 'Bán quạt còn mới' : 'Bán ghế còn mới'));
      x.same([made.owner_id, Boolean(made.category_data.proxy)], keep ? [WHO.lan, false] : [WHO.sep, true], 'Sai chủ tin');
    }
  }],
  ['gửi xong thì nhờ AI viết ngay; AI tách nhiều bài thì về danh sách chờ', async (x) => {
    const guest = await x.open('#/dang-nhanh');
    await guest.fill('[data-quick] [name=body]', 'Thanh lý nồi cơm còn mới, lấy tại Taipa');
    await guest.fill('[data-quick] [name=phone]', '6612 3456');
    await guest.click('[data-quick] [type=submit]');
    await x.until(() => x.s.log.some((r) => r.path === '/functions/v1/viet-tin'), 'Gửi xong không gọi AI');
    x.s.state.split = 2;
    const page = await x.open(`#/dang-tin?nhanh=${x.s.quick[0].id}`, { user: WHO.sep });
    await page.getByText(x.t('quick.split', { n: 2 })).waitFor();
  }],
  ['duyệt hay bỏ tin đều mời báo người gửi, câu soạn sẵn nằm trong ô chat', async (x) => {
    x.s.quick.push(row('một', { ...draft('ready'), title: 'Bán bàn còn tốt', description: 'Còn dùng tốt, lấy tại Taipa.', attributes: [{ key: 'condition', value: 'Đã qua sử dụng' }] }), row('hai', draft('reject')));
    const page = await x.open(`#/dang-tin?nhanh=${x.s.quick[0].id}`, { user: WHO.sep });
    await page.click('[data-post] [type=submit]');
    await page.click('[data-tell] [data-action=chat]');
    await page.locator('.chat-write textarea').waitFor();
    const text = await page.locator('.chat-write textarea').inputValue();
    x.ok(text.includes('Bán bàn còn tốt') && text.includes('#/tin/'), `Câu báo đã đăng: ${text}`);
    await x.go(page, '#/duyet-tin');
    await page.click('[data-drop]');
    await page.click('#sheet [data-action=chat]');
    await page.waitForFunction((t) => document.querySelector('.chat-write textarea')?.value === t.trim(), x.t('quick.rejectedText'));
  }],
  ['tin tìm phòng không có ảnh: tự ghim mốc Chợ Đỏ và vẽ ảnh minh họa', async (x) => {
    x.s.quick.push(row('một', { ...draft('ready'), category: 'tim-tro', title: 'Cần thuê phòng khu chợ Hồng Cai Sỉ', description: 'Tìm phòng tầm 2000.', price: '2000', crops: [], attributes: [{ key: 'roomKind', value: 'Cần thuê' }] }));
    const page = await x.open(`#/dang-tin?nhanh=${x.s.quick[0].id}`, { user: WHO.sep });
    await page.locator('[data-post]').waitFor();
    x.same(await page.inputValue('[data-post] [name=place]'), 'Chợ Đỏ (Hồng Cai Sỉ)', 'Chưa gắn vị trí');
    x.same(await page.inputValue('[data-post] [name=area]'), 'peninsula', 'Chưa chọn khu vực');
    x.same(await page.locator('[data-post] img[src^="data:image/jpeg"]').count(), 1, 'Chưa có ảnh minh họa');
  }],
  ['bài không có số thì soạn sẵn lời xin số; bấm AI viết lại thì lấy bản mới', async (x) => {
    x.s.quick.push({ ...row('một', { ...draft('ready'), title: 'Bản cũ', phone: '', ask_message: '' }), phone: '' });
    const page = await x.open(`#/dang-tin?nhanh=${x.s.quick[0].id}`, { user: WHO.sep });
    await page.locator('[data-post]').waitFor();
    x.ok((await page.locator('[data-post] .notice-warn').first().innerText()).includes(x.t('quick.askPhone', { title: 'Bản cũ' })), 'Chưa soạn lời xin số');
    x.s.log.length = 0;
    await page.click('[data-rewrite]');
    await page.waitForFunction(() => location.hash.includes('lai=1') && document.querySelector('[data-post] [name=title]'));
    await page.waitForTimeout(300);
    x.ok(x.s.log.some((l) => JSON.stringify(l).includes('viet-tin')), 'Chưa gọi AI viết lại');
  }],
  ['đăng một chạm từ danh sách chờ; sửa rồi đăng thì ghi lại chỗ đã sửa', async (x) => {
    const good = { ...draft('ready'), title: 'Bán bàn còn tốt', description: 'Còn dùng tốt, lấy tại Taipa.', attributes: [{ key: 'condition', value: 'Đã qua sử dụng' }], crops: [] };
    x.s.quick.push(row('một', good), row('hai', { ...good, title: 'Bán ghế còn tốt', description: 'Ghế gỗ chắc chắn, qua Cotai lấy giúp mình.' }), row('ba', draft('ask')));
    x.s.quick[1].phone = '66999888';
    x.s.quick[2].phone = '63111222';
    const page = await x.open('#/duyet-tin', { user: WHO.sep });
    await page.locator('[data-publish]').first().waitFor();
    x.same(await page.locator('[data-publish]').count(), 2, 'Chỉ tin đăng được mới có nút Đăng luôn');
    x.ok((await page.locator('[data-missing]').first().innerText()).includes(x.t('quick.missing')), 'Chưa nói thiếu gì');
    const before = x.s.db.listings.length;
    page.once('dialog', (d) => d.accept());
    await page.locator('[data-publish]').first().click();
    await page.waitForFunction(() => location.hash.startsWith('#/tin/'));
    x.same([x.s.db.listings.length - before, x.s.quick.length, x.s.lessons.length, x.s.lessons[0].changed], [1, 2, 1, false], 'Đăng một chạm');
    await x.go(page, '#/duyet-tin');
    x.same(await page.locator('[data-score]').innerText(), x.t('quick.score', { total: 1, same: 1 }), 'Bảng điểm');
    await page.click('[data-group=ready] a[href^="#/dang-tin?nhanh="]');
    await page.fill('[data-post] [name=title]', 'Bán ghế gỗ còn rất tốt');
    await page.click('[data-post] [type=submit]');
    await page.waitForFunction(() => location.hash.startsWith('#/tin/'));
    x.same([x.s.lessons.length, x.s.lessons[1].changed, x.s.lessons[1].p_final.title], [2, true, 'Bán ghế gỗ còn rất tốt'], 'Chưa ghi chỗ đã sửa');
  }],
  ['thẻ duyệt: lời AI nhắc nằm ngay trên nút đăng, tin không nên đăng có lý do; chạm ảnh chụp gốc thì xem được trọn', async (x) => {
    const shot = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="900"><rect width="400" height="900" fill="#8ab"/></svg>');
    const good = { ...draft('ready'), title: 'Bán điện thoại Samsung', description: 'Còn dùng tốt, lấy tại Taipa.', attributes: [{ key: 'deviceType', value: 'Điện thoại' }, { key: 'condition', value: 'Đã qua sử dụng' }], category: 'cong-nghe', price: '1500', crops: [] };
    x.s.quick.push({ ...row('', { ...good, warnings: ['Ảnh là iPhone chứ không phải Samsung'] }), shots: [shot, shot] }, { ...row('', { ...draft('reject'), warnings: ['Nghi đổi tiền chui'] }), phone: '66999888' }, { ...row('', { ...good, title: 'Bán quạt điện nhỏ', description: 'Quạt chạy êm, qua Cotai lấy.' }), phone: '63111222' });
    const page = await x.open('#/duyet-tin', { user: WHO.sep, width: 320, height: 640 });
    const first = page.locator('[data-group=ready] article').first();
    await first.locator('[data-publish]').waitFor();
    x.same(await first.locator('[data-notes] p').allInnerTexts(), ['• Ảnh là iPhone chứ không phải Samsung'], 'Lời AI nhắc');
    x.ok(await first.evaluate((el) => el.querySelector('[data-notes]').nextElementSibling === el.querySelector('[data-publish]')), 'Lời nhắc phải nằm ngay trên nút đăng');
    x.same(await first.evaluate((el) => el.innerText.split('Bán điện thoại Samsung').length - 1), 1, 'Tên tin chỉ hiện một lần');
    x.same(await page.locator('[data-group=ready] article').nth(1).locator('[data-notes]').count(), 0, 'Không có lời nhắc thì không có khung trống');
    x.same(await page.locator('[data-group=skip] [data-notes] p').allInnerTexts(), ['• Nghi đổi tiền chui'], 'Lý do không nên đăng');
    x.same(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, 'Tràn ngang ở 320 px');
    await first.locator('.quick-shots .photo-btn').first().click();
    await page.locator('#sheet.is-viewer .gallery-item img').first().waitFor();
    x.same(await page.locator('#sheet.is-viewer .gallery-item').count(), 2, 'Vuốt được sang ảnh kia');
  }],
];
