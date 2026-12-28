// Hỏi Sen một chỗ trên bản đồ, nói lệch ("cam lùn", "hắc sau bản") vẫn ra đúng chỗ.
import { WHO } from '../may-chu-gia.mjs';

const talk = async (x, options = {}) => {
  const page = await x.open('#/', { user: WHO.minh, ...options });
  await page.click('.sen-pet');
  await page.click('.sen-menu [data-sen=talk]');
  await page.locator('.sen-form').waitFor();
  return page;
};
/** Gõ một câu, đợi câu trả lời mới, trả { text, links }. */
const ask = async (page, q) => {
  const n = await page.locator('.sen-bot [data-said]').count();
  await page.fill('.sen-form [name=q]', q);
  await page.click('.sen-form button');
  await page.waitForFunction((k) => document.querySelectorAll('.sen-bot [data-said]').length > k, n);
  const bot = page.locator('.sen-bot').last();
  return { text: await bot.locator('[data-said]').innerText(), said: await bot.locator('[data-said]').getAttribute('data-say'), links: await bot.locator('a.sen-go').evaluateAll((a) => a.map((e) => e.getAttribute('href'))) };
};

export default [
  ['nói lệch tên khu: Sen đoán đúng, nói rõ là đoán, có nút mở bản đồ đúng khu', async (x) => {
    const page = await talk(x);
    for (const [q, name, id] of [['cam lùn ở đâu', 'Khu Cam Lùng', 'tan-khau-ngan'], ['đường tới hắc sau bản', 'Hắc Sao Bản', 'hac-sa-hoan']]) {
      const a = await ask(page, q);
      x.ok(a.text.includes(x.t('sen.data.guess', { name })), `Phải nói là đang đoán: ${a.text}`);
      x.same(a.links, [`#/ban-do?vung=${id}`], q);
      x.ok(!/\p{Script=Han}/u.test(a.said), `Giọng đọc tiếng Việt không đọc chữ Hán: ${a.said}`);
    }
    const sure = await ask(page, 'cam lùng ở đâu');
    x.ok(!sure.text.includes(x.t('sen.data.guess', { name: 'Khu Cam Lùng' })), `Nói đúng tên thì khỏi hỏi lại: ${sure.text}`);
    x.same(x.s.state.senAsked, undefined, 'Đáp ngay trên máy, không tốn lượt AI');
    await page.locator('.sen-bot').last().locator('a.sen-go').click();
    await x.until(() => page.evaluate(() => location.hash.includes('vung=tan-khau-ngan')), 'Chưa mở bản đồ');
  }],
  ['chỗ cụ thể trên bản đồ, kể cả nơi bà con đề xuất: ra đúng trang của nơi đó', async (x) => {
    const page = await talk(x);
    const a = await ask(page, 'di tích thánh phao lô ở đâu');
    x.ok(a.links.some((h) => h.includes('tan-tich-thanh-phaolo')), JSON.stringify(a));
  }],
  ['tìm phòng, tìm quán theo khu nói lệch: phòng đúng khu vực, quán gần khu đó', async (x) => {
    x.s.addListing({ owner_id: WHO.lan, category_id: 'tim-tro', title: 'Phòng Taipa rẻ', price: 1000, area: 'taipa', category_data: { roomType: 'Phòng riêng', payPer: 'tháng' } });
    const page = await talk(x);
    const room = await ask(page, 'có phòng trọ ở cam lùn không');
    x.ok(!room.text.includes('Phòng Taipa rẻ') && room.text.includes('Phòng riêng gần chợ Đỏ'), `Phòng phải ở bán đảo: ${room.text}`);
    x.ok(room.text.includes('Khu Cam Lùng'), room.text);
    const food = await ask(page, 'quán ăn gần hắc sau bản');
    x.ok(food.text.startsWith(x.t('sen.data.foodAt', { name: 'Hắc Sao Bản' })), food.text);
  }],
  ['đang xem phòng, hỏi nối "còn ở… thì sao": lọc lại theo khu đó', async (x) => {
    x.s.addListing({ owner_id: WHO.lan, category_id: 'tim-tro', title: 'Phòng Taipa rẻ', price: 1000, area: 'taipa', category_data: { roomType: 'Phòng riêng', payPer: 'tháng' } });
    const page = await talk(x);
    x.ok((await ask(page, 'có phòng trọ không')).text.includes('Phòng Taipa rẻ'), 'Lúc đầu có cả Taipa');
    const more = await ask(page, 'còn ở hắc sau bản thì sao');
    x.ok(!more.text.includes('Phòng Taipa rẻ') && more.text.includes('Phòng riêng gần chợ Đỏ'), more.text);
  }],
  ['AI nhờ tra quán ăn mà quên tên khu: vẫn tìm quanh khu người ta vừa nói', async (x) => {
    x.s.state.sen = { reply: 'Đói rồi hả, để Sen kiếm cho.', topic: '', look: 'quán ăn', offer: '' };
    const page = await talk(x);
    const a = await ask(page, 'đang đứng ở cam lùn mà bụng kêu ọt ọt');
    x.ok(a.text.includes(x.t('sen.data.foodAt', { name: 'Khu Cam Lùng' }).replace(/^Dạ /, '').slice(3)), a.text);
  }],
  ['chuyện khác có nhắc tên khu: để AI trả lời, kèm tên đúng cho AI hiểu', async (x) => {
    x.s.state.sen = { reply: 'Khu đó vui mà, bạn kể Sen nghe đi.', topic: '', look: '', offer: '' };
    const page = await talk(x);
    await ask(page, 'hôm qua mình đi cam lùn gặp bạn cũ vui ghê');
    x.ok(x.s.state.senAsked.now.includes('Khu Cam Lùng'), x.s.state.senAsked.now);
    await ask(page, 'bà chủ nhà mình khó tính quá trời');
    x.ok(!x.s.state.senAsked.now.includes('Cam Lùng'), 'Câu sau không nhắc nữa thì thôi');
  }],
];
