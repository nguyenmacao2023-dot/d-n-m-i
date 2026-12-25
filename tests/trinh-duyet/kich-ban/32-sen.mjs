// Chú mèo Sen nổi trên màn hình: không đè nút quan trọng, kéo được, nhớ chỗ, né khi gõ, bốn lựa chọn và các trò chơi.
import { WHO, TIN } from '../may-chu-gia.mjs';

const MAIN = ['#/', '#/song-o-macao', '#/kham-pha', '#/tai-khoan', '#/danh-muc/viec-lam', '#/ty-gia'];
/** Chỗ sai của Sen: ra ngoài màn hình, hoặc đè thanh dưới, nút Đăng. */
const faults = () => {
  const pet = [...document.querySelectorAll('.sen-pet')].filter((e) => e.getClientRects().length);
  if (pet.length !== 1) return [`thấy ${pet.length} con mèo`];
  const a = pet[0].getBoundingClientRect(), bad = [];
  if (a.left < 0 || a.right > innerWidth + 0.5 || a.top < 0 || a.bottom > innerHeight) bad.push('ra ngoài màn hình');
  for (const e of document.querySelectorAll('.bottom-nav, .has-fab .nav-post > span')) {
    const b = e.getBoundingClientRect();
    if (b.width && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5) bad.push(`đè lên ${e.className || 'nút Đăng'}`);
  }
  return bad;
};
const menu = async (page, id) => { await page.click('.sen-pet'); await page.click(`.sen-menu [data-sen=${id}]`); };
const box = (page) => page.locator('.sen-pet').boundingBox();
async function drag(page, x, y) {
  const r = await box(page);
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 6 });
  await page.mouse.up();
}

export default [
  ...[320, 390].map((width) => [`mèo nằm trong màn hình, không đè thanh dưới và nút Đăng (${width} px)`, async (x) => {
    const bad = [];
    for (const lang of ['vi', 'zh-CN']) {
      const page = await x.open('#/', { user: WHO.sep, lang, width, height: 700 });
      for (const hash of MAIN) {
        await x.go(page, hash);
        for (const wrong of await page.evaluate(faults)) bad.push(`${lang} ${hash}: ${wrong}`);
      }
    }
    x.same(bad, [], 'Chỗ sai');
  }]),
  ['bản đồ và trang có thanh hành động: không có mèo', async (x) => {
    const page = await x.open(`#/tin/${TIN.nha}`, { user: WHO.lan });
    await page.locator('#main .action-bar').waitFor();
    x.same(await page.locator('.sen-pet:visible').count(), 0, 'Trang chi tiết tin');
    await x.go(page, '#/ban-do');
    x.same(await page.locator('.sen-pet:visible').count(), 0, 'Bản đồ');
  }],
  ['bấm mèo hiện bốn lựa chọn, Escape đóng; kéo đi thì nhớ chỗ, không bật bảng', async (x) => {
    const page = await x.open('#/', { user: WHO.sep });
    await page.click('.sen-pet');
    x.same(await page.locator('.sen-menu button:visible').count(), 4, 'Số lựa chọn');
    await page.keyboard.press('Escape');
    x.same(await page.locator('.sen-menu:visible').count(), 0, 'Không đóng được');
    await drag(page, 40, 300);
    x.same(await page.locator('.sen-menu:visible').count(), 0, 'Kéo mà lại mở bảng chọn');
    const at = await box(page);
    x.ok(at.x < 20 && at.y > 200 && at.y < 360, `Sau khi thả: ${JSON.stringify(at)}`);
    await page.reload();
    await page.locator('.sen-pet').waitFor();
    const again = await box(page);
    x.ok(Math.abs(again.y - at.y) < 3 && again.x < 20, `Không nhớ chỗ: ${JSON.stringify(again)}`);
    await menu(page, 'rest');
    await x.until(async () => (await box(page)).x < -10, 'Ngồi bên trái thì phải nép sang trái');
    await page.locator('.sen-pet').click({ position: { x: 60, y: 30 } });
    await drag(page, 380, 790);
    x.same(await page.evaluate(faults), [], 'Thả xuống đáy bên phải');
  }],
  ['đang gõ thì mèo nép sang mép, không che ô nhập', async (x) => {
    const page = await x.open('#/dang-tin', { user: WHO.lan });
    await page.locator('#main [name=description]').fill('Cho thuê phòng');
    const clear = () => { const a = document.querySelector('.sen-pet').getBoundingClientRect(); const b = document.activeElement.getBoundingClientRect(); return a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom; };
    await x.until(() => page.evaluate(clear), 'Mèo còn đè ô đang gõ');
    x.ok((await box(page)).x > 340, 'Mèo chưa nép ra mép');
  }],
  ['cho nghỉ: nhớ cả sau khi tải lại, chạm vào thì dậy', async (x) => {
    const page = await x.open('#/', { user: WHO.sep });
    await menu(page, 'rest');
    await page.locator('.sen.is-resting').waitFor({ state: 'attached' });
    await page.reload();
    await page.locator('.sen.is-resting').waitFor({ state: 'attached' });
    await page.locator('.sen-pet').click({ position: { x: 10, y: 30 } });
    await x.until(async () => await page.locator('.sen.is-resting').count() === 0, 'Chạm mà không dậy');
    x.same(await page.locator('.sen-menu:visible').count(), 0, 'Chạm để đánh thức không mở bảng chọn');
  }],
  ['hỗ trợ: mở hướng dẫn và đi tới đúng trang', async (x) => {
    const page = await x.open('#/');
    await menu(page, 'help');
    await page.click('#sheet [data-topic=bus] summary');
    await page.click('#sheet [data-topic=bus] a.btn');
    await page.waitForFunction(() => location.hash === '#/xe-buyt');
  }],
  ['chơi: cho ăn đủ ba con, ném len, đố tiếng Quảng', async (x) => {
    const page = await x.open('#/');
    await menu(page, 'play');
    await page.locator('#sheet [data-game]').first().waitFor();
    x.same(await page.locator('#sheet [data-game]').count(), 4, 'Số trò');
    await page.click('#sheet [data-game=feed]');
    for (let i = 0; i < 3; i++) await page.locator('#sheet .sen-fish').first().click();
    await page.getByText('Sen no rồi').waitFor();
    await page.click('#sheet [data-back]');
    await page.click('#sheet [data-game=pet]');
    await page.click('#sheet .sen-actor');
    await page.getByText('thích quá').waitFor();
    await page.click('#sheet [data-back]');
    await page.click('#sheet [data-game=yarn]');
    await page.locator('#sheet .sen-room').click({ position: { x: 300, y: 200 } });
    await page.getByText('Sen mang về rồi').waitFor();
    await page.click('#sheet [data-back]');
    await page.click('#sheet [data-game=quiz]');
    await page.click('#sheet .sen-option[data-ok="0"] >> nth=0');
    await page.getByText('Chưa đúng').waitFor();
    await page.click('#sheet .sen-option[data-ok="1"]');
    await page.getByText('Đúng rồi').waitFor();
    await page.click('#sheet [data-next]');
    x.same(await page.locator('#sheet .sen-option:not([disabled])').count(), 3, 'Câu mới');
  }],
];
