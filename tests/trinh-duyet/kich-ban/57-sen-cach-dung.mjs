// Hỏi Sen cách dùng ứng dụng: hỏi gọn thì đáp ngay, hỏi sâu thì AI đọc đúng mục, nói lạ thì AI chọn mục rồi ứng dụng hiện các bước.
import { WHO } from '../may-chu-gia.mjs';

const talk = async (x) => {
  const page = await x.open('#/', { user: WHO.minh });
  await page.click('.sen-pet');
  await page.click('.sen-menu [data-sen=talk]');
  await page.locator('.sen-form').waitFor();
  return page;
};
const ask = async (page, q) => {
  const n = await page.locator('.sen-bot [data-said]').count();
  await page.fill('.sen-form [name=q]', q);
  await page.click('.sen-form button');
  await page.waitForFunction((k) => document.querySelectorAll('.sen-bot [data-said]').length > k, n);
  const bot = page.locator('.sen-bot').last();
  return { text: await bot.locator('[data-said]').innerText(), links: await bot.locator('a.sen-go').evaluateAll((a) => a.map((e) => e.getAttribute('href'))), tour: await bot.locator('[data-tour]').count() };
};

export default [
  ['hỏi gọn một việc: các bước hiện ngay, đúng tên nút, bấm là tới đúng trang', async (x) => {
    const page = await talk(x);
    const a = await ask(page, 'sửa tin đã đăng ở đâu');
    x.ok(a.text.includes(`“${x.t('listing.manage')}”`) && a.text.includes(`“${x.t('listing.edit')}”`), a.text);
    x.same(a.links, ['#/tai-khoan/bai-dang'], 'Một nút mở trang');
    x.same(x.s.state.senAsked, undefined, 'Đáp ngay trên máy, không tốn lượt AI');
    const bus = await ask(page, 'xem xe buýt ở đâu');
    x.same([bus.links, bus.tour], [['#/xe-buyt'], 1], 'Vẫn có nút Sen dẫn từng bước');
    await page.locator('.sen-bot a.sen-go').first().click();
    await x.until(() => page.evaluate(() => location.hash === '#/tai-khoan/bai-dang'), 'Chưa mở trang Tin và bài đã đăng');
  }],
  ['đang nói về phòng, tiền mà hỏi chuyện ứng dụng: không lôi danh sách phòng ra', async (x) => {
    x.s.state.sen = { reply: 'Bạn mở “Quản lý tin đăng” dưới tin đó rồi bấm “Tạm ẩn tin” nha.', topic: '', look: '', offer: '', use: [1] };
    const page = await talk(x);
    const a = await ask(page, 'phòng cho thuê xong rồi muốn ẩn tin mà giữ lại ảnh được không');
    x.ok(a.text.startsWith('Bạn mở “Quản lý tin đăng”') && !a.text.includes('Phòng riêng gần chợ Đỏ'), a.text);
    x.ok(/^\[1\] Xóa, tạm ẩn, đánh dấu đã bán \(cách dùng ứng dụng\)/.test(x.s.state.senAsked.docs), x.s.state.senAsked.docs);
    x.same(a.links, ['#/tai-khoan/bai-dang'], 'Nút mở trang của mục đã dùng');
  }],
  ['nói kiểu lạ: AI chọn mục, ứng dụng hiện các bước soạn sẵn dưới lời dẫn', async (x) => {
    x.s.state.sen = { reply: 'Bớt chút là có khách liền à.', topic: '', look: 'cách: sua-tin', offer: '', use: [] };
    const page = await talk(x);
    const a = await ask(page, 'tui muốn bớt hai trăm cho dễ có người mướn');
    x.ok(a.text.startsWith('Bớt chút là có khách liền à.') && a.text.includes(`“${x.t('listing.edit')}”`), a.text);
    x.same(a.links, ['#/tai-khoan/bai-dang'], 'Nút mở đúng trang');
  }],
  ['AI đã trả lời theo tài liệu mà vẫn ghi mã mục: không lặp lại các bước bên dưới', async (x) => {
    x.s.state.sen = { reply: 'Họ không được báo gì đâu, chỉ thấy nhắn không được thôi.', topic: '', look: 'cách: chan-nguoi', offer: '', use: [1] };
    const page = await talk(x);
    const a = await ask(page, 'chặn rồi người đó có biết không');
    x.same(a.text, 'Họ không được báo gì đâu, chỉ thấy nhắn không được thôi.', 'Chỉ có câu trả lời');
    x.same(a.links, ['#/tai-khoan/tin-nhan'], 'Nút mở trang');
  }],
  ['AI nghỉ: hỏi sâu về ứng dụng vẫn có các bước, không phải bài khác', async (x) => {
    x.allow(/503/);
    const page = await talk(x);
    const a = await ask(page, 'chặn rồi người đó có biết không');
    x.ok(a.text.includes(`“${x.t('chat.block')}”`), a.text);
  }],
  ['AI chọn việc có hình dẫn: hiện đủ các bước và nút dẫn, không để câu dẫn trống trơn', async (x) => {
    x.s.state.sen = { reply: 'Dễ mà, để Sen chỉ cho nha.', topic: '', look: 'cách: bus', offer: '', use: [] };
    const page = await talk(x);
    const a = await ask(page, 'tui già rồi hông rành mấy cái xe cộ này');
    x.ok(a.text.startsWith('Dễ mà') && /\n1\. .*\n2\. /s.test(a.text), a.text);
    x.same([a.links, a.tour], [['#/xe-buyt'], 1], 'Thiếu nút mở trang hay nút dẫn');
  }],
  ['AI hứa tìm mà quên ghi tìm gì: ứng dụng tự tra theo lời người hỏi', async (x) => {
    x.s.state.sen = { reply: 'Để Sen tìm cho bạn liền nha.', topic: '', look: '', offer: '', use: [] };
    const page = await talk(x);
    const a = await ask(page, 'tui với bà xã đang tính dọn đi, có phòng nào rẻ rẻ ở taipa thì hay biết mấy');
    x.ok(a.text.startsWith('Để Sen tìm') && a.links.some((h) => h.startsWith('#/')), `${a.text} ${a.links}`);
    const b = await ask(page, 'phòng gym rẻ mà vắng người');
    x.ok(b.text.includes(x.t('sen.data.lookFail')) || b.links.length, `Để người ta chờ suông: ${b.text}`);
  }],
  ['nhờ dịch: AI được nhắc câu cần dịch; phiên âm đổi ra chữ Việt', async (x) => {
    x.s.state.sen = { reply: 'Tiếng Quảng là 牙痛 (ngaa4 tung3) nha.', topic: '', look: '', offer: '', use: [] };
    const page = await talk(x);
    const a = await ask(page, 'tui bị đau răng quá tiếng quảng');
    x.same(a.text, 'Tiếng Quảng là 牙痛 (ngà thung) nha.', 'Còn phiên âm có số');
    x.ok(x.s.state.senAsked.now.includes('DỊCH SANG tiếng Quảng Đông: "tui bị đau răng quá"'), x.s.state.senAsked.now);
  }],
];
