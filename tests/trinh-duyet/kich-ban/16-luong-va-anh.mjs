// Lương và tiền thuê tính theo gì; chạm ảnh để xem trọn ảnh.
import { TIN, WHO, PNG, id } from '../may-chu-gia.mjs';
import { main, put, has, seen, wrongFields, saves, row, send, newPost, openEdit, shows, filter, cardText, mainText, queryOf, day } from '../thao-tac.mjs';

const JOB = { jobKind: 'Tuyển người', jobType: 'Bán thời gian' };
const ROOM = { roomType: 'Phòng riêng', deposit: 'không cọc', utilities: 'Đã gồm trong giá', moveIn: day(0) };
const price = async (page) => (await page.locator('.detail-price').innerText()).replace(/\s+/g, ' ').trim();
function photos(x, table, bucket, key, value, n) {
  for (let i = 0; i < n; i += 1) { const path = `${WHO.lan}/anh-${table}-${i}.png`; x.s.db.files.push({ bucket, path, owner: WHO.lan, body: PNG, type: 'image/png' }); x.s.db[table].push({ [key]: value, storage_path: path, sort_order: i }); }
}
const viewer = (page) => page.locator('#sheet[open].is-viewer');
const count = (page) => viewer(page).locator('.gallery-count').innerText();

