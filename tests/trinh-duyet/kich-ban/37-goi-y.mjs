// Gợi ý tin có sẵn cho người đang tìm: gửi, xem, bỏ qua, rút lại.
import { openWithout } from '../thao-tac.mjs';
import { WHO, TIN, STORE } from '../may-chu-gia.mjs';

const CAN = '00000000-0000-4000-8000-000000000901';
const setUp = (x, more = {}) => {
  x.s.addListing({ id: CAN, owner_id: WHO.minh, category_id: 'tim-tro', title: 'Cần thuê phòng riêng gần chợ Đỏ', price: 3500, area: 'peninsula', category_data: { roomKind: 'Cần thuê', payPer: 'tháng', roomType: 'Phòng riêng', wantFrom: '2027-01-03' }, ...more });
  Object.assign(x.s.db.listings.find((l) => l.id === TIN.nha).category_data, { roomKind: 'Cho thuê', payPer: 'tháng', moveIn: '2027-01-02' });
  x.s.addListing({ owner_id: WHO.lan, category_id: 'tim-tro', title: 'Giường tầng dưới ở Cotai', price: 5000, area: 'cotai', category_data: { roomKind: 'Cho thuê', payPer: 'tháng', roomType: 'Giường tầng dưới' } });
};
const box = (page) => page.locator('#main [data-offers]');

