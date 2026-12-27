// Hỏi lại trước khi gửi: số điện thoại đúng chưa, có muốn gắn vị trí không (js/ui/last-check.js).
import { openWithout } from '../thao-tac.mjs';
import { WHO } from '../may-chu-gia.mjs';

const HERE = { latitude: 22.20471, longitude: 113.54812 };
const NEAR = { lat: 22.206, lng: 113.547 };
const box = (page) => page.locator('[data-last-check]');
const allowGps = async (page) => { await page.context().grantPermissions(['geolocation']); await page.context().setGeolocation(HERE); };

export default [
  ['form đăng tin: Chọn trên bản đồ mở bản đồ Việt đã chia khu, chạm là cắm được ghim', async (x) => {
    const page = await x.open('#/dang-tin?category=thanh-ly', { user: WHO.lan, width: 1366, height: 800, store: { theme: 'dark' } });
    await x.more(page.locator('form[data-post]'));
    await page.locator('[data-pick-map]').click();
    const map = page.locator('[data-pinbox]');
    await map.locator('.vm-zone b').first().waitFor();
    x.same(await map.locator('img[src*="openstreetmap"]').count(), 0, 'Vẫn là bản đồ cũ');
    if (process.env.CHUP) await map.screenshot({ path: `${process.env.CHUP}/form-map.png` });
    await map.locator('[data-map]').click({ position: { x: 8, y: 150 } });
    await page.locator('[data-place-set] p').waitFor();
    x.same(await map.locator('.vm-pin').count(), 1, 'Chưa cắm được ghim');
    await map.locator('.vm-zone b').first().click();
    x.same(await map.locator('.vm-pin').count(), 1, 'Bấm tên khu làm mất ghim');
  }],
  ['đăng nhanh: quên ghi số thì điền ngay ở bảng hỏi lại, gắn vị trí gần đúng, điểm thật không gửi đi', async (x) => {
    const page = await x.open('#/dang-nhanh', { hoiLai: true });
    await allowGps(page);
    await page.fill('[data-quick] [name=body]', 'Thanh lý nồi cơm còn mới, lấy ở chỗ mình');
    await page.click('[data-quick] [type=submit]');
    const ask = box(page);
    if (process.env.CHUP) await page.screenshot({ path: `${process.env.CHUP}/hl-1.png` });
    x.ok((await ask.innerText()).includes(x.t('check.phoneNone')), 'Không nhắc là chưa ghi số');
    await ask.locator('[data-check-send]').click();
    x.same([await ask.locator('.error').innerText(), x.s.quick.length], [x.t('quick.badPhone'), 0], 'Chưa có số mà vẫn gửi');
    await ask.locator('[name=phone]').fill('6612 3456');
    await ask.locator('[data-yes]').click();
    await ask.locator('.vm-map .vm-zone b').first().waitFor(); // bản đồ đã chia khu, có tên khu
    await ask.locator('[data-check-send]').click();
    x.same([await ask.locator('.error').innerText(), x.s.quick.length], [x.t('check.placePick'), 0], 'Mở bản đồ mà chưa chọn điểm');
    await ask.locator('[data-here]').click();
    await ask.locator('[data-set] p').waitFor();
    x.ok((await ask.locator('[data-set]').innerText()).startsWith(x.t('room.nearSet')), 'Không báo đã đặt vùng gần đúng');
    await ask.locator('[data-check-send]').click();
    await x.until(() => x.s.quick.length === 1, 'Máy chủ chưa nhận tin');
    const [sent] = x.s.quick;
    x.same([sent.phone, sent.place.lat, sent.place.lng, sent.place.near, 'exact' in sent.place], ['66123456', NEAR.lat, NEAR.lng, true, false], 'Tin gửi lên');
    x.ok(sent.place.name, 'Không ghi tên khu');
    const boss = await x.open('#/duyet-tin', { user: WHO.sep });
    x.ok((await boss.locator('[data-pinned]').innerText()).includes(sent.place.name), 'Người duyệt không thấy vị trí');
    await x.go(boss, `#/dang-tin?nhanh=${sent.id}`);
    x.same(await boss.inputValue('[data-post] [name=place]'), sent.place.name, 'Form duyệt không điền sẵn vị trí');
  }],
  ['đăng nhanh: số ghi trong bài được điền sẵn để hỏi lại, chạm bản đồ chọn chính xác, bỏ vị trí được', async (x) => {
    const page = await x.open('#/dang-nhanh', { hoiLai: true, width: 360, height: 640, store: { theme: 'dark' } });
    await page.fill('[data-quick] [name=body]', 'Thanh lý nồi cơm còn mới, gọi 6688 1234 nhé');
    await page.click('[data-quick] [type=submit]');
    const ask = box(page);
    x.same([await ask.locator('[name=phone]').inputValue(), (await ask.locator('#check-phone-note').innerText())], ['6688 1234', x.t('check.phoneFound')], 'Số trong bài');
    await ask.locator('[data-yes]').click();
    await ask.locator('.vm-map .vm-zone b').first().waitFor();
    await ask.locator('[data-far=exact]').click();
    await ask.locator('[data-map]').click({ position: { x: 8, y: 150 } });
    await ask.locator('[data-set] p').waitFor();
    x.same(await ask.locator('.vm-pin').count(), 1, 'Chính xác phải là một ghim');
    if (process.env.CHUP) await page.screenshot({ path: `${process.env.CHUP}/hl-2.png` });
    await ask.locator('[data-far=near]').click();
    x.same(await ask.locator('.vm-pin').count(), 0, 'Gần đúng không được đặt ghim');
    x.ok(await page.evaluate(() => document.querySelector('.sheet').scrollWidth <= document.querySelector('.sheet').clientWidth), 'Bảng tràn ngang');
    await ask.locator('[data-no]').click();
    await ask.locator('[data-check-send]').click();
    await x.until(() => x.s.quick.length === 1, 'Máy chủ chưa nhận tin');
    x.same([x.s.quick[0].phone, x.s.quick[0].place ?? null], ['66881234', null], 'Bỏ vị trí mà vẫn gửi');
  }],
  ['đăng nhanh: đóng bảng hỏi lại thì chưa gửi, bài còn nguyên', async (x) => {
    const page = await x.open('#/dang-nhanh', { hoiLai: true });
    await page.fill('[data-quick] [name=body]', 'Thanh lý nồi cơm còn mới');
    await page.fill('[data-quick] [name=phone]', '66123456');
    await page.click('[data-quick] [type=submit]');
    await box(page).locator('.last-check-back').click();
    await box(page).waitFor({ state: 'detached' });
    x.same([x.s.quick.length, await page.inputValue('[data-quick] [name=body]'), await page.locator('[data-quick] [type=submit]').isEnabled()], [0, 'Thanh lý nồi cơm còn mới', true], 'Quay lại sửa');
  }],
  ['đăng tin thường: hỏi lại số và vị trí, tin trọ gắn chính xác vẫn được giữ', async (x) => {
    const page = await x.open('#/dang-tin?category=tim-tro', { user: WHO.lan, hoiLai: true });
    await allowGps(page);
    for (const [name, value] of [['title', 'Phòng riêng gần Ba Đèn'], ['description', 'Phòng sạch, có cửa sổ, vào ở ngay.'], ['price', '3500']]) await page.fill(`[data-post] [name=${name}]`, value);
    await page.selectOption('[data-post] [name=roomType]', 'Phòng riêng');
    await page.selectOption('[data-post] [name=utilities]', 'Đã gồm trong giá');
    await page.fill('[data-post] [name=deposit]', '1 tháng');
    await page.fill('[data-post] [name=moveIn]', await page.evaluate(() => new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)));
    await page.fill('[data-post] [name=phone]', '');
    await page.locator('[data-post] [type=submit]').click();
    const ask = box(page);
    await ask.waitFor();
    await ask.locator('[name=phone]').fill('66123456');
    await ask.locator('[data-yes]').click();
    await ask.locator('[data-far=exact]').click();
    await ask.locator('[data-here]').click();
    await ask.locator('[data-set] p').waitFor();
    const before = x.s.db.listings.length;
    await ask.locator('[data-check-send]').click();
    await x.until(() => x.s.db.listings.length === before + 1, 'Tin chưa được đăng');
    const { place } = x.s.db.listings.at(-1).category_data;
    x.same([place.lat, place.lng, place.exact], [HERE.latitude, HERE.longitude, true], 'Vị trí của tin');
  }],
  ['web chính tắt phần vị trí: đăng nhanh chỉ hỏi số, không hỏi vị trí', async (x) => {
    const page = await openWithout(x, 'viTriNhanh', '#/dang-nhanh', { hoiLai: true, user: WHO.lan });
    await page.fill('[data-quick] [name=body]', 'Thanh lý nồi cơm còn mới');
    await page.fill('[data-quick] [name=phone]', '66123456');
    await page.click('[data-quick] [type=submit]');
    await box(page).waitFor();
    x.same(await box(page).locator('[data-check-place]').count(), 0, 'Hỏi vị trí khi máy chủ chưa nhận được');
  }],
];
