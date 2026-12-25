// Nút "Viết giúp mình" trên form đăng tin.
import { WHO } from '../may-chu-gia.mjs';

export default [
  ['chưa bật AI: điền giúp vài ô, giữ nguyên chữ người viết', async (x) => {
    x.allow(/503/);
    const page = await x.open('#/dang-tin', { user: WHO.sep });
    await page.locator('form [name=description]').fill('thanh lý bàn học cũ 100 mop ở taipa, gọi 66123456');
    await page.click('[data-help-write]');
    await page.locator('[data-help-note]').waitFor();
    x.same(await page.locator('form [name=category]').inputValue(), 'thanh-ly', 'Sai danh mục');
    x.same(await page.locator('form [name=phone]').inputValue(), '66123456', 'Không lấy số người viết gõ');
    x.same(await page.locator('form [name=title]').inputValue(), 'Thanh lý bàn học cũ 100 mop ở taipa', 'Tiêu đề còn dư chữ');
    x.ok((await page.locator('form [name=description]').inputValue()).startsWith('thanh lý bàn'), 'Đổi mất chữ người viết');
    await page.locator('form [name=description]').fill('cần tuyển 1 bạn phụ quán, lương 60 một giờ');
    await page.click('[data-help-write]');
    await page.waitForFunction(() => document.querySelector('form [name=category]').value === 'viec-lam');
    x.same(await page.locator('form [name=title]').inputValue(), 'Cần tuyển 1 bạn phụ quán, lương 60 một giờ', 'Bấm lần hai vẫn giữ ô cũ');
    x.same(await page.locator('form [name=area]').inputValue(), '', 'Khu vực của câu cũ còn lại');
    x.ok((await page.locator('[data-help-note]').innerText()).includes('AI chưa được bật'), 'Không báo là chưa có AI');
  }],
  ['có AI: viết lại tiêu đề, mô tả, chọn ô, và lấy lại được chữ cũ', async (x) => {
    x.s.state.help = { category: 'thanh-ly', title: 'Thanh lý bàn học cũ tại Taipa', description: 'Bàn học đã qua sử dụng.', price: '100', currency: 'MOP', area: 'taipa', attributes: [{ key: 'condition', value: 'Đã qua sử dụng' }], warnings: ['Nên ghi kích thước bàn.'] };
    const page = await x.open('#/dang-tin', { user: WHO.sep });
    await page.locator('form [name=description]').fill('ban hoc cu 100 o taipa');
    await page.click('[data-help-write]');
    await page.locator('[data-help-note]').waitFor();
    x.same(await page.locator('form [name=title]').inputValue(), 'Thanh lý bàn học cũ tại Taipa', 'Không viết tiêu đề');
    x.same(await page.locator('form [name=condition]').inputValue(), 'Đã qua sử dụng', 'Không chọn tình trạng');
    x.same(await page.locator('form [name=area]').inputValue(), 'taipa', 'Không chọn khu vực');
    await page.click('[data-help-undo]');
    x.same(await page.locator('form [name=description]').inputValue(), 'ban hoc cu 100 o taipa', 'Không lấy lại được chữ cũ');
  }],
];
