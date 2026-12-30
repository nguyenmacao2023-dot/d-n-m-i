// Đăng nhanh: khách đăng nhập một chạm rồi gửi, quản trị viên duyệt rồi tin mới lên.
import { WHO } from '../may-chu-gia.mjs';

export default [
  ['khách gửi tin, quản trị viên duyệt, tin lên web và rời hàng chờ', async (x) => {
    const guest = await x.open('#/dang-nhanh');
    await x.compose(guest, 'Thanh lý nồi cơm còn mới, lấy tại Taipa', '6612 3456');
    await guest.click('[data-quick] [type=submit]');
    await x.until(() => x.s.quick.length === 1, 'Máy chủ chưa nhận tin');
    x.ok(x.s.quick[0].user_id, 'Khách chưa được đăng nhập nhanh trước khi gửi');
    const page = await x.open('#/duyet-tin', { user: WHO.sep });
    await page.click(`a[href="#/dang-tin?nhanh=${x.s.quick[0].id}"]`);
    for (const [name, want] of [['category', 'thanh-ly'], ['title', 'Thanh lý nồi cơm còn mới, lấy tại Taipa'], ['condition', 'Như mới'], ['price', '100'], ['area', 'taipa'], ['phone', '66123456']]) x.same(await page.inputValue(`[data-post] [name=${name}]`), want, `Ô ${name} điền sẵn`);
    x.ok((await page.locator('[data-post] .notice-warn').first().innerText()).includes('Chưa ghi dung tích nồi'), 'Không hiện cảnh báo của AI');
    await page.click('[data-post] [type=submit]');
    await x.until(() => x.s.quick.length === 0, 'Tin chờ chưa được gỡ sau khi đăng');
  }],
  ['chỉ gửi ảnh chụp màn hình: form duyệt có ảnh đã cắt, ảnh màn hình không thành ảnh tin', async (x) => {
    const guest = await x.open('#/dang-nhanh');
    // Nền trống, chỗ bot chỉ (10 đến 210) nhiều màu như ảnh thật: vùng chỉ một màu thì web bỏ.
    const png = await guest.evaluate(() => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 400, height: 800 });
      const ctx = canvas.getContext('2d');
      for (let n = 0; n < 100; n++) { ctx.fillStyle = `hsl(${n * 37} 60% 50%)`; ctx.fillRect(10 + (n % 10) * 20, 10 + Math.floor(n / 10) * 20, 20, 20); }
      return canvas.toDataURL('image/png').split(',')[1];
    });
    await guest.setInputFiles('[data-shots] input[type=file]', { name: 'man-hinh.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await guest.locator('[data-shots] [data-previews] img').waitFor();
    // Sen chưa đọc được (máy chủ chưa bật) thì người gửi vẫn gửi thẳng ảnh chụp.
    x.allow(/503/);
    await guest.click('[data-quick] [type=submit]');
    await guest.locator('[data-quick] [name=phone]').fill('6612 3456');
    await guest.click('[data-quick] [type=submit]');
    await x.until(() => x.s.quick.length === 1, 'Máy chủ chưa nhận tin');
    x.same([x.s.quick[0].body, x.s.quick[0].shots.length, x.s.quick[0].images.length], ['', 1, 0], 'Dữ liệu gửi lên');
    const page = await x.open(`#/dang-tin?nhanh=${x.s.quick[0].id}`, { user: WHO.sep });
    await page.locator('[data-post] [data-previews] img').waitFor();
    x.same(await page.locator('[data-post] [data-previews] img').evaluate((i) => [i.naturalWidth, i.naturalHeight]), [200, 200], 'Cỡ ảnh đã cắt');
    // AI nhìn lại ảnh đã cắt: bảo gọt phần dưới thì ảnh ngắn lại.
    x.s.state.photoCheck = { photos: [{ keep: true, trim: { x1: 0, y1: 0, x2: 100, y2: 60 } }], cover: 0 };
    const again = await x.open(`#/dang-tin?nhanh=${x.s.quick[0].id}`, { user: WHO.sep });
    await again.locator('[data-post] [data-previews] img').waitFor();
    x.same(await again.locator('[data-post] [data-previews] img').evaluate((i) => [i.naturalWidth, i.naturalHeight]), [200, 120], 'Không gọt theo lời AI');
  }],
  ['bài không phải tin rao: báo rõ và không chọn sẵn danh mục', async (x) => {
    x.s.quick.push({ id: crypto.randomUUID(), body: 'Hỏi về thẻ xanh sắp hết hạn', phone: '66123456', images: [], shots: [], created_at: new Date().toISOString() });
    const page = await x.open(`#/dang-tin?nhanh=${x.s.quick[0].id}`, { user: WHO.sep });
    x.ok((await page.locator('[data-post] .notice-warn').first().innerText()).includes('Không phải tin rao'), 'Không báo bài không phải tin rao');
    x.same(await page.inputValue('[data-post] [name=category]'), '', 'Danh mục phải để trống');
  }],
  ['tên người bán và link bài gốc: hiện trên tin đã đăng, link lạ bị chặn', async (x) => {
    const guest = await x.open('#/dang-nhanh');
    await x.compose(guest, 'Thanh lý nồi cơm còn mới, lấy tại Taipa', '6612 3456');
    await guest.locator('[data-more] summary').click();
    await guest.fill('[data-quick] [name=seller]', 'Chị Bình');
    await guest.fill('[data-quick] [name=source]', 'https://trang-la.example/x');
    await guest.click('[data-quick] [type=submit]');
    x.same([x.s.quick.length, await guest.locator('[data-compose] [role=alert]').innerText()], [0, x.t('source.bad')], 'Link lạ vẫn được gửi');
    await guest.fill('[data-quick] [name=source]', 'https://www.facebook.com/groups/1/posts/2');
    await guest.click('[data-quick] [type=submit]');
    await x.until(() => x.s.quick.length === 1, 'Máy chủ chưa nhận tin');
    const page = await x.open(`#/dang-tin?nhanh=${x.s.quick[0].id}`, { user: WHO.sep });
    await page.click('[data-post] [type=submit]');
    const link = page.locator('a[href="https://www.facebook.com/groups/1/posts/2"]');
    await link.waitFor();
    x.ok((await page.locator('#main').innerText()).includes('Chị Bình'), 'Trang tin không ghi tên người bán');
  }],
  ['số đỏ: admin thấy số tin chờ ở trang Cá nhân và trang Quản trị', async (x) => {
    for (const n of [1, 2]) x.s.quick.push({ id: crypto.randomUUID(), body: `Tin chờ số ${n}`, phone: '66123456', images: [], shots: [], created_at: new Date().toISOString() });
    const page = await x.open('#/tai-khoan', { user: WHO.sep });
    x.same(await page.locator('.menu-list a[href="#/quan-tri"] .badge').innerText(), '2', 'Sai số ở trang Cá nhân');
    await page.click('.menu-list a[href="#/quan-tri"]');
    x.same(await page.locator('a[href="#/duyet-tin"] .badge').innerText(), '2', 'Sai số ở trang Quản trị');
  }],
  ['chưa có AI: tự tách ảnh từ ảnh màn hình và ghi giờ gửi', async (x) => {
    x.allow(/viet-tin|503|Failed to load/);
    const page = await x.open('#/', { user: WHO.sep });
    const shot = await page.evaluate(() => {
      const c = Object.assign(document.createElement('canvas'), { width: 720, height: 1400 });
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, 720, 1400);
      for (let y = 300; y < 900; y += 8) for (let x2 = 0; x2 < 720; x2 += 8) { g.fillStyle = `hsl(${(x2 * 7 + y * 13) % 360} 60% ${30 + ((x2 + y) % 40)}%)`; g.fillRect(x2, y, 8, 8); }
      return c.toDataURL('image/png');
    });
    x.s.quick.push({ id: crypto.randomUUID(), body: 'Sáng mai có bánh chưng 30 mop', phone: '66123456', images: [], shots: [shot], created_at: new Date().toISOString() });
    await page.route('**/functions/v1/viet-tin', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"code":"not_ready"}' }));
    await page.evaluate((id) => { location.hash = `#/dang-tin?nhanh=${id}`; }, x.s.quick[0].id);
    const note = page.locator('[data-post] .notice-warn').first();
    await note.waitFor();
    x.ok((await note.innerText()).includes('Gửi lúc'), 'Không ghi giờ gửi');
    await x.until(async () => (await page.locator('[data-post] img[src^="data:image/jpeg"], [data-post] img[src^="blob:"]').count()) === 1, 'Không tách được ảnh');
  }],
  ['bản viết sẵn: hiện ở danh sách chờ và điền thẳng vào form', async (x) => {
    x.s.quick.push({ id: crypto.randomUUID(), body: 'nội dung gốc', phone: '66123456', images: [], shots: [], created_at: new Date().toISOString(),
      draft: { verdict: 'ready', posted_at: 'khoảng 20:51 ngày 25/12/2026', category: 'thanh-ly', title: 'Bán vali cỡ lớn', description: 'Vali còn tốt.', price: '200', currency: 'MOP', warnings: ['Xem lại khu vực'] } });
    const page = await x.open('#/duyet-tin', { user: WHO.sep });
    x.ok((await page.locator('#main').innerText()).includes('Sen đã viết sẵn'), 'Danh sách không báo đã viết sẵn');
    x.ok((await page.locator('#main').innerText()).includes('20:51 ngày 25/12/2026'), 'Danh sách không ghi giờ bài gốc');
    await page.click(`a[href="#/dang-tin?nhanh=${x.s.quick[0].id}"]`);
    await page.locator('[data-post] [name=title]').waitFor();
    x.same(await page.inputValue('[data-post] [name=title]'), 'Bán vali cỡ lớn', 'Không điền bản viết sẵn');
    x.same(await page.inputValue('[data-post] [name=price]'), '200', 'Không điền giá');
    await page.click('[data-see]');
    const seen = await page.locator('[data-preview]').innerText();
    x.ok(seen.includes('Bán vali cỡ lớn') && seen.includes('200') && seen.includes('Vali còn tốt.') && seen.includes('Bài gốc đăng: khoảng 20:51'), 'Xem trước thiếu nội dung');
  }],
  ['tin đăng hộ: hiện tên người bán, không dẫn tới hồ sơ hay nhắn tin cho người đăng hộ', async (x) => {
    x.s.quick.push({ id: crypto.randomUUID(), body: 'nội dung gốc', phone: '66123456', images: [], shots: [], seller: '', created_at: new Date().toISOString(),
      draft: { verdict: 'ready', category: 'thanh-ly', title: 'Bán vali cỡ lớn', description: 'Vali còn tốt.', price: '200', currency: 'MOP', attributes: [{ key: 'condition', value: 'Đã qua sử dụng' }] } });
    const page = await x.open(`#/dang-tin?nhanh=${x.s.quick[0].id}`, { user: WHO.sep });
    await page.locator('[data-post] [name=title]').waitFor();
    await page.click('[data-post] [type=submit]');
    await page.locator('.detail-desc').waitFor();
    const card = await page.locator('.tin-seller').innerText();
    x.ok(card.includes('Người đăng ẩn danh') && card.includes('đăng hộ'), 'Thẻ người đăng không ghi tên người bán: ' + card);
    x.same(await page.locator('.tin-seller a').count(), 0, 'Vẫn dẫn tới hồ sơ người đăng hộ');
  }],
  ['đăng nhanh: thoát ra quay lại vẫn còn chữ; gửi xong chỉ chỗ xem tin nhắn và xóa chữ đã giữ', async (x) => {
    const page = await x.open('#/dang-nhanh');
    await x.compose(page, 'Thanh lý nồi cơm còn mới, lấy tại Taipa', '6612 3456');
    await x.go(page, '#/');
    await x.go(page, '#/dang-nhanh');
    x.same([await page.inputValue('[data-quick] [name=body]'), await page.inputValue('[data-quick] [name=phone]')], ['Thanh lý nồi cơm còn mới, lấy tại Taipa', '6612 3456'], 'Mất chữ đang gõ');
    await x.compose(page, 'Thanh lý nồi cơm còn mới, lấy tại Taipa');
    await page.click('[data-quick] [type=submit]');
    await page.locator('[data-next]').waitFor();
    x.same(await page.locator('[data-quick] a[href="#/tai-khoan/tin-nhan"]').count(), 1, 'Không có lối mở Tin nhắn');
    await x.go(page, '#/');
    await x.go(page, '#/dang-nhanh');
    x.same(await page.inputValue('[data-quick] [name=body]'), '', 'Gửi rồi mà còn chữ cũ');
  }],
  ['máy chủ đang viết ngầm tin vừa gửi: trang duyệt báo "đang viết" và mời quay lại, không hiện form trống', async (x) => {
    x.s.quick.push({ id: crypto.randomUUID(), body: 'Thanh lý nồi cơm còn mới', phone: '66123456', images: [], shots: [], created_at: new Date().toISOString() });
    x.s.state.writing = true;
    const page = await x.open(`#/dang-tin?nhanh=${x.s.quick[0].id}`, { user: WHO.sep });
    await page.locator('[data-still-writing]').waitFor();
    x.same([await page.locator('[data-still-writing]').innerText(), await page.locator('[data-post]').count(), await page.locator('a[href="#/duyet-tin"]').count() > 0], [x.t('quick.stillWriting'), 0, true], 'Trang báo đang viết');
    // Viết xong thì mở lại là có bản viết.
    x.s.state.writing = false;
    await x.go(page, '#/duyet-tin');
    await x.go(page, `#/dang-tin?nhanh=${x.s.quick[0].id}`);
    await page.locator('[data-post] [name=title]').waitFor();
    x.same(await page.inputValue('[data-post] [name=title]'), 'Thanh lý nồi cơm điện còn mới', 'Viết xong mà không có bản viết');
  }],
  ['nhờ viết lại mà AI hỏng: giữ bản cũ và nói rõ là chưa viết lại được', async (x) => {
    const old = { verdict: 'ready', ask_message: '', category: 'thanh-ly', title: 'Bản cũ: nồi cơm', description: 'Nồi cơm còn mới.', price: '100', currency: 'MOP', area: 'taipa', attributes: [], warnings: [] };
    x.s.quick.push({ id: crypto.randomUUID(), body: 'Thanh lý nồi cơm còn mới', phone: '66123456', images: [], shots: [], created_at: new Date().toISOString(), draft: old });
    const page = await x.open(`#/dang-tin?nhanh=${x.s.quick[0].id}`, { user: WHO.sep });
    await page.locator('[data-post] [name=title]').waitFor();
    x.same(await page.locator('[data-stale]').count(), 0, 'Chưa nhờ viết lại mà đã báo hỏng');
    x.s.state.aiDown = true;
    x.allow(/502/);
    await page.click('[data-rewrite]');
    await page.locator('[data-stale]').waitFor();
    x.same([await page.locator('[data-stale]').innerText(), await page.inputValue('[data-post] [name=title]')], [x.t('quick.rewriteFailed'), 'Bản cũ: nồi cơm'], 'Viết lại hỏng');
  }],
];
