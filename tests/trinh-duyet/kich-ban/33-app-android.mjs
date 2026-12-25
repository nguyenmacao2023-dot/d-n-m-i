// Trang web khi chạy trong app Android (thư mục android/): đoạn cầu nối thật, còn phía máy thì giả. Phần máy thử riêng bằng bài của Gradle và trên máy ảo.
import { readFileSync } from 'node:fs';
import { WHO, TIN } from '../may-chu-gia.mjs';

const AGENT = 'Mozilla/5.0 (Linux; Android 15; SM-A556E; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 ChoVietApp/0.1';
const BRIDGE = readFileSync(new URL('../../../android/app/src/main/assets/cau-noi.js', import.meta.url), 'utf8');
/** Máy giả: ghi lại việc trang nhờ rồi trả lời là xong. WebView thật không có share, canShare, wakeLock. */
const PHONE = `delete Navigator.prototype.share; delete Navigator.prototype.canShare; delete Navigator.prototype.wakeLock; window.asked = [];
  window.ChoViet = { postMessage(text) { const m = JSON.parse(text); window.asked.push(m); if (m.id) setTimeout(() => window.ChoViet.onmessage({ data: JSON.stringify({ id: m.id, ok: !window.refuse }) })); } };`;
const inApp = (x, path, more = {}) => x.open(path, { agent: AGENT, before: { content: `${PHONE}\n${BRIDGE}` }, ...more });
const asked = (page, k) => page.evaluate((kind) => window.asked.filter((m) => m.k === kind), k);

