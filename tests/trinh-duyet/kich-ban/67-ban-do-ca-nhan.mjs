// Bản đồ cá nhân (#/ban-do-cua-toi): tự gắn ghim riêng tư trên máy, lọc, tìm kiếm, sửa, xóa, lưu nhanh từ bản đồ chung và kiểm bố cục 360px năm ngôn ngữ.
import { STORE } from '../may-chu-gia.mjs';
import { LIVE } from '../khung.mjs';

const slides = (page) => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);

export default [
  ['Bản đồ cá nhân: từ bản đồ sang tab Của tôi, gắn ghim mới, lọc, tìm, sửa, tải lại vẫn còn, rồi xóa; không gửi gì lên máy chủ', async (x) => {
    const page = await x.open('#/ban-do', { width: 390 });
    await page.context().grantPermissions(['geolocation']);
    await page.context().setGeolocation({ latitude: 22.19723, longitude: 113.54321, accuracy: 10 });
    await page.locator('.map-tabs [data-map-tab=mine]').click();
    await page.waitForFunction(() => location.hash.startsWith('#/ban-do-cua-toi'));
    await page.locator('.map-tabs [data-map-tab=mine][aria-current=true]').waitFor();
    await page.getByText(x.t('pm.empty')).waitFor();
    const beforeWrites = x.s.log.filter((r) => r.method !== 'GET').length;

    // Bấm Ghim mới: chưa chọn vị trí thì báo lỗi, không ghi gì.
    await page.locator('#main .vm-tools [data-add]').click();
    const form = page.locator('#sheet[open] [data-pin-form]');
    await form.waitFor();
    await form.locator('[name=title]').fill('Chỗ dễ kẹt xe giờ tan ca');
    await form.locator('button[type=submit]').click();
    await form.locator('[data-field=pin] .error').getByText(x.t('pm.err.pin')).waitFor();

    // Đặt vị trí ghim, chọn loại Lưu ý, nhập ghi chú và lưu.
    await form.locator('.vm-pinbox .vm-wait').waitFor({ state: 'detached' });
    await form.locator('[data-here]').click();
    await form.locator('[data-at]').getByText(x.t('sug.placed')).waitFor();
    await form.locator('input[name=kind][value=luu-y]').check({ force: true });
    await form.locator('[name=note]').fill('18h hay tắc, đi ngõ đối diện');
    await form.locator('[name=remindOn]').fill('2027-02-15');
    await form.locator('button[type=submit]').click();
    await x.toast(page, x.t('pm.saved'));

    // Ghim mới hiện trong danh sách và có nhãn Chỉ mình tôi.
    const card = page.locator('#main [data-pin-card]').first();
    await card.waitFor();
    const cardText = await card.innerText();
    x.ok(cardText.includes('Chỗ dễ kẹt xe giờ tan ca') && cardText.includes('18h hay tắc') && cardText.includes(x.t('pm.private')), cardText);

    // Lọc sang loại khác thì trống; bấm Xóa bộ lọc thì hiện lại.
    await page.locator('#main [data-pm-chips] [data-kind=nha-o]').click();
    await page.getByText(x.t('pm.noMatch')).waitFor();
    await page.locator('#main [data-clear]').click();
    await page.locator('#main [data-pin-card]').first().waitFor();

    // Tìm không dấu vẫn khớp ghi chú.
    await page.fill('#main [data-pm-search] input', 'ngo doi dien');
    await page.waitForTimeout(300);
    x.same(await page.locator('#main [data-pin-card]').count(), 1, 'Tìm theo ghi chú');
    await page.click('#main [data-pm-search] [data-x]');
    await page.waitForTimeout(250);

    // Sửa tên điểm, tải lại trang vẫn giữ nguyên.
    await card.locator('[data-edit]').click();
    const editForm = page.locator('#sheet[open] [data-pin-form]');
    await editForm.waitFor();
    await editForm.locator('[name=title]').fill('Ngã tư hay kẹt xe');
    await editForm.locator('button[type=submit]').click();
    await x.toast(page, x.t('pm.updated'));
    await page.reload();
    await page.locator('#main [data-pin-card]').getByText('Ngã tư hay kẹt xe').waitFor();

    // Xóa điểm có bước xác nhận.
    await page.locator('#main [data-pin-card] [data-drop]').first().click();
    await page.locator('#sheet[open] [data-yes]').click();
    await x.toast(page, x.t('pm.dropped'));
    await page.getByText(x.t('pm.empty')).waitFor();
    x.same(x.s.log.filter((r) => r.method !== 'GET').length, beforeWrites, 'Bản đồ cá nhân không gửi dữ liệu lên máy chủ');
  }],
  ['Bản đồ cá nhân: từ trang chi tiết một địa điểm bấm "Lưu vào bản đồ tôi" là hiện ngay ở Bản đồ cá nhân', async (x) => {
    const page = await x.open(`#/ban-do/${STORE}`, { width: 390 });
    const saveBtn = page.locator('#main [data-save-pin]');
    await saveBtn.waitFor();
    await saveBtn.click();
    await x.toast(page, x.t('pm.savedPlace'));
    x.same((await saveBtn.innerText()).trim(), x.t('pm.savedLink'));
    await saveBtn.click();
    await page.waitForFunction(() => location.hash.startsWith('#/ban-do-cua-toi?chon='));
    await page.locator('#main [data-pin-card]').getByText('Phở Đậm Đà').waitFor();
  }],
  ['Web chính: banDoCaNhan còn tắt nên không hiện tab Của tôi và đường dẫn không mở', async (x) => {
    const page = await x.open('#/ban-do', { host: LIVE, width: 390 });
    await page.locator('.map-tabs a').first().waitFor();
    x.same(await page.locator('.map-tabs [data-map-tab=mine]').count(), 0, 'Web chính chưa hiện tab Của tôi');
    await x.go(page, '#/ban-do-cua-toi');
    x.same(await page.locator('#main .is-my-map').count(), 0, 'Đường dẫn chưa mở trên web chính');
  }],
  ['Bản đồ cá nhân: 360px, nền tối, cỡ chữ Rất to, năm ngôn ngữ ở chế độ Xem thử: không tràn ngang, không lọt khóa từ điển', async (x) => {
    for (const lang of ['vi', 'zh-CN', 'en', 'id', 'tl']) {
      const page = await x.open('#/ban-do-cua-toi', { lang, width: 360, store: { demo: true, theme: 'dark', textSize: 'rat-to' } });
      await page.locator('#main [data-pin-card]').first().waitFor();
      x.same(await slides(page), false, `${lang}: tràn ngang`);
      const text = await page.locator('#main').innerText();
      x.ok(!/\b(pm|mt)\.[a-zA-Z]/.test(text), `${lang}: lọt khóa từ điển`);
      await page.context().close();
    }
  }],
];
