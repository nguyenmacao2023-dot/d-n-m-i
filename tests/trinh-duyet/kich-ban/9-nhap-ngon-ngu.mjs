// Bản nháp của các form mới, ba ngôn ngữ, và bố cục từ 320 tới 1280.
import { sideways, nameless, contrast } from '../do-trang.mjs';
import { WHO, LONG, id } from '../may-chu-gia.mjs';
import { main, day, put, putAll, snapshot, seen, send, newPost, shows, filter, openFilters, mainText } from '../thao-tac.mjs';

const ROOM = { price: '2.100', roomType: 'Giường tầng trên', deposit: '1.500 MOP', utilities: 'Tính theo đồng hồ', utilitiesNote: 'Khoảng 150', moveIn: day(9), people: '4', amenities: ['Wifi', 'Bếp', 'Thang máy'], size: '15', terms: 'No pets' };
const TRO = { tren: id(561), duoi: id(562) };
/** Nội dung người đăng viết không dấu, để mọi chữ có dấu tiếng Việt trên trang đều là của ứng dụng. */
function latin(x) {
  x.s.db.profiles.find((p) => p.id === WHO.lan).display_name = 'Lan';
  const add = (key, category_id, category_data, price = 1500) => x.s.addListing({ id: key, owner_id: WHO.lan, category_id, title: `Sample ${key.slice(-3)}`, description: 'Sample description only.', price, area: 'taipa', category_data });
  add(TRO.tren, 'tim-tro', { roomType: 'Giường tầng trên', deposit: '1500', utilities: 'Tính theo đồng hồ', utilitiesNote: '150', moveIn: day(-1), people: 4, amenities: ['Điều hòa', 'Máy giặt', 'Phòng tắm riêng', 'Bếp', 'Thang máy', 'Wifi'], size: 12, terms: 'No pets' });
  add(TRO.duoi, 'tim-tro', { roomType: 'Giường tầng dưới', deposit: '1500', utilities: 'Chia đều mỗi người', moveIn: day(30), amenities: ['Wifi'] });
  add(id(563), 'viec-lam', { jobKind: 'Tuyển người', jobType: 'Bán thời gian', position: 'Cook', workHours: '10-20', dayOff: 'Sunday', board: 'Bao ăn ở', permit: 'Có hỗ trợ', deadline: day(10) });
  add(id(564), 'viec-lam', { jobKind: 'Tìm việc', jobType: 'Toàn thời gian', position: 'Cook', board: 'Không bao' });
  add(id(565), 'thanh-ly', { condition: 'Như mới' }, 0);
  return [TRO.tren, TRO.duoi, id(563), id(564), id(565)];
}
/** Chữ có dấu tiếng Việt trong một vùng: chữ, nhãn đọc, gợi ý trong ô, lựa chọn. */
const vietnamese = (page, sel) => page.locator(sel).first().evaluate((box) => {
  const mark = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;
  const out = new Set();
  const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) if (mark.test(n.data) && !n.parentElement.closest('script, style')) out.add(n.data.trim());
  for (const e of box.querySelectorAll('[placeholder], [aria-label], [title], [alt]')) for (const a of ['placeholder', 'aria-label', 'title', 'alt']) if (mark.test(e.getAttribute(a) ?? '')) out.add(`${a}: ${e.getAttribute(a)}`);
  return [...out];
});
/** Bảng lọc nằm ngoài #main nên đo riêng. */
const sheetSideways = () => { const box = document.querySelector('#sheet[open]'); const wide = document.documentElement.clientWidth; return [...box.querySelectorAll('*')].filter((e) => e.checkVisibility() && !e.closest('svg, .sr-only') && e.getBoundingClientRect().width > 1 && (e.getBoundingClientRect().right > wide + 1 || e.getBoundingClientRect().left < -1)).map((e) => `bảng lọc: ${e.outerHTML.slice(0, 90)}`).slice(0, 3); };
/** Ô đánh dấu và nút tròn: cả nhãn là chỗ chạm, phải cao ít nhất 44 px. */
const small = (sel) => [...document.querySelectorAll(`${sel} input[type=checkbox], ${sel} input[type=radio]`)].filter((e) => e.checkVisibility()).map((e) => [e, (e.closest('label') ?? e).getBoundingClientRect()]).filter(([, r]) => r.height < 43.5 || r.width < 43.5).map(([e, r]) => `${e.name}=${e.value} chỉ ${Math.round(r.width)}×${Math.round(r.height)}`);
const FORMS = [['tim-tro'], ['viec-lam', { jobKind: 'Tuyển người' }], ['viec-lam', { jobKind: 'Tìm việc' }], ['cho-viet'], ['thanh-ly', { free: true }], ['cong-nghe'], ['rao-vat']];

