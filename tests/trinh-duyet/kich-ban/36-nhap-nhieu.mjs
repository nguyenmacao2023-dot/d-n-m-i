// Quản trị viên đưa nhiều bài lên một lượt: mỗi ảnh chụp thành một tin chờ; AI viết xong thì danh sách tự hiện; duyệt xong ở lại làm tiếp.
import { WHO } from '../may-chu-gia.mjs';
import { main, has } from '../thao-tac.mjs';

/** Ảnh PNG thật, mỗi tấm một màu, vẽ ngay trong trang. */
const shots = (page, n) => page.evaluate((count) => Array.from({ length: count }, (_, i) => {
  const c = Object.assign(document.createElement('canvas'), { width: 300, height: 600 }); const g = c.getContext('2d');
  g.fillStyle = `hsl(${i * 33} 70% 50%)`; g.fillRect(0, 0, 300, 600);
  return c.toDataURL('image/png').split(',')[1];
}), n).then((list) => list.map((b64, i) => ({ name: `bai-${i}.png`, mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') })));
const draft = (title) => ({ verdict: 'ready', ask_message: '', category: 'thanh-ly', title, description: `${title}, còn dùng tốt, lấy tại Taipa.`, price: '100', currency: 'MOP', area: 'taipa', attributes: [{ key: 'condition', value: 'Đã qua sử dụng' }], warnings: [], crops: [], phone: '' });
const waiting = (title, user_id, phone) => ({ id: crypto.randomUUID(), body: title, phone, user_id, images: [], shots: [], created_at: new Date().toISOString(), draft: draft(title) });

export default [
  ['đưa nhiều bài: chọn ảnh, xác nhận được phép, mỗi ảnh một tin; mất mạng giữa chừng thì gửi tiếp không bị trùng', async (x) => {
    const page = await x.open('#/duyet-tin', { user: WHO.sep });
    await main(page, 'a[href="#/nhap-tin"]').click();
    await main(page, '[data-many]').waitFor();
    const send = main(page, '[data-many] [type=submit]');
    const error = main(page, '[data-many] [role=alert]');
    await send.click();
    x.same(await error.innerText(), x.t('many.none'), 'Chưa chọn ảnh');
    await page.locator('[data-many] input[type=file]').setInputFiles(await shots(page, 5));
    await x.until(async () => await page.locator('[data-many] [data-previews] img').count() === 5, 'Chưa hiện đủ năm ảnh');
    await send.click();
    x.same([await error.innerText(), x.s.quick.length], [x.t('many.needAllowed'), 0], 'Chưa xác nhận được phép');
    await main(page, '[data-many] [name=allowed]').check();
    x.allow(/submit_quick_post|429/);
    let calls = 0;
    await page.route('**/rest/v1/rpc/submit_quick_post*', (route) => { calls += route.request().method() === 'POST' ? 1 : 0; return calls === 3 ? route.fulfill({ status: 429, headers: { 'access-control-allow-origin': '*' }, json: { code: 'PT429', message: 'Gửi quá nhiều' } }) : route.fallback(); });
    await send.click();
    await x.until(async () => has(await error.innerText(), x.t('many.partly', { n: 2, left: 3 })), 'Không nói rõ đã gửi mấy tin');
    x.same([x.s.quick.length, await page.locator('[data-many] [data-previews] img').count()], [2, 3], 'Gửi dở: tin đã nhận, ảnh còn lại');
    await send.click();
    await page.waitForFunction(() => location.hash.startsWith('#/duyet-tin'));
    x.same([x.s.quick.length, new Set(x.s.quick.map((r) => r.shots[0])).size, x.s.quick.every((r) => r.shots.length === 1 && r.user_id === WHO.sep)], [5, 5, true], 'Mỗi ảnh một tin, không trùng');
    x.same(x.s.log.filter((r) => r.path === '/functions/v1/viet-tin').length, 5, 'Mỗi tin nhờ AI viết một lần');
  }],
  ['AI viết xong: đang trống thì tự hiện, đang xem dở thì có nút; đăng xong ở lại, tin cuối mới sang trang tin', async (x) => {
    x.s.quick.push(...['Bán quạt', 'Bán ghế', 'Bán nồi cơm'].map((v, i) => ({ ...waiting(v, WHO.sep, `6611122${i}`), draft: null })));
    const page = await x.open('#/duyet-tin', { user: WHO.sep });
    await page.locator('[data-group=waiting]').waitFor();
    x.s.quick[0].draft = draft('Bán quạt điện còn mới');
    await page.locator('[data-group=ready]').waitFor({ timeout: 12000 });
    x.same(await page.locator('[data-fresh]').count(), 0, 'Vừa tải lại thì chưa có gì mới');
    x.s.quick[1].draft = draft('Bán ghế gỗ chắc chắn');
    await main(page, '[data-fresh]').click({ timeout: 12000 });
    await x.until(async () => await page.locator('[data-publish]').count() === 2, 'Bấm nút thì hiện tin mới');
    page.on('dialog', (d) => d.accept());
    await page.locator('[data-publish]').first().click();
    await x.until(async () => await page.locator('[data-publish]').count() === 1, 'Tin vừa đăng chưa rời danh sách');
    x.ok(page.url().includes('#/duyet-tin') && has(await page.locator('[data-group=ready] h2').innerText(), '(1)'), 'Đăng xong phải ở lại danh sách, số đếm đúng');
    await page.locator('[data-group=waiting] [data-drop]').click();
    await page.locator('[data-group=waiting]').waitFor({ state: 'detached' });
    await page.locator('[data-publish]').click();
    await page.waitForFunction(() => location.hash.startsWith('#/tin/'));
    x.same([x.s.quick.length, x.s.db.listings.filter((l) => ['Bán quạt điện còn mới', 'Bán ghế gỗ chắc chắn'].includes(l.title)).length, await page.locator('[data-next-quick]').count()], [0, 2, 0], 'Đăng đủ hai tin, hết tin chờ');
  }],
  ['tin của người khác: sang trang tin để báo người gửi, và có lối sang tin kế; người thường không vào được', async (x) => {
    x.s.quick.push(waiting('Bán bàn học', WHO.lan, '66111222'), waiting('Bán tủ lạnh nhỏ', WHO.lan, '66111333'));
    const page = await x.open('#/duyet-tin', { user: WHO.sep });
    page.on('dialog', (d) => d.accept());
    await page.locator('[data-publish]').first().click();
    await page.locator('[data-tell]').waitFor();
    x.same(await main(page, '[data-next-quick]').innerText(), x.t('quick.nextOne', { n: 1 }), 'Lối sang tin kế');
    await main(page, '[data-next-quick]').click();
    await page.locator('[data-publish]').waitFor();
    for (const user of [WHO.lan, undefined]) {
      const other = await x.open('#/nhap-tin', { user });
      await other.getByText(x.t('admin.only')).first().waitFor();
      x.same(await other.locator('[data-many]').count(), 0, 'Người thường không thấy form');
    }
  }],
  ['ba ngôn ngữ, 320 px: không tràn ngang', async (x) => {
    for (const lang of ['vi', 'zh-CN', 'en']) {
      const page = await x.open('#/nhap-tin', { user: WHO.sep, lang, width: 320, height: 640 });
      await main(page, '[data-many]').waitFor();
      x.same(await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('[data-many] :is(p, small, span, .btn)')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent)]), [0], lang);
    }
  }],
];
