// So sánh tin và ghi chú riêng.
import { TIN, WHO } from '../may-chu-gia.mjs';
import { main, has, row } from '../thao-tac.mjs';

const room = (x, title, price, data = {}, more = {}) => x.s.addListing({ owner_id: WHO.minh, category_id: 'tim-tro', title, price, area: 'peninsula', category_data: { roomKind: 'Cho thuê', roomType: 'Phòng riêng', payPer: 'tháng', ...data }, ...more });
const cells = (page, label) => page.locator('#main .cmp [role=row]').filter({ has: page.locator('b', { hasText: label }) }).locator('[role=cell]').allInnerTexts();

export default [
  ['so sánh từ một tin: chỉ hiện tin cùng loại, đủ hai tin mới bấm được, bảng ghi đúng khác và giống, chỉ ra giá thấp nhất', async (x) => {
    const a = room(x, 'Phòng gần cầu', 3500, { amenities: ['Wifi', 'Bếp'] });
    const b = room(x, 'Phòng gần chợ', 2900);
    const page = await x.open(`#/tin/${a}`);
    await x.go(page, `#/tin/${b}`);
    await x.go(page, `#/tin/${TIN.xe}`);
    await x.go(page, `#/tin/${a}`);
    await main(page, '.for-me a[href^="#/so-sanh"]').click();
    await page.locator('#main .cmp-pick').waitFor();
    x.same([await page.locator('#main .cmp-pick').count(), await page.locator('#main .cmp-pick input').count(), await page.locator('#main .cmp-pick input:checked').count()], [1, 2, 1], 'Danh sách chọn');
    const go = main(page, '.cmp-pick .btn');
    x.ok(await go.isDisabled(), 'Mới có một tin');
    await page.locator(`#main input[value="${b}"]`).check();
    x.same(await go.innerText(), x.t('compare.goN', { n: 2 }), 'Nút');
    await go.click();
    await page.locator('#main .cmp-head').waitFor();
    x.same(await page.locator('#main .cmp-head a').evaluateAll((l) => l.map((e) => e.getAttribute('href'))), [`#/tin/${a}`, `#/tin/${b}`], 'Hai tin');
    x.same(await page.locator('#main .cmp-head article').evaluateAll((l) => l.map((e) => Boolean(e.querySelector('.cmp-best')))), [false, true], 'Giá thấp nhất');
    const amenities = await cells(page, 'Tiện nghi');
    x.ok(has(amenities[0], 'Wifi') && amenities[1] === x.t('compare.none'), `Tiện nghi: ${amenities}`);
    x.same(await page.locator(`#main .cmp[aria-label="${x.t('compare.same')}"] b`).allInnerTexts().then((l) => l.includes('Loại chỗ ở')), true, 'Loại chỗ ở giống nhau nằm ở phần Giống nhau');
  }],
  ['so sánh: nhiều nhất ba tin; tin đã hết không được khen rẻ; tin không còn thì nói rõ', async (x) => {
    const ids = [3000, 2000, 2500, 2700].map((p, i) => room(x, `Phòng ${i + 1}`, p));
    const page = await x.open(`#/tin/${ids[0]}`);
    for (const one of ids.slice(1)) await x.go(page, `#/tin/${one}`);
    await x.go(page, '#/so-sanh');
    for (const one of ids.slice(0, 3)) await page.locator(`#main input[value="${one}"]`).check();
    x.ok(await page.locator(`#main input[value="${ids[3]}"]`).isDisabled(), 'Đủ ba thì khóa ô còn lại');
    row(x, ids[1]).is_available = false;
    await x.go(page, `#/so-sanh?tin=${ids.slice(0, 3).join(',')}`);
    x.same(await page.locator('#main .cmp-head article').evaluateAll((l) => l.map((e) => Boolean(e.querySelector('.cmp-best')))), [false, false, true], 'Rẻ nhất trong tin còn');
    x.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Ba cột không được tràn ngang');
    row(x, ids[2]).status = 'sold';
    await x.go(page, '#/');
    await x.go(page, `#/so-sanh?tin=${ids.slice(0, 3).join(',')}`);
    await page.locator('#main').getByText(x.t('compare.some')).waitFor();
    row(x, ids[1]).status = 'sold';
    await x.go(page, '#/');
    await x.go(page, `#/so-sanh?tin=${ids.slice(0, 3).join(',')}`);
    await page.locator('#main').getByText(x.t('compare.gone')).waitFor();
    await x.go(page, '#/so-sanh?tin=../../x,abc');
    await page.locator('#main').getByText(x.t('compare.gone')).waitFor();
  }],
  ['ghi chú riêng: viết, sửa, xóa; hiện ở tin đã lưu và bảng so; không gửi lên máy chủ; người khác dùng chung máy không thấy', async (x) => {
    x.s.db.favorites.push({ user_id: WHO.quan, listing_id: TIN.nha, created_at: new Date().toISOString() });
    const page = await x.open(`#/tin/${TIN.nha}`, { user: WHO.quan });
    const write = async (text) => { await main(page, '[data-action=note]').click(); await page.locator('dialog[open] textarea').fill(text); await page.locator('dialog[open] [data-note-form] .btn').click(); };
    await write('Đã gọi, hẹn <b>6 giờ</b>');
    await x.toast(page, x.t('note.saved'));
    x.same(await main(page, '.note-text span').innerText(), 'Đã gọi, hẹn <b>6 giờ</b>', 'Chữ phải hiện nguyên văn');
    await x.go(page, '#/tai-khoan/da-luu');
    x.same(await main(page, '.noted .note-text span').innerText(), 'Đã gọi, hẹn <b>6 giờ</b>', 'Tin đã lưu');
    await write('');
    await x.toast(page, x.t('note.removed'));
    await x.go(page, `#/tin/${TIN.nha}`);
    x.same(await page.locator('#main .note-text').count(), 0, 'Đã xóa');
    await write('Giữ lại');
    await main(page, '.note-text').waitFor();
    const sent = JSON.stringify([x.s.log, x.s.db]);
    x.ok(!sent.includes('Giữ lại') && !sent.includes('6 giờ') && !sent.includes(encodeURIComponent('Giữ lại')), 'Ghi chú không được rời khỏi máy');
    x.same(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('ctm17:notes:'))), [`ctm17:notes:${WHO.quan}`], 'Tách theo người');
    const own = await x.open(`#/tin/${TIN.nha}`, { user: x.s.db.listings.find((l) => l.id === TIN.nha).owner_id });
    x.same(await own.locator('#main .for-me').count(), 0, 'Tin của mình thì không có');
  }],
];
