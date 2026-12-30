// Chú mèo Sen nổi trên màn hình: không đè nút quan trọng, kéo được, nhớ chỗ, né khi gõ, bốn lựa chọn và các trò chơi.
import { WHO, TIN } from '../may-chu-gia.mjs';

const MAIN = ['#/', '#/song-o-macao', '#/kham-pha', '#/tai-khoan', '#/danh-muc/viec-lam', '#/ty-gia'];
/** Chỗ sai của Sen: ra ngoài màn hình, hoặc đè thanh dưới, nút Đăng. */
const faults = () => {
  const pet = [...document.querySelectorAll('.sen-pet')].filter((e) => e.getClientRects().length);
  if (pet.length !== 1) return [`thấy ${pet.length} con mèo`];
  const a = pet[0].getBoundingClientRect(), bad = [];
  // Đang đứng trên chữ hoặc nút thì mèo nép nửa người ra mép (is-aside): được ló ra ngoài tối đa nửa thân, không hơn.
  const out = document.querySelector('.sen.is-aside') ? a.width / 2 : 0.5;
  if (a.left < -out || a.right > innerWidth + out || a.top < 0 || a.bottom > innerHeight) bad.push('ra ngoài màn hình');
  for (const e of document.querySelectorAll('.bottom-nav, .has-fab .nav-post > span')) {
    const b = e.getBoundingClientRect();
    if (b.width && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5) bad.push(`đè lên ${e.className || 'nút Đăng'}`);
  }
  return bad;
};
const menu = async (page, id) => { await page.click('.sen-pet'); await page.click(`#sheet [data-sen=${id}]`); };
const box = (page) => page.locator('.sen-pet').boundingBox();
async function drag(page, x, y) {
  const r = await box(page);
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 6 });
  await page.mouse.up();
}

/** Mèo đứng yên chưa (đã xét xong chỗ đứng), và phần còn thấy của mèo đè lên nút, liên kết nào quá 22px. */
const covering = () => {
  const pet = document.querySelector('.sen-pet').getBoundingClientRect();
  const [left, right] = [Math.max(pet.left, 0), Math.min(pet.right, innerWidth)];
  const bad = [];
  for (const e of document.querySelectorAll('#main a, #main button, #main input, #main select, #main summary')) {
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const r = e.getBoundingClientRect();
    const b = { left: Math.max(r.left, 14), right: Math.min(r.right, innerWidth - 14), top: r.top, bottom: r.bottom }; // lề trang 14px: phần lòi ra lề là chữ dài đã bị khung cắt
    const wide = Math.min(right, b.right) - Math.max(left, b.left), high = Math.min(pet.bottom, b.bottom) - Math.max(pet.top, b.top);
    const mid = (b.left + b.right) / 2;
    if (wide > 22 && high > 4) bad.push(`đè ${Math.round(wide)}px lên "${e.textContent.trim().slice(0, 30)}"`);
    else if (wide > 0 && high > 4 && mid > left && mid < right) bad.push(`che giữa nút "${e.textContent.trim().slice(0, 30)}"`);
  }
  return bad;
};

