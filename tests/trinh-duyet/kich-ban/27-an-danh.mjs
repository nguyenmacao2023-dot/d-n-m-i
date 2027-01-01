// Đăng bài và bình luận ẩn danh.
import { POST, WHO } from '../may-chu-gia.mjs';

export default [
  ['bài ẩn danh: gửi qua hàm riêng, không hiện tên, không kèm ảnh', async (x) => {
    const page = await x.open('#/viet-bai', { user: WHO.sep });
    await page.locator('form.compose [name=content]').fill('Cho mình hỏi chuyện hơi riêng một chút ạ');
    await page.locator('form.compose [name=anonymous]').check();
    x.ok(await page.locator('[data-media]').isHidden(), 'Vẫn cho thêm ảnh khi ẩn danh');
    await page.click('form.compose [type=submit]');
    await page.locator('[data-comment-form]').waitFor();
    const text = await page.locator('#main').innerText();
    x.ok(text.includes('Người dùng ẩn danh'), 'Không ghi là ẩn danh: ' + text.slice(0, 200));
    x.same(await page.locator('.post-page a[href="#/nguoi-dung/00000000-0000-4000-8000-00000000a0a0"]').count(), 0, 'Vẫn dẫn tới hồ sơ chung');

    await page.locator('[data-comment-form] [name=anonymous]').check();
    await page.locator('[data-comment-form] [name=content]').fill('mình bổ sung thêm');
    await page.click('[data-comment-form] .send');
    await page.locator('[data-comment]').first().waitFor();
    x.ok((await page.locator('[data-comment]').first().innerText()).includes('Người dùng ẩn danh'), 'Bình luận vẫn hiện tên');
    x.ok(await page.locator('[data-comment-form] [name=anonymous]').isChecked(), 'Gửi xong thì mất lựa chọn ẩn danh');
  }],
  ['tin ẩn danh: không tên, không chat, Việc làm và Gửi tiền không cho ẩn danh', async (x) => {
    const page = await x.open('#/dang-tin?category=thanh-ly', { user: WHO.sep });
    await page.locator('form [name=title]').fill('Bàn học cũ còn tốt');
    await page.locator('form [name=description]').fill('Bàn gỗ dùng một năm, cần thanh lý');
    await page.locator('form [name=phone]').fill('66123456');
    await page.locator('form [name=price]').fill('100');
    for (const slug of ['viec-lam', 'gui-tien']) {
      await page.locator('form [name=category]').selectOption(slug);
      x.ok(await page.locator('[data-anon]').isHidden(), `${slug} vẫn cho ẩn danh`);
    }
    await page.locator('form [name=category]').selectOption('thanh-ly');
    await page.locator('form [name=anonymous]').check();
    await page.locator('form [name=price]').fill('100');
    await page.locator('[data-post] [name=condition]').selectOption({ index: 1 });
    await page.click('[data-post] [type=submit]');
    await page.locator('.tin-bar').waitFor();
    const text = await page.locator('#main').innerText();
    x.ok(text.includes('Người dùng ẩn danh'), 'Không ghi là ẩn danh: ' + text.slice(0, 300));
    x.same(await page.locator('.tin-bar [data-action=chat]').count(), 0, 'Tin ẩn danh vẫn có nút chat');
    x.same(await page.locator('.tin-seller a[href^="#/nguoi-dung/"]').count(), 0, 'Vẫn dẫn tới hồ sơ người bán');
  }],
  ['bình luận ẩn danh mất câu trả lời, bỏ tích rồi gửi lại: chỉ một câu, không thêm câu đứng tên', async (x) => {
    x.allow(/add_anon_comment|post_comments|ERR_/);
    const page = await x.open(`#/bai/${POST.hoi}`, { user: WHO.sep });
    const form = page.locator('[data-comment-form]');
    const cut = x.s.fail(/rpc\/add_anon_comment/, 'cut-after', 1);
    await form.locator('[name=anonymous]').check();
    await form.locator('[name=content]').fill('Câu này gửi ẩn danh mà mất câu trả lời.');
    await form.locator('button:not([type=button])').click();
    await x.toast(page, /./);
    x.same(await form.locator('[name=content]').inputValue(), 'Câu này gửi ẩn danh mà mất câu trả lời.', 'Chữ đang gõ sau khi lỗi');
    x.same([cut.hits, x.s.db.post_comments.filter((c) => c.content === 'Câu này gửi ẩn danh mà mất câu trả lời.').length], [1, 1], 'Câu đã tới nơi dù máy báo lỗi');
    await form.locator('[name=anonymous]').uncheck();
    await form.locator('button:not([type=button])').click();
    await x.until(async () => await form.locator('[name=content]').inputValue() === '', 'Gửi xong thì ô phải trống');
    x.same(x.s.db.post_comments.filter((c) => c.content === 'Câu này gửi ẩn danh mà mất câu trả lời.').map((c) => c.author_id), ['00000000-0000-4000-8000-00000000a0a0'], 'Chỉ một câu, vẫn là câu ẩn danh');
  }],
];
