// Nhờ Sen làm giùm: Sen chỉ soạn nút; chưa bấm thì chưa có gì đổi, bấm rồi mới làm và báo đã xong.
import { WHO, TIN, id } from '../may-chu-gia.mjs';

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
  return { bot, text: await bot.locator('[data-said]').innerText(), acts: await bot.locator('[data-do]').allInnerTexts() };
};
const press = async (a, n = 0) => { await a.bot.locator('[data-do]').nth(n).click(); await a.bot.locator('.sen-done').waitFor(); return a.bot.locator('.sen-done').innerText(); };
const soon = (days) => new Date(Date.now() + days * 86400000).toISOString();

export default [
  ['gia hạn tin, đánh dấu tin đã xong: bấm nút mới làm, làm xong nút biến mất', async (x) => {
    x.s.addListing({ id: id(720), owner_id: WHO.minh, category_id: 'thanh-ly', title: 'Tủ lạnh nhỏ của Minh', price: 500, category_data: { condition: 'Như mới' }, expires_at: soon(3) });
    x.s.addListing({ id: id(721), owner_id: WHO.minh, category_id: 'thanh-ly', title: 'Quạt đứng của Minh', price: 80, category_data: { condition: 'Đã dùng' }, expires_at: soon(40) });
    const page = await talk(x);
    const a = await ask(page, 'gia hạn tin tủ lạnh giùm mình');
    x.same(a.acts, ['Gia hạn “Tủ lạnh nhỏ của Minh”']);
    const before = x.s.db.listings.find((l) => l.id === id(720)).expires_at;
    x.same(x.s.db.listings.find((l) => l.id === id(720)).expires_at, before, 'Chưa bấm mà đã gia hạn');
    x.ok((await press(a)).includes('60 ngày'), 'Bấm xong phải báo đã gia hạn');
    x.ok(Date.parse(x.s.db.listings.find((l) => l.id === id(720)).expires_at) > Date.parse(before), 'Bấm rồi mà hạn không đổi');
    x.same(await a.bot.locator('[data-do]').count(), 0, 'Làm xong vẫn còn nút');
    const b = await ask(page, 'tin quạt đứng của mình bán rồi');
    x.same(b.acts, ['Đã xong: “Quạt đứng của Minh”']);
    x.same(x.s.db.listings.find((l) => l.id === id(721)).status, 'published', 'Chưa bấm mà tin đã đổi');
    await press(b);
    x.same(x.s.db.listings.find((l) => l.id === id(721)).status, 'sold');
    const c = await ask(page, 'gia hạn tin giùm mình');
    x.same(c.acts, ['Gia hạn “Tủ lạnh nhỏ của Minh”'], 'Tin đã bán không còn để gia hạn');
    const d = await ask(page, 'gia hạn tin xe máy giùm mình');
    x.ok(d.acts.length === 0 && d.text.includes('chưa thấy tin nào'), d.text);
    x.same(x.s.state.senAsked, undefined, 'Việc riêng mà vẫn gọi AI');
    x.same(page.errors ?? [], [], 'Lỗi trên trang');
  }],
  ['lưu tin vừa xem, báo khi có tin mới, ghi hạn giấy tờ: bấm nút mới làm', async (x) => {
    const page = await talk(x);
    await ask(page, 'có ai bán xe đạp không');
    const a = await ask(page, 'lưu cái đó lại');
    x.same(a.acts, ['Lưu “Xe đạp gấp còn tốt”']);
    x.same(x.s.db.favorites.filter((f) => f.user_id === WHO.minh).length, 0, 'Chưa bấm mà đã lưu');
    x.ok((await press(a)).includes('Đã lưu'));
    x.same(x.s.db.favorites.filter((f) => f.user_id === WHO.minh).map((f) => f.listing_id), [TIN.xe]);
    const b = await ask(page, 'có phòng ở taipa dưới 4000 thì báo mình');
    x.same(b.acts, ['Lưu và bật chuông báo']);
    x.ok(b.text.includes('Taipa') && b.text.includes('4.000'), b.text);
    x.same(x.s.db.saved_searches.length, 0, 'Chưa bấm mà đã lưu tìm kiếm');
    await press(b);
    const kept = x.s.db.saved_searches.filter((r) => r.user_id === WHO.minh);
    x.ok(kept.length === 1 && kept[0].hash.startsWith('#/danh-muc/tim-tro?') && kept[0].hash.includes('max=4000') && kept[0].hash.includes('khu=taipa'), JSON.stringify(kept));
    const again = await ask(page, 'có phòng ở taipa dưới 4000 thì báo mình');
    x.ok(again.acts.length === 0 && again.text.includes('đã lưu'), again.text);
    const c = await ask(page, 'nhắc mình thẻ xanh hết hạn ngày 12/5/2027');
    x.same(c.acts, ['Ghi Thẻ lao động (thẻ xanh): 12/05/2027']);
    await press(c);
    const papers = await ask(page, 'thẻ xanh của mình còn bao lâu');
    x.ok(papers.text.includes('Thẻ lao động') && /còn \d+ ngày/.test(papers.text), papers.text);
    x.same(x.s.state.senAsked, undefined, 'Nhờ làm giùm mà vẫn gọi AI');
    // Mở lại bảng trò chuyện: việc đã làm không hiện lại nút.
    await page.keyboard.press('Escape');
    await page.click('.sen-pet');
    await page.click('.sen-menu [data-sen=talk]');
    await page.locator('.sen-form').waitFor();
    x.same(await page.locator('.sen-bot [data-do]').count(), 0, 'Mở lại vẫn còn nút của việc đã làm');
    x.ok(await page.locator('.sen-bot .sen-done').count() >= 3, 'Mở lại phải còn dòng báo đã xong');
    x.same(page.errors ?? [], [], 'Lỗi trên trang');
  }],
];
