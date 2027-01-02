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
/** Ảnh chụp màn hình giả: nền trắng, giữa là một tấm ảnh nhiều màu để web cắt ra được. */
const screenshot = async (page) => Buffer.from(await page.evaluate(() => {
  const c = Object.assign(document.createElement('canvas'), { width: 720, height: 1400 });
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 720, 1400);
  for (let y = 300; y < 900; y += 8) for (let x2 = 0; x2 < 720; x2 += 8) { g.fillStyle = `hsl(${(x2 * 7 + y * 13) % 360} 60% ${30 + ((x2 + y) % 40)}%)`; g.fillRect(x2, y, 8, 8); }
  return c.toDataURL('image/png').split(',')[1];
}), 'base64');
const pickShot = async (page) => {
  await page.setInputFiles('[data-compose] [data-shots] input[type=file]', { name: 'man-hinh.png', mimeType: 'image/png', buffer: await screenshot(page) });
  await page.locator('[data-compose] [data-shots] [data-previews] img').waitFor();
};
const send = (page) => page.locator('[data-compose] [type=submit]');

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
  ['ảnh chụp bài: Sen đọc, cắt ảnh, cho xem lại số và giá rồi mới gửi kèm ảnh chụp', async (x) => {
    x.s.state.help = { ...WRITTEN, phone: '+85366123456' };
    const page = await x.open('#/dang-tin', { user: WHO.lan });
    await pickShot(page);
    x.same([await send(page).innerText(), await page.locator('[data-compose] [name=phone]').isVisible()], [x.t('compose.read'), false], 'Nút đọc ảnh, chưa hỏi số');
    await send(page).click();
    await page.locator('[data-review]').waitFor();
    x.same([x.s.quick.length, x.s.state.helpAsked.screens, x.s.state.helpAsked.photos.length], [0, true, 1], 'Gửi ảnh cho Sen đọc, chưa gửi tin');
    x.same([await value(page, 'phone'), await value(page, 'price'), await value(page, 'title')], ['+85366123456', '2800', WRITTEN.title], 'Số, giá, tiêu đề đọc được');
    x.same(await page.locator('[data-review] [data-previews] img').count(), 1, 'Không cắt được ảnh trong bài');
    await send(page).click();
    await x.until(() => x.s.quick.length === 1, 'Máy chủ chưa nhận tin');
    const [sent] = x.s.quick;
    x.same([sent.shots.length, sent.images.length, sent.body.includes(`Tiêu đề: ${WRITTEN.title}`)], [1, 1, true], 'Gửi cả ảnh chụp, ảnh đã cắt và bản đã xem');
    // Quản trị viên mở tin: chỉ thấy đúng ảnh người đăng đã duyệt, không cắt thêm lần nữa.
    sent.draft = { ...WRITTEN, verdict: 'ready', crops: [{ shot: 0, x1: 0, y1: 300, x2: 720, y2: 900 }] };
    const boss = await x.open(`#/dang-tin?nhanh=${sent.id}`, { user: WHO.sep });
    await boss.locator('[data-post] [data-previews] img').first().waitFor();
    x.same(await boss.locator('[data-post] [data-previews] img').count(), 1, 'Ảnh bị cắt thêm lần nữa');
  }],
  ['ảnh chụp không có ảnh để cắt thì nói rõ và mời thêm ảnh', async (x) => {
    x.s.state.help = WRITTEN;
    const page = await x.open('#/dang-tin', { user: WHO.lan });
    const png = await page.evaluate(() => Object.assign(document.createElement('canvas'), { width: 400, height: 800 }).toDataURL('image/png').split(',')[1]);
    await page.setInputFiles('[data-compose] [data-shots] input[type=file]', { name: 'chu.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await page.locator('[data-compose] [data-shots] [data-previews] img').waitFor();
    await send(page).click();
    await page.locator('[data-review]').waitFor();
    x.same([await page.locator('[data-review] [data-previews] img').count(), await page.locator('[data-cut-note]').innerText()], [0, x.t('compose.noCut')], 'Không báo là chưa cắt được ảnh');
  }],
  ['Sen không đọc được ảnh chụp thì vẫn gửi cho quản trị viên như trước', async (x) => {
    x.allow(/503/);
    const page = await x.open('#/dang-tin', { user: WHO.lan });
    await pickShot(page);
    await send(page).click();
    const alert = page.locator('[data-compose] [role=alert]');
    await x.until(async () => (await alert.innerText()).includes(x.t('compose.readFail')), 'Không báo Sen chưa đọc được');
    x.same([await send(page).innerText(), x.s.quick.length], [x.t('compose.sendShots'), 0], 'Đổi sang nút gửi thẳng, chưa tự gửi');
    await page.fill('[data-compose] [name=phone]', '66123456');
    await send(page).click();
    await x.until(() => x.s.quick.length === 1, 'Máy chủ chưa nhận tin');
    x.same([x.s.quick[0].shots.length, x.s.quick[0].body], [1, ''], 'Gửi thẳng ảnh chụp');
  }],
  ['xem trước trên kệ: thẻ trong danh sách, trang tin, mục còn thiếu; sửa tiếp hoặc gửi luôn', async (x) => {
    x.s.state.help = WRITTEN;
    const page = await x.open('#/dang-tin', { user: WHO.lan });
    await write(page);
    await page.fill('[data-compose] [name=phone]', '66123456');
    await page.click('[data-see-shelf]');
    const sheet = page.locator('#sheet');
    await sheet.locator('[data-preview]').waitFor();
    x.same([await sheet.locator('[data-preview-card] h3').innerText(), await sheet.locator('[data-preview] h1').innerText()], [WRITTEN.title, WRITTEN.title], 'Thẻ và trang tin');
    x.ok((await sheet.locator('[data-tips]').innerText()).includes('Tiền đặt cọc'), 'Không nhắc mục còn thiếu của phòng trọ');
    x.same(await sheet.locator('[data-tips] h3').innerText(), x.t('shelf.title'), 'Tiêu đề khung nhắc');
    // Nút dưới bảng luôn bấm được, không bị ô thông tin phía trên đè lên.
    const covered = await sheet.locator('[data-preview-send]').evaluate((b) => { const r = b.getBoundingClientRect(); return !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) || !b.contains(document.elementFromPoint(r.x + 6, r.y + r.height / 2)); });
    x.same(covered, false, 'Nút gửi bị đè');
    const tile = await sheet.evaluate((s) => { const foot = s.querySelector('.preview-foot').getBoundingClientRect(); const under = [...s.querySelectorAll('[data-preview] *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 40 && r.height > 40 && r.top < foot.bottom - 4 && r.bottom > foot.top + 4; }); return under.filter((e) => { const r = e.getBoundingClientRect(); const y = Math.max(r.top, foot.top) + 3; return e.contains(document.elementFromPoint(r.left + r.width / 2, y)); }).length; });
    x.same(tile, 0, 'Ô của tin vẽ đè lên hàng nút');
    await sheet.locator('.preview-foot [data-action=close-sheet]').click();
    await x.until(async () => !(await sheet.isVisible()), 'Sửa tiếp không đóng');
    x.same(x.s.quick.length, 0, 'Sửa tiếp mà đã gửi');
    await page.click('[data-see-shelf]');
    await sheet.locator('[data-preview-send]').click();
    await x.until(() => x.s.quick.length === 1, 'Gửi từ bảng xem trước không gửi');
  }],
  ['lời khuyên viết chi tiết: đóng sẵn, chọn ảnh chụp thì mở; ví dụ đổi theo loại tin', async (x) => {
    const page = await x.open('#/dang-tin', { user: WHO.lan });
    const advice = page.locator('[data-advice]');
    x.same(await advice.evaluate((e) => e.open), false, 'Gõ chữ thì không choán chỗ');
    await pickShot(page);
    await advice.locator('[data-example]').nth(1).waitFor();
    x.same(await advice.evaluate((e) => e.open), true, 'Chọn ảnh chụp thì mở lời khuyên');
    await page.click('[data-kind="viec-lam"]');
    await x.until(async () => (await advice.innerText()).includes(x.t('compose.ex.jobs.rich')), 'Ví dụ không đổi theo loại');
    x.same(await advice.locator('[data-example]').count(), 2, 'Một sơ sài, một chi tiết');
  }],
  ['mình tự viết cũng xem trước được, kể cả mẹo cho đúng loại', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.lan });
    const form = page.locator('#main form[data-post]');
    await form.locator('[name=category]').selectOption('thanh-ly');
    await form.locator('[name=title]').fill('Bàn làm việc còn chắc');
    await form.locator('[data-see]').click();
    const sheet = page.locator('#sheet');
    await sheet.locator('[data-preview-card] h3').waitFor();
    x.same(await sheet.locator('[data-preview-card] h3').innerText(), 'Bàn làm việc còn chắc', 'Thẻ trong danh sách');
    x.ok((await sheet.locator('[data-tips]').innerText()).includes('Tình trạng sản phẩm'), 'Không nhắc tình trạng');
  }],
  ['nút + Đăng mở thẳng màn hình đăng nhanh cùng Sen; tab Mình tự viết mở biểu mẫu đầy đủ', async (x) => {
    const page = await x.open('#/danh-muc/thanh-ly', { user: WHO.lan });
    await page.locator('#nav a.nav-post').click();
    await page.locator('#main [data-compose]').waitFor();
    x.ok(!(await page.locator('.sen-pet').isVisible()), 'Màn đăng tin đã có Sen trong lời chào, mèo nổi còn che ô');
    x.same([await page.locator('dialog[open]').count(), await page.locator('#main [data-compose] .qp-need .chip').count()], [0, 4], 'Không còn bảng hỏi trung gian');
    await page.locator('#main .cvm-post-tabs a[href="#/dang-tin?cach=tu-dien"]').click();
    await page.locator('#main form[data-post]').waitFor();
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
