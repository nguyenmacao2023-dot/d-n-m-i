// Thứ tự ảnh, nháp khi sửa tin, đúng dấu lên trước, cần thuê phòng, nhắc hạn giấy tờ, so chỗ gửi tiền, câu hỏi soạn sẵn, nền bản đồ lỗi.
import { readFileSync } from 'node:fs';
import { TIN, WHO, POST, PNG } from '../may-chu-gia.mjs';
import { main, put, has, saves, send, newPost, openEdit, seen, day, row, wrongFields } from '../thao-tac.mjs';

const text = async (page, sel) => (await main(page, sel).innerText()).replace(/\s+/g, ' ').trim();
const form = (page) => page.locator('form[data-post]');
const stored = (page, name) => page.evaluate((n) => Object.keys(localStorage).filter((k) => k.includes(n)).map((k) => localStorage.getItem(k)).filter((v) => v && v !== 'null'), name);
const pathOf = (i) => `${WHO.lan}/bia-${i}.png`;
function give(x, n) {
  x.s.db.listing_images = x.s.db.listing_images.filter((i) => i.listing_id !== TIN.xe);
  for (let i = 1; i <= n; i += 1) { x.s.db.files.push({ bucket: 'listing-images', path: pathOf(i), owner: WHO.lan, body: PNG, type: 'image/png' }); x.s.db.listing_images.push({ listing_id: TIN.xe, storage_path: pathOf(i), sort_order: i - 1 }); }
}
const order = (f) => f.locator('[data-previews] img').evaluateAll((l) => l.map((e) => Number(e.src.match(/bia-(\d)/)?.[1])));