export default [
  ...[360, 320].map((width) => [`mèo không che chữ và nút: đứng trên nội dung thì nép ra mép, tới chỗ trống thì ra lại (${width} px)`, async (x) => {
    const bad = [];
    for (const lang of width === 360 ? ['vi', 'en'] : ['vi']) {
      const page = await x.open('#/', { user: WHO.sep, lang, width, height: 800 });
      for (const hash of ['#/', '#/song-o-macao', '#/kham-pha', '#/tai-khoan', '#/danh-muc/thanh-ly', '#/danh-muc']) {
        await x.go(page, hash);
        for (const top of [0, 260, 540, 99999]) {
          await page.evaluate((y) => scrollTo(0, y), top);
          // Mèo xét lại chỗ đứng 160 ms sau khi trang ngừng cuộn hoặc vẽ thêm, rồi trượt 300 ms: đợi tới khi yên.
          let wrong = [];
          for (let i = 0; i < 6; i += 1) { await page.waitForTimeout(500); wrong = await page.evaluate(covering); if (!wrong.length) break; }
          for (const w of wrong) bad.push(`${lang} ${hash} cuộn ${top}: ${w}`);
        }
      }
    }
    x.same(bad.slice(0, 12), [], 'Chỗ mèo che');
  }]),
  ['mèo nép khi đứng trên thẻ tin, ra hẳn khi dưới chân là chỗ trống; bấm lúc đang nép vẫn mở bảng chọn', async (x) => {
    const page = await x.open('#/danh-muc/thanh-ly', { user: WHO.sep, width: 360, height: 800 });
    await page.locator('#main .row-card').first().waitFor();
    // Kéo mèo lên giữa thẻ tin đầu tiên, sát mép phải.
    const card = await page.locator('#main .row-card').first().boundingBox();
    await drag(page, 340, card.y + card.height / 2);
    await x.until(() => page.locator('.sen.is-aside').count(), 'Đứng trên thẻ tin mà không nép');
    const at = await box(page);
    x.ok(at.x + at.width > 360 + 15, `Nép chưa tới nửa người: ${JSON.stringify(at)}`);
    await page.mouse.click(350, at.y + at.height / 2); // phần còn ló ra vẫn bấm được
    x.ok(await page.locator('#sheet[open] .sen-row').count() >= 2, 'Bấm mèo đang nép');
    await page.keyboard.press('Escape');
    // Cuộn hết trang: dưới chân mèo không còn thẻ nào thì mèo ra lại. Trang ngắn thì thêm khoảng trống cho cuộn được.
    await page.evaluate(() => { document.querySelector('#main').style.minHeight = '2400px'; scrollTo(0, 99999); });
    await x.until(async () => await page.locator('.sen.is-aside').count() === 0, 'Tới chỗ trống mà mèo vẫn nép');
    x.ok((await box(page)).x + 54 <= 360, 'Mèo chưa ra hẳn');
  }],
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
    await x.until(async () => await page.locator('.sen-pet:visible').count() === 0, 'Bản đồ'); // máy bận thì mèo ẩn chậm một nhịp
  }],
  ['bấm mèo mở bảng Sen giúp gì, Escape đóng; kéo đi thì nhớ chỗ, không bật bảng', async (x) => {
    const page = await x.open('#/', { user: WHO.sep });
    await page.click('.sen-pet');
    x.same(await page.locator('#sheet[open] [data-sen]').evaluateAll((all) => ['talk', 'post', 'help', 'play', 'rest'].filter((id) => !all.some((e) => e.dataset.sen === id))), [], 'Việc có sẵn phải đủ trong bảng');
    await page.keyboard.press('Escape');
    x.same(await page.locator('#sheet[open]').count(), 0, 'Không đóng được');
    await drag(page, 40, 300);
    x.same(await page.locator('#sheet[open]').count(), 0, 'Kéo mà lại mở bảng chọn');
    const at = await box(page);
    x.ok(at.x < 20 && at.y > 200 && at.y < 360, `Sau khi thả: ${JSON.stringify(at)}`);
    await page.reload();
    await page.locator('.sen-pet').waitFor();
    const again = await box(page);
    x.ok(Math.abs(again.y - at.y) < 3 && again.x < 20, `Không nhớ chỗ: ${JSON.stringify(again)}`);
    await menu(page, 'rest');
    await x.until(async () => (await box(page)).x < -10, 'Ngồi bên trái thì phải nép sang trái');
    await page.locator('.sen-pet').click({ position: { x: 46, y: 27 } });
    await drag(page, 380, 790);
    x.same(await page.evaluate(faults), [], 'Thả xuống đáy bên phải');
  }],
  ['đang gõ thì mèo nép sang mép, không che ô nhập', async (x) => {
    const page = await x.open('#/dang-tin?cach=tu-dien', { user: WHO.lan });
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
    x.same(await page.locator('#sheet[open]').count(), 0, 'Chạm để đánh thức không mở bảng chọn');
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
    x.same(await page.locator('#sheet [data-game]').count(), 10, 'Số trò');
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
    x.same(await page.locator('#sheet [data-next]:visible').count(), 0, 'Chưa trả lời đúng đã có nút câu tiếp');
    await page.click('#sheet .sen-option[data-ok="1"]');
    await page.getByText('Đúng rồi').waitFor();
    await page.click('#sheet [data-next]');
    x.same(await page.locator('#sheet .sen-option:not([disabled])').count(), 3, 'Câu mới');
  }],
  ['tiếng: mỗi âm thanh đều nghe được; tắt tiếng được nhớ', async (x) => {
    const page = await x.open('#/');
    const loud = await page.evaluate(async () => {
      const { SOUNDS } = await import('/js/ui/sound.js');
      const out = {};
      for (const name of Object.keys(SOUNDS)) {
        const ctx = new OfflineAudioContext(1, 44100 * 2, 44100);
        SOUNDS[name](ctx, ctx.destination, 0);
        const data = (await ctx.startRendering()).getChannelData(0);
        out[name] = data.reduce((m, v) => Math.max(m, Math.abs(v)), 0) > 0.05;
      }
      return out;
    });
    x.same(Object.entries(loud).filter(([, ok]) => !ok), [], 'Âm thanh câm');
    await menu(page, 'play');
    await page.click('#sheet [data-sound]');
    await page.getByText('Đang tắt tiếng').waitFor();
    await page.reload();
    await menu(page, 'play');
    await page.getByText('Đang tắt tiếng').waitFor();
  }],
  ['chơi thêm: đoán bát, lật thẻ, tắm, đàn, bắt chuột, bong bóng', async (x) => {
    const page = await x.open('#/');
    const game = async (id) => { if (await page.locator('#sheet [data-back]').count()) await page.click('#sheet [data-back]'); else await menu(page, 'play'); await page.click(`#sheet [data-game=${id}]`); };
    await game('cups');
    await page.getByText('Cá ở bát nào?').waitFor();
    await page.click('#sheet .sen-cup[data-fish="1"]');
    await page.getByText('Sen được ăn cá').waitFor();
    await game('memory');
    x.same(await page.locator('#sheet [data-again]:visible').count(), 0, 'Chưa xong đã có nút chơi lại');
    const faces = await page.locator('#sheet .sen-tile').evaluateAll((list) => list.map((c) => c.dataset.face));
    for (const face of new Set(faces)) for (const i of faces.flatMap((f, n) => (f === face ? [n] : []))) await page.locator('#sheet .sen-tile').nth(i).click();
    await page.getByText('Xong sau 6 lượt').waitFor();
    await game('bath');
    for (let i = 0; i < 12; i++) await page.locator('#sheet .sen-suds').first().dispatchEvent('click');
    await page.getByText('Sen thơm tho rồi').waitFor();
    await game('piano');
    x.same(await page.locator('#sheet .sen-key').count(), 8, 'Số phím');
    await page.locator('#sheet .sen-key').nth(3).click();
    await game('mouse');
    await page.locator('#sheet .sen-target').first().dispatchEvent('click');
    await page.getByText('Được 1 ·').waitFor();
    await game('bubble');
    await page.locator('#sheet .sen-target').first().dispatchEvent('click');
    await page.getByText('Được 1 ·').waitFor();
  }],
];
