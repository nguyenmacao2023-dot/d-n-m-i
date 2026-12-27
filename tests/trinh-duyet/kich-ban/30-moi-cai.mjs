// Lời mời cài ứng dụng ở đầu trang Chợ: ai thấy, ai không, và bấm vào thì máy nào được chỉ cách nào.
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const FACEBOOK = `${ANDROID} [FB_IAB/FB4A;FBAV/500.0.0.0;]`;
const WECHAT = `${IPHONE} MicroMessenger/8.0.50`;
const BAR = '#main [data-install-bar]';
const stored = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(`ctm17:${k}`)), key);
const again = async (x, page) => { await page.reload(); await x.ready(page); return page.locator(BAR).count(); };
/* Mở từ biểu tượng ngoài màn hình chính. iPhone: navigator.standalone. Android: display-mode, giả qua matchMedia vì trình duyệt thử không cài được ứng dụng. */
const fromIcon = { ios: () => Object.defineProperty(navigator, 'standalone', { value: true, configurable: true }), android: () => { const real = window.matchMedia.bind(window); window.matchMedia = (q) => (q === '(display-mode: standalone)' ? { ...real('all'), matches: true } : real(q)); } };
const inSafari = () => Object.defineProperty(navigator, 'standalone', { value: false, configurable: true });
const offer = (page, outcome = 'accepted') => page.evaluate((o) => { window.asked ??= 0; const e = new Event('beforeinstallprompt', { cancelable: true }); Object.assign(e, { prompt: async () => { window.asked += 1; }, userChoice: Promise.resolve({ outcome: o }) }); dispatchEvent(e); return e.defaultPrevented; }, outcome);
const tap = (page) => page.locator(`${BAR} [data-action=install]`).click();
const sheet = (page) => page.locator('dialog[open]');

