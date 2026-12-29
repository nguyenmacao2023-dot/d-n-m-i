// Lỗi do cuộc đi dạo ngẫu nhiên (do-ngau-nhien.mjs) tìm ra. Mỗi bài tái hiện đúng một lỗi.
import { TIN, WHO, LONG } from '../may-chu-gia.mjs';
import { sideways } from '../do-trang.mjs';

const EMOJI = '😀🎉👨‍👩‍👧‍👦';
const PLACE = '00000000-0000-4000-8000-000000000957';
/** Trang (và bảng đang mở) không rộng hơn màn hình. */
async function narrow(x, page, what) {
  await page.evaluate(() => document.fonts.ready.then(() => true));
  x.same(await page.evaluate(sideways), [], what);
  x.same(await page.evaluate(() => [...document.querySelectorAll('#sheet[open] .sheet-inner')].filter((s) => s.scrollWidth > s.clientWidth + 1).map((s) => `${s.scrollWidth}/${s.clientWidth}px`)), [], `${what}: bảng`);
}

export default [
  ['tờ rơi: máy không gửi được tệp thì không hiện nút Gửi ảnh (bấm vào văng lỗi)', async (x) => {
    const page = await x.open(`#/to-roi/tin/${TIN.xe}`, { user: WHO.lan, width: 320 });
    await page.locator('#main [data-flyer] img').waitFor();
    x.ok(await page.locator('#main [data-save]').isVisible(), 'Không có nút Lưu ảnh');
    x.ok(!await page.locator('#main [data-send]').isVisible(), 'Nút Gửi ảnh hiện dù máy không gửi được');
  }],
  ['từ khóa dài không dấu cách: lời "không tìm thấy" tự xuống dòng, không đẩy rộng cả trang', async (x) => {
    const page = await x.open('#/tai-khoan', { user: WHO.lan, width: 320 });
    const long = 'x'.repeat(120);
    for (const hash of [`#/kham-pha?tab=cong-dong&q=${long}`, `#/kham-pha?tab=mua-ban&q=${long}`, `#/xe-buyt?q=${long}`]) {
      await x.go(page, hash);
      await page.locator('#main', { hasText: long.slice(0, 40) }).first().waitFor().catch(() => { throw new Error(`${hash}: không thấy từ khóa`); });
      await narrow(x, page, hash.split('=')[0]);
    }
    const c = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
    x.s.rpc('send_message', { p_conversation: c, p_body: 'Chào chị', p_client_id: 'd1' }, WHO.minh);
    x.s.rpc('send_message', { p_conversation: c, p_body: 'Chào bạn', p_client_id: 'd2' }, WHO.lan);
    await x.go(page, '#/tai-khoan/tin-nhan');
    await page.locator('#main [data-find]').fill(long);
    await page.locator('#main .chat-none').waitFor();
    await narrow(x, page, 'Tìm trong hộp thư');
  }],
  ['bản đồ: tên địa điểm dài không dấu cách không đẩy rộng trang chi tiết và bảng chỉ đường', async (x) => {
    x.s.db.places.push({ id: PLACE, user_id: WHO.lan, name: `${LONG} ${EMOJI}`, kind: 'cho-viet', about: LONG, area: 'taipa', address: LONG, latitude: 22.1545, longitude: 113.5569, photo: null, ask: null, checked_at: null, seen_at: null, status: 'approved', reply: '', is_hidden: false, created_at: new Date().toISOString() });
    const page = await x.open(`#/ban-do/${PLACE}`, { width: 320, lang: 'zh-CN' });
    await page.locator('#main .law-title').waitFor();
    await narrow(x, page, 'Trang địa điểm');
    await page.locator('#main button, #main a').filter({ hasText: x.t('contact.directions', {}, 'zh-CN') }).first().click();
    await page.locator('#sheet[open] .sheet-head h2').waitFor();
    await narrow(x, page, 'Bảng chỉ đường');
  }],
  ['dòng tin màn hình 320px: nhãn "Cửa hàng đang mở cửa" xuống dòng trong thẻ, không lòi ra mép phải', async (x) => {
    // Thêm một tin mới hơn để thẻ của quán rơi vào cột phải.
    x.s.addListing({ owner_id: WHO.lan, category_id: 'thanh-ly', title: 'Ghế gỗ mới đăng', price: 10, area: 'taipa', category_data: { condition: 'Mới' }, created_at: new Date().toISOString(), published_at: new Date().toISOString() });
    const page = await x.open('#/kham-pha', { width: 320 });
    const spill = () => page.evaluate(() => [...document.querySelectorAll('#main .status-line > span')].filter((s) => s.getBoundingClientRect().right > s.parentElement.getBoundingClientRect().right + 1).map((s) => s.textContent));
    await page.locator('#main .status-line', { hasText: x.t('store.isOpen') }).first().waitFor();
    x.same(await spill(), [], 'Nhãn lòi khỏi thẻ');
    await narrow(x, page, 'Dòng tin');
  }],
];
