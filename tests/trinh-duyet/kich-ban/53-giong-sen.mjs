// Giọng riêng của Sen: đọc từng câu bằng tiếng do máy chủ tạo; hỏng, chậm, hết lượt thì đọc bằng giọng của điện thoại, không im.
import { readFileSync } from 'node:fs';
import { WHO } from '../may-chu-gia.mjs';

const MP3 = readFileSync(new URL('../../../assets/giong/im.mp3', import.meta.url));
const ok = () => ({ contentType: 'audio/mpeg', body: MP3 });
// Giọng của điện thoại được giả; tệp tiếng thì phát thật, chỉ ghi lại đã phát tệp nào.
const listen = () => {
  window.phone = []; window.heard = [];
  speechSynthesis.getVoices = () => [];
  speechSynthesis.speak = (u) => { window.phone.push(u.text); setTimeout(() => { u.onstart?.(); u.onend?.(); }, 20); };
  const play = HTMLMediaElement.prototype.play;
  // Ghi ngay lúc tiếng dứt, trước khi ứng dụng làm việc tiếp (capture); tiếng bị câu khác thay giữa chừng thì không tính là đã nghe.
  HTMLMediaElement.prototype.play = function () { const { src } = this; this.addEventListener('ended', () => { if (this.src === src) window.heard.push(src.split('/').at(-1)); }, { once: true, capture: true }); return play.call(this); };
};
const talk = async (x, options = {}) => {
  const page = await x.open('#/', { user: WHO.minh, before: listen, ...options });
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
  return page.locator('.sen-bot').last().locator('[data-speak]');
};
const done = (page) => page.waitForFunction(() => document.querySelector('.sen-bot:last-of-type [data-speak]')?.getAttribute('aria-pressed') === 'false');
const phone = (page) => page.evaluate(() => window.phone);

