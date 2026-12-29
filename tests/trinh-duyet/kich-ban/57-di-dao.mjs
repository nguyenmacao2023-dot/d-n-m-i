// Lỗi do cuộc đi dạo ngẫu nhiên (do-ngau-nhien.mjs) tìm ra. Mỗi bài tái hiện đúng một lỗi.
import { TIN, WHO } from '../may-chu-gia.mjs';

export default [
  ['tờ rơi: máy không gửi được tệp thì không hiện nút Gửi ảnh (bấm vào văng lỗi)', async (x) => {
    const page = await x.open(`#/to-roi/tin/${TIN.xe}`, { user: WHO.lan, width: 320 });
    await page.locator('#main [data-flyer] img').waitFor();
    x.ok(await page.locator('#main [data-save]').isVisible(), 'Không có nút Lưu ảnh');
    x.ok(!await page.locator('#main [data-send]').isVisible(), 'Nút Gửi ảnh hiện dù máy không gửi được');
  }],
];
