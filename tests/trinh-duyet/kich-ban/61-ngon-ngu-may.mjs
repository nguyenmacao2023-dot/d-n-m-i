// Ngôn ngữ theo máy và tiếng Indonesia: lần đầu mở app thì theo ngôn ngữ của điện thoại, người đã tự chọn thì giữ,
// mục "Theo ngôn ngữ của máy" trong bảng chọn ngôn ngữ, và bản tiếng Indonesia không sót khóa, không tràn nút ở màn 360 px.
import { fontsReady, sideways } from '../do-trang.mjs';
import { WHO, TIN } from '../may-chu-gia.mjs';

const stored = (page) => page.evaluate(() => localStorage.getItem('ctm17:lang'));
const htmlLang = (page) => page.evaluate(() => document.documentElement.lang);
const navText = (page) => page.evaluate(() => [...document.querySelectorAll('#nav a:not(.nav-post)')].map((a) => a.textContent.trim()));
const navOf = (x, lang) => ['nav.market', 'nav.livingShort', 'nav.explore', 'account.messages', 'nav.me'].map((k) => x.t(k, {}, lang));
/** Máy mới tinh với ngôn ngữ cho trước: app phải chạy đúng thứ tiếng ngay lần mở đầu và ghi lại lựa chọn "theo máy". */
async function firstOpen(x, locale, want) {
  const page = await x.open('#/', { mayMoi: true, locale });
  x.same(await htmlLang(page), want, `<html lang> với máy ${locale}`);
  x.same(await navText(page), navOf(x, want), `Thanh dưới với máy ${locale}`);
  x.same(await stored(page), '"auto"', 'Lựa chọn được ghi lại');
  x.same(await page.getAttribute('#nav', 'aria-label'), x.t('nav.label', {}, want), 'Tên thanh điều hướng');
  return page;
}
/** Khóa từ điển lọt ra màn hình (ví dụ "home.title"), chỗ trống chưa điền ({name}) và chữ "undefined": đọc cả chữ lẫn nhãn đọc, gợi ý trong ô. */
const leaks = (keys) => {
  const known = new Set(keys);
  const out = new Set();
  const check = (text, where) => {
    for (const word of text.match(/[a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9-]+)+/g) ?? []) if (known.has(word)) out.add(`${where}: khóa ${word}`);
    if (/\{[a-zA-Z]+(?::[^}]*)?\}/.test(text)) out.add(`${where}: chỗ trống chưa điền "${text.trim().slice(0, 60)}"`);
    if (/\bundefined\b|\bNaN\b|\[object /.test(text)) out.add(`${where}: "${text.trim().slice(0, 60)}"`);
  };
  for (const box of document.querySelectorAll('#main, #nav, #sheet[open], header')) {
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) if (!n.parentElement.closest('script, style')) check(n.data, 'chữ');
    for (const e of box.querySelectorAll('[placeholder], [aria-label], [title], [alt]')) for (const a of ['placeholder', 'aria-label', 'title', 'alt']) check(e.getAttribute(a) ?? '', a);
  }
  return [...out];
};
/** Thanh dưới và nút chính: chữ không bị cắt, không rớt thành ba dòng, không lòi ra ngoài màn hình, các mục không đè nhau. */
const squeezed = () => {
  const wide = document.documentElement.clientWidth;
  const out = [];
  const seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const items = [...document.querySelectorAll('#nav a')].filter(seen);
  const tabs = items.filter((a) => !a.classList.contains('nav-post')).map((a) => [a, a.getBoundingClientRect()]);
  for (const [a, r] of tabs) {
    const name = a.textContent.trim();
    if (a.scrollWidth > a.clientWidth + 1) out.push(`thanh dưới: "${name}" bị cắt ${a.scrollWidth}/${a.clientWidth}px`);
    if (r.left < -1 || r.right > wide + 1) out.push(`thanh dưới: "${name}" lòi ra ngoài ${Math.round(r.left)}-${Math.round(r.right)}/${wide}px`);
  }
  for (let i = 1; i < tabs.length; i++) if (tabs[i][1].left < tabs[i - 1][1].right - 1 && Math.abs(tabs[i][1].top - tabs[i - 1][1].top) < 4) out.push(`thanh dưới: "${tabs[i][0].textContent.trim()}" đè lên mục trước`);
  if (tabs.length && new Set(tabs.map(([, r]) => Math.round(r.top))).size > 1) out.push('thanh dưới: các mục không thẳng hàng');
  if (tabs.length && Math.max(...tabs.map(([, r]) => r.height)) > 72) out.push(`thanh dưới cao ${Math.round(Math.max(...tabs.map(([, r]) => r.height)))}px vì chữ rớt dòng`);
  for (const b of [...items.filter((a) => a.classList.contains('nav-post')), ...document.querySelectorAll('#main .btn-primary, #main button[type=submit], #sheet[open] .btn-primary')].filter(seen)) {
    const r = b.getBoundingClientRect();
    const name = b.textContent.trim().slice(0, 40);
    if (b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1) out.push(`nút "${name}" bị cắt chữ ${b.scrollWidth}x${b.scrollHeight}/${b.clientWidth}x${b.clientHeight}px`);
    if (r.left < -1 || r.right > wide + 1) out.push(`nút "${name}" lòi ra ngoài ${Math.round(r.left)}-${Math.round(r.right)}/${wide}px`);
    const lines = Math.round(r.height / parseFloat(getComputedStyle(b).lineHeight || '20'));
    if (lines > 3) out.push(`nút "${name}" rớt thành ${lines} dòng`);
  }
  // Một từ ngắn của ứng dụng bị bẻ đôi giữa chừng ("Pekerjaa/n") trong ô vuông, nút và nhãn.
  const range = document.createRange();
  for (const e of document.querySelectorAll('#main a, #main button, #main .btn, #nav a, #main h2, #main h3, #main label')) {
    if (out.length > 8 || !seen(e)) continue;
    const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) for (const m of n.data.matchAll(/\p{L}{4,}/gu)) {
      range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
      if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1 && !n.parentElement.closest('[data-user-text], .post-body, .card-title, .row-body h3')) out.push(`từ "${m[0]}" bị bẻ đôi trong "${e.textContent.trim().slice(0, 30)}"`);
    }
  }
  return [...new Set(out)];
};
const PAGES = [['Trang chủ', '#/'], ['Đời sống', '#/song-o-macao'], ['Cộng đồng', '#/kham-pha?tab=cong-dong'], ['Tôi', '#/tai-khoan'], ['Cài đặt', '#/tai-khoan/cai-dat'], ['Danh sách tin trọ', '#/danh-muc/tim-tro'], ['Trang tin', `#/tin/${TIN.nha}`]];

