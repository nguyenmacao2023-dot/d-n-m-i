// Thực đơn nhiều thứ tiếng (#/thuc-don, #/cua-hang/:id/thuc-don, .../sua). Máy chủ giả đóng vai hàm thuc-don: s.state.menu là câu trả lời.
import { WHO, STORE, PNG } from '../may-chu-gia.mjs';
import { sideways } from '../do-trang.mjs';
import { LIVE } from '../khung.mjs';

const ANH = { name: 'thuc-don.png', mimeType: 'image/png', buffer: PNG };
const XAU = '<img src=x onerror="window.__xss=1">';
const t5 = (vi, zh, en, id, tl) => ({ vi, 'zh-CN': zh, en, id, tl });
const mon = (n, p, t, unsure = false) => ({ k: 'm', n, p, t, heo: false, unsure });
// Câu trả lời của hàm thuc-don (đã chuẩn hóa ở máy chủ): một nhóm, ba món, một món chưa rõ giá, một tên có mã HTML.
const DOC = { doc_duoc: true, currency: 'MOP', khong_ro: ['Giá món gỏi cuốn bị nhòe.'], rows: [
  { k: 'g', n: 'Món chính', p: null, t: t5('Món chính', '主食', 'Mains', 'Menu utama', 'Pangunahing ulam'), heo: false, unsure: false },
  mon('Phở bò tái', 45, t5('Phở bò tái', '生牛肉河粉', 'Rare beef pho', 'Sup mi sapi', 'Pho na baka')),
  mon('Gỏi cuốn tôm', null, t5('Gỏi cuốn tôm', '鲜虾米纸卷', 'Shrimp rolls', 'Lumpia udang', 'Lumpiang hipon'), true),
  mon(`Chè ${XAU}`, 20, t5('Chè', '糖水', `Sweet soup ${XAU}`, 'Sup manis', 'Matamis na sabaw')),
] };
const QUAN_MAU = { id: 'local-quan-thu', ownerId: 'demo-user', verificationStatus: 'none', followerCount: 0, name: 'Quán Cơm Thử', storeType: 'Quán ăn', description: '', logo: null, cover: null, area: 'taipa', address: 'Rua 1', latitude: null, longitude: null, openingHours: Array(7).fill([['09:00', '21:00']]), contacts: { phone: '+853 0000 0009' } };
const SUA = `#/cua-hang/${STORE}/thuc-don/sua`;
const XEM = `#/cua-hang/${STORE}/thuc-don`;
const asked = (x) => x.s.state.menuAsked ?? [];
const saved = (x) => x.s.db.thuc_don.find((r) => r.store_id === STORE);
const names = async (page) => (await page.locator('[data-menu] .td-name').allInnerTexts()).map((v) => v.split('\n')[0]);
async function scan(x, page) {
  await page.locator('[data-file=library]').waitFor({ state: 'attached' });
  await page.setInputFiles('[data-file=library]', ANH);
  await page.click('[data-read]');
  await page.locator('[data-rows]').waitFor();
}
const store = (x, menu) => x.s.rpc('save_thuc_don', { p_store: STORE, p_currency: 'MOP', p_checked: true, p_items: menu ?? [
  { k: 'm', n: 'Phở bò tái', p: 45, t: t5('Phở bò tái', '生牛肉河粉', 'Rare beef pho', 'Sup mi sapi', 'Pho na baka') },
  { k: 'm', n: 'Bún chả', p: 55, heo: true, t: t5('Bún chả', '烤肉米粉', 'Grilled pork noodles', 'Bihun babi panggang', 'Bihon na may inihaw na baboy') },
  { k: 'm', n: 'Trà đá', p: null, t: t5('', '', '', '', '') }] }, WHO.quan);

