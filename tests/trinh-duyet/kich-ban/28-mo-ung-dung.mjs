import { fontsReady } from '../do-trang.mjs';
// Vừa mở ứng dụng: nút không đè nhau, chữ thanh dưới không dính nhau, Đăng tin nhanh (không cần tài khoản) thấy ngay; mọi trang đăng cũng mở đầu bằng nó.
const measure = () => {
  const box = (e, name) => { const g = document.createRange(); g.selectNodeContents(e); const r = (name ? g : e).getBoundingClientRect(); return { name: name || e.className || e.dataset.db, l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  const hero = document.querySelector('[data-day-banner]');
  const now = hero.querySelector('.db-slide:not([inert])');
  const list = [...[...hero.querySelectorAll('.db-go, .db-tabs')].map((e) => box(e)), ...[...now.querySelectorAll('.db-text > *')].map((e) => box(e, e.className || e.tagName))];
  const bad = [];
  list.forEach((a, i) => list.slice(i + 1).forEach((b) => { if (a.l < b.r - 0.5 && a.r > b.l + 0.5 && a.t < b.b - 0.5 && a.b > b.t + 0.5) bad.push(`${a.name} đè ${b.name}`); }));
  const go = hero.querySelector('.db-go span');
  if (go.scrollWidth > go.clientWidth) bad.push('chữ nút banner bị cắt');
  const tabs = [...hero.querySelectorAll('.db-tabs button')].map((e) => box(e));
  if (tabs.length !== 3 || tabs.some((b) => b.b - b.t < 32)) bad.push('nút chọn buổi thiếu hoặc quá nhỏ');
  const nav = [...document.querySelectorAll('.bottom-nav a:not(.nav-post)')].map((a) => box(a.lastChild, 'nav'));
  if (nav.slice(1).some((b, i) => b.l - nav[i].r < 5)) bad.push('chữ thanh dưới dính nhau');
  if (nav.some((b) => Math.abs(b.b - nav[0].b) > 1)) bad.push('chữ thanh dưới lệch hàng');
  const hello = document.querySelector('.market-hello'); const chips = document.querySelector('.tl-chips').getBoundingClientRect(); const search = document.querySelector('.searchbar.is-home').getBoundingClientRect(); const top = document.querySelector('.market-head').getBoundingClientRect();
  const h = hello.getBoundingClientRect(); if (h.top < top.bottom - 1 || h.bottom > chips.top + 1 || chips.bottom > search.top + 1) bad.push('phần đầu trang đè nhau');
  if (document.querySelector('.big-tiles').getBoundingClientRect().bottom > document.querySelector('.bottom-nav').getBoundingClientRect().top) bad.push('ba ô chính bị khuất');
  document.querySelectorAll('.big-tiles b, .home-map-go .btn, .sen-giup :is(h2, b)').forEach((e) => { if (e.scrollWidth > e.clientWidth + 1) bad.push(`chữ bị cắt: ${e.textContent}`); });
  return bad;
};

export default [
  ['trang Chợ lúc vừa mở: không gì đè nhau, Đăng tin nhanh thấy ngay; mọi cỡ điện thoại, ba ngôn ngữ, ba buổi', async (x) => {
    const jobs = ['vi', 'en', 'zh-CN'].flatMap((lang) => [320, 360, 390].map((width) => [lang, width]));
    const run = async ([lang, width]) => {
      const page = await x.open('#/', { lang, width, height: 729, store: { theme: width === 390 ? 'light' : 'dark' } });
      for (const key of ['morning', 'afternoon', 'night']) {
        await page.locator(`[data-db=${key}]`).click();
        await page.waitForFunction((k) => document.querySelector('[data-day-banner]').dataset.shown === k, key);
        await page.waitForTimeout(450);
        await page.evaluate(fontsReady);
        x.same(await page.evaluate(measure), [], `${lang} ${width} ${key}`);
      }
      await page.context().close();
    };
    while (jobs.length) await Promise.all(jobs.splice(0, 6).map(run));
  }],
  ['bấm chọn buổi đúng lúc trang đổi cỡ (tin vừa tải xong, xoay máy): vẫn tới buổi vừa bấm, không trượt về chỗ cũ', async (x) => {
    const page = await x.open('#/', { width: 390 });
    for (const [n, key] of ['morning', 'night', 'afternoon', 'morning'].entries()) {
      await page.evaluate((k) => {
        document.querySelector(`[data-db=${k}]`).click();
        document.querySelector('[data-day-banner]').style.width = `${document.querySelector('.db-track').clientWidth - 12}px`;
      }, key);
      await page.waitForTimeout(900);
      x.same(await page.evaluate(() => document.querySelector('[data-day-banner]').dataset.shown), key, `Lần ${n + 1}`);
    }
  }],
  ['trang Đăng tin hỏi muốn đăng kiểu nào; trang của mọi loại đăng đều mở đầu bằng lối nhờ mèo viết giúp, trước cả biểu mẫu', async (x) => {
    const page = await x.open('#/');
    const types = await page.evaluate(async () => (await import('/js/ui/post-types.js')).POST_TYPES.map((p) => p.href));
    x.ok(types.length >= 6, 'Danh sách loại đăng');
    for (const href of ['#/dang-tin?cach=tu-dien', ...types]) {
      await x.go(page, href);
      await page.locator('#main .qk').waitFor();
      const [top, first] = await page.evaluate(() => { const at = (e) => e.getBoundingClientRect().top + scrollY; const form = document.querySelector('#main form, #main .qp'); return [at(document.querySelector('#main .qk')), form ? at(form) : Infinity]; });
      x.same(await page.locator('#nav .nav-post').count(), 0, `${href}: nút Đăng nổi che biểu mẫu`);
      x.ok(top < 260 && top < first, `${href}: thẻ ở ${Math.round(top)}, biểu mẫu ở ${Math.round(first)}`);
    }
  }],
  ['Đăng tin: vào thẳng chỗ gõ cùng Sen, không hỏi tài khoản; Mình tự viết mở biểu mẫu; đang viết dở thì mở lại biểu mẫu', async (x) => {
    const page = await x.open('#/');
    await page.click('.sen-pet');
    await page.locator('#sheet a[data-sen=post][href="#/dang-tin"]').click();
    await page.locator('#main [data-compose] [name=body]').waitFor();
    x.same(await page.locator('#sheet[open]').count(), 0, 'Bảng của Sen phải đóng khi sang trang Đăng tin');
    await x.go(page, '#/dang-tin');
    await page.locator('#main [data-compose] [data-self]').click();
    await page.locator('#main form[data-post] [name=title]').fill('Quạt đứng');
    await page.waitForTimeout(700);
    await x.go(page, '#/');
    await x.go(page, '#/dang-tin');
    x.same([await page.locator('#main [data-compose]').count(), await page.locator('#main form[data-post] [name=title]').inputValue()], [0, 'Quạt đứng'], 'Đang viết dở');
    await x.go(page, '#/');
    await x.go(page, '#/dang-nhanh?cach=chu');
    await page.waitForFunction(() => document.activeElement?.matches('#main textarea'));
    x.same(await page.locator('#sheet[open]').count(), 0, 'Không hiện bảng đăng nhập');
    await x.go(page, '#/dang-nhanh');
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#main [data-shots] .pick').click()]);
    x.ok(chooser.isMultiple(), 'Chọn được nhiều ảnh chụp');
  }],
];
