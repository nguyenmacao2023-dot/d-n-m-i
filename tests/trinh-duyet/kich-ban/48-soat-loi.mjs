// Lỗi tìm được khi soát toàn bộ web (28/12/2026). Mỗi bài tái hiện đúng một lỗi.
import { STAGING, WHO } from '../may-chu-gia.mjs';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
const broken = (page, path) => page.context().route((u) => u.host === STAGING && u.pathname.endsWith(path), (r) => r.fulfill({ status: 500, headers: CORS, json: { code: 'XX000', message: 'boom' } }));

export default [
  ['trang chủ: ô bản đồ gặp máy chủ lỗi thì im lặng, không văng lỗi', async (x) => {
    x.allow(/Failed to load resource/);
    const page = await x.open('#/kham-pha', { user: WHO.lan });
    await broken(page, '/rpc/near_list');
    await x.go(page, '#/');
    await page.waitForTimeout(600);
    x.ok((await page.locator('[data-near-go]').count()) === 1, 'Ô bản đồ biến mất');
  }],
  ['quanh đây: mở lại thẻ người chia sẻ vẫn thấy mình đã bấm "lên đây", không bấm thành hủy mà tưởng là báo', async (x) => {
    const key = x.s.rpc('near_put', { p: { mood: 'nhau', body: 'Lên bar chơi nào', lat: 22.1973, lng: 113.5425, all: true, hours: 2 } }, WHO.lan);
    const joins = async () => x.s.rpc('near_story', { p_id: key }, WHO.minh).filter((y) => y.kind === 'join').length;
    const page = await x.open('#/quanh-day', { user: WHO.minh });
    const come = page.locator('[data-person] [data-come]');
    const open = async () => { await page.locator('.near-bubble').first().click(); await come.waitFor(); };
    const shut = async () => { await page.keyboard.press('Escape'); await page.locator('[data-person]').waitFor({ state: 'hidden' }); };
    await open(); await come.click();
    await x.until(async () => (await come.getAttribute('aria-pressed')) === 'true', 'Bấm "lên đây" mà nút không sáng');
    await shut(); await open();
    await x.until(async () => (await come.getAttribute('aria-pressed')) === 'true', 'Mở lại thẻ thì quên là mình đã báo lên');
    x.same(await joins(), 1, 'Lượt báo lên bị mất');
    await come.click();
    await x.until(async () => (await come.getAttribute('aria-pressed')) === 'false' && (await joins()) === 0, 'Bấm lần nữa không hủy');
    x.ok((await page.locator('.toast').last().innerText()).includes(x.t('near.comeOff', { name: '' }).trim().slice(0, 6)), 'Hủy mà không nói là đã hủy');
  }],
  ['danh sách "xem thêm": mở một mục rồi quay lại vẫn còn nguyên số mục đã mở (cơ quan, góc ảnh, sự kiện)', async (x) => {
    const events = Array.from({ length: 45 }, (_, i) => ({ key: `sk-${i}`, id: i + 1, src: 'mgto', url: `https://www.macaotourism.gov.mo/zh-hant/events/whatson/${i + 1}`, name: { zh: `活動${i}`, cn: `活动${i}`, en: `Event ${i}` }, ranges: [[new Date().toISOString().slice(0, 10), new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)]], place: [], type: 'show', tags: [], free: true }));
    const page = await x.open('#/tai-khoan', { user: WHO.lan });
    await page.context().route((u) => u.pathname === '/api/events', (r) => r.fulfill({ json: { readAt: new Date().toISOString(), months: [], unread: [], items: events } }));
    for (const [hash, more, item] of [['#/co-quan', '#main [data-more]', '#main .place-list > *'], ['#/goc-anh', '#main [data-more]', '#main [data-picks] > *'], ['#/su-kien', '#main [data-evt-more]', '#main .evt']]) {
      await x.go(page, hash); await page.locator(item).first().waitFor();
      await page.locator(more).click();
      const n = await page.locator(item).count();
      await x.go(page, '#/tai-khoan'); await page.goBack(); await page.locator(item).first().waitFor();
      await x.until(async () => (await page.locator(item).count()) === n, `${hash}: quay lại chỉ còn ${await page.locator(item).count()} trên ${n} mục`);
    }
  }],
];
