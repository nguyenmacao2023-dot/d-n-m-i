// Trợ lý Sen nằm trong thanh đầu trang: không đè lên nút, chữ hay ô nhập nào, tên trang vẫn đọc được, bấm là hỏi được.
import { WHO, TIN } from '../may-chu-gia.mjs';

const MAIN = ['#/', '#/song-o-macao', '#/kham-pha', '#/tai-khoan', '#/tai-khoan/tin-nhan'];
const REST = ['#/dang-tin', '#/viet-bai', '#/de-xuat-dia-diem', '#/dang-nhanh', '#/ty-gia', '#/xe-buyt', '#/xe-buyt/tuyen/26A', '#/thong-bao', '#/da-xem', '#/danh-muc', '#/cua-hang', '#/phap-luat', '#/quan-tri', '#/duyet-tin', '#/danh-muc/viec-lam', '#/danh-muc/sua-chuyen-nha', '#/danh-muc/thuoc-my-pham', '#/macao-ve-dem', '#/co-quan', '#/tai-khoan/cai-dat', '#/tro-ly'];
const HIDDEN = ['#/ban-do'];

/** Chỗ sai của Sen trên trang đang mở; trang đúng thì trả về mảng rỗng. */
const faults = () => {
  const all = [...document.querySelectorAll('.buddy')].filter((b) => b.getClientRects().length);
  if (all.length !== 1) return [`thấy ${all.length} hình Sen`];
  const [sen] = all; const bad = [];
  const head = sen.closest('.topbar, .page-head, .market-head');
  if (!head) return ['Sen không nằm trong thanh đầu trang'];
  for (let e = sen; e && e !== head; e = e.parentElement) if (['fixed', 'absolute'].includes(getComputedStyle(e).position)) bad.push('Sen bị cho nổi lên');
  const a = sen.getBoundingClientRect();
  if (a.width < 42 || a.height < 42) bad.push(`nhỏ quá: ${a.width}×${a.height}`);
  if (a.left < 0 || a.right > innerWidth) bad.push('ra ngoài màn hình');
  const text = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
  const others = [...document.querySelectorAll('#main a, #main button, #main input, #main textarea, #main select')].filter((e) => e !== sen && e.getClientRects().length).map((e) => [e, e.getBoundingClientRect()]);
  head.querySelectorAll('h1, .market-brand b, .market-brand small').forEach((e) => { if (!e.matches('.sr-only')) others.push([e, text(e)]); });
  for (const [e, b] of others) if (a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5) bad.push(`đè lên ${e.getAttribute('aria-label') || e.name || e.textContent.trim().slice(0, 30) || e.className}`);
  const h1 = head.querySelector('h1');
  if (h1 && (h1.scrollWidth > h1.clientWidth + 1 || h1.scrollHeight > h1.clientHeight + 6)) bad.push(`tên trang bị cắt: ${h1.textContent}`);
  const lines = h1 && Math.round(text(h1).height / parseFloat(getComputedStyle(h1).lineHeight));
  if (h1 && lines > (head.matches('.page-head') ? 1 : 2)) bad.push(`tên trang xuống ${lines} dòng: ${h1.textContent}`);
  if (document.documentElement.scrollWidth > innerWidth) bad.push('trang bị tràn ngang');
  return bad;
};

export default [
  ...['basic', 'advanced'].flatMap((mode) => [320, 360, 390].map((width) => [`Sen không che gì (${mode}, ${width} px): mọi trang, ba ngôn ngữ`, async (x) => {
    const bad = [];
    await Promise.all(['vi', 'en', 'zh-CN'].map(async (lang) => {
      const page = await x.open('#/', { user: WHO.sep, lang, width, height: 740, store: { mode, theme: lang === 'en' ? 'dark' : 'light' } });
      for (const hash of [...MAIN, ...REST]) {
        await x.go(page, hash);
        await page.locator('#main .buddy').first().waitFor({ state: 'attached' });
        for (const wrong of await page.evaluate(faults)) bad.push(`${lang} ${hash}: ${wrong}`);
      }
      for (const hash of HIDDEN) { await x.go(page, hash); x.same(await page.locator('.buddy:visible').count(), 0, `${hash}: bản đồ không có Sen`); }
    }));
    x.same(bad, [], 'Chỗ sai');
  }])),
  ['bấm Sen ở trang chính, trang con và khi đã cuộn: mở bảng hỏi, đóng lại vẫn ở trang cũ, chữ đang viết còn nguyên', async (x) => {
    const page = await x.open('#/', { user: WHO.lan });
    const sheet = page.locator('dialog[open].is-buddy, dialog[open] .buddy-hello').first();
    await page.locator('.buddy').click();
    await sheet.waitFor();
    await page.keyboard.press('Escape');
    await x.until(async () => await page.locator('dialog[open]').count() === 0, 'Bảng của Sen phải đóng được');
    await x.go(page, '#/dang-tin');
    await page.fill('#main [name=description]', 'Cho thuê phòng gần chợ Đỏ');
    await page.evaluate(() => scrollTo(0, 500));
    x.ok(await page.evaluate(() => { const b = document.querySelector('.buddy').getBoundingClientRect(); return scrollY > 200 && b.top >= 0 && b.bottom < 70; }), 'Trang con cuộn xuống vẫn phải thấy Sen ở thanh trên');
    await page.locator('.buddy').click();
    await sheet.waitFor();
    await page.keyboard.press('Escape');
    x.same([await page.evaluate(() => location.hash), await page.inputValue('#main [name=description]')], ['#/dang-tin', 'Cho thuê phòng gần chợ Đỏ'], 'Trang và chữ đang viết');
  }],
  ['trang có thanh hành động hoặc ô soạn tin: không có Sen như trước', async (x) => {
    const page = await x.open(`#/tin/${TIN.nha}`, { user: WHO.lan });
    await page.locator('#main .action-bar').waitFor();
    x.same(await page.locator('.buddy:visible').count(), 0, 'Trang chi tiết tin');
  }],
];
