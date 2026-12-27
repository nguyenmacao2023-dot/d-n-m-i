// Nút "Viết hộ mình" trên form đăng tin: mở bảng hỏi, AI viết, xem trước rồi mới dùng.
import { WHO } from '../may-chu-gia.mjs';

export default [
  ['chưa bật AI: điền giúp vài ô, giữ nguyên chữ người viết', async (x) => {
    x.allow(/503/);
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.sep });
    await page.locator('form [name=description]').fill('thanh lý bàn học cũ 100 mop ở taipa, gọi 66123456');
    await page.click('[data-help-write]'); await page.click('[data-write]');
    await page.locator('[data-help-note]').waitFor();
    x.same(await page.locator('form [name=category]').inputValue(), 'thanh-ly', 'Sai danh mục');
    x.same(await page.locator('form [name=phone]').inputValue(), '66123456', 'Không lấy số người viết gõ');
    x.same(await page.locator('form [name=title]').inputValue(), 'Thanh lý bàn học cũ 100 mop ở taipa', 'Tiêu đề còn dư chữ');
    x.ok((await page.locator('form [name=description]').inputValue()).startsWith('thanh lý bàn'), 'Đổi mất chữ người viết');
    await page.locator('form [name=description]').fill('cần tuyển 1 bạn phụ quán, lương 60 một giờ');
    await page.click('[data-help-write]'); await page.click('[data-write]');
    await page.waitForFunction(() => document.querySelector('form [name=category]').value === 'viec-lam');
    x.same(await page.locator('form [name=title]').inputValue(), 'Cần tuyển 1 bạn phụ quán, lương 60 một giờ', 'Bấm lần hai vẫn giữ ô cũ');
    x.same(await page.locator('form [name=area]').inputValue(), '', 'Khu vực của câu cũ còn lại');
    x.ok((await page.locator('[data-help-note]').innerText()).includes(x.t('help.basic')), 'Không báo là chưa có AI');
  }],
  ['có AI: viết lại tiêu đề, mô tả, chọn ô, và lấy lại được chữ cũ', async (x) => {
    x.s.state.help = { category: 'thanh-ly', title: 'Thanh lý bàn học cũ tại Taipa', description: 'Bàn học đã qua sử dụng.', price: '100', currency: 'MOP', area: 'taipa', attributes: [{ key: 'condition', value: 'Đã qua sử dụng' }], warnings: ['Nên ghi kích thước bàn.'] };
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.sep });
    await page.locator('form [name=description]').fill('ban hoc cu 100 o taipa');
    await page.click('[data-help-write]'); await page.click('[data-write]');
    x.same(await page.locator('.writer-result h3').innerText(), 'Thanh lý bàn học cũ tại Taipa', 'Không cho xem trước');
    x.same(await page.locator('form [name=title]').inputValue(), '', 'Chưa bấm dùng mà đã điền');
    await page.click('[data-use]');
    await page.locator('[data-help-note]').waitFor();
    x.same(await page.locator('form [name=title]').inputValue(), 'Thanh lý bàn học cũ tại Taipa', 'Không viết tiêu đề');
    x.same(await page.locator('form [name=condition]').inputValue(), 'Đã qua sử dụng', 'Không chọn tình trạng');
    x.same(await page.locator('form [name=area]').inputValue(), 'taipa', 'Không chọn khu vực');
    await page.click('[data-help-undo]');
    x.same(await page.locator('form [name=description]').inputValue(), 'ban hoc cu 100 o taipa', 'Không lấy lại được chữ cũ');
  }],
  ['không gõ chữ nào: chọn ô trong bảng là đủ; ô đã chọn vào đúng form, xin viết gọn hơn được', async (x) => {
    x.s.state.help = { category: 'tim-tro', title: 'Cần thuê phòng riêng ở Taipa', description: 'Mình cần thuê một phòng riêng ở Taipa.', price: '', currency: 'MOP', area: '', attributes: [{ key: 'roomType', value: 'Căn hộ' }], warnings: [] };
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.sep });
    await page.click('[data-help-write]');
    await page.click('[data-write]');
    x.same(await page.locator('[data-writer] [role=alert]').innerText(), x.t('help.empty'), 'Chưa có gì mà vẫn gọi AI');
    await page.click('[data-kind=tim-tro]');
    x.ok(await page.locator('[data-put=deposit]').count(), 'Cho thuê thì phải hỏi cọc');
    await page.click('[data-write]');
    x.same(await page.locator('[data-writer] [role=alert]').innerText(), x.t('help.empty'), 'Mới có ô chọn sẵn mà đã gọi AI');
    await page.click('[data-set=roomKind][data-value="Cần thuê"]');
    x.same(await page.locator('[data-put=deposit]').count(), 0, 'Cần thuê mà vẫn hỏi cọc');
    await page.click('[data-set=roomType][data-value="Phòng riêng"]');
    await page.fill('[data-put=price]', '2000');
    await page.click('[data-set=area][data-value=taipa]');
    x.ok(await page.evaluate(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth <= d.clientWidth; }), 'Bảng tràn ngang');
    await page.click('[data-write]');
    await page.locator('.writer-result').waitFor();
    const { facts, category } = x.s.state.helpAsked;
    x.same([category, facts.map((f) => f.value)], ['tim-tro', ['Cần thuê', 'Phòng riêng', '2000 MOP/tháng', 'Taipa']], 'Gửi thiếu câu trả lời');
    x.ok((await page.locator('[data-writer]').innerText()).includes('Muốn vào ở từ ngày'), 'Không nhắc điều còn thiếu');
    await page.click('[data-style=short]');
    await x.until(() => x.s.state.helpAsked.style === 'short', 'Không xin viết gọn hơn');
    x.same(x.s.state.helpAsked.previous.title, 'Cần thuê phòng riêng ở Taipa', 'Không gửi bản trước');
    await page.locator('[data-use]:not([disabled])').click();
    const got = await page.evaluate(() => { const e = document.querySelector('form[data-post]').elements; return ['category', 'roomKind', 'roomType', 'price', 'area', 'title'].map((k) => e[k].value); });
    x.same(got, ['tim-tro', 'Cần thuê', 'Phòng riêng', '2000', 'taipa', 'Cần thuê phòng riêng ở Taipa'], 'Điền sai form');
  }],
  ['AI hỏng thì nói rõ, câu trả lời còn nguyên', async (x) => {
    x.allow(/502/);
    x.s.state.help = 502;
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.sep });
    await page.click('[data-help-write]');
    await page.fill('[data-typed]', 'ban ghe go con moi');
    await page.click('[data-write]');
    await page.getByText(x.t('help.failed')).waitFor();
    x.same(await page.inputValue('[data-typed]'), 'ban ghe go con moi', 'Mất chữ đã gõ');
    x.ok(await page.locator('[data-write]').isEnabled(), 'Không bấm lại được');
  }],
];
