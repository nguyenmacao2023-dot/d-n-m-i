// Tem dán cửa có mã QR: ai thấy liên kết, ai mở được, quán chưa xác minh bị từ chối, mã QR dẫn đúng trang, in ra chỉ có tem.
import { WHO, STORE } from '../may-chu-gia.mjs';
import { LIVE } from '../khung.mjs';
import { main } from '../thao-tac.mjs';

const PLACE = '00000000-0000-4000-8000-000000000753';
const add = (x, more = {}) => x.s.db.places.push({ id: PLACE, user_id: WHO.lan, name: 'Quán bún chả thử', kind: 'quan-an', about: 'Bún chả', area: 'peninsula', address: 'Rua 1', latitude: 22.1972, longitude: 113.5432, photo: null, ask: null, checked_at: null, seen_at: null, status: 'approved', reply: '', created_at: new Date().toISOString(), ...more });
const shop = (x) => x.s.db.stores.find((s) => s.id === STORE);
const link = (page, kind, id) => page.locator(`#main a[href="#/to-roi/${kind}/${id}"]`).count();
/** Đúng đường vẽ của mã QR cho địa chỉ phải có. */
const encodes = (page, url) => page.evaluate(async (text) => {
  const { qrPath } = await import('/js/core/qr.js');
  return document.querySelector('#main .tem svg path').getAttribute('d') === qrPath(text).d;
}, url);
const refused = async (x, page) => {
  await page.locator('#main').getByText(x.t('tem.gone')).waitFor();
  x.same(await page.locator('#main .tem').count(), 0, 'Không được có tem');
};

