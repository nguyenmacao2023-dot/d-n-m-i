// Bản đồ cá nhân (#/ban-do-cua-toi): tự gắn ghim riêng tư trên máy, lọc, tìm kiếm, sửa, xóa, lưu nhanh từ bản đồ chung và kiểm bố cục 360px năm ngôn ngữ.
import { STORE, WHO } from '../may-chu-gia.mjs';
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
  ['Bản đồ cá nhân (đồng bộ tài khoản): gộp ghim cũ từ máy lên tài khoản, thêm ghim mới lưu DB, người khác không thấy', async (x) => {
    const localPin = [{
      id: 'local-old-1',
      title: 'Ghim cũ trên máy',
      kind: 'quan-quen',
      note: 'Lưu từ trước khi đăng nhập',
      lat: 22.1951,
      lng: 113.5422,
      area: 'peninsula',
      remindOn: '',
      sourceRef: '',
      createdAt: '2027-01-01T00:00:00.000Z',
      updatedAt: '2027-01-01T00:00:00.000Z',
    }];
    const lanPage = await x.open('#/ban-do-cua-toi', { user: WHO.lan, width: 390, store: { 'my-pins': localPin } });
    await lanPage.context().grantPermissions(['geolocation']);
    await lanPage.context().setGeolocation({ latitude: 22.19723, longitude: 113.54321, accuracy: 10 });
    await lanPage.locator('#main [data-merge-box]').waitFor();
    await lanPage.locator('#main [data-merge-pins]').click();
    await x.toast(lanPage, x.t('pm.merged', { n: 1 }));
    await lanPage.locator('#main [data-pin-card]').getByText('Ghim cũ trên máy').waitFor();
    x.same(x.s.db.personal_pins.filter((p) => p.user_id === WHO.lan).length, 1, 'Ghim cũ phải được gộp lên DB');
    x.same(await lanPage.evaluate(() => localStorage.getItem('ctm17:my-pins')), '[]', 'Dọn sạch ghim cũ trên máy sau khi gộp');

    // Thêm ghim mới khi đang đăng nhập -> lưu thẳng lên DB của Lan.
    await lanPage.locator('#main .vm-tools [data-add]').click();
    const form = lanPage.locator('#sheet[open] [data-pin-form]');
    await form.waitFor();
    await form.locator('.vm-pinbox .vm-wait').waitFor({ state: 'detached' });
    await form.locator('[data-here]').click();
    await form.locator('[data-at]').getByText(x.t('sug.placed')).waitFor();
    await form.locator('[name=title]').fill('Chỗ gửi xe miễn phí');
    await form.locator('[name=note]').fill('Gần cổng phụ');
    await form.locator('button[type=submit]').click();
    await x.toast(lanPage, x.t('pm.saved'));
    await lanPage.locator('#main [data-pin-card]').getByText('Chỗ gửi xe miễn phí').waitFor();
    x.same(x.s.db.personal_pins.filter((p) => p.user_id === WHO.lan).length, 2, 'Ghim mới phải nằm trên DB');

    // Người khác (Minh) không thấy ghim của Lan.
    const minhPage = await x.open('#/ban-do-cua-toi', { user: WHO.minh, width: 390 });
    await minhPage.getByText(x.t('pm.empty')).waitFor();
    x.same(await minhPage.locator('#main [data-pin-card]').count(), 0, 'Minh không được thấy ghim riêng của Lan');
  }],
  ['Bản đồ cá nhân: khi máy chủ chưa chạy personal_pins.sql thì tự rơi về lưu trên máy, không lỗi', async (x) => {
    x.allow(/my_personal_pins|PGRST202|404/);
    x.s.state.hasPersonalPins = false;
    const page = await x.open('#/ban-do-cua-toi', { user: WHO.lan, width: 390 });
    await page.context().grantPermissions(['geolocation']);
    await page.context().setGeolocation({ latitude: 22.19723, longitude: 113.54321, accuracy: 10 });
    await page.getByText(x.t('pm.onlyHere')).waitFor();
    await page.locator('#main .vm-tools [data-add]').click();
    const form = page.locator('#sheet[open] [data-pin-form]');
    await form.waitFor();
    await form.locator('.vm-pinbox .vm-wait').waitFor({ state: 'detached' });
    await form.locator('[data-here]').click();
    await form.locator('[data-at]').getByText(x.t('sug.placed')).waitFor();
    await form.locator('[name=title]').fill('Ghim lưu tạm khi chưa có SQL');
    await form.locator('button[type=submit]').click();
    await x.toast(page, x.t('pm.saved'));
    await page.locator('#main [data-pin-card]').getByText('Ghim lưu tạm khi chưa có SQL').waitFor();
    x.same(x.s.db.personal_pins.length, 0, 'Chưa có SQL thì không được ghi vào DB');
  }],
  ['Web chính: banDoCaNhan đã bật nên hiện tab Của tôi và mở được đường dẫn', async (x) => {
    const page = await x.open('#/ban-do', { host: LIVE, width: 390 });
    await page.locator('.map-tabs a').first().waitFor();
    x.same(await page.locator('.map-tabs [data-map-tab=mine]').count(), 1, 'Web chính đã hiện tab Của tôi');
    await x.go(page, '#/ban-do-cua-toi');
    await page.locator('#main .is-my-map').waitFor();
    x.same(await page.locator('#main .is-my-map').count(), 1, 'Đường dẫn mở được trên web chính');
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
