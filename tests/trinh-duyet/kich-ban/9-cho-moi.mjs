// Tìm trọ: loại chỗ ở, giường tầng, cọc, điện nước, ngày vào ở, tiện nghi. Bài về tin cũ và dữ liệu hỏng cũng ở đây.
import { TIN, WHO, id } from '../may-chu-gia.mjs';
import { main, day, readable, has, put, snapshot, wrongFields, saves, row, send, newPost, openEdit, shows, filter, clearFilters, queryOf, cardText, mainText } from '../thao-tac.mjs';

const TYPES = ['Phòng riêng', 'Ở ghép', 'Giường tầng trên', 'Giường tầng dưới', 'Giường đơn', 'Căn hộ'];
const TRO = { tren: id(501), duoi: id(502), ghep: id(503), don: id(504) };
/** Tiêu đề không nhắc tới giường, để chỉ loại chỗ ở mới quyết định kết quả. TIN.nha (Phòng riêng) và TRO.ghep là tin cũ, không có trường mới. */
function rooms(x) {
  const add = (key, title, category_data) => x.s.addListing({ id: TRO[key], owner_id: WHO.lan, category_id: 'tim-tro', title, price: 1500, area: 'taipa', category_data });
  add('tren', 'Còn chỗ gần Nam Vang', { roomType: 'Giường tầng trên', deposit: '1 tháng', utilities: 'Đã gồm trong giá', moveIn: day(-3), people: 4, amenities: ['Điều hòa', 'Wifi'] });
  add('duoi', 'Chỗ ở cho nữ đi làm ca', { roomType: 'Giường tầng dưới', deposit: '1.500', utilities: 'Chia đều mỗi người', moveIn: day(20), amenities: ['Wifi', 'Máy giặt'] });
  add('ghep', 'Tìm người cùng thuê nhà', { roomType: 'Ở ghép', size: 18, terms: 'Không hút thuốc' });
  add('don', 'Chỗ ở yên tĩnh', { roomType: 'Giường đơn', deposit: 'Không cọc', utilities: 'Tính theo đồng hồ', moveIn: day(5), amenities: ['Bếp'] });
  return [TIN.nha, ...Object.values(TRO)];
}
const chip = (x, page, name) => page.getByRole('navigation', { name: x.t('filter.byType') }).getByRole('link', { name, exact: true });
const FULL = { price: '2.100', roomType: 'Giường tầng dưới', deposit: '1 tháng tiền phòng', utilities: 'Chia đều mỗi người', utilitiesNote: 'Khoảng 150 MOP', moveIn: day(12), people: 4, amenities: ['Điều hòa', 'Wifi', 'Bếp'], size: '15', terms: 'Không nuôi thú' };
const EVIL = '<img src=x onerror="window.__xss=1">';