export default [
  ['người có phòng chọn tin đã đăng; người tìm được báo, xem thử, bỏ qua; người khác chỉ biết số lượng', async (x) => {
    setUp(x);
    const lan = await x.open(`#/tin/${CAN}`, { user: WHO.lan });
    await box(lan).locator('[data-offer-open]').click();
    const first = lan.locator('dialog[open] .offer-choice').first();
    await first.waitFor();
    x.same(await lan.locator('dialog[open] .offer-choice').count(), 2, 'Chỉ tin cho thuê được gửi, tin thanh lý thì không');
    x.ok((await first.innerText()).includes('Phòng riêng gần chợ Đỏ'), 'Tin hợp nhất phải đứng đầu');
    x.same(await first.locator('.offer-fits i:not(.is-ask)').count(), 4, 'Đúng khu, vừa tiền, đúng loại, kịp ngày');
    x.ok((await lan.locator('dialog[open] .offer-choice').last().innerText()).includes('1.500 MOP'), 'Nói rõ đắt hơn bao nhiêu');
    x.ok(await lan.evaluate(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth <= d.clientWidth; }), 'Bảng tràn ngang');
    await lan.locator('dialog[open] [name=message]').fill('Trống từ mùng 2 <b>nhé</b>');
    await lan.locator('dialog[open] [type=submit]').click();
    await x.toast(lan, x.t('offer.sent'));
    await box(lan).getByText(x.t('offer.sentTitle')).waitFor();
    x.same(x.s.db.offers.map((o) => [o.listing_id, o.message]), [[TIN.nha, 'Trống từ mùng 2 <b>nhé</b>']], 'Dữ liệu gửi');
    const hoa = await x.open(`#/tin/${CAN}`, { user: WHO.hoa });
    await box(hoa).getByText(x.t('offer.count', { n: 1 })).waitFor();
    x.ok(!(await box(hoa).innerText()).includes('Trống từ'), 'Lộ gợi ý cho người ngoài');
    const minh = await x.open('#/thong-bao', { user: WHO.minh });
    await minh.locator('#main [data-notif]').filter({ hasText: x.t('notif.listing_offer', { name: 'Nguyễn Thị Lan' }) }).click();
    await minh.waitForURL(`**/#/tin/${CAN}`);
    const item = box(minh).locator('[data-offer]');
    x.ok((await item.locator('.offer-say').innerText()).includes('<b>nhé</b>'), 'Lời nhắn phải là chữ thường');
    await item.locator('a.btn-primary').click();
    await minh.locator('#main .offer-strip').waitFor();
    x.ok(minh.url().includes(`/tin/${TIN.nha}`), 'Mở sai tin');
    await minh.locator('#main .offer-strip a').click();
    await box(minh).locator('[data-offer-no]').click();
    await box(minh).getByText(x.t('offer.none')).waitFor();
    x.same(x.s.db.offers[0].status, 'declined', 'Chưa ghi là bỏ qua');
    await x.go(lan, '#/');
    await x.go(lan, `#/tin/${CAN}`);
    await box(lan).getByText(x.t('offer.closedText')).waitFor();
    x.same(await box(lan).locator('button').count(), 0, 'Bị bỏ qua rồi thì không gửi lại');
  }],
  ['gửi cửa hàng, rút lại; chưa có gì để gửi thì chỉ lối đăng tin; khách được mời đăng nhập', async (x) => {
    setUp(x);
    const quan = await x.open(`#/tin/${CAN}`, { user: WHO.quan });
    await box(quan).locator('[data-offer-open]').click();
    await quan.locator('dialog[open]').getByText(x.t('offer.nothing')).waitFor(); // quán ăn không có phòng thì không gửi cho người tìm trọ
    x.s.addListing({ owner_id: WHO.quan, store_id: STORE, category_id: 'tim-tro', title: 'Phòng trên lầu quán', price: 3000, area: 'taipa', category_data: { roomKind: 'Cho thuê', payPer: 'tháng', roomType: 'Phòng riêng' } });
    await quan.keyboard.press('Escape');
    await box(quan).locator('[data-offer-open]').click();
    await quan.locator(`dialog[open] .offer-choice:has([value="s:${STORE}"])`).click();
    await quan.locator('dialog[open] [type=submit]').click();
    await box(quan).locator('[data-offer-undo]').waitFor();
    x.same(x.s.db.offers[0].store_id, STORE, 'Chưa gửi cửa hàng');
    await box(quan).locator('[data-offer-undo]').click();
    await box(quan).locator('[data-offer-open]').waitFor();
    x.same(x.s.db.offers[0].status, 'withdrawn', 'Chưa rút');
    const hoa = await x.open(`#/tin/${CAN}`, { user: WHO.hoa });
    await box(hoa).locator('[data-offer-open]').click();
    x.same(await hoa.locator('dialog[open] [data-picker] a').getAttribute('href'), '#/dang-tin?category=tim-tro', 'Lối đăng tin');
    const guest = await x.open(`#/tin/${CAN}`);
    await box(guest).locator('[data-offer-open]').click();
    await guest.locator('dialog[open]').getByText(x.t('offer.gate')).waitFor();
  }],
  ['người tìm đóng tin; tin cho thuê, tin đăng hộ và web chính tắt gợi ý thì không có khối gợi ý', async (x) => {
    setUp(x);
    x.s.addListing({ id: '00000000-0000-4000-8000-000000000902', owner_id: WHO.sep, category_id: 'tim-tro', title: 'Cần thuê hộ bạn mình', category_data: { roomKind: 'Cần thuê', roomType: 'Phòng riêng', proxy: true, seller: 'Bạn mình' } });
    x.s.db.offers.push({ id: '00000000-0000-4000-8000-000000000903', wanted_id: CAN, user_id: WHO.lan, listing_id: TIN.nha, store_id: null, message: '', status: 'new', created_at: new Date().toISOString() });
    const minh = await x.open(`#/tin/${CAN}`, { user: WHO.minh });
    await box(minh).locator('[data-action=set-available]').click();
    await x.until(() => !x.s.db.listings.find((l) => l.id === CAN).is_available, 'Chưa đóng tin');
    const lan = await x.open(`#/tin/${CAN}`, { user: WHO.lan });
    for (const id of [CAN, TIN.nha, '00000000-0000-4000-8000-000000000902']) { await x.go(lan, `#/tin/${id}`); await lan.locator('#main h1').first().waitFor(); x.same(await box(lan).count(), 0, id); }
    x.s.db.listings.find((l) => l.id === CAN).is_available = true;
    const live = await openWithout(x, 'goiY', `#/tin/${CAN}`, { user: WHO.lan });
    await live.locator('#main h1').first().waitFor();
    x.same(await box(live).count(), 0, 'Web chính chưa có database mà đã hiện');
  }],
];