export default [
  ['mời cài: mở từ biểu tượng ngoài màn hình chính (iPhone, Android) thì không mời nữa, kể cả trong trang Tôi', async (x) => {
    for (const [agent, before] of [[IPHONE, fromIcon.ios], [ANDROID, fromIcon.android]]) {
      const page = await x.open('#/', { agent, before });
      x.same(await page.locator(BAR).count(), 0, 'Dải mời');
      x.same(await stored(page, 'appIn'), true, 'Phải nhớ là đã cài');
      await x.go(page, '#/tai-khoan');
      x.same(await page.locator('#main [data-action=install]').count(), 0, 'Dòng cài trong trang Tôi');
    }
  }],
  ['mời cài trên iPhone: chỉ ba bước; bấm "đã cài xong" thì thôi hẳn, bấm ✕ thì bảy ngày sau mới nhắc', async (x) => {
    for (const mode of ['basic', 'advanced']) {
      const page = await x.open('#/', { agent: IPHONE, before: inSafari, store: { mode } });
      const [bar, hero] = await page.evaluate((s) => [document.querySelector(s), document.querySelector('#main .market-top')].map((el) => { const b = el.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, width: b.width }; }), BAR);
      x.ok(bar.top === 0 && bar.width === 390 && bar.bottom <= 72 && hero.top >= bar.bottom, `Dải mời phải mỏng, sát mép, không đè banner: ${JSON.stringify([bar, hero])}`);
      await tap(page);
      await sheet(page).getByText(x.t('install.ios2')).waitFor();
      x.same([await sheet(page).locator('.ins-steps li').count(), await sheet(page).locator('[data-install-now]').isVisible()], [3, false], 'Bảng ba bước, không có nút Cài ngay');
      await sheet(page).locator('[data-action=install-done]').click();
      await x.toast(page, x.t('install.thanks'));
      x.same([await page.locator(BAR).count(), await again(x, page)], [0, 0], 'Đã cài rồi');
    }
    const page = await x.open('#/', { agent: IPHONE, before: inSafari });
    await page.locator(`${BAR} [data-action=install-later]`).click();
    x.same([await page.locator(BAR).count(), await again(x, page)], [0, 0], 'Vừa bấm ẩn');
    const days = (await stored(page, 'appLater') - Date.now()) / 86400000;
    x.ok(days > 6.9 && days <= 7, `Nghỉ bảy ngày, nhận được ${days}`);
    await page.evaluate(() => localStorage.setItem('ctm17:appLater', String(Date.now() - 1)));
    x.same(await again(x, page), 1, 'Hết bảy ngày');
  }],
  ['mời cài trên Android: máy cho hỏi thì cài một chạm, chưa cho thì chỉ ba bước; cài rồi thôi, gỡ ra mời lại', async (x) => {
    const page = await x.open('#/', { agent: ANDROID });
    await tap(page);
    await sheet(page).getByText(x.t('install.android2')).waitFor();
    x.same(await sheet(page).locator('[data-install-now]').isVisible(), false, 'Máy chưa cho cài thẳng');
    x.same(await offer(page), true, 'Không để trình duyệt chèn thêm dải của nó');
    await sheet(page).locator('[data-install-now]').click();
    await x.toast(page, x.t('install.done'));
    x.same([await page.evaluate(() => window.asked), await sheet(page).count(), await page.locator(BAR).count(), await again(x, page)], [1, 0, 0, 0], 'Cài thẳng từ bảng');
    await offer(page);
    await x.go(page, '#/kham-pha');
    await x.go(page, '#/');
    await x.until(async () => await page.locator(BAR).count() === 1, 'Trình duyệt lại mời nghĩa là đã gỡ: phải mời lại');
    await tap(page);
    await x.toast(page, x.t('install.done'));
    const other = await x.open('#/', { agent: ANDROID });
    await offer(other, 'dismissed');
    await tap(other);
    await other.locator(BAR).waitFor({ state: 'detached' });
    x.same([await sheet(other).count(), await again(x, other)], [0, 0], 'Vừa từ chối thì không hỏi dồn');
    const menu = await x.open('#/', { agent: ANDROID });
    await menu.evaluate(() => dispatchEvent(new Event('appinstalled')));
    x.same([await menu.locator(BAR).count(), await again(x, menu)], [0, 0], 'Cài bằng menu của Chrome');
  }],
  ['mời cài: lời mời của Chrome tới trước khi ứng dụng tải xong vẫn dùng được', async (x) => {
    const page = await x.open('#/', { agent: ANDROID, before: () => { window.asked = 0; const real = window.addEventListener.bind(window); window.addEventListener = (name, ...rest) => { real(name, ...rest); if (name !== 'beforeinstallprompt' || window.sent) return; window.sent = true; const e = new Event(name, { cancelable: true }); Object.assign(e, { prompt: async () => { window.asked += 1; }, userChoice: Promise.resolve({ outcome: 'accepted' }) }); dispatchEvent(e); }; } });
    await tap(page);
    await x.toast(page, x.t('install.done'));
    x.same(await page.evaluate(() => window.asked), 1, 'Số lần hỏi');
  }],
  ['mời cài trong Facebook, WeChat: chỉ cách mở ra trình duyệt, chép được liên kết; máy tính không thấy dải mời', async (x) => {
    for (const agent of [FACEBOOK, WECHAT]) {
      const page = await x.open('#/', { agent });
      await tap(page);
      await sheet(page).getByText(x.t('install.inapp2')).waitFor();
      x.same(await sheet(page).locator('[data-action=install-done]').count(), 0, 'Ở đây chưa cài được nên không hỏi đã cài chưa');
      x.same(await sheet(page).locator('[data-action=copy]').getAttribute('data-text'), page.url(), 'Liên kết'); // không đọc bộ nhớ tạm: các bài chạy song song dùng chung nó
      await sheet(page).locator('[data-action=copy]').click();
      await x.toast(page, x.t('action.copied'));
    }
    for (const width of [390, 1280]) x.same(await (await x.open('#/', { width })).locator(BAR).count(), 0, 'Trình duyệt máy tính');
  }],
  ['mời cài: ba ngôn ngữ, màn hình hẹp 320 px, chữ không tràn, nút đủ lớn, bảng không quá màn hình', async (x) => {
    for (const lang of ['vi', 'zh-CN', 'en']) await Promise.all([IPHONE, ANDROID, FACEBOOK].map(async (agent) => { // ba trang một lượt: chín trang cùng lúc thì máy nghẽn, trang mở quá 8 giây
      const page = await x.open('#/', { agent, lang, width: 320, height: 640 });
      await tap(page);
      await sheet(page).locator('.ins-steps').waitFor();
      const bad = await page.evaluate((s) => [...document.querySelectorAll(`${s} b, ${s} button, dialog[open] :is(h2, p, li, li span, li small, button:not([hidden]))`)].filter((el) => { const b = el.getBoundingClientRect(); return el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline' || b.right > innerWidth + 0.5 || b.left < 0 || (el.matches('button') && b.width > 0 && Math.min(b.width, b.height) < 40); }).map((el) => el.outerHTML.slice(0, 120)), BAR);
      x.same(bad, [], `${lang} ${agent.slice(-30)}`);
      x.same(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, 'Trang không trượt ngang');
    }));
  }],
];
