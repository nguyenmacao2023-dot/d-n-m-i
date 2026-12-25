// Trợ lý Sen: hướng dẫn soạn sẵn, ô tìm, trò chuyện.
import { WHO } from '../may-chu-gia.mjs';

const open = async (page) => { await page.click('.buddy'); await page.locator('#sheet .guide').waitFor(); };
const ask = async (page, text) => { await page.fill('#sheet .sen-form input', text); await page.click('#sheet .sen-form button'); };

export default [
  ['khách: xem được hướng dẫn, muốn trò chuyện thì được mời đăng nhập', async (x) => {
    const page = await x.open('#/');
    await open(page);
    x.same(await page.locator('#sheet .sen-form').count(), 0, 'Khách không được gửi câu hỏi');
    x.same(await page.locator('#sheet .sen-chat [data-action=quick-login]').count(), 1, 'Thiếu nút đăng nhập nhanh');
    await page.click('#sheet [data-topic=bus] summary');
    await page.click('#sheet [data-topic=bus] a.btn');
    await page.waitForFunction(() => location.hash === '#/xe-buyt');
  }],
  ['đã đăng nhập: hỏi, nhận câu trả lời, mở đúng trang; mở lại vẫn còn', async (x) => {
    x.s.state.sen = { reply: 'Bạn bấm mục Đời sống.\nRồi bấm Xe buýt. <img src=x>', topic: 'bus' };
    const page = await x.open('#/', { user: WHO.sep });
    await open(page);
    await ask(page, 'xe buyt o dau');
    await page.locator('#sheet .sen-bot [data-said]').waitFor();
    x.same(await page.locator('#sheet .sen-bot img').count(), 0, 'Câu trả lời bị chèn thành HTML');
    x.same(x.s.state.senAsked.messages.at(-1).content, 'xe buyt o dau', 'Gửi sai câu hỏi');
    await page.click('#sheet .sen-bot a.sen-go');
    await page.waitForFunction(() => location.hash === '#/xe-buyt');
    await open(page);
    x.same(await page.locator('#sheet .sen-me').count(), 1, 'Mất cuộc trò chuyện');
  }],
  ['máy chủ chưa bật: báo rõ và giữ câu hỏi', async (x) => {
    x.allow(/503/);
    const page = await x.open('#/', { user: WHO.sep });
    await open(page);
    await ask(page, 'đăng tin thế nào');
    await page.getByText('Sen chưa trò chuyện được lúc này').waitFor();
    x.same(await page.locator('#sheet .sen-form input').inputValue(), 'đăng tin thế nào', 'Mất câu vừa gõ');
  }],
];