export default [
  ['thứ tự ảnh: đưa từng chỗ một, bấm liền tay được, ảnh đầu không có nút; lưu đúng thứ tự', async (x) => {
    give(x, 4);
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.lan, width: 320 });
    const f = await openEdit(page, TIN.xe);
    x.same(await f.locator('[data-earlier]').evaluateAll((l) => l.map((e) => e.dataset.earlier)), ['1', '2', '3'], 'Nút đưa lên trước');
    await f.locator('[data-earlier="3"]').click();
    x.same([await order(f), await page.evaluate(() => document.activeElement.dataset.earlier)], [[1, 2, 4, 3], '2'], 'Sau một lần');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    x.same(await order(f), [4, 1, 2, 3], 'Bấm tiếp tới khi thành ảnh bìa');
    const clash = await f.locator('[data-previews] > div').evaluateAll((l) => l.flatMap((tile) => { const b = [...tile.querySelectorAll('button')].map((e) => e.getBoundingClientRect()); return b.flatMap((p, i) => b.slice(i + 1).filter((q) => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom)); }).length);
    x.same(clash, 0, 'Nút đè lên nhau ở màn hình 320px');
    x.ok(await f.locator('[data-earlier]').first().evaluate((e) => { const r = e.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; }), 'Nút nhỏ hơn 44px');
    await send(x, page);
    x.same(saves(x).at(-1).body.p_images, [4, 1, 2, 3].map(pathOf), 'Thứ tự gửi lên');
  }],

  ['sửa tin dở rồi thoát: mở lại còn chữ, lưu xong thì hết nháp; không đổi gì thì không giữ nháp', async (x) => {
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.lan });
    let f = await openEdit(page, TIN.xe);
    await x.go(page, '#/');
    x.same(await stored(page, 'listing-edit'), [], 'Chưa đổi gì mà đã giữ nháp');
    await x.go(page, `#/tin/${TIN.xe}`);
    f = await openEdit(page, TIN.xe);
    await put(f, 'title', 'Xe đạp điện đã đổi tên');
    await x.go(page, '#/');
    await page.reload();
    await x.go(page, `#/tin/${TIN.xe}`);
    x.ok(!has(await page.locator('#main h1').first().innerText(), 'đã đổi tên'), 'Tin đã đăng bị đổi khi chưa lưu');
    f = await openEdit(page, TIN.xe);
    x.same(await f.locator('[name=title]').inputValue(), 'Xe đạp điện đã đổi tên', 'Chữ đang sửa dở');
    await page.getByText(x.t('draft.editRestored')).waitFor();
    await send(x, page);
    x.same([row(x, TIN.xe).title, await stored(page, 'listing-edit')], ['Xe đạp điện đã đổi tên', []], 'Sau khi lưu');
  }],

  ['sửa tin dở, chỉ đổi ảnh: mở lại còn thứ tự ảnh và ảnh đã bỏ, lưu đúng thứ tự đó; ảnh mới thêm không nằm trong nháp và trang nói rõ phải chọn lại', async (x) => {
    give(x, 4);
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.lan });
    const note = (key) => page.getByText(`${x.t('draft.editRestored')} ${x.t(`draft.editPhotos.${key}`)}`).waitFor();
    const reopen = async () => { await x.go(page, '#/'); await page.reload(); await x.go(page, `#/tin/${TIN.xe}/sua`); await form(page).waitFor(); return form(page); };
    let f = await openEdit(page, TIN.xe);
    await f.locator('[data-earlier="3"]').click(); // 1 2 4 3
    await f.locator('[data-remove="0"]').click(); // 2 4 3
    x.same(await order(f), [2, 4, 3], 'Trước khi rời trang');
    f = await reopen();
    x.same(await order(f), [2, 4, 3], 'Mở lại phần sửa dở');
    await note('kept');
    x.same(await f.locator('[name=title]').inputValue(), row(x, TIN.xe).title, 'Chữ không đổi');
    await f.locator('.pick input').setInputFiles({ name: 'moi.png', mimeType: 'image/png', buffer: PNG });
    await x.until(async () => (await f.locator('[data-previews] img').count()) === 4, 'Chưa thêm được ảnh mới');
    const kept = (await stored(page, 'listing-edit')).join('');
    x.ok(kept.includes('"newPhotos":1') && kept.includes('"photoOrder":[1,3,2]'), `Nháp phải ghi thứ tự ảnh cũ và đếm ảnh mới: ${kept.slice(-200)}`);
    x.ok(!kept.includes('data:') && !kept.includes('bia-'), 'Nháp không được chứa ảnh hay đường dẫn ảnh');
    f = await reopen();
    await note('new');
    x.same(await order(f), [2, 4, 3], 'Ảnh mới thêm không còn, thứ tự ảnh cũ vẫn giữ');
    const n = saves(x).length;
    await f.locator('[type=submit]').click();
    await x.until(async () => saves(x).length > n && !await form(page).count(), 'Chưa lưu được');
    x.same([saves(x).at(-1).body.p_images, await stored(page, 'listing-edit')], [[2, 4, 3].map(pathOf), []], 'Thứ tự gửi lên, và lưu xong thì hết nháp');
  }],

  ['sửa tin dở mà ảnh của tin đã đổi ở máy khác: mở lại chữ đang sửa, ảnh theo tin đã đăng; đổi ảnh rồi trả về như cũ thì không giữ nháp', async (x) => {
    give(x, 3);
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.lan });
    let f = await openEdit(page, TIN.xe);
    await f.locator('[data-earlier="1"]').click(); // 2 1 3
    await x.go(page, '#/');
    x.same((await stored(page, 'listing-edit')).length, 1, 'Chỉ đổi thứ tự ảnh cũng phải giữ nháp');
    await x.go(page, `#/tin/${TIN.xe}/sua`);
    f = form(page);
    await f.waitFor();
    x.same(await order(f), [2, 1, 3], 'Mở lại');
    await f.locator('[data-earlier="1"]').click(); // về 1 2 3
    await put(f, 'title', 'Xe đạp điện gõ dở');
    await x.go(page, '#/');
    give(x, 2); // máy khác bỏ một ảnh
    await x.go(page, `#/tin/${TIN.xe}/sua`);
    f = form(page);
    await page.getByText(`${x.t('draft.editRestored')} ${x.t('draft.editPhotos.posted')}`).waitFor();
    x.same([await f.locator('[name=title]').inputValue(), await order(f)], ['Xe đạp điện gõ dở', [1, 2]], 'Chữ sửa dở và ảnh của tin');
    await page.locator('[data-discard]').click();
    await x.until(async () => await form(page).locator('[name=title]').inputValue().catch(() => '') === row(x, TIN.xe).title, 'Chưa bỏ được phần sửa dở');
    f = form(page);
    await f.locator('[data-earlier="1"]').click();
    await f.locator('[data-earlier="1"]').click();
    await x.go(page, '#/');
    x.same(await stored(page, 'listing-edit'), [], 'Ảnh đã trả về như tin đã đăng mà vẫn giữ nháp');
  }],

  ['sửa tin dở: bỏ phần sửa thì về đúng tin đã đăng; tin đã sửa ở máy khác hoặc tin khác thì không mở nháp cũ', async (x) => {
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.lan });
    const before = row(x, TIN.xe).title;
    let f = await openEdit(page, TIN.xe);
    await put(f, 'title', 'Tên gõ dở');
    await x.go(page, '#/');
    await x.go(page, `#/tin/${TIN.nha}`);
    f = await openEdit(page, TIN.nha);
    x.same(await f.locator('[name=title]').inputValue(), row(x, TIN.nha).title, 'Nháp của tin này lọt sang tin khác');
    await x.go(page, '#/');
    await x.go(page, `#/tin/${TIN.xe}/sua`);
    await page.locator('[data-discard]').click();
    await x.until(async () => await form(page).locator('[name=title]').inputValue().catch(() => '') === before, 'Bỏ phần sửa dở mà chữ không về như tin đã đăng');
    x.same([await page.locator('[data-discard]').count(), await stored(page, 'listing-edit')], [0, []], 'Sau khi bỏ');
    await put(form(page), 'title', 'Tên gõ dở lần hai');
    await x.go(page, '#/');
    row(x, TIN.xe).title = 'Đổi từ máy khác';
    await x.go(page, `#/tin/${TIN.xe}`);
    f = await openEdit(page, TIN.xe);
    x.same(await f.locator('[name=title]').inputValue(), 'Đổi từ máy khác', 'Nháp cũ đè lên bản mới hơn');
  }],

  ['sửa tin trọ dở: ghim đã đăng giữ nguyên; ghim chính xác mới mà chưa đồng ý thì mở lại không còn; gỡ ghim thì mở lại vẫn là đã gỡ', async (x) => {
    const spot = { name: 'Gần chợ Đỏ', lat: 22.2101, lng: 113.5502 }; // tin cũ: có ghim chính xác nhưng chưa từng ghi lời đồng ý
    const id = x.s.addListing({ owner_id: WHO.lan, category_id: 'tim-tro', title: 'Phòng gần chợ', category_data: { roomType: 'Phòng riêng', deposit: 'không cọc', utilities: 'Đã gồm trong giá', moveIn: day(0), place: spot } });
    const page = await x.open(`#/tin/${id}/sua`, { user: WHO.lan });
    const leave = async () => { await x.go(page, '#/'); await x.go(page, `#/tin/${id}/sua`); await page.getByText(x.t('draft.editRestored')).waitFor(); };
    const save = async () => { const n = saves(x).length; await form(page).locator('[type=submit]').click(); await x.until(async () => saves(x).length > n && !await form(page).count(), 'Chưa lưu được'); }; // lưu xong quay về trang trước, không phải trang tin
    await put(form(page), 'title', 'Phòng gần chợ, đã sơn lại');
    await leave();
    await save();
    x.same(row(x, id).category_data.place, spot, 'Ghim đã đăng sau khi mở lại phần sửa dở');
    await x.go(page, `#/tin/${id}/sua`);
    await form(page).locator('[name=place]').fill('https://www.google.com/maps/place/Rua+Moi+9/@22.1555,113.5555,17z');
    await form(page).locator('[name=place]').blur();
    await form(page).locator('[type=submit]').click();
    await page.locator('[data-exact-yes]').waitFor(); // ghim khác ghim đã đăng thì hỏi lại
    await leave();
    const kept = JSON.stringify(await stored(page, 'listing-edit'));
    await save();
    x.ok(!JSON.stringify(saves(x).at(-1).body).includes('22.1555'), `Ghim chính xác chưa đồng ý vẫn được đăng; nháp: ${kept.slice(0, 300)}`);
    row(x, id).category_data.place = spot;
    await x.go(page, '#/');
    await x.go(page, `#/tin/${id}/sua`);
    await form(page).locator('[data-unpin]').click();
    await leave();
    await save();
    x.same(row(x, id).category_data.place?.lat, undefined, 'Gỡ ghim rồi thoát, mở lại lưu thì ghim cũ quay về');
  }],

  ['tìm có dấu: tin và bài đúng dấu lên trước, tin khác dấu vẫn còn, tổng không đổi; tải thêm không lặp', async (x) => {
    const at = (h) => new Date(Date.now() - h * 3600000).toISOString();
    x.s.addListing({ owner_id: WHO.lan, title: 'Bún bò Huế', category_id: 'am-thuc', price: 40, published_at: at(50) });
    for (let i = 0; i < 25; i += 1) x.s.addListing({ owner_id: WHO.lan, title: `Dọn bùn ngày ${i}`, category_id: 'am-thuc', price: 10, published_at: at(i) });
    const page = await x.open(`#/kham-pha?tab=mua-ban&q=${encodeURIComponent('bún')}`);
    const titles = () => page.locator('#main [data-results] article').evaluateAll((l) => l.map((e) => e.querySelector('h2, h3, b')?.textContent.trim()));
    await page.locator('#main [data-results] article').first().waitFor();
    const list = await titles();
    x.ok(has(list[0], 'Bún bò Huế') && list.length > 1 && has(list[1], 'Dọn bùn'), `Thứ tự: ${list.slice(0, 3)}`);
    await page.locator('#main a[data-replace][href*="page=2"]').first().click();
    await x.until(async () => (await titles()).length === 24, 'Tải thêm lần một không ra 24 tin');
    await page.locator('#main a[data-replace][href*="page=3"]').first().click();
    await x.until(async () => (await titles()).length === 26, 'Tải thêm lần hai không đủ 26 tin');
    const all = await titles();
    x.same([all.filter((name) => has(name, 'Bún bò')).length, new Set(all.filter((name) => has(name, 'Dọn'))).size], [1, 25], 'Lặp hoặc thiếu tin');
    await x.go(page, `#/kham-pha?tab=mua-ban&q=${encodeURIComponent('bùn')}`);
    await x.until(async () => has((await titles())[0] ?? '', 'Dọn bùn'), 'Gõ "bùn" mà "bún" đứng trước');
  }],

  ['cần thuê: đổi loại thì đổi nhãn giá và ô hỏi, không ép ghi tiền cọc; tin hiện đúng là người cần thuê', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.lan });
    const f = await newPost(x, page, 'tim-tro', { title: 'Cần thuê phòng ở Taipa' });
    x.same(await f.locator('[name="a.roomKind"], [name=roomKind]').first().inputValue(), 'Cho thuê', 'Loại ban đầu');
    const name = await f.locator('[name$=roomKind]').first().getAttribute('name');
    const key = (k) => name.replace('roomKind', k);
    x.same([await seen(f, key('deposit')), await seen(f, key('wantFrom')), has(await f.locator('[data-field=price]').innerText(), 'Giá thuê')], [true, false, true], 'Cho thuê');
    await put(f, name, 'Cần thuê');
    x.same([await seen(f, key('deposit')), await seen(f, key('wantFrom')), has(await f.locator('[data-field=price]').innerText(), 'Giá muốn thuê')], [false, true, true], 'Cần thuê');
    await put(f, 'price', '3000');
    await put(f, 'area', 'taipa');
    await put(f, key('roomType'), 'Phòng riêng');
    await put(f, key('wantFrom'), day(20));
    await put(f, key('wantPeople'), '2');
    const { id, data } = await send(x, page);
    x.same([data.category_data.roomKind, data.category_data.wantPeople, 'deposit' in data.category_data], ['Cần thuê', 2, false], 'Dữ liệu gửi lên');
    x.ok(has(await page.locator('#main').innerText(), 'Đang cần thuê'), 'Trang tin không ghi đang cần thuê');
    x.same(await page.locator('#main .tool-link').count(), 0, 'Tin cần thuê mà vẫn mời chia tiền phòng');
    const list = await x.open(`#/danh-muc/tim-tro?roomKind=${encodeURIComponent('Cần thuê')}`);
    await list.locator('#main [data-results] article').first().waitFor();
    x.same(await list.locator(`#main [data-results] a[href="#/tin/${TIN.nha}"]`).count(), 0, 'Lọc Cần thuê mà ra tin cho thuê');
    const card = (await list.locator('#main [data-results] article').filter({ has: list.locator(`a[href="#/tin/${id}"]`) }).first().innerText()).replace(/\s+/g, ' ');
    x.ok(['Cần thuê', 'Phòng riêng', '2 người ở', '3.000 MOP'].every((part) => has(card, part)), `Thẻ tin: ${card}`);
    await x.go(list, `#/danh-muc/tim-tro?roomKind=${encodeURIComponent('Cho thuê')}`);
    await list.locator(`#main [data-results] a[href="#/tin/${TIN.nha}"]`).first().waitFor(); // tin cũ không ghi loại vẫn là cho thuê
    x.same(await list.locator(`#main [data-results] a[href="#/tin/${id}"]`).count(), 0, 'Lọc Cho thuê mà ra tin cần thuê');
  }],

  ['nhắc hạn giấy tờ: thêm, sửa, bỏ, đưa vào lịch; trang chủ nhắc khi tới lúc; người khác trên cùng máy không thấy', async (x) => {
    const page = await x.open('#/giay-to', { user: WHO.lan, width: 320 });
    const f = page.locator('[data-paper]');
    await f.locator('[data-save]').click();
    x.same(await f.locator('#err-date').innerText(), x.t('paper.badDate'), 'Bỏ trống ngày');
    x.same(await page.locator('.paper').count(), 0, 'Ngày trống mà vẫn lưu');
    const add = async (kind, date, name = '') => { await put(f, 'kind', kind); await put(f, 'date', date); await put(f, 'name', name); await f.locator('[data-save]').click(); };
    await add('ho-chieu', day(400), 'của vợ');
    await add('the-lao-dong', day(40));
    x.same(await page.locator('.paper').evaluateAll((l) => l.map((e) => e.className.match(/is-\w+/)[0])), ['is-soon', 'is-ok'], 'Gấp nhất lên trước');
    x.ok(has(await text(page, '.paper'), 'còn 40 ngày'), 'Số ngày còn lại');
    const [file] = await Promise.all([page.waitForEvent('download'), page.locator('.paper [data-calendar]').first().click()]);
    const ics = readFileSync(await file.path(), 'utf8');
    x.same([file.suggestedFilename(), (ics.match(/BEGIN:VEVENT/g) ?? []).length, ics.includes(`DTSTART;VALUE=DATE:${day(40).replaceAll('-', '')}`)], ['nhac-han-giay-to.ics', 3, true], 'Tệp lịch');
    await page.locator('.paper [data-edit]').first().click();
    x.same([await f.locator('[name=date]').inputValue(), await f.locator('[name=kind]').inputValue()], [day(40), 'the-lao-dong'], 'Mở để sửa');
    await put(f, 'date', day(10));
    await f.locator('[data-save]').click();
    x.same([await page.locator('.paper').count(), has(await text(page, '.paper'), 'còn 10 ngày')], [2, true], 'Sau khi sửa');
    x.same(await page.locator('.paper a[href*="viec=the-xanh-gia-han"]').count(), 1, 'Lối tới cách gia hạn');
    await x.go(page, '#/');
    await main(page, '.paper-due').waitFor();
    x.ok(has(await text(page, '.paper-due'), 'còn 10 ngày'), 'Trang chủ không nhắc');
    await main(page, '.paper-due').click();
    await page.locator('.paper [data-drop]').first().click();
    await page.locator('[data-drop-yes]').click();
    await x.until(async () => await page.locator('.paper').count() === 1, 'Bỏ mà vẫn còn');
    await x.go(page, '#/');
    x.same(await page.locator('.paper-due').count(), 0, 'Còn hơn một năm mà trang chủ đã nhắc');
    x.same(x.s.calls(/papers|giay-to/).length, 0, 'Danh sách giấy tờ bị gửi lên máy chủ');
    const store = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.includes('papers')).map(([k, v]) => [k, v])));
    x.ok(Object.keys(store).length === 1 && Object.keys(store)[0].includes(WHO.lan), 'Khóa lưu không gắn với tài khoản');
  }],

  ['so chỗ gửi tiền: nơi về nhiều nhất lên trước, sửa là tính lại, số lạ thì báo, mở lại còn nguyên', async (x) => {
    const page = await x.open('#/so-gui-tien', { width: 320 });
    const f = page.locator('[data-remit]');
    const place = (i) => f.locator('[data-place]').nth(i);
    await put(f, 'amount', '1000');
    const usual = Number((await text(page, '[data-result]')).match(/khoảng ([\d.]+)/)[1].replaceAll('.', '')) / 1000;
    const near = (k) => String(Math.round(usual * k));
    await place(0).locator('[name=name]').fill('Tiệm A');
    await place(0).locator('[name=rate]').fill(near(0.99));
    await place(0).locator('[name=fee]').fill('50');
    await place(1).locator('[name=rate]').fill(near(0.98));
    x.ok(has(await text(page, '[data-best]'), 'Nơi 2'), 'Phí 50 mà vẫn xếp trước');
    x.ok(has(await text(page, '.remit-out li:nth-child(2)'), 'Ít hơn'), 'Không nói ít hơn bao nhiêu');
    await place(0).locator('[name=fee]').fill('0');
    x.ok(has(await text(page, '[data-best]'), 'Tiệm A'), 'Bỏ phí mà không tính lại');
    await place(1).locator('[name=rate]').fill('32');
    x.ok(has(await place(1).innerText(), 'Lệch nhiều'), 'Gõ thiếu số mà không báo');
    await place(0).locator('[name=fee]').fill('1000');
    x.ok(has(await place(0).innerText(), x.t('remit.feeBig')), 'Phí bằng số tiền mà không báo');
    await f.locator('[data-add-place]').click();
    x.same([await f.locator('[data-place]').count(), await page.evaluate(() => document.activeElement.name)], [3, 'name'], 'Thêm nơi');
    await f.locator('[data-remove-place="1"]').click();
    x.same(await f.locator('[data-place]').count(), 2, 'Bỏ nơi');
    await page.waitForTimeout(400);
    await x.go(page, '#/');
    await x.go(page, '#/so-gui-tien');
    x.same([await f.locator('[name=amount]').inputValue(), await place(0).locator('[name=name]').inputValue()], ['1.000', 'Tiệm A'], 'Mở lại');
    await put(f, 'currency', 'CNY');
    x.same(await place(0).locator('[name=rate]').inputValue(), '', 'Đổi loại tiền mà tỷ giá cũ còn nguyên');
  }],

  ['câu hỏi soạn sẵn: bấm chỉ điền vào ô, gửi xong thì ẩn; người bán không thấy', async (x) => {
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.minh, width: 320 });
    await main(page, `[data-action=chat][data-listing="${TIN.xe}"]`).click();
    const asks = page.locator('[data-asks]');
    await asks.locator('button').first().waitFor();
    const input = page.locator('[data-chat-form] [name=body]');
    const [first, second] = await asks.locator('button').allInnerTexts();
    await asks.locator('button').first().click();
    await asks.locator('button').first().click(); // bấm hai lần không lặp chữ
    await asks.locator('button').nth(1).click();
    x.same([await input.inputValue(), x.s.db.messages.length], [`${first} ${second}`, 0], 'Chỉ điền, không tự gửi');
    await page.locator('[data-chat-form] [data-write] button.send').click();
    await asks.waitFor({ state: 'hidden' });
    await x.until(() => x.s.db.messages.length === 1, 'Chưa gửi được');
    const lan = await x.open(`#/tro-chuyen/${x.s.db.conversations[0].id}`, { user: WHO.lan });
    await lan.locator('[data-chat] li').first().waitFor();
    x.same(await lan.locator('[data-asks]:visible').count(), 0, 'Người bán thấy câu hỏi của người mua');
  }],

  ['nền bản đồ không tải được: form đề xuất địa điểm nói rõ và vẫn đặt được ghim', async (x) => {
    x.allow(/openfreemap|openstreetmap|ERR_|Failed to load|AJAXError|Failed to fetch/);
    const page = await x.open('#/', { user: WHO.lan });
    await page.context().route(/tiles\.openfreemap\.org|tile\.openstreetmap\.org/, (route) => route.abort('failed'));
    await x.go(page, '#/de-xuat-dia-diem');
    await page.locator('[data-tiles]').waitFor({ timeout: 15000 });
    x.same(await page.locator('[data-tiles]').innerText(), x.t('sug.tilesBad'), 'Lời báo');
    await page.locator('#main [data-map] .leaflet-container, #main [data-map].leaflet-container').first().click();
    await page.locator('#main .leaflet-marker-icon:not(.vm-zone)').first().waitFor(); // không có nền vẫn đặt được ghim
  }],
];
