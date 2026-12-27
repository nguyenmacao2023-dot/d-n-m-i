// Sen dẫn từng bước: khoanh đúng nút trên trang thật, bấm đúng nút thì sang bước sau.
import { WHO } from '../may-chu-gia.mjs';
import { TOURS } from '../../../js/data/tours.js';

const begin = async (page, id) => {
  await page.click('.sen-pet');
  await page.click('.sen-menu [data-sen=help]');
  await page.locator('#sheet .guide').waitFor();
  if (!(await page.locator(`#sheet [data-topic=${id}][open]`).count())) await page.click(`#sheet [data-topic=${id}] summary`);
  await page.click(`#sheet [data-tour=${id}]`);
  await page.locator('.sen-tour').waitFor();
};
/** Vòng sáng ôm đúng phần tử, phần tử nằm trong màn hình và thẻ lời dặn không đè lên nó. */
const around = (selector) => {
  const ring = document.querySelector('.sen-ring'), target = selector.split(', ').map((s) => [...document.querySelectorAll(s)].find((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')).find(Boolean);
  if (!ring || ring.hidden || !target) return false;
  const a = ring.getBoundingClientRect(), b = target.getBoundingClientRect(), c = document.querySelector('.sen-tour').getBoundingClientRect();
  return Math.abs(a.left + 6 - b.left) < 3 && Math.abs(a.top + 6 - b.top) < 3 && b.top >= 0 && b.bottom <= innerHeight + 1 && (c.bottom <= b.top || c.top >= b.bottom);
};
const circled = (x, page, id, step) => x.until(() => page.evaluate(around, TOURS[id].steps[step][1]), `${id}: bước ${step + 1} không khoanh đúng nút`);
const click = async (page, id, step) => {
  for (const s of TOURS[id].steps[step][1].split(', ')) {
    const found = page.locator(s).filter({ visible: true });
    if (await found.count()) return found.first().click();
  }
};

export default [
  ['mọi việc đi trong khu Đời sống và Tôi: bấm theo vòng sáng là tới nơi', async (x) => {
    const page = await x.open('#/', { user: WHO.sep, store: { senMute: true }, height: 740 });
    for (const [id, end] of [['bus', '#/xe-buyt'], ['money', '#/ty-gia'], ['papers', '#/giay-to'], ['phrase', '#/cau-noi'], ['night', '#/macao-ve-dem']]) {
      await x.go(page, '#/thong-bao');
      await begin(page, id);
      for (const step of [0, 1]) { await circled(x, page, id, step); await click(page, id, step); }
      await page.getByText('Xong rồi! Bạn làm được rồi đó.').waitFor();
      x.same(await page.evaluate(() => location.hash), end, `${id}: sai trang`);
      await page.click('.sen-tour [data-t=stop]');
      x.same(await page.locator('.sen-ring, .sen-tour').count(), 0, 'Đóng mà còn sót');
    }
  }],
  ['đăng tin: khoanh nút Đăng, nút Tự điền, ô chọn loại, ô điện thoại, nút gửi', async (x) => {
    const page = await x.open('#/', { user: WHO.lan, store: { senMute: true } });
    await begin(page, 'post');
    await circled(x, page, 'post', 0);
    await click(page, 'post', 0);
    await circled(x, page, 'post', 1);
    await click(page, 'post', 1);
    await circled(x, page, 'post', 2);
    await page.selectOption('#main [name=category]', 'thanh-ly');
    await circled(x, page, 'post', 3);
    await page.click('.sen-tour [data-t=next]');
    await circled(x, page, 'post', 4);
    x.same(await page.locator('.sen:visible').count(), 0, 'Đang dẫn đường thì mèo nổi nên tránh');
    await page.click('.sen-tour [data-t=stop]');
    x.same(await page.locator('.sen-pet:visible').count(), 1, 'Dừng rồi mèo phải trở lại');
  }],
  ['bấm Tiếp mà chưa mở trang thì không khoanh nhầm nút khác', async (x) => {
    const page = await x.open('#/', { user: WHO.lan, store: { senMute: true } });
    await begin(page, 'post');
    for (let i = 0; i < 4; i++) await page.click('.sen-tour [data-t=next]');
    await page.getByText('Bước 5/5').waitFor();
    await page.locator('.sen-tour-missing').waitFor();
    x.same(await page.locator('.sen-ring:visible').count(), 0, 'Khoanh nhầm');
  }],
  ['tìm phòng: tới được thanh liên hệ của tin', async (x) => {
    const page = await x.open('#/', { user: WHO.lan, store: { senMute: true } });
    await begin(page, 'rent');
    for (const step of [0, 1]) { await circled(x, page, 'rent', step); await click(page, 'rent', step); }
    await circled(x, page, 'rent', 2);
  }],
  ['nhắn người bán và đổi ngôn ngữ: khoanh được từng nút', async (x) => {
    const page = await x.open('#/', { user: WHO.lan, store: { senMute: true } });
    await begin(page, 'chat');
    await circled(x, page, 'chat', 0);
    await click(page, 'chat', 0);
    await circled(x, page, 'chat', 1);
    await page.click('.sen-tour [data-t=stop]');
    await x.go(page, '#/thong-bao');
    await begin(page, 'lang');
    await circled(x, page, 'lang', 0);
    await click(page, 'lang', 0);
    await circled(x, page, 'lang', 1);
  }],
  ['đứng ở trang Xe buýt thì Hỗ trợ mở sẵn việc xem xe buýt', async (x) => {
    const page = await x.open('#/xe-buyt');
    await page.click('.sen-pet');
    await page.click('.sen-menu [data-sen=help]');
    await page.locator('#sheet [data-topic=bus][open]').waitFor();
  }],
];