export default [
  ['bấm nghe: tạo tiếng từng câu theo thứ tự, phát hết, không đụng giọng điện thoại; nghe lại không tạo lần nữa', async (x) => {
    x.s.state.voice = ok;
    const page = await talk(x);
    const button = await ask(page, 'cam lùn ở đâu');
    await button.click();
    x.same(await button.getAttribute('aria-pressed'), 'true', 'Nút phải hiện là đang đọc');
    await page.waitForFunction(() => window.heard.filter((s) => s !== 'im.mp3').length === 3);
    await done(page);
    x.same(x.s.state.voiced, ['Chắc bạn hỏi Khu Cam Lùng phải hông?', 'Khu Cam Lùng nằm ở Bán đảo Macao.', 'Trên bản đồ ghi là ZAPE.'], 'Đọc sai câu hoặc sai thứ tự');
    x.same(await phone(page), [], 'Không được đọc hai giọng');
    await button.click();
    await page.waitForFunction(() => window.heard.filter((s) => s !== 'im.mp3').length === 6);
    x.same(x.s.state.voiced.length, 3, 'Nghe lại mà tạo tiếng lần nữa thì phí lượt');
  }],
  ['hết lượt giữa chừng: điện thoại đọc nốt phần còn lại, lần sau không hỏi máy chủ nữa', async (x) => {
    x.allow(/429/);
    x.s.state.voice = (b) => (b?.text.startsWith('Trên bản đồ') ? { status: 429, json: { code: 'limit' } } : ok());
    const page = await talk(x);
    const button = await ask(page, 'cam lùn ở đâu');
    await button.click();
    await page.waitForFunction(() => window.phone.length === 1);
    x.same(await phone(page), ['Trên bản đồ ghi là ZAPE.']);
    await done(page);
    const asked = x.s.state.voiced.length;
    await button.click();
    await page.waitForFunction(() => window.phone.length === 2);
    x.same(x.s.state.voiced.length, asked, 'Hết lượt rồi thì khỏi hỏi');
  }],
  ['máy chủ chậm: không để người nghe chờ mãi, điện thoại đọc thay', async (x) => {
    x.s.state.voice = (b) => (b ? null : ok()); // câu nào cũng treo
    const page = await talk(x);
    const button = await ask(page, 'cam lùng ở đâu');
    await button.click();
    await page.waitForFunction(() => window.phone.length === 1, null, { timeout: 7900 });
    x.ok((await phone(page))[0].includes('Khu Cam Lùng nằm ở Bán đảo Macao.'), await phone(page));
    await done(page);
  }],
  ['bấm dừng: im ngay, không đọc tiếp câu sau', async (x) => {
    x.s.state.voice = (b) => (b?.text.startsWith('Khu Cam') ? null : ok());
    const page = await talk(x);
    const button = await ask(page, 'cam lùn ở đâu');
    await button.click();
    await page.waitForFunction(() => window.heard.some((s) => s !== 'im.mp3'));
    await button.click();
    x.same(await button.getAttribute('aria-pressed'), 'false');
    await page.waitForTimeout(6300);
    x.same([await phone(page), (await page.evaluate(() => window.heard)).filter((s) => s !== 'im.mp3').length], [[], 1], 'Đã bấm dừng mà còn đọc');
  }],
  ['hạn giấy tờ và quán gần chỗ đang đứng: không rời khỏi máy, đọc bằng giọng điện thoại', async (x) => {
    x.s.state.voice = ok;
    const page = await talk(x);
    await page.context().grantPermissions(['geolocation']);
    await page.context().setGeolocation({ latitude: 22.1972, longitude: 113.5432, accuracy: 10 });
    await page.evaluate(async () => (await import('./js/core/mine.js')).writePapers([{ id: 'a', kind: 'ho-chieu', date: '2030-05-06', name: 'BIMAT' }]));
    await (await ask(page, 'giấy tờ của tôi còn bao lâu')).click();
    await page.waitForFunction(() => window.phone.length === 1);
    x.ok((await phone(page))[0].includes('BIMAT'), await phone(page));
    await done(page);
    await (await ask(page, 'quán ăn nào gần đây')).click();
    await page.waitForFunction(() => window.phone.length === 2);
    x.ok((await phone(page))[1].includes('khoảng'), 'Phải là danh sách có khoảng cách tính từ chỗ đang đứng');
    await done(page);
    await (await ask(page, 'còn quán nào nữa không')).click();
    await page.waitForFunction(() => window.phone.length === 3);
    x.same(x.s.state.voiced?.length ?? 0, 0, 'Lộ hạn giấy tờ hoặc vị trí lên máy chủ');
  }],
  ['câu sau phải đọc bằng giọng điện thoại: chờ giọng Sen nói xong câu trước, không đè lên nhau', async (x) => {
    x.s.state.voice = ok;
    const page = await talk(x);
    const order = await page.evaluate(async () => {
      const { speakText } = await import('./js/ui/speak.js');
      const busy = []; const talk = speechSynthesis.speak;
      speechSynthesis.speak = (u) => { busy.push(window.heard.length); talk(u); };
      window.heard.length = 0;
      speakText('Đói rồi hả, để Sen kiếm cho. Đợi Sen tìm quán gần bạn nha.');
      await new Promise((done) => speakText('Quán cách bạn 100 m', { queue: true, onDevice: true, onEnd: done }));
      return [busy, window.phone];
    });
    x.same(order, [[2], ['Quán cách bạn 100 m']], 'Giọng điện thoại phải đợi đủ hai câu trước');
  }],
  ['app tiếng Trung và máy không có giọng nào: tiếng Trung không hỏi máy chủ; tiếng Việt vẫn nghe được', async (x) => {
    x.s.state.voice = ok;
    const page = await talk(x, { before: () => { delete window.speechSynthesis; Object.defineProperty(window, 'speechSynthesis', { value: undefined }); window.heard = []; } });
    const button = await ask(page, 'cam lùn ở đâu');
    x.same(await button.count(), 1, 'Trình duyệt trong Zalo không có giọng đọc thì vẫn nghe được giọng Sen');
    const zh = await x.open('#/', { user: WHO.minh, lang: 'zh-CN', before: listen });
    await zh.click('.sen-pet');
    await zh.click('.sen-menu [data-sen=talk]');
    await zh.locator('.sen-form').waitFor();
    await zh.waitForTimeout(300);
    x.same(x.s.state.voiced?.length ?? 0, 0);
  }],
];
