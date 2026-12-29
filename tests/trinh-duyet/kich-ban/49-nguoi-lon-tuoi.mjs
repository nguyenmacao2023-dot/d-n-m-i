// Đăng tin cho người lớn tuổi, máy nhỏ: nút chính luôn thấy, xem lại chỉ ba ô, hỏi số một lần, gửi xong biết là xong, nói thay vì gõ.
import { WHO } from '../may-chu-gia.mjs';
import { sideways } from '../do-trang.mjs';

const WRITTEN = { category: 'tim-tro', title: 'Cho thuê phòng gần chợ Đỏ', description: 'Mình có phòng cho thuê gần chợ Đỏ.\nTiền điện nước chia đều.', price: '2500', currency: 'MOP', area: 'peninsula', attributes: [{ key: 'roomKind', value: 'Cho thuê' }, { key: 'utilities', value: 'Chia đều mỗi người' }], warnings: ['Nên ghi tiền cọc.'] };
const TYPED = 'cho thue phong gan cho do 2500 1 thang dien nuoc chia';
const SMALL = [[320, 640], [360, 740], [390, 664]]; // máy để chữ to, Android thường, iPhone mở bằng Safari
const send = (page) => page.locator('[data-compose] [type=submit]');
const write = async (page, text = TYPED) => { await page.fill('[data-compose] [name=body]', text); await send(page).click(); await page.locator('[data-review]').waitFor(); };
/** Thấy trọn và bấm được ngay, không phải kéo, không bị thanh dưới che. */
const reachable = (page, selector) => page.locator(selector).evaluate((e) => {
  const r = e.getBoundingClientRect();
  return r.top >= 0 && r.bottom <= document.querySelector('#nav').getBoundingClientRect().top && [r.top + 4, (r.top + r.bottom) / 2, r.bottom - 4].every((y) => e.contains(document.elementFromPoint(r.left + r.width / 2, y)));
});
// Micro giả: bài thử đẩy câu nghe được vào bằng window.hear().
const fakeMic = () => {
  window.mics = [];
  window.webkitSpeechRecognition = window.SpeechRecognition = class {
    start() { this.on = true; window.mics.push(this); }
    stop() { this.abort(); }
    abort() { if (!this.on) return; this.on = false; setTimeout(() => this.onend?.(), 0); }
  };
  window.hear = (text, isFinal = true) => { const mic = window.mics.at(-1); mic.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal })] }); if (isFinal) mic.abort(); };
};
const noMic = () => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; };
const typed = (page) => page.inputValue('[data-compose] [name=body]');
const round = (page, n) => page.waitForFunction((k) => window.mics.length === k && window.mics.at(-1).on, n);

