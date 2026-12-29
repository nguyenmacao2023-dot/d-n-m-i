// Sen chỉ đường đi xe buýt: trạm gần chỗ đang đứng, đứng bên nào, mấy trạm, xuống đâu; vị trí của người hỏi không rời máy.
import { WHO } from '../may-chu-gia.mjs';

const BESIDE_LISBOA = { latitude: 22.1909, longitude: 113.5439 };
const talk = async (x, options = {}) => {
  const page = await x.open('#/', { user: WHO.minh, ...options });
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
  return { text: await bot.locator('[data-said]').innerText(), links: await bot.locator('a.sen-go').evaluateAll((a) => a.map((e) => e.getAttribute('href'))) };
};

export default [
  ['trạm gần chỗ đang đứng, rồi hỏi nối: đi tới đâu, bên nào, mấy trạm; vị trí không gửi cho AI', async (x) => {
    x.s.state.sen = { reply: 'Dạ Sen kể nghe nè.' };
    const page = await talk(x);
    await page.context().grantPermissions(['geolocation']); await page.context().setGeolocation(BESIDE_LISBOA);
    const near = await ask(page, 'gần đây có trạm xe buýt nào');
    x.ok(/\(mã M\d+\), cách khoảng \d+ m/.test(near.text) && near.links[0].startsWith('#/xe-buyt/tram/M'), `Trạm gần: ${near.text}`);
    const way = await ask(page, 'từ đây đi venetian xe gì');
    x.ok(/1\. Đón xe \w+ ở trạm .*\(mã M\d+\).*hướng về/.test(way.text) && /2\. Ngồi \d+ trạm, xuống ở .*\(mã T\d+\)/.test(way.text), `Đường đi: ${way.text}`);
    x.ok(way.links.some((h) => h.startsWith('#/xe-buyt/tuyen/')) && way.links.some((h) => h.startsWith('#/xe-buyt/tram/')), `Thiếu nút mở tuyến, mở trạm: ${way.links}`);
    const side = await ask(page, 'đứng bên nào đường');
    x.ok(/^Dạ đứng bên có trạm/.test(side.text) && side.text.includes(x.t('sen.xe.tip')), `Bên nào: ${side.text}`);
    const count = await ask(page, 'mấy trạm nữa thì xuống');
    x.ok(/\d+ trạm/.test(count.text), `Mấy trạm: ${count.text}`);
    await ask(page, 'kể em nghe một chuyện cười đi');
    const sent = x.s.state.senAsked;
    x.ok(sent?.messages?.length > 4, 'Câu tán gẫu phải tới AI, kèm những câu trước');
    x.ok(!/mã M\d+|22\.19|113\.54/.test(JSON.stringify(sent)), `Lộ chỗ đang đứng cho AI: ${JSON.stringify(sent).slice(0, 600)}`);
  }],
  ['không cho định vị: hỏi đang ở đâu, nói tên chỗ là chỉ tiếp được; gõ sai chữ vẫn hiểu', async (x) => {
    const page = await talk(x);
    const to = await ask(page, 'đi venetian xe số mấy');
    x.ok(/Venetian.*: \w+, \w+/.test(to.text) && /ở đâu/.test(to.text), `Chưa biết ở đâu: ${to.text}`);
    const from = await ask(page, 'mình ở cam lùn');
    x.ok(/1\. Đón xe \w+ ở trạm/.test(from.text) && from.text.includes('Khu Cam Lùng'), `Nối câu: ${from.text}`);
    const typo = await ask(page, 'từ chợ đỏ đi taiipa xuốn trạm nào');
    x.ok(/^Dạ xuống ở trạm/.test(typo.text), `Gõ sai: ${typo.text}`);
  }],
];
