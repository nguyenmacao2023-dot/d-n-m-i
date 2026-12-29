// Chuyện bà con hay hỏi (lương, thuê nhà, xe buýt...): Sen đáp ngay, không tốn lượt AI, bấm là đọc được cả bài có nguồn chính thức.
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
  return page.locator('.sen-bot').last();
};

export default [
  ['hỏi chuyện đi làm, thuê nhà: đáp thẳng, bấm mở đúng bài, không gọi AI', async (x) => {
    const page = await talk(x);
    const rent = await ask(page, 'chu nha doi coc 3 thang dung ko');
    x.ok(/hai tháng|2 tháng/.test(await rent.innerText()), await rent.innerText());
    const pass = await ask(page, 'ê sen chủ giữ hộ chiếu của em có đúng luật không');
    x.ok((await pass.innerText()).includes('Không đúng luật'), await pass.innerText());
    x.same(x.s.state.senAsked, undefined, 'Đáp ngay trên máy, không tốn lượt AI');
    await pass.locator('a.sen-go').first().click();
    await x.until(() => page.evaluate(() => location.hash === '#/phap-luat/cho-o-giay-to'), 'Chưa mở bài');
    await x.until(async () => /dsal\.gov\.mo/.test(await page.locator('main').innerHTML()), 'Bài phải có nguồn chính thức');
  }],
  ['ý lấy từ trang ngoài: nút mở trang chính thức ở thẻ mới, không rời ứng dụng', async (x) => {
    const page = await talk(x);
    const bus = await ask(page, 'đi xe buýt trả tiền mặt hết bao nhiêu');
    const go = bus.locator('a.sen-go').first();
    x.ok(/6 MOP/.test(await bus.innerText()), await bus.innerText());
    if (/^https:/.test(await go.getAttribute('href'))) x.same([await go.getAttribute('target'), await go.getAttribute('rel')], ['_blank', 'noopener'], 'Mở thẻ mới');
  }],
  ['visa, hải quan, chuyện báo công an: đáp ngay, bấm mở được bài mới ở mục Pháp luật', async (x) => {
    const page = await talk(x);
    const visa = await ask(page, 'thẻ xanh đi hồng kông có cần visa không');
    x.ok(/phải có visa/.test(await visa.innerText()), await visa.innerText());
    const pork = await ask(page, 'mang chả lụa vô macao dc ko');
    x.ok(/^Không\. Thịt/m.test(await pork.innerText()), await pork.innerText());
    const beaten = await ask(page, 'bị chồng đánh có báo công an được không');
    x.ok(/999/.test(await beaten.innerText()) && /2822 1150/.test(await beaten.innerText()), await beaten.innerText());
    x.same(x.s.state.senAsked, undefined, 'Đáp ngay trên máy, không tốn lượt AI');
    await beaten.locator('a.sen-go').first().click();
    await x.until(() => page.evaluate(() => location.hash === '#/phap-luat/bao-luc-gia-dinh'), 'Chưa mở bài');
    await x.until(async () => /bo\.dsaj\.gov\.mo/.test(await page.locator('main').innerHTML()), 'Bài phải có nguồn chính thức');
  }],
  ['kể chuyện dài: AI trả lời kèm đúng bài luật; AI bận thì vẫn có ý soạn sẵn', async (x) => {
    const story = 'em làm được 2 năm rưỡi, chủ cho nghỉ khi hợp đồng còn 5 tháng, lương 9000 thì được đền bao nhiêu';
    x.s.state.sen = { reply: 'Chủ đền 15 ngày lương, tức 4.500 MOP nha.', topic: '', look: '', offer: '', use: [1] };
    const page = await talk(x);
    x.ok((await (await ask(page, story)).innerText()).includes('4.500 MOP'), 'AI phải trả lời');
    x.ok(/3 ngày lương/.test(x.s.state.senAsked.docs), x.s.state.senAsked.docs);
    x.allow(/503.*functions\/v1\/sen/); // từ đây giả AI bận
    x.s.state.sen = null;
    const spare = await ask(page, `dạ ${story} vậy`);
    x.ok((await spare.innerText()).includes('đền 3 ngày lương cơ bản'), await spare.innerText());
  }],
  ['trang Pháp luật có mục Đời sống: thuê nhà, ồn ào ban đêm, thuốc lá điện tử', async (x) => {
    const page = await x.open('#/phap-luat');
    await page.getByRole('link', { name: x.t('news.tag.life'), exact: true }).or(page.getByRole('button', { name: x.t('news.tag.life'), exact: true })).first().click();
    await x.until(async () => (await page.locator('main a[href="#/phap-luat/thue-nha"]').count()) > 0, 'Chưa thấy bài thuê nhà');
    await x.until(async () => (await page.locator('main a[href="#/phap-luat/tang-ca"]').count()) === 0, 'Bài đi làm nằm ở mục khác');
  }],
];
