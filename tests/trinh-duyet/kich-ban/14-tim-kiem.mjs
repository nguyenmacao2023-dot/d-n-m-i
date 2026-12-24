// Tìm kiếm: khớp trọn từ lên trước, khu vực và loại hình đã chọn cũng tìm được (phát hiện 4-1, 4-2 trong docs/AUDIT_REPORT.md).
import { WHO } from '../may-chu-gia.mjs';

const DAY = 86400000;
const names = (page, sel = '#main .row-card h3') => page.locator(sel).allInnerTexts();
const add = (x, title, more = {}) => x.s.addListing({ owner_id: WHO.lan, category_id: 'thanh-ly', title, description: 'Mô tả của tin thử này', price: 100, ...more });
const ago = (n) => new Date(Date.now() - n * DAY).toISOString();

export default [
  ['tìm "phở": tin có chữ phở đứng trước phòng và iPhone, tổng số không đổi (4-1)', async (x) => {
    ['Phòng gần chợ', 'iPhone 13 cũ', 'Phòng có máy lạnh'].forEach((title, i) => add(x, title, { published_at: ago(i) }));
    add(x, 'Phở bò tái', { published_at: ago(20) });
    let total = null;
    for (const q of ['phở', 'pho']) {
      const page = await x.open(`#/kham-pha?tab=mua-ban&q=${encodeURIComponent(q)}`);
      const found = await names(page, '#main [data-results] article h3, #main [data-results] article h2');
      const last = found.findLastIndex((n) => /phở/i.test(n));
      const first = found.findIndex((n) => /phòng|iphone/i.test(n));
      x.ok(found.includes('Phở bò tái') && first > last, `Thứ tự khi tìm "${q}": ${found.join(' | ')}`);
      const n = Number((await page.locator('#main .result-count').innerText()).match(/\d+/)[0]);
      x.ok(n >= 4 && n === (total ?? n), `Tổng số tin khi tìm "${q}": ${n}, lần trước ${total}`);
      total = n;
    }
  }],
  ['tìm rồi Tải thêm: đủ mọi tin, không tin nào lặp; chọn xếp theo giá thì theo giá (4-1)', async (x) => {
    for (let n = 0; n < 9; n += 1) add(x, `Phòng số ${n}`, { published_at: ago(n), price: 50 + n });
    for (let n = 0; n < 9; n += 1) add(x, `Phở số ${n}`, { published_at: ago(10 + n), price: 20 + n });
    const page = await x.open('#/danh-muc/thanh-ly?q=pho');
    for (let i = 0; i < 6; i += 1) { const more = page.locator('#main a.btn-block[data-replace]'); if (!await more.count()) break; const before = (await names(page)).length; await more.click(); await x.until(async () => (await names(page)).length > before, 'Tải thêm không ra thêm'); }
    const found = await names(page);
    x.same([found.length, new Set(found).size, found.slice(0, 9).every((n) => n.startsWith('Phở')), found[0], found[9]], [18, 18, true, 'Phở số 0', 'Phòng số 0'], 'Danh sách sau khi tải hết');
    await x.go(page, '#/danh-muc/thanh-ly?q=pho&sort=gia_giam');
    x.same((await names(page))[0], 'Phòng số 8', 'Giá cao tới thấp');
  }],
  ['Dành cho bạn: tìm thì bài và tin khớp trọn từ cũng lên trước (4-1)', async (x) => {
    add(x, 'Phòng mới đăng', { published_at: ago(0) });
    add(x, 'Phở cuốn', { published_at: ago(9) });
    x.s.addPost({ author_id: WHO.lan, content: 'Phong cảnh Coloane đẹp quá', visibility: 'public' });
    const page = await x.open('#/kham-pha?q=pho');
    const text = await page.locator('#main [data-results]').innerText();
    x.ok(text.indexOf('Phở cuốn') >= 0 && text.indexOf('Phở cuốn') < text.indexOf('Phòng mới đăng') && text.indexOf('Phở cuốn') < text.indexOf('Phong cảnh Coloane'), `Thứ tự: ${text}`);
  }],
  ['gõ khu vực và loại hình ra tin dù tiêu đề không nhắc lại; "bàn" không ra việc Bán thời gian (4-2)', async (x) => {
    add(x, 'Phụ quán buổi tối', { category_id: 'viec-lam', area: 'coloane', category_data: { jobKind: 'Tuyển người', jobType: 'Bán thời gian' } });
    add(x, 'Máy Samsung cũ', { category_id: 'cong-nghe', area: 'cotai', category_data: { deviceType: 'Điện thoại', condition: 'Đã qua sử dụng' } });
    const find = async (q) => { const page = await x.open(`#/kham-pha?tab=mua-ban&q=${encodeURIComponent(q)}`); return names(page, '#main [data-results] article h3, #main [data-results] article h2'); };
    x.ok((await find('việc coloane')).includes('Phụ quán buổi tối'), 'việc coloane');
    x.ok((await find('bán thời gian')).includes('Phụ quán buổi tối'), 'bán thời gian');
    x.ok((await find('điện thoại cotai')).includes('Máy Samsung cũ'), 'điện thoại cotai');
    x.ok(!(await find('bàn')).includes('Phụ quán buổi tối'), 'bàn');
  }],
];
