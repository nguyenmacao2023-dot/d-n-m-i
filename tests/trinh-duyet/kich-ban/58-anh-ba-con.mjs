// "Gửi ảnh cho chỗ này": bà con chụp giúp nơi chưa có ảnh, quản trị viên duyệt rồi mới hiện.
import { WHO, id } from '../may-chu-gia.mjs';

const NOI = 'goat-bakers'; // một nơi chưa có ảnh; nơi này có ảnh rồi thì đổi nơi khác
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

export default [
  ['khách: trang nơi chưa có ảnh có nút gửi, bấm thì được mời đăng nhập; danh sách nhờ chụp tìm được nơi đó', async (x) => {
    const page = await x.open('#/gop-anh');
    await page.locator('#main [data-help-row]').first().waitFor();
    // Phần lớn chỗ thiếu ảnh là quán ăn, quán Việt: đưa lên đầu.
    x.ok(!(await page.locator('#main [data-help-row]').first().innerText()).includes(x.t('noi.cat.mall')), 'Trung tâm thương mại đang đứng trước quán ăn');
    await page.fill('#main [data-help-search]', 'Goat Bakers');
    const rows = page.locator('#main [data-help-row]');
    await x.until(async () => (await rows.count()) === 1, 'Tìm theo tên không ra đúng một nơi');
    await rows.first().click();
    await page.locator('#main [data-shot]').click();
    await page.locator('#sheet [name=password], dialog [name=password]').first().waitFor();
  }],
  ['gửi ảnh, chờ duyệt thì chưa hiện; duyệt rồi thì ai cũng thấy và nơi đó ra khỏi danh sách nhờ chụp', async (x) => {
    const page = await x.open(`#/dia-diem/${NOI}`, { user: WHO.lan });
    await page.locator('#main [data-shot]').click();
    const form = page.locator('[data-shot-form]');
    await form.locator('[type=submit]').click();
    x.same(await form.locator('.error').innerText(), x.t('shot.need'), 'Chưa chọn ảnh mà vẫn gửi');
    await form.locator('input[type=file]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG });
    await form.locator('[data-previews] img').waitFor();
    await form.locator('[type=submit]').click();
    await x.until(() => x.s.db.shots.length === 1, 'Máy chủ không nhận được ảnh');
    x.ok(x.s.db.shots[0].path.startsWith(`${WHO.lan}/`) && x.s.db.shots[0].place_id === NOI, 'Ảnh gửi sai chỗ');
    const guest = await x.open(`#/dia-diem/${NOI}`);
    await guest.locator('#main [data-shot]').waitFor();
    x.same(await guest.locator('#main .noi-shot').count(), 0, 'Ảnh chưa duyệt đã hiện');

    const boss = await x.open('#/quan-tri?tab=dia-diem', { user: WHO.sep });
    const card = boss.locator('#main [data-shot-card]');
    await card.waitFor();
    x.ok((await card.innerText()).includes('Goat Bakers') && (await card.locator('img').count()) === 1, 'Thẻ duyệt thiếu tên nơi hoặc ảnh');
    await card.locator('[data-shot-show]').click();
    await x.until(() => x.s.db.shots[0].is_shown, 'Bấm cho hiện mà không hiện');
    await x.until(async () => (await card.count()) === 0, 'Duyệt xong thẻ vẫn còn');

    const after = await x.open(`#/dia-diem/${NOI}`);
    await after.locator('#main .noi-shot img').waitFor();
    x.ok((await after.locator('#main .noi-shot figcaption').innerText()).includes(x.t('shot.credit')), 'Không ghi là ảnh bà con gửi');
    await x.go(after, '#/gop-anh');
    await after.fill('#main [data-help-search]', 'Goat Bakers');
    await x.until(async () => (await after.locator('#main [data-help-row]').count()) === 0, 'Có ảnh rồi mà vẫn nhờ chụp');
  }],
  ['quản trị viên bỏ ảnh không đạt', async (x) => {
    x.s.db.shots.push({ id: id(770), place_id: NOI, place_name: 'Goat Bakers', user_id: WHO.lan, path: `${WHO.lan}/x.jpg`, is_shown: false, created_at: new Date().toISOString() });
    const boss = await x.open('#/quan-tri?tab=dia-diem', { user: WHO.sep });
    await boss.locator('#main [data-shot-card] [data-shot-drop]').click();
    await x.until(() => x.s.db.shots.length === 0, 'Ảnh không bị bỏ');
  }],
];
