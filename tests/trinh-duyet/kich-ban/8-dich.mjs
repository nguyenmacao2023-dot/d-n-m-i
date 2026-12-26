import { TIN, WHO } from '../may-chu-gia.mjs';
import { readFile } from 'node:fs/promises';
import { LIVE } from '../khung.mjs';

/* Dịch tin nhắn. Chromium của bộ thử không có bộ dịch thật, nên Translator và LanguageDetector ở đây là bản giả đúng hình dạng API. */
const HAN = '还在吗？今晚能看房吗';
const bubble = (page, text) => page.locator('[data-chat] li.bubble').filter({ hasText: text });
const button = (page, text) => bubble(page, text).locator('[data-tr]');
const panel = (page, text) => bubble(page, text).locator('[data-tr-out]');
function talk(x, ...texts) {
  const c = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
  x.s.rpc('send_message', { p_conversation: c, p_body: 'Chào chị', p_client_id: 's1' }, WHO.minh);
  x.s.rpc('respond_chat_request', { p_conversation: c, p_accept: true }, WHO.lan);
  texts.forEach((text, i) => say(x, c, text, `l${i}`));
  return c;
}
const say = (x, c, p_body, p_client_id, who = WHO.lan) => x.s.rpc('send_message', { p_conversation: c, p_body, p_client_id }, who);

/** Cài bộ dịch giả rồi vào cuộc trò chuyện. window.__dich ghi mọi lời gọi. */
async function enter(x, c, fake = {}, { isAiOff = false, ...options } = {}) {
  const page = await x.open('#/', { user: WHO.minh, ...options });
  if (isAiOff) { // như khi phải tắt gấp trên web chính: chỉ đổi một chữ trong config.js
    const code = await readFile(new URL('../../../js/core/config.js', import.meta.url), 'utf8');
    x.ok(code.includes('dich: true'), 'config.js phải đang bật dich');
    await page.route('**/js/core/config.js*', (route) => route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: code.replace('dich: true', 'dich: false') }));
    await page.reload();
    await page.locator('#main .qp, #main .qk').first().waitFor();
  }
  await page.evaluate((f) => {
    const log = window.__dich = { create: [], translate: [], detect: 0, destroyed: 0 };
    delete window.Translator; delete window.LanguageDetector;
    if (f.none) return;
    window.Translator = {
      availability: async () => f.state ?? 'available',
      create: async ({ sourceLanguage, targetLanguage, monitor, signal }) => {
        log.create.push(`${sourceLanguage}>${targetLanguage}`);
        if (f.refuse && log.create.length === 1) throw new DOMException('x', 'NotAllowedError');
        if (f.state === 'downloadable') await new Promise((done, fail) => {
          const m = new EventTarget(); monitor(m);
          window.__tai = (loaded) => { m.dispatchEvent(new ProgressEvent('downloadprogress', { lengthComputable: true, loaded, total: 1 })); if (loaded === 1) done(); };
          signal.addEventListener('abort', () => { log.aborted = true; fail(signal.reason); });
        });
        return { translate: async (text) => { log.translate.push(text); await new Promise((r) => { setTimeout(r, 30); }); if (f.fail && log.translate.length === 1) throw new Error('hỏng'); return f.out ?? `Dịch: ${text.length} chữ`; }, destroy: () => { log.destroyed += 1; } };
      },
    };
    window.LanguageDetector = { availability: async () => 'available', create: async () => ({ detect: async () => { log.detect += 1; return f.detect ?? [{ detectedLanguage: 'en', confidence: 0.98 }, { detectedLanguage: 'und', confidence: 0.01 }]; }, destroy() {} }) };
  }, fake);
  await x.go(page, `#/tro-chuyen/${c}`);
  await page.locator('[data-chat] li.bubble').first().waitFor();
  return page;
}
const log = (page) => page.evaluate(() => window.__dich);
/** Không yêu cầu nào tới máy chủ mang nội dung tin (đọc tin về thì được), không gọi hàm dich. Gọi ra tên miền khác thì khung thử tự báo hỏng. */
function quiet(x, ...texts) {
  const bad = x.s.log.filter((r) => /functions\/v1\/dich/.test(r.path) || texts.some((text) => `${r.path} ${JSON.stringify(r.body ?? '')}`.includes(text)));
  x.same(bad.map((r) => r.path), [], 'Yêu cầu mạng mang nội dung tin');
}

