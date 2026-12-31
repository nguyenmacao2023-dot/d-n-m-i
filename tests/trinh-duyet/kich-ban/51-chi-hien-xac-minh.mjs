// Bản đồ và "Macao theo buổi / về đêm" chỉ hiện chỗ có ảnh; chỗ chưa xác minh ghi rõ. Chỗ còn lại ẩn đi, liên kết thẳng vẫn mở được.
import { WHO, id } from '../may-chu-gia.mjs';

const PHOTO = 'assets/photos/macao/dd-mgm-nho.webp';
const add = (x, n, name, more) => x.s.db.places.push({ id: id(n), user_id: WHO.lan, name, kind: 'quan-an', about: 'Bún chả', area: 'peninsula', address: 'Rua 1', latitude: 22.1972, longitude: 113.5432, photo: null, ask: null, checked_at: null, seen_at: null, status: 'approved', reply: '', created_at: new Date().toISOString(), ...more });
const names = (page) => page.locator('#main [data-card] .vm-name').allInnerTexts();
const cards = (page) => page.locator('#main .nv-card').evaluateAll((all) => all.map((c) => ({ name: c.querySelector('h3').textContent, photo: Boolean(c.querySelector('.nv-thumb img')) })));

export default [
  ['bản đồ: chỗ có ảnh mới hiện, chưa kiểm tra thì ghi rõ; liên kết thẳng tới chỗ đang ẩn vẫn mở được', async (x) => {
    const now = new Date().toISOString();
    add(x, 751, 'Đủ cả hai', { photo: PHOTO, checked_at: now }); add(x, 752, 'Thiếu ảnh', { checked_at: now, latitude: 22.198 }); add(x, 753, 'Chưa kiểm tra', { photo: PHOTO, latitude: 22.199 });
    const page = await x.open('#/ban-do');
    const list = await names(page);
    x.ok(list.includes('Đủ cả hai') && !list.includes('Thiếu ảnh') && list.includes('Chưa kiểm tra'), `Danh sách sai: ${list}`);
    x.ok((await page.locator('#main [data-card]').filter({ hasText: 'Chưa kiểm tra' }).innerText()).includes(x.t('vm.status.community')), 'Thẻ không ghi là chưa kiểm tra');
    x.ok((await page.locator('#main').innerText()).includes(x.t('vm.shownRule')), 'Không nói cho người xem biết vì sao');
    await x.go(page, `#/ban-do/${id(752)}`);
    await page.locator('#main .law-title').filter({ hasText: 'Thiếu ảnh' }).waitFor();
  }],
  ['theo buổi và về đêm: thẻ nào cũng có ảnh, trang của nơi có ảnh ghi tên người chụp', async (x) => {
    for (const path of ['#/macao-theo-gio/sang', '#/macao-theo-gio/chieu', '#/macao-ve-dem']) {
      const page = await x.open(path);
      await page.locator('#main .nv-card').first().waitFor();
      const without = (await cards(page)).filter((c) => !c.photo).map((c) => c.name);
      x.same(without, [], `${path} còn thẻ không ảnh`);
    }
    const page = await x.open('#/dia-diem/galaxy-macau');
    await page.locator('#main .vm-hero img').waitFor();
    x.ok((await page.locator('#main .noi-shot figcaption').innerText()).includes('CC'), 'Thiếu tên người chụp và giấy phép');
  }],
];