export default [
  ['Thực đơn: chủ quán chụp, Sen đọc, chưa bấm "Tôi đã kiểm" thì không lưu được, kiểm rồi mới lưu', async (x) => {
    x.s.state.menu = { json: DOC };
    const page = await x.open(SUA, { user: WHO.quan });
    x.ok(await page.locator('[data-read]').count() === 0, 'chưa có ảnh thì chưa có nút đọc');
    await scan(x, page);
    const sent = asked(x);
    x.same([sent.length, sent[0].store, sent[0].photos.length, sent[0].photos[0].startsWith('data:image/jpeg;base64,'), Object.keys(sent[0]).sort().join()], [1, STORE, 1, true, 'photos,store'], 'gửi đúng một lần: ảnh đã nén và mã cửa hàng, không gì khác');
    x.same(await page.locator('[data-row]').count(), 4, 'đủ bốn dòng');
    x.same(await page.locator('[data-row][data-k=g]').count(), 1, 'một dòng tên nhóm');
    x.same(await page.locator('[data-unsure]').count(), 1, 'dòng Sen chưa chắc được đánh dấu');
    const text = await page.locator('#main').innerText();
    for (const part of [DOC.khong_ro[0], x.t('tdon.mayBeWrong'), x.t('tdon.checked')]) x.ok(text.includes(part), `thiếu: ${part}`);
    // Mã HTML trong tên món chỉ còn là chữ
    x.same(await page.evaluate(() => [window.__xss ?? null, document.querySelectorAll('#main img[src="x"]').length]), [null, 0], 'mã HTML trong tên món không chạy');
    x.ok(!(await page.locator('[data-row]').nth(3).locator('[name=n]').inputValue()).includes('<'), 'tên món không còn dấu <');
    // Chưa tick: không lưu
    await page.click('[data-save]');
    x.same(await page.locator('[data-problem]').innerText(), x.t('tdon.needCheck'), 'nhắc phải kiểm trước');
    x.same(saved(x), undefined, 'chưa bấm "Tôi đã kiểm" thì database chưa có gì');
    x.ok(page.url().endsWith(SUA), 'vẫn ở màn sửa');
    // Giá sai: báo đúng dòng
    await page.check('[name=checked]');
    await page.locator('[data-row]').nth(2).locator('[name=p]').fill('30-35');
    await page.click('[data-save]');
    x.same(await page.locator('[data-problem]').innerText(), x.t('tdon.badPrice'), 'giá không phải một con số thì không lưu');
    x.same(saved(x), undefined, 'giá sai thì chưa lưu');
    // Sửa giá, sửa bản dịch, đánh dấu thịt heo, thêm món, đổi thứ tự, xóa dòng
    await page.locator('[data-row]').nth(2).locator('[name=p]').fill('38');
    await page.locator('[data-row]').nth(2).locator('[name="t-en"]').fill('Fresh shrimp rolls');
    await page.locator('[data-row]').nth(1).locator('[name=heo]').check();
    await page.click('[data-add=m]');
    x.same(await page.locator('[data-row]').count(), 5, 'thêm được một món');
    await page.locator('[data-row]').nth(4).locator('[name=n]').fill('Trà đá');
    await page.locator('[data-row]').nth(4).locator('[data-move="-1"]').click();
    x.same(await page.locator('[data-row]').nth(3).locator('[name=n]').inputValue(), 'Trà đá', 'đưa món lên một dòng');
    await page.locator('[data-row]').nth(4).locator('[data-remove]').click();
    x.same(await page.locator('[data-row]').count(), 4, 'xóa được một dòng');
    x.ok(await page.locator('[name=checked]').isChecked(), 'sửa xong dấu đã kiểm vẫn do chủ quán giữ');
    x.same(await page.evaluate(sideways), [], 'màn sửa không tràn ngang');
    await page.click('[data-save]');
    await page.locator('[data-menu]').waitFor();
    x.ok(page.url().endsWith(XEM), 'lưu xong về trang thực đơn');
    const row = saved(x);
    x.same(row.items.map((r) => [r.k, r.n, r.p, r.heo ?? false]), [['g', 'Món chính', null, false], ['m', 'Phở bò tái', 45, true], ['m', 'Gỏi cuốn tôm', 38, false], ['m', 'Trà đá', null, false]], 'database nhận đúng thứ tự, giá, dấu thịt heo');
    x.same([row.items[2].t.en, row.items[3].t.id, row.currency], ['Fresh shrimp rolls', '', 'MOP'], 'bản dịch chủ quán sửa được lưu; món thêm tay chưa có bản dịch');
    x.ok(row.items.every((r) => !('unsure' in r)), 'dấu "chưa chắc" không đi vào database');
    x.same(await names(page), ['Phở bò tái', 'Gỏi cuốn tôm', 'Trà đá'], 'chủ quán thấy thực đơn vừa lưu');
    x.ok(await page.locator(`a[href="#/to-roi/thuc-don/${STORE}"]`).count() === 1 && await page.locator(`a[href="${SUA}"]`).count() === 1, 'chủ quán có nút sửa và in mã QR');
  }],
  ['Thực đơn: khách xem theo tiếng của mình, bấm xem tên gốc, đổi tiếng; có dòng "bản dịch do máy làm"', async (x) => {
    store(x);
    const page = await x.open(XEM, { lang: 'id', locale: 'id-ID' });
    await page.locator('[data-menu=id]').waitFor();
    x.same(await page.locator('[data-menu-lang][aria-pressed=true]').getAttribute('data-menu-lang'), 'id', 'mặc định theo tiếng của ứng dụng');
    const card = () => page.locator('[data-menu]').innerText();
    let text = await card();
    for (const part of ['Phở bò tái', 'Sup mi sapi', 'Bihun babi panggang', '45', '55', 'MOP', x.t('tdon.machine', {}, 'id'), x.t('tdon.pork', {}, 'id')]) x.ok(text.includes(part), `thiếu: ${part}`);
    x.same(await page.locator('[data-menu] .td-name').nth(2).innerText(), 'Trà đá', 'món chưa có bản dịch thì hiện tên gốc');
    x.same(await page.locator('[data-menu] .td-price').count(), 2, 'món không có giá thì không bịa giá');
    await page.click('[data-menu-original]');
    text = await card();
    x.ok(text.includes('Sup mi sapi') && !text.includes('Phở bò tái'), 'tắt tên gốc: chỉ còn tên đã dịch');
    await page.click('[data-menu-original]');
    await page.click('[data-menu-lang=zh-CN]');
    await page.locator('[data-menu=zh-CN]').waitFor();
    text = await card();
    x.ok(text.includes('生牛肉河粉') && text.includes('Phở bò tái') && !text.includes('Sup mi sapi'), 'đổi sang tiếng Trung');
    x.same(await page.locator(`a[href="${SUA}"], a[href^="#/to-roi/thuc-don"]`).count(), 0, 'khách không có nút sửa, nút in QR');
    x.same(await page.evaluate(sideways), [], 'không tràn ngang');
    // Trang cửa hàng cũng hiện thực đơn, dẫn sang trang đầy đủ
    const shop = await x.open(`#/cua-hang/${STORE}`, { user: WHO.lan, lang: 'en' });
    await shop.locator('[data-store-menu]').waitFor();
    x.ok((await shop.locator('[data-store-menu]').innerText()).includes('Rare beef pho'), 'trang cửa hàng hiện món theo tiếng người xem');
    x.same(await shop.locator(`[data-store-menu] a[href="${XEM}"]`).count(), 1, 'có đường sang cả thực đơn');
    x.same(await shop.locator(`a[href="${SUA}"]`).count(), 0, 'người không phải chủ không có nút sửa ở trang cửa hàng');
  }],
  ['Thực đơn: người không phải chủ quán không vào được màn sửa, không gọi được Sen, không lưu được', async (x) => {
    x.s.state.menu = { json: DOC };
    store(x);
    for (const user of [WHO.lan, WHO.sep]) {
      const page = await x.open(SUA, { user });
      await page.getByText(x.t('store.cannotEdit')).waitFor();
      x.same(await page.locator('[data-file], [data-rows], [data-save]').count(), 0, 'không có ô chọn ảnh hay nút lưu');
      const view = await x.open(XEM, { user });
      await view.locator('[data-menu]').waitFor();
      x.same(await view.locator(`a[href="${SUA}"]`).count(), 0, 'trang thực đơn không có nút sửa');
    }
    const guest = await x.open(SUA);
    await guest.getByText(x.t('tdon.guest')).waitFor();
    x.same(await guest.locator('[data-file], [data-save]').count(), 0, 'khách chưa đăng nhập không sửa được');
    x.same(asked(x).length, 0, 'không ai gọi Sen đọc ảnh');
    // Máy chủ cũng chặn, không chỉ giao diện
    for (const [name, call] of [['lưu', () => x.s.rpc('save_thuc_don', { p_store: STORE, p_currency: 'MOP', p_checked: true, p_items: [{ k: 'm', n: 'Món lạ', p: 1, t: t5('', '', '', '', '') }] }, WHO.lan)], ['xóa', () => x.s.rpc('delete_thuc_don', { p_store: STORE }, WHO.lan)],
      ['lưu khi chưa kiểm', () => x.s.rpc('save_thuc_don', { p_store: STORE, p_currency: 'MOP', p_checked: false, p_items: saved(x).items }, WHO.quan)]]) {
      let code = 'ok'; try { call(); } catch (error) { code = error.code; }
      x.ok(code !== 'ok', `máy chủ phải từ chối: ${name}`);
    }
    x.same(saved(x).items.length, 3, 'thực đơn của quán còn nguyên');
  }],
  ['Thực đơn: Sen không đọc được, hết lượt, chưa cài hàm; tự nhập tay; chụp lại; xóa thực đơn', async (x) => {
    x.allow(/429|503/);
    x.s.state.menu = { json: { doc_duoc: false, khong_ro: ['Ảnh quá mờ.'] } };
    const page = await x.open(SUA, { user: WHO.quan });
    await page.locator('[data-file=library]').waitFor({ state: 'attached' });
    await page.setInputFiles('[data-file=library]', ANH);
    await page.click('[data-read]');
    await page.getByText(x.t('tdon.unread')).first().waitFor();
    x.same(await page.locator('[data-rows]').count(), 0, 'không đọc được thì không bịa món');
    for (const [reply, key] of [[{ status: 429, json: { error_code: 'too_many' } }, 'tdon.limit'], [undefined, 'tdon.notReady'], [{ json: { doc_duoc: true, rows: 'hỏng' } }, 'tdon.failed']]) {
      x.s.state.menu = reply;
      await page.click('[data-read]');
      await page.getByText(x.t(key)).first().waitFor();
      x.same(await page.locator('[data-rows]').count(), 0, `${key}: không sang màn sửa`);
    }
    // Tự nhập tay, không cần ảnh
    await page.click('[data-by-hand]');
    await page.locator('[data-rows]').waitFor();
    await page.locator('[data-row] [name=n]').first().fill('Cơm tấm');
    await page.locator('[data-row] [name=p]').first().fill('40');
    await page.check('[name=checked]');
    await page.click('[data-save]');
    await page.locator('[data-menu]').waitFor();
    x.same(saved(x).items.map((r) => [r.n, r.p]), [['Cơm tấm', 40]], 'thực đơn nhập tay được lưu');
    // Mở sửa lại: có sẵn thực đơn đã lưu, phải kiểm lại mới lưu được; xóa thì phải hỏi
    await page.goto(page.url().replace(/#.*/, SUA));
    await page.locator('[data-rows]').waitFor();
    x.same(await page.locator('[data-row] [name=n]').first().inputValue(), 'Cơm tấm', 'mở lại thấy món đã lưu');
    x.ok(!(await page.locator('[name=checked]').isChecked()), 'mỗi lần sửa phải kiểm lại');
    await page.click('[data-delete]');
    await page.locator('.sheet [data-yes]').click();
    await page.locator('[data-file=library]').waitFor({ state: 'attached' });
    x.same(saved(x), undefined, 'xóa xong thì database không còn thực đơn');
  }],
  ['Thực đơn: chế độ xem thử chạy đủ luồng bằng dữ liệu mẫu, không gọi máy chủ; in mã QR', async (x) => {
    const page = await x.open('#/danh-muc', { store: { demo: true, session: 'demo-user', 'stores:demo-user': [QUAN_MAU] } });
    await page.click('a.func[href="#/thuc-don"]'); // lối vào ở Tất cả chức năng
    await page.locator('[data-menu-store] a.btn-primary').click();
    await scan(x, page);
    x.ok((await page.locator('#main').innerText()).includes(x.t('tdon.sample')), 'nói rõ đây là danh sách mẫu');
    x.ok(await page.locator('[data-unsure]').count() >= 1, 'mẫu cũng có dòng Sen chưa chắc');
    await page.click('[data-save]');
    x.same(await page.locator('[data-problem]').innerText(), x.t('tdon.needCheck'), 'xem thử cũng phải kiểm mới lưu');
    await page.check('[name=checked]');
    await page.click('[data-save]');
    await page.locator('[data-menu]').waitFor();
    x.ok((await names(page)).includes('Phở bò tái'), 'thực đơn mẫu đã lưu trên máy');
    x.same(asked(x).length, 0, 'xem thử không gửi ảnh đi đâu');
    x.same(x.s.db.thuc_don.length, 0, 'xem thử không ghi database');
    await page.goto(page.url().replace(/#.*/, `#/to-roi/thuc-don/${QUAN_MAU.id}`));
    await page.locator('[data-flyer] img').first().waitFor();
    x.ok((await page.locator('[data-action=copy]').getAttribute('data-text')).endsWith(`#/cua-hang/${QUAN_MAU.id}/thuc-don`), 'mã QR dẫn tới trang thực đơn của quán');
    x.ok((await page.locator('[data-flyer-note]').innerText()).includes(x.t('tdon.flyerHint')), 'có lời dặn in ra đặt lên bàn');
    // Khách xem thực đơn mẫu của quán mẫu
    const guest = await x.open('#/cua-hang/pho-viet-nam/thuc-don', { store: { demo: true }, lang: 'tl', width: 360 });
    await guest.locator('[data-menu=tl]').waitFor();
    x.same(await names(guest), ['Phở bò tái', 'Bún chả Hà Nội', 'Cơm gà', 'Cà phê sữa đá'], 'bốn món như mẫu đã duyệt');
    x.same(await guest.evaluate(sideways), [], '360px không tràn ngang');
  }],
  ['Thực đơn: web chính đã bật cờ nên hiện trang thực đơn, khối ở trang cửa hàng và lối vào', async (x) => {
    store(x);
    const page = await x.open(XEM, { host: LIVE, user: WHO.quan });
    await page.locator('[data-menu]').waitFor();
    x.same(await page.locator('[data-menu]').count(), 1, 'trang thực đơn đã mở trên web chính');
    const shop = await x.open(`#/cua-hang/${STORE}`, { host: LIVE, user: WHO.quan });
    await shop.locator('[data-store-menu]').waitFor();
    x.same(await shop.locator(`[data-store-menu] a[href="${XEM}"]`).count(), 1, 'trang cửa hàng có khối thực đơn');
    await x.until(() => shop.evaluate((k) => Boolean(JSON.parse(localStorage.getItem(k) || 'null')?.role === 'merchant'), `ctm17:profile:${WHO.quan}`), 'Chờ tải vai trò chủ quán');
    await x.go(shop, '#/danh-muc');
    await shop.locator('a.func').first().waitFor();
    x.same(await shop.locator('a[href="#/thuc-don"]').count(), 1, 'Tất cả chức năng có ô Thực đơn');
  }],
];
