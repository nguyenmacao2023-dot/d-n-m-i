// Việc làm: tuyển người và tìm việc.
import { TIN, WHO, id } from '../may-chu-gia.mjs';
import { LIVE } from '../khung.mjs';
import { day, readable, has, put, seen, wrongFields, saves, row, send, newPost, openEdit, shows, filter, openFilters, clearFilters, queryOf, cardText, mainText, manage } from '../thao-tac.mjs';

const VIEC = { tuyen: id(521), tim: id(522) };
function jobs(x) {
  const add = (key, title, category_data) => x.s.addListing({ id: VIEC[key], owner_id: WHO.lan, category_id: 'viec-lam', title, price: 9000, area: 'cotai', category_data });
  add('tuyen', 'Quán phở cần người phục vụ', { jobKind: 'Tuyển người', jobType: 'Toàn thời gian', position: 'Phục vụ', permit: 'Có hỗ trợ', deadline: day(10) });
  add('tim', 'Em nhận trông trẻ buổi tối', { jobKind: 'Tìm việc', jobType: 'Bán thời gian', position: 'Trông trẻ' });
}
/** Năm tin việc làm chỉ khác nhau cách trả lương. Quy về tháng: ngày 10.400, giờ 9.360, tháng 9.000, không ghi đơn vị 8.000. */
function pays(x) {
  const add = (title, price, payPer) => x.s.addListing({ owner_id: WHO.lan, category_id: 'viec-lam', title, price, area: 'cotai', category_data: { jobKind: 'Tuyển người', jobType: 'Toàn thời gian', ...(payPer && { payPer }) } });
  return { gio: add('Lương 45 mỗi giờ', 45, 'giờ'), ngay: add('Lương 400 mỗi ngày', 400, 'ngày'), thang: add('Lương 9000 mỗi tháng', 9000, 'tháng'), cu: add('Lương 8000 tin cũ', 8000, null), hoi: add('Lương thỏa thuận', null, null) };
}
/** Các tin của pays() theo đúng thứ tự trên trang. */
const listed = async (page, ids) => { const names = Object.fromEntries(Object.entries(ids).map(([k, v]) => [v, k])); return (await page.locator('#main [data-results] a[href^="#/tin/"]').evaluateAll((a) => [...new Set(a.map((e) => e.hash.slice(6)))])).map((v) => names[v]).filter(Boolean); };
const COMMON = { price: '9.500', payPer: 'tháng', jobType: 'Toàn thời gian', position: 'Phụ bếp', workHours: '10:00 – 20:00', dayOff: 'Chủ nhật', board: 'Bao ăn ở', requirements: 'Biết nấu món Việt' };
const { price: _, ...FIELDS } = COMMON;
/** Kinh nghiệm và ngôn ngữ chưa ghi giá trị trong hợp đồng: lấy đúng những gì form đưa ra. */
async function pickOpen(form) {
  const experience = await form.locator('[name=experience]').first().evaluate((e) => (e.tagName === 'SELECT' ? [...e.options].map((o) => o.value).filter(Boolean)[0] : e.value));
  const languages = await form.locator('[name=languages]').evaluateAll((list) => list.map((e) => e.value).filter(Boolean).slice(0, 2));
  await put(form, 'experience', experience);
  await put(form, 'languages', languages);
  return { experience, languages };
}