export default [
  ['app Android: không mời cài nữa, thanh trạng thái theo màu của trang, đổi tông thì đổi theo', async (x) => {
    const page = await inApp(x, '#/', { store: { theme: 'light' } });
    x.same(await page.locator('#main [data-install-bar]').count(), 0, 'Dải mời cài');
    await x.until(async () => (await asked(page, 'bar')).length > 0, 'Trang phải báo màu thanh trạng thái');
    x.ok(['#eff6f8', '#f7f3ec'].includes((await asked(page, 'bar')).at(-1).color), 'Nền sáng');
    await page.evaluate(async () => { const m = await import('./js/core/theme.js'); m.setThemeChoice('dark'); });
    await x.until(async () => (await asked(page, 'bar')).at(-1).color === '#0a1020', 'Chuyển tối thì thanh trạng thái cũng tối');
  }],
  ['app Android: chia sẻ tin và tờ rơi, lưu ảnh tờ rơi, tải nhắc lịch đều chuyển cho máy làm', async (x) => {
    const page = await inApp(x, `#/tin/${TIN.nha}`, { user: WHO.lan });
    await page.locator('#main [data-action=share]:visible').first().click();
    await x.until(async () => (await asked(page, 'share')).length === 1, 'Bấm Chia sẻ');
    const [text] = await asked(page, 'share');
    x.ok(text.text.includes(TIN.nha) && text.files.length === 0, `Chia sẻ liên kết: ${JSON.stringify(text)}`);
    await x.go(page, `#/to-roi/tin/${TIN.nha}`);
    await page.locator('#main [data-flyer] img').waitFor();
    await page.locator('#main [data-save]:visible').click();
    await x.until(async () => (await asked(page, 'save')).length === 1, 'Lưu ảnh');
    const [{ file }] = await asked(page, 'save');
    x.same([file.name, file.type, Buffer.from(file.data, 'base64').subarray(0, 3).toString('hex')], ['cho-viet-macao.jpg', 'image/jpeg', 'ffd8ff'], 'Ảnh phải nguyên vẹn');
    await page.locator('#main [data-send]:visible').click();
    await x.until(async () => (await asked(page, 'share')).length === 2, 'Gửi ảnh');
    x.same((await asked(page, 'share'))[1].files.map((f) => [f.name, f.type, f.data === file.data]), [['cho-viet-macao.jpg', 'image/jpeg', true]], 'Gửi đúng ảnh đó');
    const calendar = await page.evaluate(() => navigator.canShare({ files: [new File(['x'], 'a.ics', { type: 'text/calendar' })] }));
    x.same(calendar, false, 'Tệp lịch thì tải về để máy mở bằng Lịch');
    await page.evaluate(() => { const url = URL.createObjectURL(new File(['BEGIN:VCALENDAR ấ'], 'x.ics', { type: 'text/calendar' })); const a = Object.assign(document.createElement('a'), { href: url, download: 'nhac.ics' }); document.body.append(a); a.click(); a.remove(); });
    await x.until(async () => (await asked(page, 'save')).length === 2, 'Tệp lịch');
    const ics = (await asked(page, 'save'))[1].file;
    x.same([ics.name, ics.type, Buffer.from(ics.data, 'base64').toString()], ['nhac.ics', 'text/calendar', 'BEGIN:VCALENDAR ấ'], 'Tệp lịch nguyên vẹn');
  }],
  ['app Android: trình duyệt không cho chép thì nhờ máy chép; giữ sáng màn hình; máy từ chối thì báo lỗi như trình duyệt', async (x) => {
    const page = await inApp(x, '#/');
    const got = await page.evaluate(async () => {
      Object.getPrototypeOf(navigator.clipboard).writeText = () => Promise.reject(new DOMException('x', 'NotAllowedError'));
      await navigator.clipboard.writeText('Xin chào');
      const lock = await navigator.wakeLock.request('screen');
      await lock.release();
      await lock.release();
      window.refuse = true;
      const refused = await navigator.share({ text: 'a' }).catch((e) => e.name);
      return { refused, empty: await navigator.share({}).catch((e) => e.name) };
    });
    x.same(got, { refused: 'NotAllowedError', empty: 'TypeError' }, 'Lỗi');
    x.same((await asked(page, 'awake')).map((m) => m.on), [true, false], 'Giữ sáng rồi thôi');
  }],
  ['app Android: câu tiếng Quảng đọc bằng giọng của máy, bấm câu khác thì dừng câu trước; không mời nói bằng micro', async (x) => {
    const page = await inApp(x, '#/cau-noi');
    await x.until(async () => (await asked(page, 'voices')).length === 1, 'Hỏi máy có giọng nào');
    x.same(await page.locator('#main [data-say]:visible').count(), 0, 'Chưa biết có giọng thì chưa hiện nút');
    await page.evaluate(() => window.ChoViet.onmessage({ data: JSON.stringify({ voices: ['vi-VN', 'yue-HK'] }) }));
    await page.locator('#main [data-say]:visible').nth(1).waitFor();
    await page.locator('#main [data-say]:visible').first().click();
    const [first] = await asked(page, 'speak');
    x.same([first.lang, first.rate, first.text === await page.locator('#main .phrase b').first().textContent()], ['yue-HK', 0.85, true], 'Câu nhờ máy đọc');
    x.same(await page.evaluate(() => speechSynthesis.speaking), true, 'Đang đọc');
    await page.locator('#main [data-say]:visible').nth(1).click();
    x.ok((await asked(page, 'hush')).length > 0, 'Dừng câu trước');
    const second = (await asked(page, 'speak'))[1];
    await page.evaluate((id) => window.ChoViet.onmessage({ data: JSON.stringify({ said: id, ok: true }) }), second.say);
    x.same(await page.evaluate(() => [speechSynthesis.speaking, typeof SpeechRecognition, typeof webkitSpeechRecognition]), [false, 'undefined', 'undefined'], 'Đọc xong');
  }],
  ['app Android: bật thông báo thì nói rõ bản app này chưa có, không bảo mở bằng Chrome', async (x) => {
    const page = await inApp(x, '#/tai-khoan/cai-dat', { user: WHO.lan, before: { content: `delete window.PushManager; delete window.Notification;\n${PHONE}\n${BRIDGE}` } });
    await page.locator('#main [data-action=push]').first().click();
    await page.locator('dialog[open]').getByText(x.t('push.app')).waitFor();
  }],
  ['app Android: trang app-ve.html đưa mã đăng nhập về đúng app, bỏ mã khỏi địa chỉ, không mang theo thứ khác', async (x) => {
    const page = await x.open('#/');
    const went = [];
    page.on('request', (r) => { if (r.url().startsWith('intent:')) went.push(r.url()); });
    const base = new URL('app-ve.html', page.url().split('#')[0]).href;
    for (const [query, want] of [['?code=ab-12&next=https%3A%2F%2Fevil.com', 'code=ab-12'], ['?error=access_denied&error_description=a+b', 'error=access_denied&error_description=a+b'], ['#error=server_error', 'error=server_error']]) {
      await page.goto('about:blank');
      await page.goto(base + query, { waitUntil: 'commit' }).catch(() => {});
      await x.until(async () => (await page.locator('[data-open]').getAttribute('href')).startsWith('intent:'), 'Nút mở app');
      x.same(await page.locator('[data-open]').getAttribute('href'), `intent://dang-nhap?${want}#Intent;scheme=com.chovietmacao.app;package=com.chovietmacao.app;end`, query);
      x.same(page.url(), base, 'Mã không nằm lại trên địa chỉ');
    }
  }],
];