export default [
  ['đăng giường tầng dưới: máy chủ nhận đủ, trang tin hiện đủ', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    await newPost(x, page, 'tim-tro', { ...FULL, title: 'Chỗ ở gần Venetian', area: 'taipa' });
    const { data, id: key } = await send(x, page);
    const sent = { ...data.category_data, amenities: [...data.category_data.amenities ?? []].sort() };
    x.same(sent, { roomType: 'Giường tầng dưới', deposit: '1 tháng tiền phòng', utilities: 'Chia đều mỗi người', utilitiesNote: 'Khoảng 150 MOP', moveIn: day(12), people: 4, amenities: ['Bếp', 'Wifi', 'Điều hòa'].sort(), size: 15, terms: 'Không nuôi thú', payPer: 'tháng' }, 'category_data');
    x.same([data.price, data.currency, data.area, data.category_id], [2100, 'MOP', 'taipa', 'tim-tro'], 'Giá, khu vực, danh mục');
    const text = await mainText(page);
    for (const [what, part] of Object.entries({ 'loại giường': 'Giường tầng dưới', giá: '2.100', cọc: '1 tháng tiền phòng', 'điện nước': 'Chia đều mỗi người', 'ghi chú điện nước': 'Khoảng 150 MOP', 'ngày vào ở': readable(day(12)), 'khu vực': 'Taipa', 'tiện nghi': 'Điều hòa', 'diện tích': '15 m²' })) x.ok(has(text, part), `Trang tin không hiện ${what} (${part})`);
    await x.go(page, '#/danh-muc/tim-tro');
    x.ok(has(await cardText(page, key), 'Giường tầng dưới'), 'Thẻ trong danh sách không ghi loại giường');
  }],
  ['bỏ trống loại chỗ ở, cọc, điện nước, ngày: chặn, báo đúng bốn ô, không gửi', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'tim-tro', { price: '1000' });
    await form.locator('[type=submit]').click();
    await form.locator('[aria-invalid]').first().waitFor();
    x.same(await wrongFields(form), ['deposit', 'moveIn', 'roomType', 'utilities'], 'Các ô báo lỗi');
    x.ok(await page.evaluate(() => document.activeElement.matches('[aria-invalid]')), 'Tiêu điểm không về ô sai đầu tiên');
    const need = { roomType: 'Giường tầng trên', deposit: 'Không cọc', utilities: 'Đã gồm trong giá', moveIn: day(1) };
    for (const [name, value] of Object.entries(need)) {
      x.same(saves(x).length, 0, `Đã gửi khi còn thiếu ${name}`);
      x.ok((await wrongFields(form)).includes(name), `Ô ${name} còn trống mà không báo`);
      await put(form, name, value);
      if (name !== 'moveIn') { await form.locator('[type=submit]').click(); x.ok(!(await wrongFields(form)).includes(name), `Ô ${name} đã điền mà vẫn báo lỗi`); }
    }
    const { data } = await send(x, page);
    x.same(data.category_data, { ...need, payPer: 'tháng' }, 'Chỉ lưu những gì đã điền, và đơn vị chọn sẵn');
  }],
  ['ô loại chỗ ở: đủ sáu lựa chọn, giường tầng luôn nói rõ tầng, nhãn mới cho giá trị cũ', async (x) => {
    const page = await x.open('#/dang-tin?category=tim-tro', { user: WHO.minh });
    const box = page.locator('form[data-post] [name=roomType]').first();
    const list = await box.locator('option').evaluateAll((o) => o.filter((e) => e.value).map((e) => [e.value, e.textContent.trim()]));
    x.same(list.map(([v]) => v).sort(), [...TYPES].sort(), 'Giá trị được lưu');
    x.same(list.filter(([v]) => ['Ở ghép', 'Giường đơn'].includes(v)).map(([, l]) => l).sort(), ['Giường đơn không tầng', 'Thuê chung phòng'], 'Nhãn hiển thị');
  }],
  ['lọc giường tầng trên chỉ ra tầng trên, tầng dưới chỉ ra tầng dưới, Thuê chung phòng ra tin Ở ghép cũ', async (x) => {
    const all = rooms(x);
    const page = await x.open('#/danh-muc/tim-tro');
    await shows(x, page, all, 'Khi chưa lọc');
    for (const [label, value, key] of [['Giường tầng trên', 'Giường tầng trên', TRO.tren], ['Giường tầng dưới', 'Giường tầng dưới', TRO.duoi], ['Thuê chung phòng', 'Ở ghép', TRO.ghep], ['Giường đơn không tầng', 'Giường đơn', TRO.don], ['Phòng riêng', 'Phòng riêng', TIN.nha]]) {
      await chip(x, page, label).click();
      await shows(x, page, [key], `Lọc ${label}`);
      x.same((await queryOf(page)).roomType, value, 'roomType trên địa chỉ');
      await page.reload();
      await x.ready(page);
      await shows(x, page, [key], `Tải lại trang khi đang lọc ${label}`);
    }
    await chip(x, page, x.t('filter.anyType')).click();
    await shows(x, page, all, 'Bỏ lọc');
  }],
  ['lọc trong bảng Bộ lọc: tiện nghi, điện nước, ngày vào ở, kết hợp nhau; tin không ghi ngày không hiện', async (x) => {
    const all = rooms(x);
    const page = await x.open('#/danh-muc/tim-tro');
    await filter(page, { amenities: 'Wifi' });
    await shows(x, page, [TRO.tren, TRO.duoi], 'Có Wifi');
    await filter(page, { amenities: 'Wifi', utilities: 'Chia đều mỗi người' });
    await shows(x, page, [TRO.duoi], 'Có Wifi và chia đều điện nước');
    await clearFilters(page);
    await shows(x, page, all, 'Xóa bộ lọc');
    await filter(page, { moveIn: day(5) });
    x.same((await queryOf(page)).moveIn, day(5), 'moveIn trên địa chỉ');
    await shows(x, page, [TRO.tren, TRO.don], 'Vào ở được từ ngày thứ 5 trở về trước');
    await page.reload();
    await x.ready(page);
    await shows(x, page, [TRO.tren, TRO.don], 'Tải lại trang khi lọc ngày');
    await filter(page, { roomType: 'Giường tầng trên' });
    await shows(x, page, [TRO.tren], 'Ngày vào ở và giường tầng trên');
    await page.locator('#main [data-results]').getByRole('link', { name: x.t('filter.remove', { name: 'Giường tầng trên' }) }).click();
    await shows(x, page, [TRO.tren, TRO.don], 'Bỏ riêng bộ lọc loại chỗ ở');
    await filter(page, { moveIn: day(4) });
    await shows(x, page, [TRO.tren], 'Trước ngày của giường đơn một hôm');
    await clearFilters(page);
    await filter(page, { roomType: 'Giường tầng dưới', utilities: 'Chia đều mỗi người', amenities: 'Máy giặt', moveIn: day(20), min: '1.000', max: '1.500', available: true, sort: 'gia_tang' });
    await shows(x, page, [TRO.duoi], 'Tám điều kiện cùng lúc');
    await filter(page, { amenities: 'Bếp' });
    await shows(x, page, [], 'Đổi một điều kiện cho không khớp');
  }],
  ['lọc nhiều tiện nghi cùng lúc: tin phải có đủ; bỏ riêng từng mục; tải lại vẫn giữ; liên kết cũ một mục vẫn chạy', async (x) => {
    rooms(x);
    const page = await x.open('#/danh-muc/tim-tro');
    const drop = (name) => page.locator('#main [data-results]').getByRole('link', { name: x.t('filter.remove', { name }) });
    await filter(page, { amenities: ['Wifi', 'Máy giặt'] });
    await shows(x, page, [TRO.duoi], 'Có cả Wifi và máy giặt');
    x.same([(await queryOf(page)).amenities, (await page.locator('.filter-btn .badge').innerText()).trim().split(/\s/)[0]], ['Wifi,Máy giặt', '2'], 'Địa chỉ và số bộ lọc');
    await page.reload();
    await x.ready(page);
    await shows(x, page, [TRO.duoi], 'Tải lại trang');
    await main(page, '[data-open-filters]').click();
    x.same(await page.locator('#sheet [name=amenities]:checked').evaluateAll((l) => l.map((e) => e.value).sort()), ['Máy giặt', 'Wifi'], 'Bảng Bộ lọc mở lại');
    await page.keyboard.press('Escape');
    await drop('Máy giặt').click();
    await shows(x, page, [TRO.tren, TRO.duoi], 'Bỏ máy giặt, còn Wifi');
    await drop('Wifi').click();
    await page.waitForFunction(() => !location.hash.includes('amenities'));
    await page.waitForFunction(() => !document.querySelector('.active-chips')); // địa chỉ đổi trước, trang vẽ lại ngay sau đó
    await filter(page, { amenities: ['Wifi', 'Bếp'] });
    await shows(x, page, [], 'Không tin nào có đủ');
    for (const [value, want] of [['Wifi', [TRO.tren, TRO.duoi]], [',Wifi,,Wifi, ', [TRO.tren, TRO.duoi]], ['Hồ bơi', []]]) { await x.go(page, `#/danh-muc/tim-tro?amenities=${encodeURIComponent(value)}`); await shows(x, page, want, `amenities=${value}`); }
    await x.go(page, '#/danh-muc/tim-tro?amenities=,');
    await shows(x, page, [TIN.nha, ...Object.values(TRO)], 'Chỉ có dấu phẩy thì coi như không lọc');
  }],
  ['gõ tìm loại giường, có dấu hoặc không: ra đúng tin dù tiêu đề không ghi', async (x) => {
    rooms(x);
    const page = await x.open('#/danh-muc/tim-tro?searching=1');
    const input = page.locator('#main [data-search] input').first();
    for (const [q, ids] of [['giuong tang duoi', [TRO.duoi]], ['giường tầng trên', [TRO.tren]], ['Giường Tầng Dưới', [TRO.duoi]], ['giuong tang', [TRO.tren, TRO.duoi]], ['dưới nữ', [TRO.duoi]], ['duoi nam vang', []]]) {
      await input.fill(q);
      // "Giường đơn không tầng" cũng có đủ hai chữ giường, tầng: hiện hay không đều chấp nhận được.
      if (q === 'giuong tang') { await x.until(async () => (await Promise.all(ids.map((k) => page.locator(`#main [data-results] a[href="#/tin/${k}"]`).count()))).every(Boolean), 'Gõ "giuong tang" phải ra cả hai tầng'); continue; }
      await shows(x, page, ids, `Gõ "${q}"`);
    }
    await x.go(page, '#/kham-pha?tab=mua-ban&q=giuong%20tang%20duoi');
    await shows(x, page, [TRO.duoi], 'Tìm ở Mua bán');
    await x.go(page, `#/kham-pha?tab=mua-ban&category=tim-tro&roomType=${encodeURIComponent('Giường tầng trên')}`);
    await shows(x, page, [TRO.tren], 'Lọc loại chỗ ở ở Mua bán');
  }],
  ['tìm trong dòng tin Khám phá: Dành cho bạn, Mới nhất ra tin giường tầng; Cộng đồng chỉ ra bài viết', async (x) => {
    rooms(x);
    const post = x.s.addPost({ author_id: WHO.minh, topic: 'question', content: 'Ai biết chỗ nào còn giường tầng dưới không?' });
    const page = await x.open('#/');
    const there = (href) => page.locator(`#main [data-results] a[href^="${href}"]`).count();
    for (const [tab, listing] of [['danh-cho-ban', true], ['moi-nhat', true], ['cong-dong', false]]) {
      await x.go(page, `#/kham-pha?tab=${tab}&q=giuong%20tang%20duoi`);
      x.ok(await there(`#/bai/${post}`), `Tab ${tab} không ra bài viết`);
      x.same([await there(`#/tin/${TRO.duoi}`) > 0, await there(`#/tin/${TRO.tren}`) > 0], [listing, false], `Tab ${tab}: có tin tầng dưới, có tin tầng trên`);
    }
  }],
  ['ngày vào ở: đã qua hoặc hôm nay ghi Vào ở ngay, sau hôm nay ghi ngày', async (x) => {
    rooms(x);
    const today = x.s.addListing({ owner_id: WHO.lan, category_id: 'tim-tro', title: 'Chỗ ở trống hôm nay', category_data: { roomType: 'Căn hộ', moveIn: day(0) } });
    const next = x.s.addListing({ owner_id: WHO.lan, category_id: 'tim-tro', title: 'Chỗ ở trống ngày mai', category_data: { roomType: 'Căn hộ', moveIn: day(1) } });
    const page = await x.open('#/');
    for (const [key, now] of [[TRO.tren, true], [today, true], [next, false], [TRO.duoi, false], [TIN.nha, false]]) {
      await x.go(page, `#/tin/${key}`);
      const text = await page.locator('#main dl').first().innerText();
      x.same(has(text, 'Vào ở ngay'), now, `"Vào ở ngay" ở tin "${row(x, key).title}"`);
      if (!now && row(x, key).category_data.moveIn) x.ok(has(text, readable(row(x, key).category_data.moveIn)), `Không thấy ngày vào ở: ${text}`);
    }
  }],
  ['tin trọ cũ: xem bình thường, chỉ đổi giá vẫn lưu được, dữ liệu cũ còn nguyên', async (x) => {
    const old = { roomType: 'Ở ghép', size: 18, terms: 'Không hút thuốc', place: { name: 'Gần chợ Đỏ', lat: 22.2075, lng: 113.5492 } };
    const key = x.s.addListing({ owner_id: WHO.lan, category_id: 'tim-tro', title: 'Tìm người cùng thuê nhà', price: 1800, area: 'peninsula', category_data: structuredClone(old) });
    const page = await x.open(`#/tin/${key}`, { user: WHO.lan });
    for (const [what, part] of [['nhãn mới', 'Thuê chung phòng'], ['điều kiện', 'Không hút thuốc'], ['diện tích', '18 m²'], ['địa điểm', 'Gần chợ Đỏ']]) x.ok(has(await mainText(page), part), `Tin cũ không hiện ${what}`);
    for (const [target, before] of [[key, old], [TIN.nha, { roomType: 'Phòng riêng', size: 12 }]]) {
      await x.go(page, `#/tin/${target}`);
      await put(await openEdit(page, target), 'price', '1650');
      const { data, id: saved } = await send(x, page);
      x.same([saved, data.price, data.category_data], [target, 1650, before], 'Dữ liệu gửi lên khi chỉ đổi giá');
      x.same([row(x, target).status, row(x, target).area], ['published', 'peninsula'], 'Trạng thái và khu vực');
    }
  }],
  ['sửa tin trọ mới: mọi ô điền sẵn đúng, bỏ một tiện nghi thì chỉ tiện nghi đó mất', async (x) => {
    rooms(x);
    const before = structuredClone(row(x, TRO.tren).category_data);
    const page = await x.open(`#/tin/${TRO.tren}`, { user: WHO.lan });
    const form = await openEdit(page, TRO.tren);
    const filled = await snapshot(form);
    x.same([filled.roomType, filled.deposit, filled.utilities, filled.moveIn, filled.people, [...filled.amenities ?? []].sort()], [['Giường tầng trên'], ['1 tháng'], ['Đã gồm trong giá'], [day(-3)], ['4'], ['Wifi', 'Điều hòa'].sort()], 'Giá trị điền sẵn');
    await form.locator('label').filter({ has: page.locator('[name=amenities][value="Wifi"]') }).first().click();
    const { data } = await send(x, page);
    x.same(data.category_data, { ...before, amenities: ['Điều hòa'] }, 'Dữ liệu sau khi sửa');
  }],
  ['dữ liệu hỏng trong trường mới không làm hỏng danh sách, trang tin, trang sửa', async (x) => {
    const bad = [
      { roomType: 123, moveIn: '2027-99-99', amenities: 'Wifi', people: 'nhiều', deposit: { a: 1 }, utilities: ['x'], utilitiesNote: 5 },
      { roomType: EVIL, moveIn: EVIL, amenities: [EVIL, 5, null], people: -1, deposit: EVIL, utilities: EVIL, utilitiesNote: EVIL },
      { roomType: ['Giường tầng trên'], moveIn: true, amenities: {}, people: 1e30, deposit: null, utilities: null, terms: EVIL, place: 'x' },
      { roomType: 'Giường tầng trên', moveIn: '', amenities: ['Không có loại này', EVIL], deposit: '', utilities: 'constructor' },
      { roomType: '__proto__', moveIn: '99999-01-01T00:00:00Z', amenities: [['Wifi']] },
    ].map((category_data, i) => x.s.addListing({ owner_id: WHO.lan, category_id: 'tim-tro', title: `Tin có dữ liệu hỏng ${i + 1}`, category_data }));
    bad.push(x.s.addListing({ owner_id: WHO.lan, category_id: 'viec-lam', title: 'Việc có dữ liệu hỏng', category_data: { jobKind: { a: 1 }, languages: 'Việt', deadline: EVIL, workHours: 8, board: EVIL, permit: [], experience: EVIL } }));
    const page = await x.open('#/danh-muc/tim-tro', { user: WHO.lan });
    const broken = /\[object|undefined|\bNaN\b|Invalid Date|\bnull\b|function /;
    for (const hash of ['#/danh-muc/tim-tro', '#/danh-muc/viec-lam', '#/kham-pha?tab=mua-ban', `#/danh-muc/tim-tro?amenities=Wifi&moveIn=${day(3)}`, ...bad.flatMap((k) => [`#/tin/${k}`, `#/tin/${k}/sua`]), '#/tai-khoan/bai-dang']) {
      await x.go(page, hash);
      const where = `${hash} (${row(x, hash.split('/')[2])?.title ?? 'danh sách'})`;
      x.same(await page.locator('#main [data-action=retry]').count(), 0, `${where} báo lỗi tải trang`);
      const text = await mainText(page);
      x.ok(!broken.test(text), `${where} hiện chữ máy: ${text.match(new RegExp(`.{0,30}(${broken.source}).{0,30}`))?.[0]}`);
    }
    x.ok(!await page.evaluate(() => window.__xss), 'Mã trong dữ liệu đã chạy');
  }],
  ['địa chỉ có bộ lọc bị sửa tay: trang vẫn mở, xóa lọc thì hiện đủ', async (x) => {
    const all = rooms(x);
    const page = await x.open('#/danh-muc/tim-tro');
    for (const q of ['roomType=a"b),(c', 'amenities=Wi"fi]', 'moveIn=khong-phai-ngay', 'moveIn=2027-13-45', 'utilities=x,y', 'roomType=&amenities=&moveIn=', 'free=1', 'jobKind=Tìm việc']) {
      await x.go(page, `#/danh-muc/tim-tro?${q.split('&').map((p) => { const [k, v] = p.split('='); return `${k}=${encodeURIComponent(v)}`; }).join('&')}`);
      x.same(await page.locator('#main [data-action=retry]').count(), 0, `"${q}" làm trang báo lỗi`);
    }
    await x.go(page, '#/danh-muc/tim-tro');
    await shows(x, page, all, 'Địa chỉ sạch');
  }],
  ['chế độ Xem thử: đăng giường tầng dưới, lọc và gõ tìm trên máy cũng đúng', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { store: { demo: true, session: 'demo-user' } });
    await newPost(x, page, 'tim-tro', { ...FULL, title: 'Chỗ ở đăng thử một mình' });
    await page.locator('form[data-post] [type=submit]').click();
    await page.waitForFunction(() => location.hash.startsWith('#/tin/'));
    const key = await page.evaluate(() => location.hash.slice(6));
    for (const [q, want] of [[{ roomType: 'Giường tầng dưới' }, true], [{ roomType: 'Giường tầng trên' }, false], [{ amenities: 'Wifi' }, true], [{ amenities: 'Thang máy' }, false], [{ moveIn: day(12) }, true], [{ moveIn: day(11) }, false], [{ utilities: 'Chia đều mỗi người' }, true], [{ q: 'giuong tang duoi' }, true], [{ q: 'giuong tang tren' }, false]]) {
      await x.go(page, `#/danh-muc/tim-tro?${new URLSearchParams(q)}`);
      // Máy bận thì danh sách của câu lọc trước còn đó thêm một chút: đợi tới khi đúng, quá 15 giây là sai. 6 giây không đủ khi cả bộ chạy cùng lúc; kẹt thật thì 15 giây vẫn bắt được.
      await x.until(async () => (await page.locator(`#main [data-results] a[href="#/tin/${key}"]`).count() > 0) === want, `Xem thử, ${JSON.stringify(q)}: tin vừa đăng ${want ? 'phải' : 'không được'} hiện`, 15000);
    }
  }],
  ['ô tìm còn con trỏ: Quay lại hay mở từ khóa khác thì theo địa chỉ, không kéo về từ khóa cũ; đang gõ dở thì vẫn giữ chữ', async (x) => {
    const page = await x.open('#/danh-muc/tim-tro?q=phong', { user: WHO.lan });
    const input = page.locator('#main [data-search] input');
    const now = async () => [await input.inputValue(), await page.evaluate(() => new URLSearchParams(location.hash.split('?')[1]).get('q'))];
    await x.go(page, '#/danh-muc/tim-tro?q=giuong');
    await input.focus();
    await page.waitForTimeout(450); // lâu hơn 250 ms chờ gõ xong: kéo về thì đã kéo rồi
    x.same(await now(), ['giuong', 'giuong'], 'Mở từ khóa khác');
    await page.goBack();
    await x.until(async () => (await input.inputValue()) === 'phong', 'Quay lại phải về từ khóa trước');
    await page.waitForTimeout(450);
    x.same(await now(), ['phong', 'phong'], 'Quay lại');
    await input.focus();
    await input.pressSequentially(' lon');
    await page.evaluate(() => { location.hash += '&sort=gia_tang'; }); // trang vẽ lại lúc chữ chưa kịp vào địa chỉ, con trỏ vẫn ở ô tìm
    await page.waitForTimeout(600);
    x.same(await now(), ['phong lon', 'phong lon'], 'Đang gõ dở mà trang vẽ lại');
  }],
];
