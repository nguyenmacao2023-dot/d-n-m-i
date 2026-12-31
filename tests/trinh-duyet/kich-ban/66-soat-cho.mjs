// Soát khu Chợ: chữ Rất to trên máy 360px, năm thứ tiếng. Nút, ô nhập, chữ quan trọng phải nằm trọn trong màn hình;
// thân trang chặn trượt ngang (overflow-x: clip) nên đo vị trí từng phần tử, không đo scrollX.
import { WHO, TIN, STORE } from '../may-chu-gia.mjs';

const LANGS = ['vi', 'zh-CN', 'en', 'id', 'tl'];
const BIG = { textSize: 'rat-to' };
/** Phần tử bấm được hoặc nhập được mà thò ra ngoài màn hình (bỏ qua dải tự cuộn ngang và tên dài đã cắt bằng dấu ba chấm). */
const outside = (page) => page.evaluate(() => {
  const scrolls = (e) => { for (let n = e.parentElement; n && n.id !== 'main'; n = n.parentElement) if (getComputedStyle(n).textOverflow === 'ellipsis' || ['auto', 'scroll'].includes(getComputedStyle(n).overflowX) && n.scrollWidth > n.clientWidth + 1) return true; return false; };
  return [...document.querySelectorAll('#main :is(a, button, input, select, textarea, h1, h2, h3)')].filter((e) => {
    const r = e.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && (r.right > innerWidth + 1 || r.left < -1) && getComputedStyle(e).visibility !== 'hidden' && !scrolls(e);
  }).map((e) => `${e.tagName.toLowerCase()} "${(e.innerText || e.name || '').trim().slice(0, 30)}" tới ${Math.round(e.getBoundingClientRect().right)}`);
});
/** Nút có chữ bị cắt hoặc tràn khỏi khung nút. */
const cutText = (page, pick) => page.locator(pick).evaluateAll((all) => all.filter((b) => {
  const r = b.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(b); const w = g.getBoundingClientRect();
  return w.left < r.left - 1 || w.right > r.right + 1 || w.top < r.top - 1 || w.bottom > r.bottom + 1 || r.right > innerWidth + 1;
}).map((b) => b.innerText.trim()));
const fullShop = (x) => {
  Object.assign(x.s.db.stores[0], { name: 'Nhà hàng Ẩm thực Truyền thống Ba Miền Việt Nam Hương Quê Taipa' });
};