export default [
  ['nháp tin trọ: rời trang, tải lại, mọi ô còn nguyên kể cả ô chọn nhiều', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'tim-tro', { ...ROOM, area: 'coloane', place: 'Gần chợ' });
    const before = await snapshot(form);
    x.same([before.amenities?.length, before.roomType], [3, ['Giường tầng trên']], 'Form trước khi rời');
    await x.go(page, '#/'); // rời ngay, không đợi
    await x.go(page, '#/dang-tin?cach=tu-dien');
    x.same(await snapshot(form), before, 'Quay lại trong cùng lần mở');
    await page.reload();
    await x.ready(page);
    x.same(await snapshot(form), before, 'Sau khi tải lại trang');
    const { data } = await send(x, page);
    x.same([data.price, [...data.category_data.amenities].sort(), data.category_data.people], [2100, [...ROOM.amenities].sort(), 4], 'Gửi từ nháp');
  }],
  ['nháp chỉ mới bấm ô chọn nhiều rồi tải lại ngay: không mất', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'tim-tro');
    await put(form, 'amenities', ['Bếp']);
    await page.waitForTimeout(500);
    await page.reload();
    await x.ready(page);
    x.same((await snapshot(form)).amenities, ['Bếp'], 'Tiện nghi sau khi tải lại');
    await form.locator('label').filter({ has: page.locator('[name=amenities][value="Bếp"]') }).first().click();
    await page.waitForTimeout(500);
    await page.reload();
    await x.ready(page);
    x.same((await snapshot(form)).amenities, undefined, 'Đã bỏ chọn thì tải lại cũng không chọn');
  }],
  ['nháp tin miễn phí và tin tìm việc: quay lại đúng ô đang bật, ô đang ẩn', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'cong-nghe', { deviceType: 'Phụ kiện', condition: 'Như mới', price: '90' });
    await put(form, 'free', true);
    await x.go(page, '#/');
    await x.go(page, '#/dang-tin?cach=tu-dien');
    x.same([await form.locator('[name=free]').isChecked(), await seen(form, 'price'), await form.locator('[name=deviceType]').inputValue()], [true, false, 'Phụ kiện'], 'Miễn phí bật, giá hiện, loại thiết bị');
    x.same((await send(x, page)).data.price, 0, 'Giá gửi từ nháp');
    await newPost(x, page, 'viec-lam', { jobKind: 'Tìm việc', jobType: 'Thời vụ' });
    await x.go(page, '#/');
    await x.go(page, '#/dang-tin?cach=tu-dien');
    x.same([await form.locator('[name=jobKind]').first().inputValue(), await seen(form, 'permit'), await seen(form, 'deadline')], ['Tìm việc', false, false], 'Loại tin, ô giấy phép, ô hạn nộp');
  }],
  ['chọn nhầm danh mục rồi chọn lại: mọi ô riêng còn nguyên, ô chọn nhiều không lẫn sang nhau', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    const form = await newPost(x, page, 'tim-tro', ROOM);
    const before = await snapshot(form);
    const pick = (slug) => form.locator('[name=category]').selectOption(slug);
    await pick('viec-lam');
    await put(form, 'jobKind', 'Tuyển người');
    await put(form, 'deadline', day(3));
    const [lang] = await form.locator('[name=languages]').evaluateAll((l) => l.map((e) => e.value));
    await put(form, 'languages', [lang]);
    await pick('gui-tien'); // không có giá
    await pick('');
    await pick('tim-tro');
    x.same(await snapshot(form), before, 'Quay lại Tìm trọ');
    await pick('viec-lam');
    const job = await snapshot(form);
    x.same([job.languages, job.jobKind, job.deadline], [[lang], ['Tuyển người'], [day(3)]], 'Quay lại Việc làm');
    await pick('tim-tro');
    await form.locator('label').filter({ has: page.locator('[name=amenities][value="Bếp"]') }).first().click();
    await pick('thanh-ly');
    await pick('tim-tro');
    x.same([...(await snapshot(form)).amenities].sort(), ['Thang máy', 'Wifi'], 'Ô vừa bỏ chọn');
  }],
  ['bỏ nháp: ô chọn nhiều về trống và chọn lại vẫn gửi đúng giá trị', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh });
    let form = await newPost(x, page, 'tim-tro', ROOM);
    await x.go(page, '#/');
    await x.go(page, '#/dang-tin?cach=tu-dien');
    await form.locator('[data-discard]').click();
    form = await newPost(x, page, 'tim-tro');
    const clean = await snapshot(form);
    x.same([clean.amenities, clean.roomType, clean.deposit, clean.price], [undefined, [''], [''], ['']], 'Form sau khi bỏ nháp');
    await putAll(form, { ...ROOM, amenities: ['Bếp'] });
    x.same((await send(x, page)).data.category_data.amenities, ['Bếp'], 'Tiện nghi gửi lên');
  }],
  ...[['zh-CN', 'tiếng Trung'], ['en', 'tiếng Anh']].flatMap(([lang, name]) => [
    [`${name}: form, bộ lọc, danh sách, trang tin không sót tiếng Việt`, async (x) => {
      const listings = latin(x);
      const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh, lang });
      const bad = [];
      const look = async (where, sel) => { for (const text of await vietnamese(page, sel)) bad.push(`${where}: ${text}`); };
      const form = page.locator('form[data-post]');
      for (const [slug, more = {}] of FORMS) {
        await form.locator('[name=category]').selectOption(slug);
        await putAll(form, more);
        await form.locator('[type=submit]').click(); // để đọc cả lời báo lỗi
        await look(`form ${slug} ${JSON.stringify(more)}`, 'form[data-post]');
      }
      for (const slug of ['tim-tro', 'viec-lam', 'thanh-ly', 'rao-vat']) {
        await x.go(page, `#/danh-muc/${slug}`);
        await openFilters(page);
        await look(`bộ lọc ${slug}`, '#sheet[open]');
        await page.keyboard.press('Escape');
        await look(`chip ${slug}`, `#main nav.chips, #main [data-open-filters]`);
      }
      await x.go(page, `#/danh-muc/tim-tro?${new URLSearchParams({ roomType: 'Giường tầng trên', amenities: 'Điều hòa', utilities: 'Tính theo đồng hồ', moveIn: day(3) })}`);
      await shows(x, page, [TRO.tren], 'Bốn bộ lọc cùng lúc');
      await look('danh sách đang lọc', '#main');
      await x.go(page, '#/kham-pha?tab=mua-ban&free=1');
      await look('danh sách miễn phí', '#main [data-results]');
      for (const key of listings) { await x.go(page, `#/tin/${key}`); await look(`trang tin ${key.slice(-3)}`, '#main'); }
      x.ok(!bad.length, `${bad.length} chỗ còn tiếng Việt:\n${[...new Set(bad)].slice(0, 25).join('\n')}`);
    }],
    [`${name}: giá trị gửi lên vẫn là tiếng Việt, người dùng tiếng khác lọc ra`, async (x) => {
      latin(x);
      const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh, lang });
      await newPost(x, page, 'tim-tro', { ...ROOM, title: 'Cross language room' });
      const { data, id: key } = await send(x, page);
      x.same([data.category_data.roomType, data.category_data.utilities, [...data.category_data.amenities].sort()], [ROOM.roomType, ROOM.utilities, [...ROOM.amenities].sort()], 'Giá trị gửi lên');
      for (const other of ['vi', 'zh-CN', 'en'].filter((l) => l !== lang)) {
        const viewer = await x.open('#/danh-muc/tim-tro', { lang: other });
        await filter(viewer, { roomType: 'Giường tầng trên', amenities: 'Bếp' });
        await shows(x, viewer, [key, TRO.tren], `Lọc bằng ${other}`);
        await main(viewer, `[data-results] a[href="#/tin/${key}"]`).click();
        await main(viewer, 'h1:has-text("Cross language room")').waitFor(); // h1 là trang tin; thẻ trong danh sách cũng ghi tên này
        x.same((await mainText(viewer)).includes('Giường tầng trên'), other === 'vi', `Trang tin bằng ${other} ghi loại giường tiếng Việt`);
      }
      const typed = await x.open('#/danh-muc/tim-tro?q=giuong%20tang%20tren', { lang });
      await shows(x, typed, [key, TRO.tren], 'Gõ tiếng Việt khi giao diện là tiếng khác');
    }],
  ]),
  ...['vi', 'zh-CN', 'en'].map((lang) => [`form, bộ lọc, trang tin không tràn ngang ở 320, 360, 390, 1280 (${lang}); có tên, đủ tương phản, đủ chỗ chạm`, async (x) => {
    const listings = latin(x);
    listings.push(x.s.addListing({ owner_id: WHO.lan, category_id: 'tim-tro', title: LONG, price: 1234567890, area: 'peninsula', category_data: { roomType: 'Giường đơn', deposit: LONG, utilities: 'Tính theo đồng hồ', utilitiesNote: LONG, moveIn: day(4), terms: LONG } }));
    listings.push(x.s.addListing({ owner_id: WHO.lan, category_id: 'viec-lam', title: LONG, price: 1, category_data: { jobKind: 'Tìm việc', jobType: 'Toàn thời gian', board: 'Bao ăn ở', workHours: LONG, dayOff: LONG, position: LONG } }));
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.minh, lang });
    const bad = [];
    const widths = async (where, probe) => { for (const width of [320, 360, 390, 1280]) { await page.setViewportSize({ width, height: 800 }); for (const line of await page.evaluate(probe)) bad.push(`${where} ${width}px ${line}`); } await page.setViewportSize({ width: 390, height: 800 }); };
    const once = async (where, sel) => { for (const line of [...await page.evaluate(nameless), ...(await page.evaluate(contrast)).low, ...await page.evaluate(small, sel)]) bad.push(`${where} ${line}`); };
    const form = page.locator('form[data-post]');
    for (const [slug, more = {}] of FORMS) {
      await form.locator('[name=category]').selectOption(slug);
      await putAll(form, more);
      await form.locator('[type=submit]').click();
      await widths(`form ${slug}`, sideways);
      await once(`form ${slug}`, 'form[data-post]');
    }
    for (const slug of ['tim-tro', 'viec-lam', 'thanh-ly']) {
      await x.go(page, `#/danh-muc/${slug}`);
      await openFilters(page);
      await widths(`bộ lọc ${slug}`, sheetSideways);
      await once(`bộ lọc ${slug}`, '#sheet[open]');
      await page.keyboard.press('Escape');
      await widths(`danh sách ${slug}`, sideways);
    }
    for (const key of listings) { await x.go(page, `#/tin/${key}`); await widths(`trang tin ${key.slice(-3)}`, sideways); await once(`trang tin ${key.slice(-3)}`, '#main'); }
    x.ok(!bad.length, `${bad.length} chỗ:\n${[...new Set(bad)].slice(0, 25).join('\n')}`);
  }]),
];
