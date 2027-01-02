// Trang Cộng đồng là một dòng tin liền từ trên xuống: ô viết bài, hàng ô ảnh, mục chọn, bài tràn mép, bài mèo nằm chung.
import { WHO, id } from '../may-chu-gia.mjs';
import { sideways, contrast } from '../do-trang.mjs';

const PRESS = '00000000-0000-4000-8000-0000000000c1';
const seed = (x, cats = 8, people = 4) => {
  x.s.addUser({ id: PRESS, username: 'phong-vien', name: 'Mèo Phóng viên' });
  x.s.db.posts.length = 0;
  const at = (n) => new Date(Date.now() - n * 60000).toISOString();
  for (let n = 0; n < cats; n++) x.s.addPost({ id: id(820 + n), author_id: PRESS, content: `Chuyện mèo số ${n}\n\nMèo kể bà con nghe.`, created_at: at(n + 1) });
  for (let n = 0; n < people; n++) x.s.addPost({ id: id(850 + n), author_id: WHO.minh, content: `Bà con kể chuyện số ${n}`, created_at: at(100 + n) });
};
const kinds = (page) => page.locator('[data-results] .post').evaluateAll((list) => list.map((p) => (p.classList.contains('is-cat') ? 'mèo' : 'người')));

export default [
  ['đầu trang có ô viết bài và ô Đăng tin; không còn dải Báo Mèo nền tối, không có nút Đăng nổi', async (x) => {
    seed(x);
    const page = await x.open('#/kham-pha?tab=cong-dong', { user: WHO.lan });
    x.same(await page.locator('#main .composer-row a.composer-text').getAttribute('href'), '#/viet-bai', 'Ô viết bài');
    x.same(await page.locator('#main .stories a').evaluateAll((a) => a.map((l) => l.getAttribute('href'))), ['#/dang-tin', '#/danh-muc/am-thuc', '#/danh-muc/tim-tro', '#/dia-diem', '#/goc-anh', '#/danh-muc/gui-do'], 'Hàng ô ảnh');
    x.same([await page.locator('.cat-paper').count(), await page.locator('#nav .nav-post').count()], [0, 1], 'Không còn dải tối, nút + Đăng nằm cố định giữa thanh dưới');
    await page.locator('#main .composer-row a.composer-text').click();
    await page.waitForFunction(() => location.hash === '#/viet-bai');
  }],
  ['bài mèo nằm chung dòng tin: một bài ở đầu, sau đó thưa; mục Báo Mèo vẫn đủ bài', async (x) => {
    seed(x);
    const page = await x.open('#/kham-pha?tab=cong-dong', { user: WHO.lan });
    x.same(await kinds(page), ['mèo', 'người', 'người', 'người', 'mèo', 'người', 'mèo'], 'Thứ tự');
    const first = page.locator('[data-results] .post').first();
    x.same([await first.locator('.post-head .cat-tag').innerText(), await first.locator('.cat-title').innerText()], [x.t('press.tag'), 'Chuyện mèo số 0'], 'Bài mèo có nhãn và tựa');
    x.ok(await first.evaluate((p) => p.querySelector('.post-head').offsetTop < p.querySelector('.cat-title').offsetTop), 'Tên người đăng phải ở trên như bài thường');
    await x.go(page, '#/kham-pha?tab=cong-dong&loai=bao-meo');
    await page.locator('.feed-kinds [aria-current]').filter({ hasText: x.t('press.paperShort') }).waitFor(); // đợi trang mới vẽ xong, không đọc danh sách của trang cũ
    x.same((await kinds(page)).length, 8, 'Mục Báo Mèo');
    await x.go(page, '#/kham-pha?tab=cong-dong&loai=chia-se');
    await page.locator('.feed-kinds [aria-current]').filter({ hasText: x.t('feed.stories') }).waitFor();
    x.same((await kinds(page)).filter((k) => k === 'mèo').length, 0, 'Mục Chia sẻ chỉ có bài bà con');
  }],
  ['chưa ai đăng bài nào thì vẫn đọc được vài bài mèo', async (x) => {
    seed(x, 6, 0);
    const page = await x.open('#/kham-pha?tab=cong-dong', { user: WHO.lan });
    x.same(await kinds(page), ['mèo', 'mèo', 'mèo'], 'Dòng tin');
  }],
  ['bài tràn mép màn hình; số thích và bình luận ở dòng riêng, ba nút bằng nhau; bấm Thích thì số đổi', async (x) => {
    seed(x, 0, 2);
    x.s.db.posts[0].like_count = 3; x.s.db.posts[0].comment_count = 2;
    const page = await x.open('#/kham-pha?tab=cong-dong', { user: WHO.lan });
    const post = page.locator('[data-results] .post').first();
    x.same(await post.evaluate((p) => { const r = p.getBoundingClientRect(); return [Math.round(r.left), Math.round(document.documentElement.clientWidth - r.right)]; }), [0, 0], 'Sát hai mép');
    const stats = post.locator('.post-stats');
    x.same((await stats.locator('span').allInnerTexts()), [x.t('post.likes', { n: 3 }), x.t('comment.count', { n: 2 })], 'Dòng số');
    const widths = await post.locator('.post-actions > *').evaluateAll((a) => a.map((b) => Math.round(b.getBoundingClientRect().width)));
    x.ok(widths.length === 3 && Math.max(...widths) - Math.min(...widths) <= 1, `Ba nút không bằng nhau: ${widths}`);
    x.same(await post.locator('.post-actions > *').allInnerTexts().then((a) => a.map((s) => s.trim())), [x.t('post.like'), x.t('comment.label'), x.t('action.share')], 'Chữ trên nút');
    await post.locator('[data-action=like]').click();
    await x.until(async () => (await stats.locator('span').first().innerText()) === x.t('post.likes', { n: 4 }), 'Số thích không đổi');
  }],
  ['không tràn ngang và đủ rõ ở ba cỡ màn, sáng lẫn tối', async (x) => {
    for (const theme of ['light', 'dark']) {
      if (theme === 'light') seed(x);
      const page = await x.open('#/kham-pha?tab=cong-dong', { user: WHO.lan, store: { theme } });
      for (const width of [320, 390, 1280]) { await page.setViewportSize({ width, height: 800 }); x.same((await page.evaluate(sideways)).join('; '), '', `${theme} ${width}`); }
      x.same((await page.evaluate(contrast)).low.join('; '), '', theme);
    }
  }],
];
