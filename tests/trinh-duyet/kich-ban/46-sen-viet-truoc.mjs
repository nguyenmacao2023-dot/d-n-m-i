// Một màn đăng tin: gõ vài chữ, Sen viết, người đăng xem và sửa, rồi mới gửi vào hàng chờ duyệt.
import { WHO } from '../may-chu-gia.mjs';
import { sideways, contrast } from '../do-trang.mjs';

const WRITTEN = { category: 'tim-tro', title: 'Cho thuê phòng ở Iao Hon', description: 'Phòng có máy lạnh.\nƯu tiên bạn nữ.', price: '2800', currency: 'MOP', area: 'peninsula', attributes: [{ key: 'roomKind', value: 'Cho thuê' }], warnings: ['Nên nói rõ tiền cọc.'] };
const TYPED = 'phong cho thue iao hon 2800 co may lanh uu tien nu';
const write = async (page, text = TYPED) => {
  await page.fill('[data-compose] [name=body]', text);
  await page.click('[data-compose] [type=submit]');
  await page.locator('[data-review]').waitFor();
};
const value = (page, name) => page.inputValue(`[data-compose] [name=${name}]`);

export default [
  ['khách gõ vài chữ, Sen viết thành tin; sửa được, gửi thì hàng chờ giữ đúng bản đã xem', async (x) => {
    x.s.state.help = WRITTEN;
    const page = await x.open('#/dang-tin');
    x.same([await page.locator('[data-compose] [name=phone]').isVisible(), await page.locator('[data-review]').isVisible()], [false, false], 'Lúc đầu chỉ có chỗ gõ');
    await write(page);
    x.same([x.s.quick.length, await value(page, 'title'), await value(page, 'price'), await value(page, 'category'), await value(page, 'area')], [0, WRITTEN.title, '2800', 'tim-tro', 'peninsula'], 'Bản Sen viết, chưa gửi');
    x.ok((await page.locator('[data-review]').innerText()).includes('Nên nói rõ tiền cọc.'), 'Không nhắc điều còn thiếu');
    const phoneLabel = page.locator('[data-phone-label]');
    x.same(await phoneLabel.innerText(), x.t('compose.phoneMissing'), 'Chưa nhắc còn thiếu số');
    await page.fill('[data-compose] [name=title]', 'Phòng Iao Hon cho nữ thuê');
    await page.fill('[data-compose] [name=phone]', '6612 3456');
    x.same(await phoneLabel.innerText(), x.t('form.phone'), 'Điền rồi vẫn báo thiếu');
    await page.click('[data-compose] [type=submit]');
    await x.until(() => x.s.quick.length === 1, 'Máy chủ chưa nhận tin');
    const [sent] = x.s.quick;
    x.ok(sent.user_id && sent.phone === '66123456', 'Người gửi và số điện thoại');
    for (const line of ['Tiêu đề: Phòng Iao Hon cho nữ thuê', 'Giá: 2800 MOP', 'Nội dung:\nPhòng có máy lạnh.\nƯu tiên bạn nữ.']) x.ok(sent.body.includes(line), `Thiếu "${line}" trong: ${sent.body}`);
    await page.locator('#main [role=status]').getByText(x.t('quick.done')).waitFor();
    // Bot viết lại khác đi thì người duyệt vẫn thấy đúng chữ người đăng đã xem.
    sent.draft = { ...WRITTEN, verdict: 'ready', title: 'Bot tự đổi tiêu đề', description: 'Bot tự viết lại.' };
    const boss = await x.open('#/duyet-tin', { user: WHO.sep });
    x.same(await boss.locator('[data-preview] h3').innerText(), 'Phòng Iao Hon cho nữ thuê', 'Danh sách chờ');
    await x.go(boss, `#/dang-tin?nhanh=${sent.id}`);
    x.same([await boss.inputValue('[data-post] [name=title]'), await boss.inputValue('[data-post] [name=description]')], ['Phòng Iao Hon cho nữ thuê', 'Phòng có máy lạnh.\nƯu tiên bạn nữ.'], 'Form duyệt');
  }],
  ['xin viết gọn hơn được, lấy lại được chữ của mình, quay về sửa chữ đã gõ', async (x) => {
    x.s.state.help = WRITTEN;
    const page = await x.open('#/dang-tin', { user: WHO.lan });
    await write(page);
    x.s.state.help = { ...WRITTEN, title: 'Phòng Iao Hon 2800' };
    await page.fill('[data-compose] [name=price]', '2600');
    await page.click('[data-style=short]');
    await page.waitForFunction(() => document.querySelector('[data-compose] [name=title]').value === 'Phòng Iao Hon 2800');
    x.same(await value(page, 'price'), '2600', 'Viết gọn mà ghi đè giá người đăng đã sửa');
    await page.click('[data-mine-words]');
    x.same([await value(page, 'title'), await value(page, 'description')], ['Phong cho thue iao hon 2800 co may lanh uu tien nu', TYPED], 'Chữ của mình');
    await page.click('[data-edit-typed]');
    x.same([await value(page, 'body'), await page.locator('[data-review]').isVisible()], [TYPED, false], 'Quay về ô gõ');
  }],
  ['Sen chưa viết được thì vẫn đi tiếp bằng chữ của mình, không bị kẹt', async (x) => {
    x.allow(/503/);
    const page = await x.open('#/dang-tin', { user: WHO.lan });
    await write(page, 'thanh lý bàn học cũ 100 mop ở taipa gọi 66123456');
    x.ok((await page.locator('[data-say]').innerText()).includes(x.t('compose.own')), 'Không báo đây là chữ của mình');
    x.same([await value(page, 'category'), await value(page, 'price'), await value(page, 'phone'), await value(page, 'description')], ['thanh-ly', '100', '66123456', 'thanh lý bàn học cũ 100 mop ở taipa gọi 66123456'], 'Điền sẵn từ chữ gõ');
    x.same(await page.locator('[data-style]').count(), 0, 'Còn nút viết lại khi Sen không viết được');
  }],
  ['nhờ việc không phải viết tin: Sen từ chối, ở nguyên ô gõ chứ không qua bước gửi', async (x) => {
    x.allow(/422/);
    x.s.state.help = 422;
    const page = await x.open('#/dang-tin', { user: WHO.lan });
    await page.fill('[data-compose] [name=body]', 'giai giup minh bai toan lop 9 nay voi');
    await page.click('[data-compose] [type=submit]');
    const alert = page.locator('[data-compose] [role=alert]');
    await x.until(async () => (await alert.innerText()) !== '', 'Không báo gì');
    x.same([await alert.innerText(), await page.locator('[data-review]').isVisible(), x.s.quick.length], [x.t('help.notListing'), false, 0], 'Phải ở lại ô gõ');
  }],
  ['chưa gõ gì thì không gọi Sen; tự viết thì mở biểu mẫu', async (x) => {
    const page = await x.open('#/dang-tin', { user: WHO.lan });
    await page.click('[data-compose] [type=submit]');
    x.same(await page.locator('[data-compose] [role=alert]').innerText(), x.t('compose.empty'), 'Lời nhắc');
    x.same(x.s.log.filter((r) => r.path.includes('viet-giup')).length, 0, 'Vẫn gọi Sen');
    await page.locator('[data-compose] [data-self]').click();
    await page.locator('#main form[data-post]').waitFor();
  }],
  ['gửi ảnh chụp bài Facebook: không qua bước xem trước, hỏi số ngay rồi gửi cho Sen', async (x) => {
    const page = await x.open('#/dang-tin', { user: WHO.lan });
    const png = await page.evaluate(() => Object.assign(document.createElement('canvas'), { width: 40, height: 80 }).toDataURL('image/png').split(',')[1]);
    await page.setInputFiles('[data-compose] [data-shots] input[type=file]', { name: 'man-hinh.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await page.locator('[data-compose] [name=phone]').waitFor();
    x.same(await page.locator('[data-compose] [type=submit]').innerText(), x.t('compose.sendShots'), 'Chữ trên nút');
    await page.fill('[data-compose] [name=phone]', '66123456');
    await page.click('[data-compose] [type=submit]');
    await x.until(() => x.s.quick.length === 1, 'Máy chủ chưa nhận tin');
    x.same([x.s.quick[0].shots.length, x.s.log.filter((r) => r.path.includes('viet-giup')).length], [1, 0], 'Gửi thẳng ảnh chụp');
  }],
  ['nút Đăng nổi vào thẳng màn đăng tin', async (x) => {
    const page = await x.open('#/song-o-macao', { user: WHO.lan });
    await page.locator('#nav a.nav-post').click();
    await page.locator('#main [data-compose]').waitFor();
    x.ok(!(await page.locator('.sen-pet').isVisible()), 'Màn đăng tin đã có Sen trong lời chào, mèo nổi còn che ô');
    await page.locator('#main [data-compose]').waitFor();
    x.same([await page.locator('dialog[open]').count(), await page.locator('#main [data-compose] .qp-need .chip').count()], [0, 4], 'Không còn bảng hỏi trung gian');
  }],
  ['không tràn ngang và đủ rõ ở cả hai bước, sáng lẫn tối', async (x) => {
    x.s.state.help = WRITTEN;
    for (const theme of ['light', 'dark']) {
      const page = await x.open('#/dang-tin', { user: WHO.lan, store: { theme } });
      const check = async (step) => {
        for (const width of [320, 390, 1280]) { await page.setViewportSize({ width, height: 800 }); x.same((await page.evaluate(sideways)).join('; '), '', `${theme} ${step} ${width}`); }
        x.same((await page.evaluate(contrast)).low.join('; '), '', `${theme} ${step}`);
      };
      await check('gõ');
      await write(page);
      await check('xem lại');
    }
  }],
];
