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
    await x.compose(guest, 'Thanh lý nồi cơm còn mới, lấy tại Taipa', '6612 3456');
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
  ['thiếu vài ô thì điền ngay trên thẻ; nhiều tin đủ thì đăng một lượt', async (x) => {
    const good = { ...draft('ready'), title: 'Bán bàn còn tốt', description: 'Còn dùng tốt, lấy tại Taipa.', attributes: [{ key: 'condition', value: 'Đã qua sử dụng' }], crops: [] };
    x.s.quick.push(row('một', good), row('hai', { ...good, title: 'Bán ghế còn tốt', description: 'Ghế gỗ chắc chắn, qua Cotai lấy giúp mình.' }), row('ba', { ...good, title: 'Bán tủ còn tốt', description: 'Tủ ba ngăn, gần chợ Đỏ, tự chở giúp.', attributes: [] }));
    x.s.quick[1].phone = '66999888';
    x.s.quick[2].phone = '';
    const page = await x.open('#/duyet-tin', { user: WHO.sep });
    await page.locator('[data-fill]').waitFor();
    const before = x.s.db.listings.length;
    const card = page.locator('article', { has: page.locator('[data-fill]') });
    await card.locator('[data-publish]').click();
    x.same(x.s.db.listings.length, before, 'Chưa điền mà đã đăng');
    x.same(await card.locator('.btn-primary').count(), 1, 'Thẻ điền thiếu chỉ có một nút chính, nút kia là Sửa rồi đăng');
    await card.locator('[name=phone]').fill('6311 1222');
    await card.locator('[name=condition]').selectOption({ index: 1 });
    await page.click('[data-publish-all]');
    x.same(await page.locator('.quick-pick input:checked').count(), 2, 'Tin không có lời nhắc thì được chọn sẵn');
    await page.click('.quick-pick [type=submit]');
    await page.waitForFunction(() => document.querySelectorAll('[data-publish-all]').length === 0);
    x.same(x.s.db.listings.length - before, 2, 'Đăng một lượt hai tin đủ');
    await card.locator('[name=phone]').fill('6311 1222');
    await card.locator('[name=condition]').selectOption({ index: 1 });
    page.once('dialog', (d) => d.accept());
    await card.locator('[data-publish]').click();
    await page.waitForFunction(() => location.hash.startsWith('#/tin/'));
    x.same([x.s.db.listings.length - before, x.s.quick.length], [3, 0], 'Điền nốt rồi đăng');
  }],
  ['bot hỏi người gửi ngay trong trang Đăng nhanh, trả lời thì gửi về tin chờ', async (x) => {
    x.s.quick.push(row('pass ghế', { ...draft('ask', 'Bạn bán giá bao nhiêu?'), title: 'Pass ghế gỗ', warnings: ['Nghi ngờ nội bộ'] }));
    const page = await x.open('#/dang-nhanh', { user: WHO.lan });
    await page.locator('[data-answer]').waitFor();
    const text = await page.locator('[data-mine-list]').innerText();
    x.ok(text.includes('Bạn bán giá bao nhiêu?') && !text.includes('Nghi ngờ nội bộ'), 'Câu hỏi cho người gửi');
    x.ok(!/Hãy (?:chọn|nhập)/.test(text), 'Bot đã hỏi thì không lặp lại lời của form');
    await page.fill('[data-answer] [name=answer]', '100 mop');
    await page.click('[data-answer] [type=submit]');
    await page.getByText(x.t('quick.mineWriting')).waitFor();
    x.ok(x.s.quick[0].body.includes('Người gửi trả lời: 100 mop'), 'Chưa nhận câu trả lời');
  }],
  ['tin gửi đã lâu mà Sen chưa viết (hỏng, hết lượt): ghi "đang chờ duyệt", không ghi "đang viết" mãi', async (x) => {
    x.s.quick.push({ ...row('pass ghế cũ'), created_at: new Date(Date.now() - 20 * 60000).toISOString() }, row('pass bàn mới'));
    const page = await x.open('#/dang-nhanh', { user: WHO.lan });
    await page.locator('[data-mine]').first().waitFor();
    const said = Object.fromEntries(await page.locator('[data-mine]').evaluateAll((list) => list.map((e) => [e.querySelector('b').textContent, e.querySelector('.muted').textContent])));
    x.ok(said['pass ghế cũ'].includes(x.t('quick.mineWaiting')) && !said['pass ghế cũ'].includes(x.t('quick.mineWriting')), `Tin cũ: ${said['pass ghế cũ']}`);
    x.ok(said['pass bàn mới'].includes(x.t('quick.mineWriting')), `Tin mới: ${said['pass bàn mới']}`);
  }],
  ['người gửi thấy lời nhắc ở trang Chợ, bấm "Không cần bổ sung" thì bot thôi hỏi và người duyệt đăng được', async (x) => {
    x.s.quick.push({ ...row('pass ghế', { ...draft('ask', 'Ghế còn mới không ạ?'), title: 'Pass ghế gỗ', description: 'Ghế gỗ còn chắc, lấy tại Taipa.', attributes: [{ key: 'condition', value: 'Đã qua sử dụng' }] }), images: [] });
    const page = await x.open('#/', { user: WHO.lan, store: { 'cho-bot': true } });
    await page.click('[data-bot-asks]');
    await page.locator('[data-skip]').click();
    await page.getByText(x.t('quick.skipped')).waitFor();
    x.same([x.s.quick[0].draft.ask_message, x.s.quick[0].draft.title, await page.locator('[data-skip]').count()], ['', 'Pass ghế gỗ', 0], 'Bỏ câu hỏi');
    await page.click('[data-mine] summary');
    await page.fill('[data-answer] [name=answer]', 'Có hai cái');
    x.ok(await page.locator('[data-answer] [type=submit]').isEnabled(), 'Vẫn bổ sung được khi đổi ý');
    await x.go(page, '#/');
    await page.locator('[data-listings] article').first().waitFor();
    x.same(await page.locator('[data-bot-asks]').count(), 0, 'Hết câu hỏi thì hết nhắc');
    const boss = await x.open('#/duyet-tin', { user: WHO.sep });
    await boss.locator('[data-group=ready] [data-skipped]').waitFor();
    x.same(await boss.locator('[data-publish]').count(), 1, 'Người duyệt đăng được ngay');
  }],
  ['danh sách chờ duyệt: chạm ảnh, tiêu đề hay nút đều mở xem trước, có cả ô vừa điền; đăng xong có đường mở bài', async (x) => {
    const good = { ...draft('ready'), title: 'Bán bàn còn tốt', description: 'Còn dùng tốt, lấy tại Taipa.', attributes: [{ key: 'condition', value: 'Đã qua sử dụng' }] };
    x.s.quick.push({ ...row('một', good), user_id: WHO.sep }, { ...row('hai', { ...good, title: 'Bán tủ gỗ', description: 'Tủ ba ngăn ở Cotai.', attributes: [] }), user_id: WHO.sep, phone: '66999888' });
    const page = await x.open('#/duyet-tin', { user: WHO.sep });
    const card = page.locator('article[data-quick]', { hasText: 'Bán tủ gỗ' }); // bảng xem trước đã đóng còn giữ thẻ mẫu cùng tên
    await card.locator('[data-fill] [name=condition]').selectOption('Đã qua sử dụng');
    for (const part of ['[data-look]', '.quick-lead', 'h3']) {
      await card.locator(part).click();
      const seen = await page.locator('#sheet [data-preview]').innerText();
      x.ok(seen.includes('Bán tủ gỗ') && seen.includes('Tủ ba ngăn') && seen.includes('Đã qua sử dụng'), `Xem trước từ ${part}: ${seen}`);
      await page.click('#sheet [data-action=close-sheet]');
    }
    page.once('dialog', (d) => d.accept());
    await page.locator('article[data-quick]', { hasText: 'Bán bàn còn tốt' }).locator('[data-publish]').click();
    await page.click('[data-posted] a');
    await page.waitForFunction(() => location.hash.startsWith('#/tin/') && document.querySelector('#main h1')?.textContent.includes('Bán bàn còn tốt'));
  }],
  ['Cộng đồng: tin đăng hộ thì chạm tên, ảnh đại diện hay ngày giờ đều mở tin', async (x) => {
    const id = crypto.randomUUID();
    x.s.addListing({ id, owner_id: WHO.sep, category_id: 'thanh-ly', price: 50, area: 'taipa', title: 'Quạt cây đăng hộ', description: 'Còn chạy tốt.', category_data: { proxy: true, seller: 'Chị Hoa' } });
    for (const part of ['.person-avatar', 'time']) {
      const page = await x.open('#/kham-pha?tab=moi-nhat', { user: WHO.lan });
      const at = page.locator('article', { hasText: 'Quạt cây đăng hộ' }).locator('.sale-seller');
      await at.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      const box = await at.locator(part).boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForFunction((to) => location.hash === to, `#/tin/${id}`);
    }
  }],
  ['bài đã đăng rồi mà gửi lại thì báo trùng và không cho đăng một chạm', async (x) => {
    const good = { ...draft('ready'), title: 'Bán bàn còn tốt', description: 'Còn dùng rất tốt, lấy tại Taipa, gọi trước khi qua.', attributes: [{ key: 'condition', value: 'Đã qua sử dụng' }], crops: [] };
    x.s.quick.push(row('một', good));
    const page = await x.open('#/duyet-tin', { user: WHO.sep });
    page.once('dialog', (d) => d.accept());
    await page.click('[data-publish]');
    await page.waitForFunction(() => location.hash.startsWith('#/tin/'));
    x.s.quick.push(row('hai', good));
    await x.go(page, '#/duyet-tin');
    await page.locator('[data-twin]').waitFor();
    x.same(await page.locator('[data-publish]').count(), 0, 'Vẫn cho đăng trùng');
  }],
  ['đăng nhiều tin một lượt: tin có lời nhắc thì không chọn sẵn, chỉ đăng đúng tin đã chọn', async (x) => {
    const good = { ...draft('ready'), title: 'Bán bàn còn tốt', description: 'Còn dùng tốt, lấy tại Taipa.', attributes: [{ key: 'condition', value: 'Đã qua sử dụng' }], crops: [] };
    x.s.quick.push(row('một', good), row('hai', { ...good, title: 'Bán ghế còn tốt', description: 'Ghế gỗ chắc chắn, qua Cotai lấy giúp mình.', warnings: ['Ảnh không giống ghế'] }), row('ba', { ...good, title: 'Bán tủ còn tốt', description: 'Tủ ba ngăn, gần chợ Đỏ, tự chở giúp.', warnings: ['Giá có vẻ quá thấp'] }));
    x.s.quick.forEach((q, i) => { q.phone = `6699988${i}`; });
    const page = await x.open('#/duyet-tin', { user: WHO.sep, width: 320, height: 640 });
    const before = x.s.db.listings.length;
    await page.click('[data-publish-all]');
    const pick = page.locator('.quick-pick');
    x.same(await pick.locator('label', { has: page.locator('input:checked') }).allInnerTexts().then((all) => all.map((a) => a.split('\n')[0])), ['Bán bàn còn tốt'], 'Chọn sẵn');
    x.ok((await pick.innerText()).includes('Ảnh không giống ghế'), 'Phải thấy lời nhắc ngay trong bảng chọn');
    x.same(await page.evaluate(() => document.querySelector('#sheet').scrollWidth - document.querySelector('#sheet').clientWidth), 0, 'Tràn ngang ở 320 px');
    await pick.locator('input').first().uncheck();
    x.ok(await pick.locator('[type=submit]').isDisabled(), 'Chưa chọn tin nào thì không bấm đăng được');
    await pick.locator('label', { hasText: 'Bán ghế còn tốt' }).click();
    await pick.locator('[type=submit]').click();
    await page.waitForFunction(() => document.querySelectorAll('[data-publish]').length === 2);
    x.same([x.s.db.listings.length - before, x.s.quick.map((q) => q.draft.title)], [1, ['Bán bàn còn tốt', 'Bán tủ còn tốt']], 'Chỉ đăng tin đã chọn');
  }],
  ['nhiều tin, mạng chậm: chữ hiện trước, ảnh về sau không đẩy nút đi, chữ đang điền còn nguyên; hỏng một ảnh thì tải lại được', async (x) => {
    const shot = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="900"><rect width="400" height="900" fill="#8ab"/></svg>');
    const good = { ...draft('ready'), title: 'Bán bàn còn tốt', description: 'Còn dùng tốt, lấy tại Taipa.', attributes: [{ key: 'condition', value: 'Đã qua sử dụng' }], crops: [] };
    x.s.quick.push({ ...row('', good), shots: [shot] }, { ...row('', { ...good, title: 'Bán ghế còn tốt', description: 'Ghế gỗ chắc chắn, qua Cotai lấy giúp mình.' }), shots: [shot], phone: '' }, { ...row('', { ...good, title: 'Bán tủ còn tốt', description: 'Tủ ba ngăn, gần chợ Đỏ, tự chở giúp.' }), shots: [shot], phone: '66999888' });
    x.allow(/admin_quick_posts\?select=images|kết nối/i); // cố tình làm hỏng một lần tải ảnh
    const page = await x.open('#/tai-khoan', { user: WHO.sep });
    const waiting = new Map();
    let whole = 0;
    let broken = true;
    await page.route('**/rest/v1/rpc/admin_quick_posts*', async (route) => {
      const u = new URL(route.request().url());
      const id = u.searchParams.get('id')?.slice(3);
      if (!id) { if (/shots|images/.test(u.search) || !u.searchParams.get('select')) whole += 1; await route.fallback(); return; }
      await new Promise((go) => waiting.set(id, go));
      if (id === x.s.quick[0].id && broken) { await route.abort(); return; }
      await route.fallback();
    });
    await x.go(page, '#/duyet-tin');
    const [one, two] = x.s.quick.map((q) => page.locator(`[data-quick="${q.id}"]`));
    await one.locator('[data-preview] h3').waitFor();
    x.same([whole, await one.locator('[data-publish]').isDisabled(), await page.locator('[data-publish-all]').isDisabled()], [0, true, true], 'Danh sách không tải ảnh; chưa có ảnh thì chưa đăng được');
    await two.locator('[name=phone]').fill('6311 1222');
    const drop = () => two.locator('[data-drop]').evaluate((el) => Math.round(el.getBoundingClientRect().top + scrollY));
    const before = await drop();
    for (const go of waiting.values()) go();
    await two.locator('.quick-shots img').waitFor();
    x.same(await two.locator('[name=phone]').inputValue(), '6311 1222', 'Ảnh về làm mất chữ đang điền');
    x.ok(await two.locator('[name=phone]').evaluate((el) => el === document.activeElement), 'Ảnh về làm mất con trỏ đang gõ');
    await one.locator('[data-again]').waitFor();
    x.ok(await one.locator('[data-publish]').isDisabled(), 'Ảnh hỏng thì chưa đăng được');
    x.ok((await page.locator('[data-publish-all]').innerText()).includes('(1)'), 'Chỉ mời đăng tin đã đủ ảnh');
    broken = false;
    await one.locator('[data-again]').click();
    await page.waitForTimeout(150);
    waiting.get(x.s.quick[0].id)();
    await one.locator('.quick-shots img').waitFor();
    x.ok(Math.abs(await drop() - before) <= 12, `Nút bị đẩy đi ${await drop() - before} px khi ảnh về`);
    const asked = waiting.size; waiting.clear();
    await x.go(page, '#/tai-khoan');
    await x.go(page, '#/duyet-tin');
    await one.locator('.quick-shots img').waitFor();
    x.same([asked, waiting.size], [3, 0], 'Quay lại trang thì không tải lại ảnh');
    await x.go(page, `#/dang-tin?nhanh=${x.s.quick[0].id}`);
    await page.locator('[name=title]').waitFor();
    x.same([await page.locator('[name=title]').inputValue(), whole], ['Bán bàn còn tốt', 0], 'Mở form sửa một tin thì không tải ảnh của mọi tin');
  }],
];