export default [
  ['máy nhỏ: gõ xong thấy ngay nút, xem lại thấy trọn ba ô và nút gửi, không phải kéo', async (x) => {
    x.s.state.help = WRITTEN;
    for (const [width, height] of SMALL) {
      const page = await x.open('#/dang-tin', { user: WHO.lan, width, height, before: fakeMic });
      x.ok(await reachable(page, '[data-compose] [data-mic]'), `${width}x${height}: nút micro bị khuất`);
      await page.fill('[data-compose] [name=body]', TYPED);
      x.ok(await reachable(page, '[data-compose] [type=submit]'), `${width}x${height}: gõ xong không thấy nút`);
      await write(page);
      for (const what of ['[name=title]', '[name=price]', '[name=phone]', '[type=submit]']) x.ok(await reachable(page, `[data-compose] ${what}`), `${width}x${height}: ${what} bị khuất ở bước xem lại`);
      x.same(await page.locator('[data-compose] :is(input, textarea, select):visible').evaluateAll((l) => l.map((e) => e.name)), ['title', 'price', 'phone'], 'Xem lại chỉ ba ô');
      x.same((await page.evaluate(sideways)).join('; '), '', `${width}: tràn ngang`);
      await page.locator('[data-rest] > summary').click();
      x.same((await page.evaluate(sideways)).join('; '), '', `${width}: mở phần sửa thêm thì tràn ngang`);
    }
  }],
  ['chữ đủ to để đọc: ô gõ, nhãn, lời Sen, nút', async (x) => {
    x.s.state.help = WRITTEN;
    const page = await x.open('#/dang-tin', { user: WHO.lan, width: 360, height: 740 });
    const size = (selector) => page.locator(selector).first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
    x.ok(await size('[data-compose] [name=body]') >= 18 && await size('[data-say]') >= 17, 'Bước gõ chữ còn nhỏ');
    await write(page);
    for (const [what, least] of [['[name=title]', 19], ['[name=price]', 18], ['[name=phone]', 18], ['[type=submit]', 18], ['.compose-field > span', 15], ['[data-phone-label]', 15], ['[data-said]', 16]]) x.ok(await size(`[data-compose] ${what}`) >= least, `${what} nhỏ hơn ${least}`);
  }],
  ['xem lại: đọc được nội dung, mở phần sửa thêm thì sửa được, chữ hiện và tin gửi theo bản đã sửa', async (x) => {
    x.s.state.help = WRITTEN;
    const page = await x.open('#/dang-tin', { user: WHO.lan });
    await write(page);
    x.same([await page.locator('[data-said]').innerText(), await page.locator('[data-compose] [name=description]').isVisible()], [WRITTEN.description, false], 'Nội dung chỉ để đọc');
    await page.locator('[data-rest] > summary').click();
    await page.fill('[data-compose] [name=description]', 'Phòng gần chợ Đỏ, vào ở ngay.');
    x.same(await page.locator('[data-said]').innerText(), 'Phòng gần chợ Đỏ, vào ở ngay.', 'Sửa rồi mà chữ để đọc còn bản cũ');
    await page.selectOption('[data-compose] [name=currency]', 'HKD');
    x.ok((await page.locator('[data-price-label]').innerText()).includes('HKD'), 'Nhãn giá không đổi theo loại tiền');
    await page.fill('[data-compose] [name=phone]', '66123456');
    await send(page).click();
    await x.until(() => x.s.quick.length === 1, 'Máy chủ chưa nhận tin');
    for (const line of ['Giá: 2500 HKD', 'Nội dung:\nPhòng gần chợ Đỏ, vào ở ngay.']) x.ok(x.s.quick[0].body.includes(line), `Thiếu "${line}" trong: ${x.s.quick[0].body}`);
  }],
  ['quên số thì nhắc ngay tại ô số, điền rồi bấm một lần là gửi, không hiện bảng hỏi lại', async (x) => {
    x.s.state.help = WRITTEN;
    const page = await x.open('#/dang-tin', { user: WHO.lan, hoiLai: true });
    await write(page);
    const alert = page.locator('[data-compose] [role=alert]');
    const at = () => page.evaluate(() => document.activeElement.name);
    await send(page).click();
    x.same([await alert.innerText(), await at(), x.s.quick.length], [x.t('quick.badPhone'), 'phone', 0], 'Chưa có số');
    await page.fill('[data-compose] [name=phone]', '12');
    x.same(await alert.innerText(), '', 'Đang điền mà lời nhắc cũ còn đó');
    await send(page).click();
    x.same([await alert.innerText(), await at(), x.s.quick.length], [x.t('error.phone'), 'phone', 0], 'Số sai');
    await page.fill('[data-compose] [name=phone]', '+853 6612-3456');
    await send(page).click();
    await x.until(() => x.s.quick.length === 1, 'Bấm một lần mà chưa gửi');
    x.same([x.s.quick[0].phone, x.s.quick[0].place ?? null, await page.locator('[data-last-check]').count()], ['+85366123456', null, 0], 'Tin gửi lên');
  }],
  ['gửi xong: chữ to báo xong ở trên cùng, nút chính là Trang chủ, Sen hỏi gì thì hiện ngay dưới', async (x) => {
    x.s.state.help = WRITTEN;
    const page = await x.open('#/dang-tin', { user: WHO.lan, width: 320, height: 640 });
    await write(page);
    await page.fill('[data-compose] [name=phone]', '66123456');
    await send(page).click();
    const done = page.locator('#main [role=status] h2');
    await done.waitFor();
    x.same([await done.innerText(), await page.locator('#main .btn-primary').first().getAttribute('href')], [x.t('quick.done'), '#/'], 'Báo xong');
    x.ok(await done.evaluate((e) => parseFloat(getComputedStyle(e).fontSize)) >= 24, 'Chữ báo xong còn nhỏ');
    const top = (selector) => page.locator(selector).first().evaluate((e) => e.getBoundingClientRect().top);
    await page.locator('[data-mine]').waitFor();
    x.ok(await top('#main [role=status] h2') < await top('[data-mine]') && await top('#main [role=status] h2') < 320, 'Báo xong không nằm trên cùng');
    x.ok((await page.locator('[data-mine]').innerText()).includes(x.t('quick.mineWaiting')), 'Bài đã xem rồi mà còn ghi Sen đang viết');
    x.s.quick[0].draft = { ...WRITTEN, verdict: 'ask', ask_message: 'Cọc bao nhiêu ạ?' };
    await page.locator('[data-answer]').getByText('Cọc bao nhiêu ạ?').waitFor({ timeout: 9000 });
  }],
  ['nói thay vì gõ: ngừng lấy hơi vẫn nghe tiếp, giữ chữ đã gõ, bấm lại thì tắt', async (x) => {
    x.s.state.help = WRITTEN;
    const page = await x.open('#/dang-tin', { user: WHO.lan, before: fakeMic });
    const mic = page.locator('[data-compose] [data-mic]');
    await page.fill('[data-compose] [name=body]', 'Cần cho thuê gấp');
    await mic.click();
    await round(page, 1);
    x.same([await mic.getAttribute('aria-pressed'), await page.locator('[data-mic-note]').isVisible()], ['true', true], 'Đang nghe mà không báo');
    await page.evaluate(() => window.hear('phòng gần', false));
    x.same(await typed(page), 'Cần cho thuê gấp phòng gần', 'Đang nói mà chưa hiện chữ');
    await page.evaluate(() => window.hear('phòng gần chợ Đỏ'));
    await round(page, 2);
    await page.evaluate(() => window.hear('2500 một tháng', false));
    await mic.click();
    x.same([await typed(page), await mic.getAttribute('aria-pressed'), await page.evaluate(() => window.mics.at(-1).on)], ['Cần cho thuê gấp phòng gần chợ Đỏ 2500 một tháng', 'false', false], 'Bấm tắt thì giữ chữ');
    await mic.click();
    await round(page, 3);
    await send(page).click();
    await page.locator('[data-review]').waitFor();
    x.same([await page.evaluate(() => window.mics.at(-1).on), x.s.state.helpAsked.text ?? x.s.state.helpAsked.typed], [false, 'Cần cho thuê gấp phòng gần chợ Đỏ 2500 một tháng'], 'Bấm Sen viết thì tắt micro');
  }],
  ['micro không dùng được: chưa cho phép thì nhắc gõ, không nghe được gì thì nói rõ, máy không có thì ẩn nút, rời trang thì tắt', async (x) => {
    const page = await x.open('#/dang-tin', { user: WHO.lan, before: fakeMic });
    const mic = page.locator('[data-compose] [data-mic]');
    await mic.click();
    await round(page, 1);
    await page.evaluate(() => { const m = window.mics.at(-1); m.onerror({ error: 'not-allowed' }); m.abort(); });
    await x.toast(page, x.t('sen.micDenied'));
    x.same(await mic.getAttribute('aria-pressed'), 'false', 'Nút còn báo đang nghe');
    await mic.click();
    await round(page, 2);
    await page.evaluate(() => window.mics.at(-1).abort());
    await x.until(async () => (await page.locator('[data-compose] [role=alert]').innerText()) === x.t('sen.unheard'), 'Không nghe được gì mà im');
    await mic.click();
    await round(page, 3);
    await x.go(page, '#/');
    x.same(await page.evaluate(() => window.mics.at(-1).on), false, 'Rời trang mà micro còn mở');
    const plain = await x.open('#/dang-tin', { user: WHO.lan, before: noMic });
    x.same(await plain.locator('[data-compose] [data-mic]').count(), 0, 'Máy không nghe được mà vẫn có nút');
  }],
];
