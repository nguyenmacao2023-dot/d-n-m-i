// Lỗi riêng của từng trang tìm thấy khi rà soát ngày 24/12/2026 (docs/AUDIT_REPORT.md). Số trong ngoặc là số phát hiện.
import { TIN, POST, STORE, WHO, PNG, id } from '../may-chu-gia.mjs';

const main = (page, sel) => page.locator(`#main ${sel}`).first();
const text = (page) => page.locator('#main').innerText();
/** Một cuộc trò chuyện đã được chấp nhận giữa minh và người bán, về một tin. */
function talk(x, listing, body = 'Còn không bạn?') {
  const cid = x.s.rpc('start_conversation', { p_listing: listing }, WHO.minh);
  x.s.rpc('send_message', { p_conversation: cid, p_body: body, p_client_id: `m-${cid}` }, WHO.minh);
  const seller = x.s.db.conversations.find((c) => c.id === cid).seller_id;
  x.s.rpc('send_message', { p_conversation: cid, p_body: 'Còn nhé', p_client_id: `s-${cid}` }, seller);
  return cid;
}

export default [
  ['hộp thư: câu trả lời cũ về muộn không đè lên tin mới (9-4)', async (x) => {
    const cid = talk(x, TIN.xe);
    const page = await x.open('#/tai-khoan/tin-nhan', { user: WHO.minh });
    await page.getByText('Còn nhé').waitFor();
    const send = (body) => x.s.rpc('send_message', { p_conversation: cid, p_body: body, p_client_id: body }, WHO.lan);
    x.s.fail(/my_conversations/, 'slow', 1, 1500);
    send('Tin cũ');
    await page.waitForTimeout(300);
    send('Tin mới nhất');
    await page.getByText('Tin mới nhất').waitFor();
    await page.waitForTimeout(1600);
    x.ok((await text(page)).includes('Tin mới nhất'), 'Hộp thư quay lại tin cũ');
  }],
  ['hộp thư: tìm, mở một cuộc rồi quay lại thì đủ các cuộc (1-5)', async (x) => {
    [TIN.xe, TIN.nha, TIN.pho].forEach((l) => talk(x, l));
    const other = x.s.addListing({ owner_id: WHO.lan, category_id: 'thanh-ly', title: 'Quạt máy cũ', description: 'Quạt máy còn chạy tốt', price: 50 });
    const cid = talk(x, other);
    const page = await x.open('#/tai-khoan/tin-nhan', { user: WHO.minh });
    x.same(await page.locator('#main .chat-row').count(), 4, 'Số cuộc lúc đầu');
    await main(page, '[data-find]').fill('quat may');
    await page.waitForFunction(() => document.querySelectorAll('#main .chat-row').length === 1);
    await main(page, `a[href="#/tro-chuyen/${cid}"]`).click();
    await main(page, '[data-chat]').waitFor();
    x.s.fail(/my_conversations/, 'slow', 3, 1500);
    await page.evaluate(() => history.back());
    await main(page, '[data-find]').waitFor();
    x.same([await main(page, '[data-find]').inputValue(), await page.locator('#main .chat-row').count()], ['', 4], 'Ô tìm và số cuộc khi quay lại');
  }],
  ['cuộc trò chuyện bị khóa: tab ẩn thì thôi hỏi máy chủ, quay lại tab thì hỏi ngay (9-6)', async (x) => {
    const cid = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
    ['một', 'hai'].forEach((b) => x.s.rpc('send_message', { p_conversation: cid, p_body: b, p_client_id: b }, WHO.minh));
    const page = await x.open('#/', { user: WHO.minh });
    await page.clock.install();
    await x.go(page, `#/tro-chuyen/${cid}`);
    await main(page, '.chat-shut').waitFor();
    const turn = (state) => page.evaluate((v) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, state);
    await turn('hidden');
    await page.waitForTimeout(200);
    const before = x.s.calls(/my_conversations/).length;
    await page.clock.runFor(60000);
    x.same(x.s.calls(/my_conversations/).length - before, 0, 'Lần hỏi khi tab ẩn');
    await turn('visible');
    await x.until(() => x.s.calls(/my_conversations/).length > before, 'Quay lại tab mà không hỏi');
  }],
  ['xem ảnh thứ hai rồi đi và quay lại: số ảnh khớp với ảnh đang hiện (1-5)', async (x) => {
    for (const n of [2, 3]) { const path = `${WHO.lan}/them-${n}.png`; x.s.db.files.push({ bucket: 'listing-images', path, body: PNG, type: 'image/png' }); x.s.db.listing_images.push({ listing_id: TIN.xe, storage_path: path, sort_order: n }); }
    const page = await x.open(`#/tin/${TIN.xe}`);
    await page.locator('[data-photo-count]').waitFor();
    await page.evaluate(() => { const g = document.querySelector('.gallery-track'); g.scrollTo({ left: g.clientWidth, behavior: 'instant' }); });
    await page.waitForFunction(() => document.querySelector('[data-photo-count]').textContent.startsWith('2 '));
    await x.go(page, '#/');
    await page.evaluate(() => history.back());
    await page.locator('[data-photo-count]').waitFor();
    await page.waitForTimeout(300);
    x.same(await page.evaluate(() => { const g = document.querySelector('.gallery-track'); return document.querySelector('[data-photo-count]').textContent.split('/')[0].trim() === String(Math.round(g.scrollLeft / g.clientWidth) + 1); }), true, 'Số ảnh và ảnh đang hiện');
  }],
  ['bình luận tải hỏng: vẫn đọc được bài, không ghi "Chưa có bình luận" (2-7)', async (x) => {
    x.allow(/post_comments|500/);
    const cut = x.s.fail(/GET \/rest\/v1\/post_comments/, 500, 99);
    const page = await x.open(`#/bai/${POST.hoi}`);
    await page.getByText(x.t('comment.failed')).waitFor();
    x.same(await page.getByText(x.t('question.none')).count(), 0, 'Ghi là chưa có câu trả lời');
    cut.left = 0;
    await main(page, '[data-action=retry]').click();
    await page.getByText(x.t('question.none')).waitFor();
  }],
  ['phần phụ của Dành cho bạn hỏng: dòng tin vẫn hiện (2-7)', async (x) => {
    x.allow(/posts|500/);
    x.s.fail(/GET \/rest\/v1\/posts.*topic=eq\.question/, 500, 99);
    const page = await x.open('#/kham-pha');
    await main(page, '.feed').waitFor();
    x.same(await page.locator('#main [data-action=retry]').count(), 0, 'Cả trang thành trang lỗi');
  }],
  ['khách mở liên kết bài cho người theo dõi: có nút đăng nhập, không lộ bài có tồn tại (2-8)', async (x) => {
    const closed = x.s.addPost({ author: WHO.lan, content: 'Chỉ người theo dõi đọc được', visibility: 'followers' });
    const page = await x.open(`#/bai/${closed?.id ?? closed}`);
    const said = await main(page, '.state').innerText();
    x.same(await page.locator('#main .state [data-action=login]').count(), 1, 'Nút đăng nhập');
    await x.go(page, `#/bai/${id(987654)}`);
    x.same(await main(page, '.state').innerText(), said, 'Câu báo của bài không tồn tại phải giống hệt');
    await x.go(page, `#/bai/${POST.hoi}/sua`);
    await main(page, '.state [data-action=login]').waitFor();
  }],
  ['ẩn một bình luận gốc: số ở tiêu đề bằng số câu đọc được (9-5)', async (x) => {
    const root = x.s.insert('post_comments', { post_id: POST.hoi, author_id: WHO.lan, parent_id: null, content: 'Câu gốc', client_id: 'g' }, WHO.lan);
    x.s.insert('post_comments', { post_id: POST.hoi, author_id: WHO.minh, parent_id: root.id, content: 'Trả lời câu gốc', client_id: 't' }, WHO.minh);
    const page = await x.open(`#/bai/${POST.hoi}`);
    x.same(await main(page, '.comments-title').innerText(), `${x.t('comment.answers')} (2)`, 'Trước khi ẩn');
    x.s.db.post_comments = x.s.db.post_comments.filter((c) => c.id !== root.id); // quản trị viên ẩn câu gốc: RLS không trả về nữa
    await page.reload();
    await x.ready(page);
    x.same(await main(page, '.comments-title').innerText(), `${x.t('comment.answers')} (0)`, 'Sau khi ẩn');
  }],
  ['chế độ xem thử: báo cáo cửa hàng gửi được (1-6)', async (x) => {
    const page = await x.open('#/ban-do', { store: { demo: true, session: 'demo-user' } });
    x.same(await page.evaluate(async () => {
      const { reportContent, listMyReports } = await import('/js/services/social.js');
      for (const targetType of ['post', 'comment', 'profile', 'listing', 'store']) await reportContent({ targetType, targetId: 'x', reason: 'spam' });
      return (await listMyReports()).length;
    }), 5, 'Số báo cáo đã lưu');
  }],
  ['banner theo buổi: bấm nút hoặc kéo chuột là sang buổi khác, vòng đủ ba buổi, không tự chạy; thẻ đang hiện mới bấm được', async (x) => {
    for (const width of [1280, 390]) {
      const page = await x.open('#/', { width });
      const shown = () => page.locator('[data-day-banner]').getAttribute('data-shown');
      const first = await shown();
      await page.waitForTimeout(1500);
      x.same(await shown(), first, 'Banner tự chạy');
      const seen = new Set([first]);
      for (let n = 0; n < 3; n += 1) { // mỗi nút là tên một buổi, bấm nút nào sang đúng buổi đó
        const next = { morning: 'afternoon', afternoon: 'night', night: 'morning' }[await shown()];
        await main(page, `[data-db=${next}]`).click();
        await page.waitForFunction((k) => document.querySelector('[data-day-banner]').dataset.shown === k, next);
        await page.waitForTimeout(500);
        x.same(await main(page, '.db-tabs [aria-pressed=true]').getAttribute('data-db'), next, 'Nút đang sáng');
        seen.add(await shown());
      }
      x.same([seen.size, await shown()], [3, first], `Ba buổi ở ${width}`);
      x.same(await page.locator('.db-slide:not([inert])').count(), 1, 'Thẻ bấm được');
      const box = await page.locator('.db-slide:not([inert])').boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 - 160, box.y + box.height / 2, { steps: 8 }); await page.mouse.up();
      await page.waitForFunction((k) => document.querySelector('[data-day-banner]').dataset.shown !== k, first);
      x.same(await page.evaluate(() => location.hash), '#/', 'Kéo mà lại mở trang');
      const kept = await shown();
      for (const w of [844, 390, 1100, width]) {
        await page.setViewportSize({ width: w, height: 800 });
        await page.waitForTimeout(250);
        const off = await page.evaluate(() => { const r = document.querySelector('.db-slide:not([inert])').getBoundingClientRect(); const t = document.querySelector('.db-track').getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - t.left - t.width / 2); });
        x.ok(await shown() === kept && off < 3, `Đổi cỡ sang ${w} thì banner lệch ${Math.round(off)}px`);
      }
    }
  }],
  ['trang chủ, trang cá nhân và Đang theo dõi chỉ hỏi số cửa hàng cần dùng (9-3)', async (x) => {
    for (let n = 0; n < 12; n += 1) x.s.addStore({ id: id(700 + n), owner: WHO.lan, name: `Quán số ${n}` });
    x.s.insert('store_follows', { user_id: WHO.minh, store_id: STORE }, WHO.minh);
    const page = await x.open('#/', { user: WHO.minh });
    await main(page, '.shop-strip').waitFor();
    x.same(await page.locator('#main .shop-strip > *').count(), 8, 'Cửa hàng ở trang chủ');
    await x.go(page, `#/nguoi-dung/${WHO.lan}`);
    x.same(await page.locator('#main .person-stores .store-row').count(), x.s.db.stores.filter((s) => s.owner_id === WHO.lan && !s.is_hidden).length, 'Cửa hàng ở trang cá nhân');
    await x.go(page, '#/tai-khoan/theo-doi');
    await main(page, `a[href="#/cua-hang/${STORE}"]`).waitFor();
    x.same(await page.locator('#main .store-row').count(), 1, 'Cửa hàng đang theo dõi');
    x.same(x.s.calls(/GET \/rest\/v1\/stores/).filter((c) => /[?&]limit=500/.test(c.path)).length, 0, 'Lần tải cả danh sách cửa hàng');
  }],
];