export default [
  ['liên kết ở trang cửa hàng: chỉ chủ quán đã xác minh và quản trị viên thấy', async (x) => {
    for (const [user, want, who] of [[WHO.quan, 1, 'Chủ quán'], [WHO.sep, 1, 'Quản trị viên'], [WHO.minh, 0, 'Người khác'], [null, 0, 'Khách']]) {
      const page = await x.open(`#/cua-hang/${STORE}`, { user });
      x.same(await link(page, 'tem-cua-hang', STORE), want, who);
    }
    shop(x).is_verified = false;
    for (const user of [WHO.quan, WHO.sep]) {
      const page = await x.open(`#/cua-hang/${STORE}`, { user });
      x.same(await link(page, 'tem-cua-hang', STORE), 0, 'Quán chưa xác minh');
      if (user === WHO.quan) x.same(await link(page, 'cua-hang', STORE), 1, 'Tờ rơi vẫn còn');
    }
    Object.assign(shop(x), { is_verified: true, is_hidden: true });
    const page = await x.open(`#/cua-hang/${STORE}`, { user: WHO.quan });
    x.same(await link(page, 'tem-cua-hang', STORE), 0, 'Quán đã ẩn');
  }],
  ['tem của quán: chủ và quản trị viên mở được, mã QR đúng địa chỉ; người khác, quán chưa xác minh hay đã ẩn thì từ chối', async (x) => {
    const page = await x.open(`#/cua-hang/${STORE}`, { user: WHO.quan });
    await main(page, `a[href="#/to-roi/tem-cua-hang/${STORE}"]`).click();
    await main(page, '.tem').waitFor();
    const site = await page.evaluate(() => location.origin);
    x.ok(await encodes(page, `${site}/#/cua-hang/${STORE}`), 'Mã QR của quán');
    const boss = await x.open(`#/to-roi/tem-cua-hang/${STORE}`, { user: WHO.sep });
    await main(boss, '.tem').waitFor();
    for (const user of [WHO.minh, null]) await refused(x, await x.open(`#/to-roi/tem-cua-hang/${STORE}`, { user }));
    await x.go(page, '#/to-roi/tem-cua-hang/khong-co');
    await refused(x, page);
    for (const change of [{ is_verified: false }, { is_verified: true, is_hidden: true }]) {
      Object.assign(shop(x), change);
      for (const user of [WHO.quan, WHO.sep]) await refused(x, await x.open(`#/to-roi/tem-cua-hang/${STORE}`, { user }));
    }
  }],
  ['trên web chính mã QR mở địa chỉ riêng của quán; chữ trên tem không đổi theo ngôn ngữ, không ghi "Đã xác minh"', async (x) => {
    let first = null;
    for (const lang of ['vi', 'zh-CN', 'en']) {
      const page = await x.open(`#/to-roi/tem-cua-hang/${STORE}`, { user: WHO.quan, host: LIVE, lang, width: 320 });
      await main(page, '.tem').waitFor();
      x.ok(await encodes(page, `https://${LIVE}/cua-hang/${STORE}`), 'Địa chỉ gửi đi');
      const words = await main(page, '.tem').innerText();
      for (const part of ['Quán đã có mặt trên', 'Chợ Việt Macao', '本店已登上澳門越南人社區網站', 'Quét để xem quán', '掃碼查看本店']) x.ok(words.includes(part), `${lang}: thiếu "${part}"`);
      x.ok(!/xác minh|核實|verified/i.test(words), 'Không ghi "Đã xác minh"');
      first ??= words;
      x.same(words, first, `${lang}: chữ trên tem`);
      x.ok((await main(page, '[data-print]').innerText()).includes(x.t('tem.print', {}, lang)), `${lang}: nút in`);
      // Màn hẹp: không tràn ngang, chữ không bị cắt khỏi ô vuông.
      x.same(await page.evaluate(() => { const m = document.querySelector('.tem-mat'); return [document.documentElement.scrollWidth > innerWidth, m.scrollHeight > m.clientHeight, m.scrollWidth > m.clientWidth]; }), [false, false, false], `${lang}: tràn`);
    }
  }],
  ['in: chỉ còn tem vuông 10 × 10 cm trên một trang; nút In tem gọi bảng in', async (x) => {
    const page = await x.open(`#/to-roi/tem-cua-hang/${STORE}`, { user: WHO.quan });
    await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed += 1; }; });
    await main(page, '[data-print]').click();
    x.same(await page.evaluate(() => window.printed), 1, 'Số lần in');
    await page.emulateMedia({ media: 'print' });
    const box = await main(page, '.tem-mat').boundingBox();
    x.same([box.x, box.y, Math.round(box.width), Math.round(box.height)], [0, 0, 378, 378], 'Cỡ in (100mm = 378 điểm)');
    for (const sel of ['#nav', '#main .topbar', '#main [data-print]', '#main [data-action=copy]']) x.ok(!(await page.locator(sel).isVisible()), `Còn in ra: ${sel}`);
    const pdf = (await page.pdf({ format: 'A4' })).toString('latin1');
    x.same(pdf.match(/\/Type\s*\/Page\b/g)?.length, 1, 'Số trang');
  }],
  ['nơi trên bản đồ: người thêm và quản trị viên in được, mã QR đúng; người khác, khách, nơi chờ duyệt hay đã ẩn thì không', async (x) => {
    add(x);
    for (const user of [WHO.lan, WHO.sep]) {
      const page = await x.open(`#/ban-do/${PLACE}`, { user });
      await main(page, `a[href="#/to-roi/tem-ban-do/${PLACE}"]`).click();
      await main(page, '.tem').waitFor();
      x.ok(await encodes(page, `${await page.evaluate(() => location.origin)}/#/ban-do/${PLACE}`), 'Mã QR của nơi');
    }
    for (const user of [WHO.minh, null]) {
      const page = await x.open(`#/ban-do/${PLACE}`, { user });
      await main(page, '[data-action=report]').waitFor();
      x.same(await link(page, 'tem-ban-do', PLACE), 0, 'Liên kết với người khác');
      await x.go(page, `#/to-roi/tem-ban-do/${PLACE}`);
      await refused(x, page);
    }
    for (const change of [{ status: 'pending' }, { status: 'approved', is_hidden: true }]) {
      Object.assign(x.s.db.places.find((p) => p.id === PLACE), change);
      for (const user of [WHO.lan, WHO.sep]) await refused(x, await x.open(`#/to-roi/tem-ban-do/${PLACE}`, { user }));
    }
  }],
  ['nơi trên bản đồ không phải quán (công viên, hội nhóm, người làm tại nhà) thì tem ghi "Nơi này", không ghi "Quán"; quán ăn vẫn ghi "Quán"', async (x) => {
    add(x);
    const place = x.s.db.places.find((p) => p.id === PLACE);
    const words = async () => { const page = await x.open(`#/to-roi/tem-ban-do/${PLACE}`, { user: WHO.lan }); await main(page, '.tem').waitFor(); return main(page, '.tem').innerText(); };
    const SHOP = ['Quán đã có mặt trên', '本店已登上澳門越南人社區網站', 'Quét để xem quán', '掃碼查看本店'];
    const PLAIN = ['Nơi này đã có mặt trên', '此處已登上澳門越南人社區網站', 'Quét để xem nơi này', '掃碼查看詳情'];
    for (const [change, want, not, name] of [[{}, SHOP, PLAIN, 'quán ăn'], [{ kind: 'cong-vien' }, PLAIN, SHOP, 'công viên'], [{ kind: 'cong-dong' }, PLAIN, SHOP, 'hội nhóm'], [{ kind: 'loai-moi-sau-nay' }, PLAIN, SHOP, 'loại chưa biết'], [{ kind: 'quan-an', is_home: true }, PLAIN, SHOP, 'nấu tại nhà']]) {
      Object.assign(place, change);
      const text = await words();
      for (const part of [...want, 'Chợ Việt Macao']) x.ok(text.includes(part), `${name}: thiếu "${part}"`);
      for (const part of not) x.ok(!text.includes(part), `${name}: còn ghi "${part}"`);
    }
  }],
];