export default [
  ['đăng Tuyển người đủ trường: máy chủ nhận đủ, trang tin hiện đủ', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'viec-lam', { title: 'Bếp Việt cần người', jobKind: 'Tuyển người', ...COMMON });
    await put(form, 'permit', 'Có hỗ trợ');
    await put(form, 'deadline', day(30));
    const more = await pickOpen(form);
    x.ok(more.experience && more.languages.length === 2, `Kinh nghiệm hoặc ngôn ngữ không có lựa chọn: ${JSON.stringify(more)}`);
    const { data } = await send(x, page);
    x.same([data.price, data.category_data], [9500, { ...FIELDS, ...more, jobKind: 'Tuyển người', permit: 'Có hỗ trợ', deadline: day(30) }], 'Dữ liệu gửi lên');
    const text = await mainText(page);
    for (const part of ['9.500', 'Phụ bếp', '10:00 – 20:00', 'Chủ nhật', 'Bao ăn ở', 'Biết nấu món Việt', 'Có hỗ trợ', readable(day(30)), 'Đang tuyển', 'Tuyển người']) x.ok(has(text, part), `Trang tin không hiện ${part}`);
  }],
  ['thiếu loại tin khi đăng mới: chặn, không gửi', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'viec-lam', { jobType: 'Thời vụ' });
    x.ok(await form.locator('[name=jobKind]').count(), 'Form không có ô [name=jobKind]');
    await form.locator('[type=submit]').click();
    await form.locator('[aria-invalid]').first().waitFor();
    x.same([await wrongFields(form), saves(x).length], [['jobKind'], 0], 'Ô báo lỗi và số lần gửi');
  }],
  ['đăng Tìm việc: không có ô giấy phép, hạn nộp; đã điền rồi mới đổi loại thì cũng không gửi', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'viec-lam', { title: 'Em cần tìm việc phụ bếp', ...COMMON });
    const both = async () => [await seen(form, 'permit'), await seen(form, 'deadline')];
    await put(form, 'jobKind', 'Tìm việc');
    x.same(await both(), [false, false], 'Ô giấy phép và hạn nộp khi Tìm việc');
    await put(form, 'jobKind', 'Tuyển người');
    x.same(await both(), [true, true], 'Ô giấy phép và hạn nộp khi Tuyển người');
    await put(form, 'permit', 'Có hỗ trợ');
    await put(form, 'deadline', day(30));
    await put(form, 'jobKind', 'Tìm việc');
    x.same(await both(), [false, false], 'Sau khi đổi sang Tìm việc');
    x.same([await form.locator('[name=position]').inputValue(), await form.locator('[name=workHours]').inputValue()], [COMMON.position, COMMON.workHours], 'Đổi loại không được xóa các ô khác');
    const { data } = await send(x, page);
    x.same(data.category_data, { ...FIELDS, jobKind: 'Tìm việc' }, 'Dữ liệu gửi lên');
    const text = await mainText(page);
    x.ok(has(text, 'Đang tìm việc') && !has(text, 'Đang tuyển') && !has(text, 'Có hỗ trợ'), 'Trang tin Tìm việc sai nhãn hoặc hiện trường của Tuyển người');
  }],
  ['sửa tin Tìm việc: giữ loại và nhãn; giấy phép, hạn nộp lỡ có trong dữ liệu thì không hiện, không gửi lại', async (x) => {
    jobs(x);
    Object.assign(row(x, VIEC.tim).category_data, { permit: 'Có hỗ trợ', deadline: day(30) }); // ghi thẳng qua API
    const page = await x.open(`#/tin/${VIEC.tim}`, { user: WHO.lan });
    const text = await mainText(page);
    x.ok(!has(text, 'Có hỗ trợ') && !has(text, readable(day(30))), 'Trang tin Tìm việc hiện giấy phép hoặc hạn nộp');
    const form = await openEdit(page, VIEC.tim);
    x.same([await seen(form, 'permit'), await seen(form, 'deadline')], [false, false], 'Ô giấy phép và hạn nộp trong form sửa');
    await put(form, 'price', '8.800');
    const { data } = await send(x, page);
    x.same([data.price, data.category_data], [8800, { jobKind: 'Tìm việc', jobType: 'Bán thời gian', position: 'Trông trẻ' }], 'Dữ liệu gửi lên');
    x.ok(has(await mainText(page), 'Đang tìm việc'), 'Sửa xong mất nhãn Đang tìm việc');
  }],
  ['lọc Tuyển người gồm tin cũ không ghi loại; lọc Tìm việc chỉ ra tin tìm việc', async (x) => {
    jobs(x);
    const page = await x.open('#/danh-muc/viec-lam');
    const all = [TIN.viec, VIEC.tuyen, VIEC.tim];
    await shows(x, page, all, 'Khi chưa lọc');
    await filter(page, { jobKind: 'Tuyển người' });
    await shows(x, page, [TIN.viec, VIEC.tuyen], 'Tuyển người');
    x.same((await queryOf(page)).jobKind, 'Tuyển người', 'jobKind trên địa chỉ');
    await page.reload();
    await x.ready(page);
    await shows(x, page, [TIN.viec, VIEC.tuyen], 'Tuyển người sau khi tải lại');
    await filter(page, { jobKind: 'Tìm việc' });
    await shows(x, page, [VIEC.tim], 'Tìm việc');
    await clearFilters(page);
    await shows(x, page, all, 'Xóa bộ lọc');
    await filter(page, { jobKind: 'Tuyển người', jobType: 'Bán thời gian' });
    await shows(x, page, [TIN.viec], 'Tuyển người, bán thời gian');
  }],
  ['nhãn tình trạng: tin Tìm việc ghi Đang tìm việc, Đã có việc; tin tuyển giữ như cũ', async (x) => {
    jobs(x);
    const page = await x.open('#/danh-muc/viec-lam', { user: WHO.lan });
    for (const [key, on, off] of [[VIEC.tim, 'Đang tìm việc', 'Đã có việc'], [VIEC.tuyen, 'Đang tuyển', 'Đã tuyển đủ'], [TIN.viec, 'Đang tuyển', 'Đã tuyển đủ']]) {
      await x.go(page, `#/tin/${key}`);
      x.ok(has(await mainText(page), on), `"${row(x, key).title}" không ghi ${on}`);
      const button = (await manage(page, key)).locator('[data-action=set-available]');
      x.ok(has(await button.innerText(), off), `Nút trong Quản lý tin không ghi ${off}: ${await button.innerText()}`);
      await button.click();
      await x.until(() => row(x, key).is_available === false, 'Chưa ghi hết nhận');
      await x.until(async () => has(await mainText(page), off), `Trang tin không ghi ${off}`);
      await x.go(page, '#/danh-muc/viec-lam');
      const card = await cardText(page, key);
      const wrong = ['Đang tìm việc', 'Đã có việc', 'Đang tuyển', 'Đã tuyển đủ', 'Còn hàng', 'Hết hàng'].filter((w) => w !== off && has(card, w));
      x.same(wrong, [], `Tình trạng sai trên thẻ "${row(x, key).title}"`);
    }
  }],
  ['tin việc làm cũ không ghi loại: mở, sửa giá, lưu; không bị đổi thành Tìm việc', async (x) => {
    Object.assign(row(x, TIN.viec).category_data, { requirements: 'Nhanh nhẹn' });
    const before = structuredClone(row(x, TIN.viec).category_data);
    const page = await x.open(`#/tin/${TIN.viec}`, { user: WHO.lan });
    await put(await openEdit(page, TIN.viec), 'price', '9200');
    const { data } = await send(x, page);
    const { jobKind = 'Tuyển người', ...rest } = data.category_data;
    x.same([data.price, jobKind, rest], [9200, 'Tuyển người', before], 'Dữ liệu sau khi sửa');
  }],
  /* Lương quy về tháng (supabase/proposals/salary_unit.sql, cờ luongThang): 8 giờ một ngày, 26 ngày một tháng. */
  ['bản thử: xếp theo lương có tính đơn vị, 45 MOP mỗi giờ đứng trên 9.000 MOP mỗi tháng; khoảng lương so theo tháng, chọn "Lương tính theo" thì so đúng số ghi trên tin', async (x) => {
    const ids = pays(x);
    const page = await x.open('#/danh-muc/viec-lam?sort=gia_giam', { user: WHO.minh });
    await x.until(async () => JSON.stringify(await listed(page, ids)) === JSON.stringify(['ngay', 'gio', 'thang', 'cu', 'hoi']), `Lương cao đến thấp phải là ngày, giờ, tháng, không ghi đơn vị, không ghi lương; thấy ${await listed(page, ids)}`);
    x.same(await page.locator('#main [data-pay-month]').innerText(), x.t('filter.payMonth'), 'Lời giải thích cách quy đổi');
    await x.go(page, '#/danh-muc/viec-lam?sort=gia_tang');
    await x.until(async () => JSON.stringify(await listed(page, ids)) === JSON.stringify(['cu', 'thang', 'gio', 'ngay', 'hoi']), `Lương thấp đến cao; thấy ${await listed(page, ids)}`);
    await x.go(page, '#/danh-muc/viec-lam');
    x.same(await page.locator('#main [data-pay-month]').count(), 0, 'Xếp theo tin mới thì không cần lời giải thích');
    const form = await openFilters(page);
    x.same(await form.locator('[data-pay-month]').innerText(), x.t('filter.payMonth'), 'Bộ lọc nói rõ cách so');
    await form.locator('[name=min]').fill('9200');
    await form.locator('button:not([type=button])').click();
    await form.waitFor({ state: 'hidden' });
    await x.until(async () => JSON.stringify((await listed(page, ids)).sort()) === JSON.stringify(['gio', 'ngay']), `Lương từ 9.200 mỗi tháng phải ra tin theo giờ và theo ngày; thấy ${await listed(page, ids)}`);
    x.ok(has(await mainText(page), '≥ 9.200 MOP / tháng'), 'Nhãn bộ lọc phải ghi là theo tháng');
    await x.go(page, `#/danh-muc/viec-lam?min=40&payPer=${encodeURIComponent('giờ')}`);
    await x.until(async () => JSON.stringify(await listed(page, ids)) === JSON.stringify(['gio']), `Đã chọn theo giờ, lương từ 40; thấy ${await listed(page, ids)}`);
    x.ok(has(await mainText(page), '≥ 40 MOP') && !has(await mainText(page), '≥ 40 MOP / tháng'), 'Đã chọn đơn vị thì nhãn không ghi "tháng"');
    x.same(await page.locator('#main [data-pay-month]').count(), 0, 'Đã chọn đơn vị thì không quy đổi');
    await x.go(page, '#/danh-muc/tim-tro?sort=gia_giam&min=1000');
    await page.locator('#main [data-results]').waitFor();
    x.same(await page.locator('#main [data-pay-month]').count(), 0, 'Danh mục khác không đổi');
  }],
  ['web chính chưa có cột lương tháng: xếp và lọc lương vẫn chạy như trước, không hỏi tới cột đó, không hiện lời giải thích', async (x) => {
    const ids = pays(x);
    x.s.state.hasPayMonth = false; // như Production: chưa chạy salary_unit.sql
    const page = await x.open('#/danh-muc/viec-lam?sort=gia_giam', { host: LIVE });
    await x.until(async () => JSON.stringify(await listed(page, ids)) === JSON.stringify(['thang', 'cu', 'ngay', 'gio', 'hoi']), `Web chính xếp theo số ghi trên tin; thấy ${await listed(page, ids)}`);
    await x.go(page, '#/danh-muc/viec-lam?min=9000');
    await x.until(async () => JSON.stringify((await listed(page, ids)).sort()) === JSON.stringify(['thang']), `Web chính lọc theo số ghi trên tin; thấy ${await listed(page, ids)}`);
    x.ok(has(await mainText(page), '≥ 9.000 MOP') && !has(await mainText(page), '≥ 9.000 MOP / tháng'), 'Nhãn bộ lọc như trước');
    const form = await openFilters(page);
    x.same([await form.locator('[data-pay-month]').count(), await page.locator('#main [data-pay-month]').count()], [0, 0], 'Không có lời giải thích');
    x.same(x.s.log.filter((r) => JSON.stringify(r).includes('pay_month')).length, 0, 'Lệnh hỏi cột mà database thật chưa có');
  }],
  ['bản thử mà database thử chưa có cột lương tháng: không báo lỗi, tự quay về cách xếp và lọc cũ, thôi hỏi cột đó', async (x) => {
    const ids = pays(x);
    x.s.state.hasPayMonth = false;
    x.allow(/Failed to load resource.*400/); // đúng một lần database từ chối cột chưa có
    const page = await x.open('#/danh-muc/viec-lam?sort=gia_giam', { user: WHO.minh });
    await x.until(async () => JSON.stringify(await listed(page, ids)) === JSON.stringify(['thang', 'cu', 'ngay', 'gio', 'hoi']), `Phải xếp theo số ghi trên tin; thấy ${await listed(page, ids)}`);
    x.same([await page.locator('#main [data-action=retry]').count(), await page.locator('#main [data-pay-month]').count()], [0, 0], 'Lời báo lỗi, lời giải thích quy đổi');
    const asked = () => x.s.log.filter((r) => JSON.stringify(r).includes('pay_month')).length;
    const before = asked();
    x.same(before, 1, 'Chỉ hỏi cột mới một lần');
    await x.go(page, '#/danh-muc/viec-lam?min=9000');
    await x.until(async () => JSON.stringify((await listed(page, ids)).sort()) === JSON.stringify(['thang']), `Lọc theo số ghi trên tin; thấy ${await listed(page, ids)}`);
    x.same(asked(), before, 'Đã biết không có cột thì không hỏi nữa');
  }],
  ['chế độ Xem thử: tin 45 MOP mỗi giờ vừa đăng đứng trên tin mẫu 9.000 MOP mỗi tháng khi xếp lương cao đến thấp', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { store: { demo: true, session: 'demo-user' } });
    await newPost(x, page, 'viec-lam', { title: 'Phụ quán theo giờ', jobKind: 'Tuyển người', jobType: 'Bán thời gian', price: '45', payPer: 'giờ' });
    await page.locator('form[data-post] [type=submit]').click();
    await page.waitForFunction(() => location.hash.startsWith('#/tin/'));
    const key = await page.evaluate(() => location.hash.slice(6));
    const order = () => page.locator('#main [data-results] a[href^="#/tin/"]').evaluateAll((a) => [...new Set(a.map((e) => e.hash.slice(6)))]);
    await x.go(page, '#/danh-muc/viec-lam?sort=gia_giam');
    await x.until(async () => { const got = await order(); return got.includes(key) && got.indexOf(key) < got.indexOf('phuc-vu-nha-hang'); }, `Xem thử: 45 MOP mỗi giờ phải đứng trên 9.000 MOP mỗi tháng; thấy ${await order()}`, 15000);
    await x.go(page, '#/danh-muc/viec-lam?min=9200');
    await x.until(async () => { const got = await order(); return got.includes(key) && !got.includes('phuc-vu-nha-hang'); }, `Xem thử: lương từ 9.200 mỗi tháng; thấy ${await order()}`, 15000);
  }],
];