export default [
  ['chưa bấm thì không dịch; bấm thì bản dịch nằm dưới bản gốc, ẩn hiện được, không gửi gì đi', async (x) => {
    const c = talk(x, HAN, '👍 6200 0000');
    const page = await enter(x, c, { out: 'Còn không? Tối nay xem phòng được không' });
    await page.waitForTimeout(300);
    let l = await log(page);
    x.same([l.create.length, l.translate.length, l.detect], [0, 0, 0], 'Đã dịch khi chưa bấm');
    x.same([await button(page, '👍').count(), await button(page, 'Chào chị').count()], [0, 0], 'Nút Dịch ở tin không có chữ và tin của mình');
    const size = await button(page, HAN).boundingBox();
    x.ok(size.width >= 44 && size.height >= 44, `Nút Dịch nhỏ: ${size.width}×${size.height}`);
    await button(page, HAN).focus();
    await page.keyboard.press('Enter');
    await panel(page, HAN).getByText('Còn không? Tối nay').waitFor();
    await panel(page, HAN).getByText(x.t('chat.trMachine')).waitFor();
    const [origin, out] = [await bubble(page, HAN).getByText(HAN).boundingBox(), await panel(page, HAN).boundingBox()];
    x.ok(out.y >= origin.y + origin.height && out.y - origin.y - origin.height < 12, 'Bản dịch không nằm ngay dưới bản gốc');
    await button(page, HAN).click();
    x.same([await panel(page, HAN).isVisible(), await button(page, HAN).innerText()], [false, x.t('chat.trShow')], 'Bấm lần nữa để ẩn');
    await button(page, HAN).click();
    await panel(page, HAN).getByText('Còn không? Tối nay').waitFor();
    l = await log(page);
    x.same([l.create, l.translate], [['zh>vi'], [HAN]], 'Hiện lại không dịch lại');
    quiet(x, HAN, 'Tối nay xem phòng');
    const kept = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
    x.ok(!kept.includes('Tối nay xem phòng') && !kept.includes(HAN), 'Bản dịch bị ghi vào máy');
  }],
  ['tin mới tới không làm mất bản dịch, không thay phần tử đang có', async (x) => {
    const c = talk(x, HAN);
    x.s.db.messages.at(-1).media_path = `${WHO.lan}/v.mp4`; x.s.db.messages.at(-1).media_kind = 'video'; x.s.db.messages.at(-1).media_seconds = 5;
    x.allow(/v\.mp4/);
    const page = await enter(x, c);
    await page.evaluate(() => { window.__video = document.querySelector('[data-chat] video'); });
    await button(page, HAN).click();
    await panel(page, HAN).getByText('Dịch:').waitFor();
    say(x, c, 'Tin thứ hai nhé', 'm2');
    await bubble(page, 'Tin thứ hai nhé').waitFor();
    x.ok(await panel(page, HAN).getByText('Dịch:').isVisible(), 'Mất bản dịch');
    x.ok(await page.evaluate(() => window.__video && window.__video === document.querySelector('[data-chat] video')), 'Video bị thay bằng phần tử khác');
    x.same((await log(page)).translate.length, 1, 'Số lần dịch');
  }],
  ['rời trang thì bản dịch mất và bộ dịch được đóng', async (x) => {
    const c = talk(x, HAN);
    const page = await enter(x, c);
    await button(page, HAN).click();
    await panel(page, HAN).getByText('Dịch:').waitFor();
    await x.go(page, '#/tai-khoan/tin-nhan');
    await page.waitForFunction(() => window.__dich.destroyed === 1);
    await x.go(page, `#/tro-chuyen/${c}`);
    await button(page, HAN).waitFor();
    x.same([await button(page, HAN).innerText(), await panel(page, HAN).isVisible()], [x.t('chat.trDo'), false], 'Bản dịch còn sau khi rời trang');
  }],
  ['đăng xuất ở tab khác: bản dịch mất ngay', async (x) => {
    const page = await enter(x, talk(x, HAN));
    await button(page, HAN).click();
    await panel(page, HAN).getByText('Dịch:').waitFor();
    await page.evaluate(() => { localStorage.removeItem('ctm17:auth'); window.dispatchEvent(new StorageEvent('storage', { key: 'ctm17:auth' })); });
    await page.waitForFunction(() => window.__dich.destroyed === 1);
    x.same(await page.getByText('Dịch:').count(), 0, 'Bản dịch còn trên màn hình');
  }],
  ['lần đầu tải gói: có tiến độ, bấm dồn chỉ tải một lần, hủy được', async (x) => {
    const page = await enter(x, talk(x, HAN), { state: 'downloadable' });
    await button(page, HAN).dblclick();
    await panel(page, HAN).getByText(x.t('chat.trLoad')).waitFor();
    await button(page, HAN).click({ force: true });
    await page.evaluate(() => window.__tai(0.4));
    await panel(page, HAN).getByText('40%').waitFor();
    x.same((await log(page)).create, ['zh>vi'], 'Số lần tải');
    await page.waitForTimeout(650);
    await panel(page, HAN).locator('[data-tr-stop]').click();
    await panel(page, HAN).waitFor({ state: 'hidden' });
    x.ok((await log(page)).aborted, 'Hủy mà vẫn tải');
    x.ok(await page.evaluate(() => document.activeElement?.matches('[data-tr]')), 'Mất tiêu điểm sau khi hủy');
    await button(page, HAN).click();
    await page.waitForFunction(() => window.__dich.create.length === 2);
    await page.evaluate(() => window.__tai(1));
    await panel(page, HAN).getByText('Dịch:').waitFor();
  }],
  ['tin ngắn thì hỏi ngôn ngữ; đã cùng ngôn ngữ thì nói vậy; lỗi thì thử lại; trình duyệt đòi bấm lại', async (x) => {
    const c = talk(x, 'ok', 'Phòng còn trống nhé', HAN);
    const page = await enter(x, c, { fail: true });
    await button(page, 'ok').click();
    await panel(page, 'ok').getByText(x.t('chat.trPick')).waitFor();
    await bubble(page, 'Phòng còn trống').locator('p').first().click(); // tin cùng ngôn ngữ: chạm vào bong bóng mới hiện nút
    await button(page, 'Phòng còn trống').click();
    await panel(page, 'Phòng còn trống').getByText('Tiếng Việt').waitFor();
    x.same((await log(page)).translate.length, 0, 'Dịch tin đã cùng ngôn ngữ');
    x.allow(/Không dịch được/);
    await panel(page, 'ok').locator('[data-tr-from=en]').click();
    await panel(page, 'ok').getByText(x.t('chat.trError')).waitFor();
    await panel(page, 'ok').locator('[data-tr-again]').click();
    await panel(page, 'ok').getByText('Dịch: 2 chữ').waitFor();
    x.same((await log(page)).create, ['en>vi', 'en>vi'], 'Cặp ngôn ngữ');
    const next = await enter(x, c, { refuse: true });
    await button(next, HAN).click();
    await panel(next, HAN).locator('[data-tr-from=zh]').click();
    await panel(next, HAN).getByText('Dịch:').waitFor();
  }],
  ['web chính khi tắt dịch bằng AI, máy không có bộ dịch: nói thật, sao chép được, không gửi gì đi', async (x) => {
    const page = await enter(x, talk(x, HAN), { none: true }, { host: LIVE, isAiOff: true });
    await button(page, HAN).click();
    await panel(page, HAN).getByText(x.t('chat.trNone')).waitFor();
    await panel(page, HAN).locator('[data-action=copy]').click();
    await x.toast(page, x.t('action.copied'));
    x.same(await page.evaluate(() => navigator.clipboard.readText()), HAN, 'Chữ sao chép');
    quiet(x, HAN);
    const pair = await enter(x, x.s.db.conversations[0].id, { state: 'unavailable' }, { host: LIVE, isAiOff: true });
    await button(pair, HAN).click();
    await panel(pair, HAN).locator('[data-action=copy]').waitFor();
    x.same((await log(pair)).create.length, 0, 'Không có cặp ngôn ngữ mà vẫn tạo bộ dịch');
  }],
  ['HTML trong bản dịch chỉ là chữ', async (x) => {
    const page = await enter(x, talk(x, HAN), { out: '<img src=x onerror="window.__hack=1"><b>đậm</b>' });
    await button(page, HAN).click();
    await panel(page, HAN).getByText('<b>đậm</b>').waitFor();
    x.same([await panel(page, HAN).locator('img, b').count(), await page.evaluate(() => window.__hack ?? null)], [0, null], 'HTML đã chạy');
  }],
  ...['vi', 'zh-CN', 'en'].map((lang) => [`${lang}, 320 px: đúng ngôn ngữ đích, mọi trạng thái không tràn ngang`, async (x) => {
    const long = `Wohnung ${'rất-dài'.repeat(12)}`;
    const texts = { vi: HAN, 'zh-CN': 'Phòng còn trống không chị', en: HAN };
    const c = talk(x, texts[lang], 'ok');
    const page = await enter(x, c, { out: long }, { lang, width: 320 });
    const fits = async (when) => x.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 320 && [...document.querySelectorAll('[data-tr-out] *')].every((el) => { const r = el.getBoundingClientRect(); return r.right <= 320 && r.left >= 0; })), `Tràn ngang: ${when}`);
    x.same(await button(page, texts[lang]).innerText(), x.t('chat.trDo', {}, lang), 'Chữ trên nút');
    await button(page, texts[lang]).click();
    await panel(page, texts[lang]).getByText(x.t('chat.trMachine', {}, lang)).waitFor();
    await fits('bản dịch');
    x.same((await log(page)).create, [{ vi: 'zh>vi', 'zh-CN': 'vi>zh', en: 'zh>en' }[lang]], 'Cặp ngôn ngữ');
    await button(page, 'ok').click();
    await panel(page, 'ok').getByText(x.t('chat.trPick', {}, lang)).waitFor();
    await fits('chọn ngôn ngữ');
    const small = await panel(page, 'ok').locator('button').evaluateAll((all) => all.filter((b) => b.getBoundingClientRect().height < 44).length);
    x.same(small, 0, 'Nút thấp hơn 44 px');
    const none = await enter(x, c, { none: true }, { lang, width: 320 });
    await button(none, 'ok').click();
    await panel(none, 'ok').getByText(x.t('chat.trAsk', {}, lang)).waitFor();
  }]),
  ...[['bản thử', null], ['web chính', LIVE]].map(([name, host]) => [`${name}, máy không tự dịch được: hỏi đồng ý trước, chỉ gửi mã tin, rút lại được`, async (x) => {
    const c = talk(x, HAN);
    const page = await x.open('#/', { user: WHO.minh, host });
    const sent = [];
    await page.route('**/functions/v1/dich', async (route) => {
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
      if (route.request().method() === 'OPTIONS') { await route.fulfill({ status: 204, headers }); return; }
      sent.push(route.request().postDataJSON());
      await route.fulfill({ headers, json: { text: 'Còn không?', from: 'zh-Hans' } });
    });
    await page.evaluate(() => { delete window.Translator; });
    await x.go(page, `#/tro-chuyen/${c}`);
    await button(page, HAN).click();
    await panel(page, HAN).getByText(x.t('chat.trAsk')).waitFor();
    x.same(sent, [], 'Gửi trước khi đồng ý');
    await panel(page, HAN).locator('[data-tr-agree]').click();
    await panel(page, HAN).getByText('Còn không?').waitFor();
    x.same(sent, [{ message_id: x.s.db.messages.at(-1).id, to: 'vi' }], 'Nội dung gửi đi');
    await panel(page, HAN).locator('[data-tr-revoke]').click();
    await button(page, HAN).click();
    await panel(page, HAN).getByText(x.t('chat.trAsk')).waitFor();
    x.same(sent.length, 1, 'Gửi sau khi rút lại');
  }]),
];