export default [
  ['360px chữ Rất to, năm thứ tiếng: các trang khu Chợ không có nút, ô nhập, tiêu đề nào thò ra ngoài màn hình', async (x) => {
    for (const lang of LANGS) {
      const page = await x.open('#/', { user: WHO.quan, lang, width: 360, store: BIG });
      for (const path of ['#/', '#/danh-muc/tim-tro', `#/cua-hang/${STORE}`, `#/cua-hang/${STORE}/sua`, '#/tai-khoan/cua-hang', '#/tai-khoan/bai-dang', `#/tin/${TIN.xe}`]) {
        if (path !== '#/') await x.go(page, path);
        x.same(await outside(page), [], `Thò ra ngoài ở ${path}, ${lang}`);
      }
      await page.context().close();
    }
  }],
  ['Cửa hàng của tôi, 360px chữ Rất to: đủ bốn nút, không nút nào đè nhau, bị cắt chữ hay thấp dưới 44px', async (x) => {
    fullShop(x);
    for (const lang of LANGS) {
      const page = await x.open('#/tai-khoan/cua-hang', { user: WHO.quan, lang, width: 360, store: BIG });
      const buttons = page.locator('#main .managed-actions .btn');
      await buttons.first().waitFor();
      const boxes = await buttons.evaluateAll((all) => all.map((b) => { const r = b.getBoundingClientRect(); return { href: b.getAttribute('href'), l: r.left, r: r.right, t: r.top, b: r.bottom }; }));
      x.same(boxes.length, 4, `Số nút, ${lang}`);
      x.same(new Set(boxes.map((b) => b.href)).size, 4, `Bốn lối đi khác nhau, ${lang}`);
      x.ok(boxes.every((b) => b.l >= 0 && b.r <= 360 && b.b - b.t >= 44), `Nút ngoài màn hình hoặc quá thấp, ${lang}: ${JSON.stringify(boxes)}`);
      x.ok(!boxes.some((a, i) => boxes.some((b, j) => j > i && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1)), `Nút đè nhau, ${lang}`);
      x.same(new Set(boxes.map((b) => Math.round(b.l))).size, 2, `Bốn nút xếp hai cột thẳng hàng, ${lang}`);
      x.same(await cutText(page, '#main .managed-actions .btn'), [], `Chữ bị cắt, ${lang}`);
      await page.context().close();
    }
  }],
  ['thanh nút ở chi tiết tin, 360px, năm thứ tiếng: chữ Nhắn tin, Gọi, Đường đi không bị cắt', async (x) => {
    for (const lang of LANGS) for (const store of [{}, BIG]) for (const tin of [TIN.xe, TIN.pho]) {
      const page = await x.open(`#/tin/${tin}`, { lang, width: 360, store });
      await page.locator('.tin-bar').waitFor();
      x.same(await cutText(page, '.tin-bar .btn'), [], `Chữ bị cắt, ${lang} ${store.textSize ?? 'thường'}`);
      await page.context().close();
    }
  }],
  ['bảng Bộ lọc ở chữ Rất to: nút đóng và nút Xem kết quả luôn nằm trong màn hình', async (x) => {
    const page = await x.open('#/danh-muc/tim-tro', { width: 360, store: BIG });
    await page.locator('#main [data-open-filters]').click();
    await page.locator('#sheet[open] [data-filter-form]').waitFor();
    await page.waitForTimeout(400); // chờ bảng trượt lên xong
    const box = await page.evaluate(() => {
      const at = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; };
      return { top: at(document.querySelector('#sheet'))[0], close: at(document.querySelector('#sheet [data-action=close-sheet], #sheet .sheet-head button')), apply: at(document.querySelector('#sheet [data-filter-form] .btn-primary')), high: innerHeight };
    });
    x.ok(box.top >= 0 && box.close[0] >= 0 && box.apply[1] <= box.high, `Bảng lọc tràn màn hình: ${JSON.stringify(box)}`);
  }],
  ['trang Liên hệ ở chữ Rất to: địa chỉ còn đủ rộng để đọc, không thành cột một chữ', async (x) => {
    const page = await x.open(`#/cua-hang/${STORE}/lien-he`, { user: WHO.minh, width: 360, store: BIG });
    await page.locator('#main .contact-row').first().waitFor();
    const narrow = await page.locator('#main .contact-row > div').evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().width)).filter((w) => w < 110));
    x.same(narrow, [], 'Cột chữ hẹp dưới 110px');
  }],
  ['xem trước tin khi chưa gõ tiêu đề: có chữ nhắc, không để trống', async (x) => {
    const page = await x.open('#/dang-tin?category=thanh-ly&kieu=day-du', { user: WHO.lan });
    await page.locator('#main [data-see]').click();
    await page.locator('#sheet[open]').getByText(x.t('preview.noTitle')).first().waitFor();
  }],
  ['tìm không ra: đang bó theo khu thì nói rõ và đổi được khu; ở mục bài viết thì sang tìm trong tin rao, giữ chữ đã gõ', async (x) => {
    const page = await x.open('#/kham-pha?q=khongcogihet', { store: { area: 'taipa' } });
    await page.getByText(x.t('feed.noMatch')).waitFor();
    x.ok((await page.locator('#main .state').innerText()).includes('Taipa'), 'Không nói đang xem theo khu');
    await page.locator('#main .state [data-action=area]').waitFor();
    await x.go(page, '#/kham-pha?tab=cong-dong&q=xe%20dap');
    await page.getByRole('link', { name: x.t('feed.tryListings') }).click();
    await page.locator('#main [data-results]').getByText('Xe đạp gấp còn tốt').first().waitFor();
  }],
  ['chưa có cửa hàng mà vào Thực đơn: một chạm tới đơn xin làm thương gia; quán chưa ai theo dõi thì không khoe "0 người theo dõi"', async (x) => {
    const page = await x.open('#/thuc-don', { user: WHO.minh });
    await page.locator('#main .state a[href="#/xin-lam-thuong-gia"]').waitFor();
    x.s.db.stores[0].follower_count = 0;
    await x.go(page, `#/cua-hang/${STORE}`);
    x.ok(!(await page.locator('#main .store-head').innerText()).includes(x.t('store.followers', { n: 0 })), 'Còn dòng 0 người theo dõi');
  }],
];
