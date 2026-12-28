// Bản đồ người Việt: mở sẵn phần người Việt, thêm chỗ (chờ duyệt), Thổ địa hỏi thêm, quản trị viên duyệt, bà con mách nhau.
import { WHO, id } from '../may-chu-gia.mjs';

const add = (x, n, name, kind, more = {}) => x.s.db.places.push({ id: id(n), user_id: WHO.lan, name, kind, about: 'Bún chả', area: 'peninsula', address: 'Rua 1', latitude: 22.1972, longitude: 113.5432, photo: null, ask: null, checked_at: null, seen_at: null, status: 'approved', reply: '', created_at: new Date().toISOString(), ...more });
const names = (page) => page.locator('#main [data-card] .vm-name').allInnerTexts();
const at = async (page) => { await page.context().grantPermissions(['geolocation']); await page.context().setGeolocation({ latitude: 22.1972, longitude: 113.5432, accuracy: 10 }); };

export default [
  ['mở bản đồ thấy ngay chỗ của người Việt, lọc theo loại, đổi sang Tất cả được', async (x) => {
    add(x, 701, 'Quán bún chả thử', 'quan-an'); add(x, 702, 'Rau cô Tư', 'rau-thit'); add(x, 703, 'Cơm hộp', 'do-san'); add(x, 704, 'Đang chờ', 'quan-an', { status: 'pending' });
    const page = await x.open('#/ban-do');
    x.same(await page.locator('.map-tabs [aria-current]').getAttribute('data-map-tab'), 'viet', 'Không mở phần người Việt');
    const all = await names(page);
    x.ok(all.includes('Quán bún chả thử') && all.includes('Rau cô Tư') && !all.includes('Đang chờ'), `Danh sách sai: ${all}`);
    await page.click('[data-kinds]'); x.same(await page.locator('.kind-grid > *').count(), 27, 'Không đủ 27 loại'); await page.click('[data-kind=rau]');
    await x.until(async () => { const n = await names(page); return n.includes('Rau cô Tư') && !n.includes('Quán bún chả thử'); }, 'Lọc rau thịt sai');
    await page.reload(); await x.ready(page);
    x.same(await page.locator('[data-muc=rau]').getAttribute('aria-pressed'), 'true', 'Tải lại mất loại đang chọn');
    x.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Tràn ngang');
    await page.click('[data-map-tab=all]'); await x.ready(page);
    await page.waitForSelector('.map-tabs [data-map-tab=all][aria-current]');
    x.ok(!await page.locator('.vm-chips').count(), 'Phần Tất cả còn nút của phần người Việt');
  }],
  ['thêm chỗ: chưa duyệt thì chưa hiện, Thổ địa hỏi ảnh, bổ sung được; quản trị viên cho lên', async (x) => {
    const page = await x.open('#/de-xuat-dia-diem', { user: WHO.lan });
    await at(page);
    await page.locator('[data-suggest] .leaflet-container').waitFor();
    await page.locator('[name=kind][value=do-san]').check({ force: true });
    await page.fill('[data-suggest] [name=name]', 'Bếp cô Ba');
    await page.fill('[data-suggest] [name=about]', 'Cơm hộp trưa');
    await page.click('[data-suggest] [data-here]');
    await page.waitForFunction(() => document.querySelector('[data-suggest] [name=area]').value === 'peninsula');
    await page.click('[data-suggest] [type=submit]');
    await page.waitForSelector('.sug-mine .notice');
    const row = x.s.db.places.find((p) => p.name === 'Bếp cô Ba');
    x.same([row.status, row.kind, row.address], ['pending', 'do-san', ''], 'Dữ liệu gửi sai');
    await x.go(page, '#/'); await page.waitForSelector('[data-spot-asks]');
    await page.click('[data-spot-asks]'); await x.ready(page); await page.locator('[data-suggest] .leaflet-container').waitFor();
    x.same(await page.inputValue('[data-suggest] [name=name]'), 'Bếp cô Ba', 'Không điền sẵn');
    await page.fill('[data-suggest] [name=address]', 'Rua 9'); await page.click('[data-suggest] [type=submit]');
    await x.until(() => row.address === 'Rua 9' && !row.ask, 'Bổ sung không tới');
    x.same(x.s.db.places.filter((p) => p.name === 'Bếp cô Ba').length, 1, 'Bổ sung thành chỗ mới');
    const boss = await x.open('#/quan-tri?tab=dia-diem', { user: WHO.sep });
    const card = boss.locator(`[data-spot="${row.id}"]`); await card.waitFor();
    x.ok((await card.innerText()).includes(x.t('land.noPhoto')), 'Thổ địa không nhắc thiếu ảnh');
    await card.locator('[data-edit]').click(); await boss.fill('[data-fix] [name=name]', 'Bếp cô Ba Đèn'); await boss.click('[data-fix] .btn');
    await x.until(() => row.status === 'approved' && row.name === 'Bếp cô Ba Đèn' && row.checked_at, 'Duyệt kèm sửa hỏng');
    await x.go(boss, '#/ban-do'); x.ok((await names(boss)).includes('Bếp cô Ba Đèn'), 'Duyệt rồi mà chưa lên bản đồ');
  }],
  ['làm nghề tại nhà: điểm thật và địa chỉ không rời máy, duyệt rồi có hình và nút nhắn tin, tự gỡ được', async (x) => {
    const page = await x.open('#/de-xuat-dia-diem', { user: WHO.lan });
    await at(page);
    await page.locator('[data-suggest] .leaflet-container').waitFor();
    await page.locator('[name=kind][value=khac]').check({ force: true }); await page.fill('[data-suggest] [name=name]', 'Lan sửa xe đạp');
    await page.locator('[name=isMine]').check({ force: true }); await page.locator('[name=isHome]').check({ force: true });
    x.ok(!await page.locator('[data-field=address]').isVisible(), 'Làm tại nhà mà còn hỏi địa chỉ');
    await page.fill('[data-suggest] [name=price]', 'Vá săm 20'); await page.click('[data-suggest] [data-here]');
    await page.waitForFunction(() => document.querySelector('[data-suggest] [name=area]').value === 'peninsula');
    await page.click('[data-suggest] [type=submit]'); x.ok((await page.locator('#err-kindText').innerText()).length > 0, 'Loại tự gõ bỏ trống mà không báo');
    await page.fill('[data-suggest] [name=kindText]', 'Sửa xe đạp'); await page.click('[data-suggest] [type=submit]');
    await page.waitForSelector('.sug-mine [data-drop]');
    const row = x.s.db.places.find((p) => p.name === 'Lan sửa xe đạp');
    x.ok(row.is_home && row.owner_id === WHO.lan && row.latitude !== 22.1972 && row.address === '' && row.kind_text === 'Sửa xe đạp', `Gửi sai: ${JSON.stringify(row)}`);
    row.status = 'approved';
    const guest = await x.open('#/ban-do?muc=nghe'); x.ok((await names(guest)).includes('Lan sửa xe đạp'), 'Không có ở Bà con làm nghề');
    const minh = await x.open(`#/ban-do/${row.id}`, { user: WHO.minh });
    x.same(await minh.locator('[data-action=chat]').getAttribute('data-user'), WHO.lan, 'Không nhắn được cho người làm');
    x.ok((await minh.locator('#main').innerText()).includes(x.t('land.homeNote')), 'Không nói là chỉ hiện khu');
    await page.reload(); await x.ready(page); await page.locator('.sug-mine summary').click(); await page.click('[data-drop]'); await page.click('[data-drop]');
    await x.until(() => !x.s.db.places.includes(row), 'Tự gỡ không được');
  }],
  ['nhà trọ: gộp theo khu kèm giá thấp nhất, bấm ra danh sách phòng', async (x) => {
    const page = await x.open('#/ban-do?muc=nha-tro');
    await page.locator('[data-rooms]').first().waitFor(); await page.locator('.vm-room').first().waitFor();
    x.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Tràn ngang');
    await page.locator('.vm-room-row').first().click(); await page.locator('dialog[open] a[href^="#/tin/"]').first().click();
    await page.waitForFunction(() => location.hash.startsWith('#/tin/'));
  }],
  ['quản trị viên hỏi thêm và bỏ; người thường không vào được bảng duyệt', async (x) => {
    add(x, 711, 'Quán hỏi', 'quan-an', { status: 'pending' }); add(x, 712, 'Quán bỏ', 'quan-an', { status: 'pending' });
    const boss = await x.open('#/quan-tri?tab=dia-diem', { user: WHO.sep });
    await boss.locator(`[data-spot="${id(711)}"] [data-ask]`).click(); await boss.fill('[data-back] textarea', 'Mấy giờ mở?'); await boss.click('[data-back] .btn');
    await x.until(() => x.s.db.places.find((p) => p.id === id(711)).ask === 'Mấy giờ mở?', 'Câu hỏi không tới');
    await boss.locator('dialog[open]').waitFor({ state: 'detached' });
    await boss.locator(`[data-spot="${id(712)}"] [data-no]`).click(); await boss.click('[data-back] .btn');
    await x.until(() => x.s.db.places.find((p) => p.id === id(712)).status === 'rejected', 'Bỏ không được');
    const lan = await x.open('#/quan-tri?tab=dia-diem', { user: WHO.minh });
    x.same(await lan.locator('[data-spot]').count(), 0, 'Người thường thấy bảng duyệt');
  }],
  ['bà con mách nhau: gửi, chờ duyệt, duyệt rồi mới hiện', async (x) => {
    add(x, 721, 'Quán mách', 'quan-an');
    const page = await x.open(`#/ban-do/${id(721)}`, { user: WHO.minh });
    await page.click('[data-tips] [data-add]'); await page.fill('[data-tip] textarea', 'Đi sớm còn chỗ'); await page.click('[data-tip] .btn');
    await page.locator('dialog[open]').waitFor({ state: 'detached' });
    x.ok(!(await page.locator('[data-tips]').innerText()).includes('Đi sớm'), 'Chưa duyệt đã hiện');
    const boss = await x.open('#/quan-tri?tab=dia-diem', { user: WHO.sep });
    await boss.click('[data-tip-yes]'); await boss.locator('[data-tip-yes]').waitFor({ state: 'detached' });
    const guest = await x.open(`#/ban-do/${id(721)}`);
    await guest.locator('[data-tips] li').waitFor();
    x.ok((await guest.locator('[data-tips]').innerText()).includes('Đi sớm còn chỗ'), 'Duyệt rồi không hiện');
  }],
  ['mục Sauna: chỉ hiện khi bấm, 13 chỗ, trang từng chỗ ghi 18+ và chữ đưa tài xế, không có ô mách nhỏ', async (x) => {
    const page = await x.open('#/ban-do');
    x.ok(!(await names(page)).includes('Quầy Hăng'), 'Sauna lẫn vào "Tất cả"');
    x.same(await page.locator('.vm-chips [data-muc=sauna]').count(), 0, 'Còn nút Sauna ở hàng ngoài');
    await page.click('[data-kinds]');
    const night = page.locator('dialog[open] h3', { hasText: x.t('land.group.dem') });
    await night.waitFor();
    x.same(await night.locator('xpath=following-sibling::div[1]').locator('button').evaluateAll((all) => all.map((b) => b.dataset.kind)), ['sauna', 'bar', 'club'], 'Nhóm Về đêm sai');
    x.ok(!(await page.locator('dialog[open]').innerText()).includes('18'), 'Bảng loại còn ghi 18+');
    await page.click('dialog[open] [data-kind=sauna]');
    await x.until(async () => (await names(page)).includes('Nhất Hầu'), 'Bấm Sauna mà không ra danh sách');
    x.same(await page.locator('#main [data-count]').innerText(), x.t('vm.count', { n: 13 }), 'Không đủ 13 chỗ');
    await x.until(async () => await page.locator('#main [data-pin], #main .vm-many').count() > 0 && !await page.locator('#main .vm-zone').count(), 'Bấm Sauna mà bản đồ chỉ có số theo khu, không có ghim');
    await x.until(async () => (await page.locator('#main .vm-pin .vm-label').allInnerTexts()).includes('Boss Sauna'), 'Ghim không kèm tên');
    x.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Tràn ngang');
    await page.click('#main [data-more]');
    await page.locator('#main [data-card="sauna-cu-hanh"] a[href="#/ban-do/sauna-cu-hanh"]').click(); await x.ready(page);
    await page.locator('#main .law-title').filter({ hasText: 'Quầy Hăng' }).waitFor();
    const text = await page.locator('#main').innerText();
    x.ok(text.includes('巨亨桑拿') && text.includes(x.t('vm.saunaNote')), `Thiếu chữ đưa tài xế hoặc dòng 18+: ${text.slice(0, 400)}`);
    x.ok(await page.locator('#main [data-go]').count() === 1 && !await page.locator('#main .tips').count(), 'Thiếu nút chỉ đường, hoặc còn ô mách nhỏ');
    await x.go(page, '#/ban-do?lop=sauna');
    x.same(await page.locator('#main [data-group=sauna]').getAttribute('aria-checked'), 'true', 'Phần Tất cả không có nhóm Sauna');
    x.ok((await names(page)).includes('Nhất Hầu'), 'Phần Tất cả không ra sauna');
  }],
];
