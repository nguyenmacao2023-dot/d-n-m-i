// Khách nhắn tài khoản hỗ trợ (quản trị viên), trợ lý tự động trả lời kèm đường dẫn: khách phải thấy nút mang tên mục, bấm được bằng ngón tay.
import { WHO } from '../may-chu-gia.mjs';
import { sideways } from '../do-trang.mjs';

const talk = (x, lines) => {
  const id = x.s.rpc('start_direct_conversation', { p_user: WHO.sep }, WHO.minh);
  lines.forEach(([who, body], i) => x.s.rpc('send_message', { p_conversation: id, p_body: body, p_client_id: `h${i}` }, who));
  return `#/tro-chuyen/${id}`;
};
const L = 'https://d-n-m-i-tau.vercel.app/#';
const LINES = [[WHO.minh, 'mình cần tìm phòng trọ'], [WHO.sep, `Bạn xem các phòng đang cho thuê ở đây: ${L}/danh-muc/tim-tro. Cho mình xin tên và số WhatsApp nhé, không bắt buộc.`],
  [WHO.minh, 'có xe bus nào đi Cam Lùng k'], [WHO.sep, `Bạn tra tuyến ở đây nhé: ${L}/xe-buyt`], [WHO.minh, 'lương tối thiểu bao nhiêu'], [WHO.sep, `Bạn xem mức mới nhất ở đây: ${L}/phap-luat/luong-toi-thieu`]];

export default [
  ['link của trợ lý thành nút mang tên mục, không lộ địa chỉ, bấm là tới', async (x) => {
    const page = await x.open(talk(x, LINES), { user: WHO.minh });
    const links = page.locator('.bubble-link');
    await links.nth(1).waitFor();
    x.same((await links.allInnerTexts()).map((s) => s.trim()), ['Phòng trọ', x.t('open.bus')], 'Tên trên nút');
    x.ok(!(await page.locator('.thread').innerText()).includes('vercel.app'), 'Còn lộ địa chỉ web');
    x.ok(!/\n\s*\./.test(await page.locator('.thread').innerText()), 'Dấu chấm rơi xuống đầu dòng');
    for (const box of await links.evaluateAll((all) => all.map((a) => a.getBoundingClientRect().height))) x.ok(box >= 44, `Nút cao ${box}px, khó bấm`);
    await page.locator('.link-card[data-link="phap-luat/luong-toi-thieu"][data-ready="1"]').waitFor();
    x.same((await page.evaluate(sideways)).join('; '), '', 'Trang tràn ngang');
    await links.nth(1).click();
    await x.until(() => page.evaluate(() => location.hash === '#/xe-buyt'), 'Bấm nút chưa tới trang Xe buýt');
  }],
  ['khách hỏi hai chuyện: câu không bị đứt, mỗi chuyện một nút', async (x) => {
    const page = await x.open(talk(x, [[WHO.minh, 'lương tối thiểu? thuê phòng ở đâu?'], [WHO.sep, `Lương tối thiểu ở đây: ${L}/phap-luat/luong-toi-thieu — còn phòng ở đây: ${L}/danh-muc/tim-tro`]]), { user: WHO.minh });
    await page.locator('.bubble-link').nth(1).waitFor();
    x.same((await page.locator('.bubble p', { has: page.locator('.bubble-link') }).innerText()).split('\n').map((s) => s.trim()).filter(Boolean), ['Lương tối thiểu ở đây:', x.t('dc.law.title'), 'còn phòng ở đây:', 'Phòng trọ'], 'Chữ trong tin');
    x.same(await page.locator('.link-card').count(), 0, 'Không tách bài luật ra thẻ');
  }],
  ['tiếng Indonesia: nút dùng tên mục bằng tiếng Indonesia', async (x) => {
    const page = await x.open(talk(x, [[WHO.minh, 'halo'], [WHO.sep, `Lihat di sini: ${L}/xe-buyt`]]), { user: WHO.minh, lang: 'id' });
    await page.locator('.bubble-link').waitFor();
    x.same((await page.locator('.bubble-link').innerText()).trim(), x.t('open.bus', {}, 'id'), 'Tên trên nút');
  }],
];
