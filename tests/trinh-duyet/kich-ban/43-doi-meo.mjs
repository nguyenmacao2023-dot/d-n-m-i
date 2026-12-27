// Đội mèo mới trong văn phòng: công tắc từng bé, Phóng viên, Thổ địa.
import { WHO, id } from '../may-chu-gia.mjs';

const PRESS = '00000000-0000-4000-8000-0000000000c1';
export default [
  ['mỗi bé có công tắc; tắt thì ngủ và máy chủ nhớ', async (x) => {
    const page = await x.open('#/van-phong', { user: WHO.sep });
    const all = ['sen', 'press', 'land', 'gate', 'guard'];
    for (const d of all) x.same(await page.locator(`.office-switch[data-turn=${d}]`).getAttribute('aria-checked'), 'true', d);
    x.same(await page.locator('.office-switch:visible').count(), await page.locator('.office-room[data-desk]:not([data-desk=shop])').count(), 'Có bé thiếu công tắc');
    await page.click('.office-switch[data-turn=press]');
    await x.until(async () => await page.locator('[data-desk=press] small').innerText() === x.t('office.resting'), 'Tắt mà không nghỉ');
    x.same(x.s.state.cats.press.on, false, 'Máy chủ không nhận');
    await page.reload(); await x.ready(page);
    x.same(await page.locator('.office-switch[data-turn=press]').getAttribute('aria-checked'), 'false', 'Tải lại quên công tắc');
    x.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Tràn ngang');
  }],
  ['Phóng viên: đổi nhịp, viết ngay, xóa bài; bài có nhãn mèo và nút tới đúng chỗ', async (x) => {
    x.s.addUser({ id: PRESS, username: 'phong-vien', name: 'Mèo Phóng viên' });
    x.s.addPost({ id: id(801), author_id: PRESS, topic: 'general', content: 'Cà phê sáng nay\n→ #/ban-do' });
    const page = await x.open('#/van-phong', { user: WHO.sep });
    await page.click('[data-desk=press]'); await page.click('[data-every="60"]');
    await page.waitForSelector('[data-every="60"][aria-pressed=true]'); x.same(x.s.state.cats.press.every, 60, 'Nhịp không lưu');
    await page.click('[data-write]'); await x.until(() => x.s.state.pressed, 'Không nhờ viết được');
    const feed = await x.open('#/kham-pha?tab=cong-dong');
    await feed.locator('.cat-paper .cat-card').first().waitFor();
    x.same(await feed.locator('[data-results] .post.is-cat').count(), 0, 'Bài của mèo lẫn vào bài bà con');
    await feed.locator('.cat-card', { hasText: 'Cà phê' }).click(); await feed.locator('.cat-tag').first().waitFor();
    x.ok(!(await feed.locator('#main').innerText()).includes('→ #/'), 'Lộ địa chỉ trong bài');
    await feed.click('.post-go'); await feed.waitForFunction(() => location.hash.startsWith('#/ban-do'));
    await page.click('[data-posts]'); await page.click('[data-press-drop]');
    await x.until(() => !x.s.db.posts.some((p) => p.id === id(801)), 'Không xóa được bài');
  }],
  ['Thổ địa: xem lời nhắn bị ẩn, cho hiện lại, tắt Quanh đây', async (x) => {
    const key = x.s.rpc('near_put', { p: { mood: 'an', body: 'Ăn phở', lat: 22.1973, lng: 113.5425, all: true, hours: 1 } }, WHO.lan);
    x.s.rpc('near_report', { p_id: key }, WHO.minh);
    const page = await x.open('#/van-phong', { user: WHO.sep });
    await page.click('[data-desk=land]'); await page.click('[data-held]'); await page.click('[data-near-ok="1"]');
    await x.until(() => x.s.rpc('near_list', {}, WHO.minh).items.length === 1, 'Không hiện lại');
    await page.click('dialog [data-turn=near]'); await x.until(() => x.s.state.cats.near?.on === false, 'Không tắt được Quanh đây');
  }],
];