export default [
  ['máy để tiếng Indonesia (id-ID), mở lần đầu: giao diện tiếng Indonesia', async (x) => {
    const page = await firstOpen(x, 'id-ID', 'id');
    x.same(await page.evaluate(leaks, Object.keys(x.app.words.vi)), [], 'Trang đầu của máy mới');
  }],
  ['máy để tiếng Trung phồn thể Hồng Kông (zh-HK), mở lần đầu: giao diện tiếng Trung giản thể', async (x) => { await firstOpen(x, 'zh-HK', 'zh-CN'); }],
  ['máy để tiếng Philippines (fil-PH), mở lần đầu: giao diện tiếng Filipino', async (x) => {
    const page = await firstOpen(x, 'fil-PH', 'tl');
    x.same(await page.evaluate(leaks, Object.keys(x.app.words.vi)), [], 'Trang đầu của máy mới');
  }],
  ['máy để tiếng Việt, mở lần đầu: giao diện tiếng Việt', async (x) => { await firstOpen(x, 'vi-VN', 'vi'); }],
  ['người đã tự chọn tiếng Việt, máy để id-ID: vẫn là tiếng Việt sau khi tải lại', async (x) => {
    const page = await x.open('#/', { lang: 'vi', locale: 'id-ID' });
    x.same([await htmlLang(page), await navText(page)], ['vi', navOf(x, 'vi')], 'Lần mở đầu');
    await page.reload();
    await x.ready(page);
    x.same([await htmlLang(page), await stored(page)], ['vi', '"vi"'], 'Sau khi tải lại');
  }],
  ['máy cũ chưa từng lưu ngôn ngữ (tiếng Việt mặc định ngày trước), máy để id-ID: giữ tiếng Việt và ghi lại', async (x) => {
    const page = await x.open('#/', { mayMoi: true, locale: 'id-ID', store: { theme: 'light', quiet: Date.now() } });
    x.same([await htmlLang(page), await navText(page), await stored(page)], ['vi', navOf(x, 'vi'), '"vi"'], 'Máy cũ');
  }],
  ['bảng chọn ngôn ngữ có mục "Theo ngôn ngữ của máy": chọn thì bỏ lựa chọn tay và theo máy; chọn lại một thứ tiếng thì giữ', async (x) => {
    const page = await x.open('#/tai-khoan/cai-dat', { lang: 'vi', locale: 'id-ID' });
    await page.click('#main [data-action=lang]');
    const auto = page.locator('#sheet [data-action=set-lang][data-id=auto]');
    await auto.waitFor();
    x.same(await page.locator('#sheet [data-action=set-lang]').evaluateAll((list) => list.map((b) => [b.dataset.id, b.getAttribute('aria-pressed')])), [['auto', 'false'], ['vi', 'true'], ['zh-CN', 'false'], ['en', 'false'], ['id', 'false'], ['tl', 'false']], 'Các mục và mục đang chọn');
    const said = (await auto.innerText()).replace(/\s+/g, ' ');
    x.ok(said.includes(x.t('lang.auto')) && said.includes('Bahasa Indonesia') && /Indonesia/.test(said.replace('Bahasa Indonesia', '')), `Mục theo máy phải nói máy đang để tiếng gì: "${said}"`);
    await Promise.all([page.waitForEvent('load'), auto.click()]);
    await x.ready(page);
    x.same([await htmlLang(page), await stored(page), await navText(page)], ['id', '"auto"', navOf(x, 'id')], 'Sau khi chọn theo máy');
    await page.click('#main [data-action=lang]');
    x.same(await page.locator('#sheet [data-action=set-lang][aria-pressed=true]').evaluateAll((list) => list.map((b) => b.dataset.id)), ['auto'], 'Dấu chọn nằm ở mục theo máy');
    x.same(await page.evaluate(leaks, Object.keys(x.app.words.vi)), [], 'Bảng chọn ngôn ngữ bằng tiếng Indonesia');
    await Promise.all([page.waitForEvent('load'), page.click('#sheet [data-action=set-lang][data-id=en]')]);
    await x.ready(page);
    x.same([await htmlLang(page), await stored(page)], ['en', '"en"'], 'Chọn tay tiếng Anh');
    await page.reload();
    await x.ready(page);
    x.same(await htmlLang(page), 'en', 'Tải lại vẫn giữ lựa chọn tay');
  }],
  // Hai thứ tiếng dịch máy: soát cùng một kiểu.
  ...[['id', 'Indonesia'], ['tl', 'Filipino']].flatMap(([L, N]) => [
  [`tiếng ${N}: không lọt khóa từ điển, chỗ trống hay "undefined" ở trang chủ, Đời sống, Cộng đồng, Tôi, Cài đặt, danh sách tin, trang tin`, async (x) => {
    const keys = Object.keys(x.app.words.vi);
    for (const user of [null, WHO.minh]) {
      const page = await x.open('#/', { lang: L, user });
      for (const [name, hash] of PAGES) {
        if (hash !== '#/') await x.go(page, hash);
        x.same(await htmlLang(page), L, `${name}: <html lang>`);
        x.same(await page.evaluate(leaks, keys), [], `${name}${user ? ' (đã đăng nhập)' : ' (khách)'}`);
      }
      x.same(await navText(page), navOf(x, L), 'Thanh dưới');
    }
  }],
  [`tiếng ${N} ở màn 360 và 320 px: chữ dài không làm tràn thanh dưới, nút chính và trang`, async (x) => {
    const bad = [];
    for (const width of [360, 320]) {
      const page = await x.open('#/', { lang: L, user: WHO.minh, width });
      for (const [name, hash] of [...PAGES, ['Đăng tin', '#/dang-tin?cach=tu-dien'], ['Thông báo', '#/thong-bao'], ['Hồ sơ', '#/tai-khoan/ho-so']]) {
        if (hash !== '#/') await x.go(page, hash);
        await page.evaluate(fontsReady);
        for (const line of [...await page.evaluate(squeezed), ...await page.evaluate(sideways)]) bad.push(`${width}px ${name}: ${line}`);
      }
      await x.go(page, '#/tai-khoan/cai-dat');
      await page.click('#main [data-action=lang]');
      await page.locator('#sheet [data-action=set-lang][data-id=auto]').waitFor();
      const sheet = await page.evaluate(() => { const wide = document.documentElement.clientWidth; return [...document.querySelectorAll('#sheet[open] *')].filter((e) => e.checkVisibility() && !e.closest('svg')).map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width > 2 && (r.right > wide + 1 || r.left < -1)).map(([e]) => `${e.tagName.toLowerCase()} "${e.textContent.trim().slice(0, 30)}"`).slice(0, 3); });
      for (const line of sheet) bad.push(`${width}px bảng chọn ngôn ngữ: ${line} lòi ra ngoài`);
    }
    x.same(bad, [], `Bố cục tiếng ${N}`);
  }],
  ]),
];