export default [
  ['đăng việc có lương mà không ghi tính theo gì: chặn đúng ô đó; chọn rồi thì gửi được và hiện cạnh lương', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'viec-lam', { ...JOB, title: 'Phụ quán buổi tối', price: '45' });
    await form.locator('[type=submit]').click();
    await form.locator('[name=payPer][aria-invalid]').waitFor();
    x.same([await wrongFields(form), saves(x).length], [['payPer'], 0], 'Ô báo lỗi và số lần gửi');
    x.ok(has(await form.locator('[data-field=payPer] .error').innerText(), 'giờ, ngày, tuần hay tháng'), 'Lời báo không nói phải chọn gì');
    await put(form, 'payPer', 'giờ');
    x.ok(has(await form.locator('#price-read').innerText(), '45 MOP / giờ'), 'Dòng nhắc lại giá thiếu đơn vị');
    const { id: made, data } = await send(x, page);
    x.same([data.price, data.category_data], [45, { ...JOB, payPer: 'giờ' }], 'Dữ liệu gửi lên');
    x.same(await price(page), '45 MOP / giờ', 'Lương trên trang tin');
    x.ok(!has(await page.locator('.facts').first().innerText(), 'Lương tính theo'), 'Đơn vị lặp lại trong bảng thông tin');
    await x.go(page, '#/danh-muc/viec-lam');
    x.ok(has((await cardText(page, made)).replace(/\s+/g, ' '), '45 MOP / giờ'), 'Thẻ tin thiếu đơn vị');
  }],
  ['việc không ghi lương: không đòi đơn vị, đã chọn rồi xóa lương thì không gửi đơn vị', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'viec-lam', { ...JOB, title: 'Phụ quán cuối tuần', price: '300', payPer: 'ngày' });
    await put(form, 'price', '');
    const { data } = await send(x, page);
    x.same([data.price, data.category_data], [null, JOB], 'Dữ liệu gửi lên');
  }],
  ['tin việc cũ chưa ghi đơn vị: vẫn hiện, sửa không bị đòi, chọn thêm thì lưu', async (x) => {
    const old = x.s.addListing({ owner_id: WHO.lan, category_id: 'viec-lam', title: 'Việc đăng từ trước', price: 9000, category_data: JOB });
    const page = await x.open(`#/tin/${old}`, { user: WHO.lan });
    x.same(await price(page), '9.000 MOP', 'Lương của tin cũ');
    let form = await openEdit(page, old);
    x.same(await form.locator('[name=payPer]').inputValue(), '', 'Tin cũ không được tự đoán đơn vị');
    x.same((await send(x, page)).data.category_data, JOB, 'Lưu lại tin cũ');
    form = await openEdit(page, old);
    await put(form, 'payPer', 'tháng');
    await send(x, page);
    x.same([await price(page), row(x, old).category_data.payPer], ['9.000 MOP / tháng', 'tháng'], 'Sau khi chọn');
  }],
  ['tin trọ chọn sẵn theo tháng, đổi được; đổi danh mục qua lại không mang đơn vị sai sang', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'viec-lam', { ...JOB, price: '50', payPer: 'giờ' });
    await form.locator('[name=category]').selectOption('tim-tro');
    x.same(await form.locator('[name=payPer]').inputValue(), 'tháng', 'Đơn vị khi sang tin trọ');
    await form.locator('[name=category]').selectOption('thanh-ly');
    x.same(await form.locator('[name=payPer]').count(), 0, 'Đồ thanh lý không có đơn vị');
    await form.locator('[name=category]').selectOption('tim-tro');
    for (const [k, v] of Object.entries({ ...ROOM, title: 'Phòng cho khách ở ngắn ngày', price: '350', payPer: 'ngày' })) await put(form, k, v);
    x.ok(await seen(form, 'payPer'), 'Ô đơn vị bị ẩn');
    const { data } = await send(x, page);
    x.same([data.category_data.payPer, await price(page)], ['ngày', '350 MOP / ngày'], 'Tin trọ theo ngày');
  }],
  ['lọc việc theo đơn vị lương; đơn vị ghi bậy qua API không hiện ra trang', async (x) => {
    const add = (title, payPer) => x.s.addListing({ owner_id: WHO.lan, category_id: 'viec-lam', title, price: 60, category_data: { ...JOB, ...(payPer && { payPer }) } });
    const [hour, , odd] = [add('Việc theo giờ', 'giờ'), add('Việc theo tháng', 'tháng'), add('Việc ghi bậy', '<img src=x> kiếp')];
    const page = await x.open('#/danh-muc/viec-lam');
    await filter(page, { payPer: 'giờ' });
    await shows(x, page, [hour], 'Lọc theo giờ');
    x.same((await queryOf(page)).payPer, 'giờ', 'Địa chỉ');
    x.ok(has(await main(page, '.active-chips').innerText(), 'Tính theo giờ'), 'Chip lọc không nói rõ là gì');
    await x.go(page, `#/tin/${odd}`);
    x.same([await price(page), has(await mainText(page), 'kiếp')], ['60 MOP', false], 'Đơn vị ghi bậy');
  }],
  ['ba thứ tiếng: đơn vị được dịch', async (x) => {
    const job = x.s.addListing({ owner_id: WHO.lan, category_id: 'viec-lam', title: 'Việc theo giờ', price: 60, category_data: { ...JOB, payPer: 'giờ' } });
    for (const [lang, text] of [['en', '60 MOP / hour'], ['zh-CN', '60 MOP / 小时']]) x.same(await price(await x.open(`#/tin/${job}`, { lang })), text, lang);
  }],
  ['chạm ảnh của tin: mở trọn ảnh đúng tấm vừa chạm, không cắt; sang ảnh khác, đóng thì vẫn ở trang tin', async (x) => {
    x.s.db.listing_images = x.s.db.listing_images.filter((i) => i.listing_id !== TIN.xe);
    photos(x, 'listing_images', 'listing-images', 'listing_id', TIN.xe, 3);
    const page = await x.open(`#/tin/${TIN.xe}`);
    await main(page, '[data-thumb="1"]').click();
    await page.waitForFunction(() => document.querySelector('#main [data-photo-count]').textContent === '2 / 3');
    await page.locator('#main .gallery-item').nth(1).click();
    await viewer(page).waitFor();
    x.same(await count(page), '2/3', 'Mở đúng ảnh vừa chạm');
    const box = await viewer(page).evaluate((e) => { const r = e.getBoundingClientRect(); const img = e.querySelectorAll('img')[1]; const i = img.getBoundingClientRect(); return [r.left, r.top, r.width, r.height, Math.round(i.left), Math.round(i.width), getComputedStyle(img).objectFit, img.naturalWidth > 0]; });
    x.same(box, [0, 0, 390, 800, 0, 390, 'contain', true], 'Khung xem ảnh');
    await viewer(page).locator('[data-step="1"]').click();
    await x.until(async () => await count(page) === '3/3', 'Nút ảnh sau không chạy');
    await page.keyboard.press('ArrowLeft');
    await x.until(async () => await count(page) === '2/3', 'Phím mũi tên không chạy');
    await page.keyboard.press('Escape');
    await viewer(page).waitFor({ state: 'hidden' });
    x.same(await page.evaluate(() => [location.hash.startsWith('#/tin/'), document.activeElement.classList.contains('gallery-item')]), [true, true], 'Đóng xong vẫn ở trang tin và trả tiêu điểm');
    // Mở lần hai: phím mũi tên chỉ được nhảy một ảnh, tức sự kiện của lần trước không còn đó.
    await page.locator('#main .gallery-item').first().click();
    await viewer(page).waitFor();
    await page.keyboard.press('ArrowRight');
    await x.until(async () => await count(page) === '2/3', 'Mở lần hai thì phím mũi tên nhảy sai');
    await viewer(page).locator('[data-action=close-sheet]').click();
    await viewer(page).waitFor({ state: 'hidden' });
    await main(page, '[data-action=share], .gallery-top button').waitFor();
  }],
  ['đang xem ảnh mà mở bảng khác thì bảng đó như thường; tin không ảnh không có nút xem', async (x) => {
    x.s.db.listing_images = x.s.db.listing_images.filter((i) => i.listing_id !== TIN.xe || i.sort_order === 0);
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.minh });
    await page.locator('#main .gallery-item').first().click();
    await viewer(page).waitFor();
    x.same([await viewer(page).locator('.gallery-count').count(), await viewer(page).locator('[data-step]').count()], [0, 0], 'Một ảnh thì không có nút trước sau');
    await page.keyboard.press('Escape');
    await main(page, '[data-action=report]').click();
    await page.locator('#sheet[open]').waitFor();
    x.same(await page.locator('#sheet').getAttribute('class'), 'sheet', 'Bảng báo cáo còn dính kiểu xem ảnh');
    await page.keyboard.press('Escape');
    const none = x.s.addListing({ owner_id: WHO.lan, category_id: 'thanh-ly', title: 'Đồ chưa chụp ảnh', price: 5, category_data: { condition: 'Mới' } });
    await x.go(page, `#/tin/${none}`);
    x.same(await page.locator('#main [data-action=view-photo]').count(), 0, 'Tin không ảnh vẫn có nút xem');
  }],
  ['ảnh trong bài cộng đồng: ở bảng tin thì mở bài, ở trang bài thì mở trọn ảnh', async (x) => {
    const post = x.s.addPost({ id: id(731), author_id: WHO.lan, content: 'Ảnh đi chơi Coloane' });
    photos(x, 'post_media', 'post-images', 'post_id', post, 3);
    const page = await x.open('#/kham-pha');
    await main(page, `a.post-media[href="#/bai/${post}"]`).click();
    await page.locator('#main div.post-media').waitFor();
    const boxes = await page.locator('#main .post-media > *').evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height].map(Math.round); }));
    x.ok(boxes.length === 3 && boxes[0][0] > boxes[1][0] * 1.8 && boxes[0][1] > boxes[1][1] * 1.8 && Math.abs(boxes[1][0] - boxes[1][1]) <= 1, `Bố cục ba ảnh bị đổi: ${JSON.stringify(boxes)}`);
    await page.locator('#main .post-media button').nth(2).click();
    await viewer(page).waitFor();
    x.same(await count(page), '3/3', 'Mở đúng ảnh thứ ba');
  }],
];
