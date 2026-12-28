// Báo Mèo: bài của mèo Phóng viên có tựa, ảnh thật kèm tên người chụp, câu đố tiếng Quảng, nằm chung dòng tin Cộng đồng.
import { TIN, WHO, id } from '../may-chu-gia.mjs';
import { sideways, contrast } from '../do-trang.mjs';

const PRESS = '00000000-0000-4000-8000-0000000000c1';
const seed = (x) => {
  x.s.addUser({ id: PRESS, username: 'phong-vien', name: 'Mèo Phóng viên' });
  const add = (n, content, topic = 'experience') => x.s.addPost({ id: id(n), author_id: PRESS, topic, content, created_at: new Date(Date.now() - (900 - n) * 60000).toISOString() });
  add(810, 'Bài cũ của mèo, chỉ có một đoạn, không có tựa.', 'share');
  add(811, 'Gặp hàng xóm nói gì đây\n\nMèo mở cửa, quýnh quá chỉ biết kêu meo. Đố bà con câu này nghĩa là gì?\n你好 (nei5 hou2)\nĐáp án: Xin chào', 'share');
  add(812, 'Gia hạn giấy tờ, nhớ mang đủ\n\nMèo nhắc bà con xem kỹ danh sách giấy tờ trước khi đi.\n→ #/phap-luat/lao-dong');
  add(813, `Nhà đẹp gần chợ, mèo mê rồi\n\nMèo đi ngang thấy tin này, ghé kể bà con nghe.\n→ #/tin/${TIN.nha}`, 'share');
  add(814, 'Lên đồi Guia ngắm hải đăng\n\nTrên đồi có pháo đài và ngọn hải đăng trắng.\nAi leo lên rồi kể mèo nghe với!\n→ #/dia-diem/phao-dai-guia');
};

export default [
  ['bài của mèo trong dòng tin Cộng đồng có ảnh, tên người chụp; bấm tựa đọc được trang bài và đi tới đúng chỗ', async (x) => {
    seed(x);
    const page = await x.open('#/kham-pha?tab=cong-dong', { user: WHO.lan });
    const first = page.locator('[data-results] .post.is-cat').first();
    x.ok((await first.locator('.cat-by').innerText()).includes('J. Patrick Fischer'), 'Thiếu tên người chụp');
    await first.locator('.cat-title a').click();
    await page.waitForFunction(() => location.hash.startsWith('#/bai/'));
    const post = page.locator('.post-page .post.is-cat');
    await post.waitFor();
    x.same([await post.locator('.cat-title').innerText(), await post.locator('.cat-tag').innerText()], ['Lên đồi Guia ngắm hải đăng', x.t('press.tag')], 'Tựa và nhãn');
    x.ok((await post.locator('.cat-pic img').getAttribute('src')).includes('phao-dai-guia') && (await post.locator('.cat-by').innerText()).includes('J. Patrick Fischer'), 'Ảnh và nguồn ảnh');
    await post.locator('.post-go').click();
    await page.waitForFunction(() => location.hash === '#/dia-diem/phao-dai-guia');
  }],
  ['mục Báo Mèo: đủ bài, câu đố giấu đáp án tới khi bấm, bài cũ vẫn đọc được; không tràn, chữ đủ rõ cả sáng lẫn tối', async (x) => {
    seed(x);
    for (const theme of ['light', 'dark']) {
      const page = await x.open('#/kham-pha?tab=cong-dong&loai=bao-meo', { user: WHO.lan, store: { theme } });
      x.same(await page.locator('.post.is-cat').count(), 5, 'Đủ bài của mèo');
      const quiz = page.locator('.post.is-cat', { has: page.locator('.cat-quiz') });
      x.same([await quiz.locator('.cat-answer p').isVisible(), (await quiz.locator('.post-text').innerText()).includes('Đáp án')], [false, false], 'Đáp án phải giấu');
      await quiz.locator('summary').click();
      x.same(await quiz.locator('.cat-answer p').innerText(), 'Xin chào', 'Đáp án');
      for (const width of [320, 390, 1280]) { await page.setViewportSize({ width, height: 800 }); x.same((await page.evaluate(sideways)).join('; '), '', `${theme} ${width}`); }
      x.same((await page.evaluate(contrast)).low.join('; '), '', theme);
      await x.go(page, '#/kham-pha?tab=cong-dong');
      // Trang mới hiện dần: đo giữa chừng thì chữ còn mờ, bài lúc đạt lúc hỏng khi máy bận.
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect.getTiming().iterations === Infinity));
      x.same([(await page.evaluate(contrast)).low.join('; '), (await page.evaluate(sideways)).join('; ')], ['', ''], `Dòng tin chung, ${theme}`);
    }
  }],
];
