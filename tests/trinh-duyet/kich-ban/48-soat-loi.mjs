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
];
