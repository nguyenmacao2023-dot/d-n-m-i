// Nội dung công khai tự hiện bằng ngôn ngữ giao diện của người đọc; bên cạnh có nút xem bản gốc.
import { TIN, STORE } from '../may-chu-gia.mjs';

const answer = (body) => ({ json: body.kind === 'store' ? { title: null, text: 'Pho cooked every morning (translated)', from: 'vi' } : body.kind === 'listing' ? { title: 'Room for rent (translated)', text: 'Bright room, water and power included (translated)', from: 'vi' } : { title: null, text: 'Translated post', from: 'vi' } });

export default [
  ['giao diện tiếng Anh mở tin tiếng Việt: tiêu đề và mô tả tự ra bản dịch; bấm xem bản gốc rồi bấm lại; mở lần sau không gọi máy chủ nữa', async (x) => {
    x.s.state.dichCong = answer;
    const page = await x.open(`#/tin/${TIN.nha}`, { lang: 'en' });
    const title = page.locator('#main h1[data-dich]');
    const desc = page.locator('#main .detail-desc');
    await x.until(async () => (await desc.innerText()).includes('(translated)'), 'Mô tả chưa ra bản dịch');
    x.same(await title.innerText(), 'Room for rent (translated)');
    x.same(await desc.getAttribute('lang'), 'en');
    const note = page.locator('#main .dich-ghi');
    x.ok((await note.innerText()).includes(x.t('tr.auto.note', {}, 'en')), await note.innerText());
    const original = await desc.getAttribute('data-goc');
    await note.locator('button').click();
    x.same(await desc.innerText(), original);
    x.ok(!(await title.innerText()).includes('(translated)'), 'Tiêu đề phải về bản gốc cùng lúc');
    x.same(await note.locator('button').innerText(), x.t('tr.auto.translated', {}, 'en'));
    await note.locator('button').click();
    x.ok((await desc.innerText()).includes('(translated)'), 'Bấm lại phải ra bản dịch');
    x.same(x.s.state.dichCongAsked.filter((b) => b.id === TIN.nha), [{ kind: 'listing', id: TIN.nha, to: 'en' }], 'Chỉ gửi loại, mã và ngôn ngữ; một lần cho cả tiêu đề lẫn mô tả');
    const asked = x.s.state.dichCongAsked.length;
    await page.reload();
    await x.ready(page);
    await x.until(async () => (await page.locator('#main .detail-desc').innerText()).includes('(translated)'), 'Tải lại phải hiện bản dịch đã nhớ');
    x.same(x.s.state.dichCongAsked.filter((b) => b.id === TIN.nha).length, 1, 'Đã nhớ trên máy thì không gọi lại');
    x.ok(asked >= 1);
  }],
  ['trang cửa hàng: lời giới thiệu tự ra bản dịch, tên cửa hàng để nguyên', async (x) => {
    x.s.state.dichCong = answer;
    const page = await x.open(`#/cua-hang/${STORE}`, { lang: 'tl' });
    const desc = page.locator('#main .store-desc');
    await x.until(async () => (await desc.innerText()).includes('(translated)'), 'Lời giới thiệu chưa ra bản dịch');
    x.ok((await page.locator('#main').innerText()).includes('Phở Đậm Đà'), 'Tên cửa hàng phải còn nguyên');
    x.same(x.s.state.dichCongAsked.filter((b) => b.kind === 'store'), [{ kind: 'store', id: STORE, to: 'tl' }]);
    await page.locator('#main .store-card .dich-ghi button').click();
    x.same(await desc.innerText(), 'Phở nấu mỗi sáng');
  }],
  ['giao diện tiếng Việt đọc tin tiếng Việt: không gọi dịch, không có nút', async (x) => {
    x.s.state.dichCong = answer;
    const page = await x.open(`#/tin/${TIN.nha}`, { lang: 'vi' });
    await page.locator('#main .detail-desc').waitFor();
    x.same(await page.locator('#main [data-dich]').count(), 0);
    x.same(x.s.state.dichCongAsked ?? [], []);
  }],
  ['máy chủ trả lời hỏng: vẫn hiện bản gốc, không có nút, trang không hỏng', async (x) => {
    x.s.state.dichCong = () => ({ json: { text: 5 } });
    const page = await x.open(`#/tin/${TIN.nha}`, { lang: 'id' });
    const desc = page.locator('#main .detail-desc');
    await desc.waitFor();
    await x.until(() => (x.s.state.dichCongAsked ?? []).length > 0, 'Chưa gọi máy chủ');
    await page.waitForTimeout(300);
    x.same(await page.locator('#main .dich-ghi').count(), 0);
    x.ok((await desc.innerText()).length > 0, 'Mô tả gốc phải còn');
  }],
];
