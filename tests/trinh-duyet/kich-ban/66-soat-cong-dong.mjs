// Đợt soát lỗi 5, khu Cộng đồng, Thông báo, Tôi, Cài đặt: chữ Rất to không cắt nút, không gãy từ, không đè nhau.
import { WHO, POST, TIN } from '../may-chu-gia.mjs';

const BIG = { width: 360, height: 740, store: { textSize: 'rat-to' } };
// Từ nào bị bẻ làm hai dòng trong các phần tử khớp bộ chọn.
const broken = (page, pick) => page.evaluate((s) => [...document.querySelectorAll(s)].flatMap((e) => {
  const out = [];
  const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) for (const m of n.data.matchAll(/[\p{L}\p{M}\d]+/gu)) {
    const r = document.createRange();
    r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
    if (new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size > 1) out.push(m[0]);
  }
  return out;
}), pick);
const cut = (page, pick) => page.locator(pick).first().evaluate((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 3);

export default [
  ['chữ To, Rất to: bảng trượt nằm trọn trong màn hình, luôn thấy tiêu đề và nút đóng', async (x) => {
    for (const [lang, size, height] of [['vi', 'rat-to', 740], ['en', 'rat-to', 640], ['id', 'to', 640]]) {
      const page = await x.open('#/tai-khoan', { ...BIG, height, lang, store: { textSize: size } });
      const fits = async (name) => {
        await page.locator('#sheet[open]').waitFor();
        const b = await page.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); const s = r('#sheet'), h = r('#sheet .sheet-head h2'), c = r('#sheet .sheet-head [data-action=close-sheet]'); return { top: s.top, bottom: innerHeight - s.bottom, title: h.top, close: c.top }; });
        x.ok(b.top >= 0 && b.bottom >= -1 && b.title >= 0 && b.close >= 0, `${name}, ${lang} ${size} cao ${height}: bảng tràn khỏi màn hình ${JSON.stringify(b)}`);
      };
      await page.locator('#main [data-action=login]').first().click();
      await fits('Đăng nhập');
      await page.locator('#sheet [data-action=close-sheet]').first().click();
      await page.locator('.sen-pet').click();
      await fits('Sen giúp gì');
      await page.context().close();
    }
  }],
  ['chữ Rất to: tiêu đề Thông báo không bị nút "Đánh dấu đã đọc" ép mất', async (x) => {
    x.s.insert('user_follows', { follower_id: WHO.minh, following_id: WHO.lan }, WHO.minh);
    for (const [lang, size, width] of [['vi', 'rat-to', 360], ['en', 'rat-to', 390], ['id', 'rat-to', 360], ['id', 'thuong', 360], ['tl', 'rat-to', 390]]) {
      const page = await x.open('#/thong-bao', { ...BIG, width, lang, user: WHO.lan, store: { textSize: size } });
      await page.locator('[data-action=read-all]').waitFor();
      x.ok(!await cut(page, '.topbar-title'), `Tiêu đề bị cắt, ${lang} ${size} ${width}`);
      x.same(await broken(page, '.topbar'), [], `Từ bị bẻ đôi, ${lang} ${size} ${width}`);
      await page.context().close();
    }
  }],
  ['chữ Rất to: nút chọn nền, cỡ chữ và ô ngôn ngữ không bẻ đôi từ', async (x) => {
    for (const lang of ['vi', 'en', 'id', 'tl', 'zh-CN']) {
      const page = await x.open('#/tai-khoan/cai-dat', { ...BIG, lang });
      await page.locator('#main .size-switch').waitFor();
      if (lang !== 'zh-CN') x.same(await broken(page, '#main .mode-switch button'), [], `Cài đặt, ${lang}`);
      x.ok(!await page.evaluate(() => [...document.querySelectorAll('#main .mode-switch')].some((e) => e.scrollWidth > e.clientWidth + 1)), `Hàng nút tràn khung, ${lang}`);
      await x.go(page, '#/tai-khoan');
      await page.locator('.me-list').first().waitFor();
      if (lang !== 'zh-CN') x.same(await broken(page, '.me-list span'), [], `Trang Tôi, ${lang}`);
      await page.context().close();
    }
  }],
  ['chữ Rất to: sửa hồ sơ, sửa bài không trượt ngang; nút thêm ảnh cách nhãn video', async (x) => {
    for (const lang of ['vi', 'en', 'id', 'tl']) {
      const page = await x.open('#/tai-khoan/ho-so', { ...BIG, lang, user: WHO.lan });
      await page.locator('.avatar-field').waitFor();
      const over = await page.evaluate(() => [...document.querySelectorAll('#main form *')].filter((e) => e.checkVisibility() && !e.matches('input[type=file]') && e.getBoundingClientRect().right > innerWidth).map((e) => e.className || e.tagName));
      x.same(over, [], `Hồ sơ tràn mép phải, ${lang}`);
      await page.context().close();
    }
    const page = await x.open(`#/bai/${POST.rieng}/sua`, { user: WHO.lan });
    await page.locator('[data-video-field]').waitFor();
    const gap = await page.evaluate(() => document.querySelector('[data-video-field]').getBoundingClientRect().top - document.querySelector('[data-media] .pick').getBoundingClientRect().bottom);
    x.ok(gap >= 10, `Nút thêm ảnh chỉ cách nhãn video ${gap}px`);
  }],
  ['tin nhắn, chữ Rất to: thấy trọn tên người nhắn, ô gõ đủ rộng, hàng công cụ không bị cắt', async (x) => {
    const c = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
    x.s.rpc('send_message', { p_conversation: c, p_body: 'Chào chị', p_client_id: 'a1' }, WHO.minh);
    x.s.rpc('respond_chat_request', { p_conversation: c, p_accept: true }, WHO.lan);
    for (const lang of ['vi', 'en', 'id', 'tl']) {
      const page = await x.open('#/tai-khoan/tin-nhan', { ...BIG, lang, user: WHO.lan });
      await page.locator('.chat-row h3 a').waitFor();
      x.ok(!await page.locator('.chat-row h3 a').evaluate((e) => e.scrollWidth > e.clientWidth), `Tên trong danh sách bị cắt, ${lang}`);
      await x.go(page, `#/tro-chuyen/${c}`);
      await page.locator('[data-more]').click();
      const [wide, out] = await page.evaluate(() => [document.querySelector('.chat-write textarea').getBoundingClientRect().width, [...document.querySelectorAll('[data-tools] > *')].filter((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth || r.left < 0; }).length]);
      x.ok(wide >= 118, `Ô gõ chỉ rộng ${wide}px, ${lang}`);
      x.same(out, 0, `Nút công cụ nằm ngoài màn hình, ${lang}`);
      await page.locator('[data-tools] button').last().click();
      await page.locator('#sheet .place-pick').waitFor();
      x.ok(await page.evaluate(() => { const e = document.querySelector('#sheet'); return e.scrollWidth <= e.clientWidth && document.querySelector('#sheet .place-pick .btn').getBoundingClientRect().right <= document.querySelector('#sheet .sheet-head').getBoundingClientRect().right + 1; }), `Bảng gửi vị trí tràn mép phải, ${lang}`);
      await page.context().close();
    }
  }],
  ['người thường mở trang quản trị: có nút quay lại', async (x) => {
    const page = await x.open('#/tai-khoan', { user: WHO.lan });
    await x.go(page, '#/quan-tri');
    await page.locator('#main .state [data-action=back]').click();
    await page.waitForFunction(() => location.hash === '#/tai-khoan');
  }],
  ['màn giới thiệu, chữ Rất to: dòng chữ không nằm đè lên ảnh thành phố', async (x) => {
    for (const lang of ['vi', 'en', 'id', 'tl']) for (const height of [640, 740, 844]) {
      const page = await x.open('#/gioi-thieu', { ...BIG, height, lang });
      await page.locator('.intro ul').waitFor();
      const over = await page.evaluate(() => { const img = document.querySelector('.intro-skyline'); const i = img.checkVisibility() ? img.getBoundingClientRect() : null; return i ? document.querySelector('.intro ul').getBoundingClientRect().bottom - (i.top + i.height * .25) : 0; });
      x.ok(over <= 0, `${lang} cao ${height}: chữ đè lên ảnh ${Math.round(over)}px`);
      await page.context().close();
    }
  }],
  ['báo cáo chưa chọn lý do: báo bằng tiếng đang dùng, chọn rồi thì lời báo mất và gửi được', async (x) => {
    for (const [lang, words] of [['vi', 'Hãy chọn lý do'], ['id', null]]) {
      const page = await x.open(`#/bai/${POST.hoi}`, { lang, user: WHO.lan });
      await page.locator('.post-more').first().click();
      await page.locator('#sheet [data-action=report]').click();
      await page.locator('#sheet .btn-primary').click();
      const says = (await page.locator('#err-reason').innerText({ timeout: 2000 })).trim();
      x.ok(words ? says === words : says && !/Hãy|Please/.test(says), `Lời báo ${lang}: ${says}`);
      await page.locator('#sheet [name=reason]').first().check();
      x.same((await page.locator('#err-reason').textContent()).trim(), '', 'Lời báo còn lại sau khi đã chọn');
      if (lang === 'vi') { await page.locator('#sheet .btn-primary').click(); await page.locator('#sheet[open]').waitFor({ state: 'detached' }); }
      await page.context().close();
    }
  }],
  ['đăng bài dài xong: trang bài mở từ đầu, không nằm giữa bài', async (x) => {
    const page = await x.open('#/viet-bai', { user: WHO.lan, width: 360, height: 640 });
    await page.fill('textarea[name=content]', `Dòng đầu\n${'chữ dài '.repeat(150)}`);
    await page.locator('form.compose .btn-primary').click();
    await page.locator('.post-page').waitFor();
    await page.waitForTimeout(400);
    x.same(await page.evaluate(() => scrollY), 0, 'Chỗ cuộn sau khi đăng');
  }],
  ['tạo mã khôi phục sai mật khẩu: lời báo lỗi hiện màu lỗi, không lẫn với chữ thường', async (x) => {
    x.allow(/400/);
    const page = await x.open('#/ma-khoi-phuc', { user: WHO.lan });
    await page.locator('#main input[type=password]').fill('saimatkhau');
    await page.locator('#main form .btn-primary').click();
    const box = page.locator('#main form .error[role=alert]').last();
    await x.until(async () => (await box.textContent()).trim(), 'Không báo lỗi');
    x.same(await box.evaluate((e) => { const i = document.createElement('i'); i.style.color = 'var(--bad)'; e.after(i); const same = getComputedStyle(i).color === getComputedStyle(e).color; i.remove(); return [same, getComputedStyle(e).fontStyle]; }), [true, 'normal'], 'Màu và kiểu chữ lời báo');
  }],
];
