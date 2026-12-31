// Video cho bài Cộng đồng và tin đăng: tải thẳng lên kho riêng, xem khi bấm.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WHO, TIN } from '../may-chu-gia.mjs';
import { LIVE } from '../khung.mjs';

const FILE = fileURLToPath(new URL('../../mau/video-co-vi-tri.mp4', import.meta.url));
const pick = async (page) => {
  await page.locator('#main [data-video-field] input[type=file]').setInputFiles(FILE);
  await page.locator('#main [data-video-field] video').waitFor();
};
const opacity = (page) => page.locator('#main [data-video-field] input[type=file]').evaluate((el) => getComputedStyle(el).opacity);
const submit = (page) => page.locator('#main form button[type=submit]').click();
const steps = (x) => x.s.log.filter((e) => e.path.startsWith('/functions/v1/video') || e.path.startsWith('/rest/v1/rpc/video_')).map((e) => e.body?.action ?? e.path.split('/').pop());

export default [
  ['bài Cộng đồng kèm video: tải lên kho, gắn vào bài, bấm mới phát', async (x) => {
    const page = await x.open('#/viet-bai', { user: WHO.lan });
    await page.locator('#main [data-video-field]').waitFor();
    x.same(await opacity(page), '0', 'Ô chọn tệp của trình duyệt không được lộ ra');
    await pick(page);
    x.same(await page.locator('#main [data-video-field] input[type=file]:visible').count(), 0, 'Chọn rồi thì cất nút thêm');
    await page.locator('#main textarea[name=content]').fill('Quay ở chợ chiều nay');
    await submit(page);
    await page.waitForFunction(() => location.hash.startsWith('#/bai/'));
    const id = page.url().split('#/bai/')[1];
    x.same(steps(x).filter((s) => s !== 'view'), ['upload', 'done', 'video_attach'], 'Thứ tự gửi');
    x.same(x.s.db.videos.map((v) => v.post_id), [id], 'Video gắn vào bài');
    const sent = x.s.stored[0];
    x.same(sent.length, readFileSync(FILE).length, 'Dung lượng tệp trong kho');
    x.ok(!/22\.20561|113\.54789/.test(sent.toString('latin1')), 'Tệp tải lên còn tọa độ nơi quay');
    await page.locator('#main [data-video-of] button').waitFor();
    x.same(await page.locator('#main video').count(), 0, 'Chưa bấm thì chưa tải video');
    await page.locator('#main [data-video-of] button').click();
    await page.waitForFunction(() => document.querySelector('#main [data-video-of] video')?.src.includes('.r2.cloudflarestorage.com/'));
    await x.go(page, '#/kham-pha?tab=cong-dong');
    await page.locator(`#main [data-video-of="post:${id}"] button`).waitFor();
  }],
  ['kho đầy thì chưa đăng, chữ và video còn nguyên', async (x) => {
    x.allow(/Supabase 507|status of 507/);
    x.s.state.videoRefuse = 'store_full';
    const posts = x.s.db.posts.length;
    const page = await x.open('#/viet-bai', { user: WHO.lan });
    await pick(page);
    await page.locator('#main textarea[name=content]').fill('Quay ở chợ chiều nay');
    await submit(page);
    await page.getByText(x.t('video.storeFull')).first().waitFor();
    x.same(x.s.db.posts.length, posts, 'Không đăng bài thiếu video');
    x.same(await page.locator('#main textarea[name=content]').inputValue(), 'Quay ở chợ chiều nay', 'Chữ còn nguyên');
    x.same(await page.locator('#main [data-video-field] video').count(), 1, 'Video còn chọn');
  }],
  ['sửa tin: thêm video, rồi bỏ video', async (x) => {
    const page = await x.open(`#/tin/${TIN.xe}/sua`, { user: WHO.lan });
    await pick(page);
    await submit(page);
    await page.waitForFunction((hash) => location.hash === hash, `#/tin/${TIN.xe}`);
    x.ok(x.s.db.videos.some((v) => v.listing_id === TIN.xe), 'Video chưa gắn vào tin');
    await x.go(page, `#/tin/${TIN.xe}`);
    await page.locator(`#main [data-video-of="listing:${TIN.xe}"] button`).waitFor();
    await x.go(page, `#/tin/${TIN.xe}/sua`);
    await page.locator('#main [data-video-field] [data-video-remove]').click();
    await submit(page);
    await x.until(() => !x.s.db.videos.some((v) => v.listing_id === TIN.xe), 'Video chưa được gỡ');
  }],
  ['khách và bài ẩn danh không có ô video; tệp quá dài thì báo ngay', async (x) => {
    const guest = await x.open('#/viet-bai');
    await guest.locator('#main textarea[name=content]').waitFor();
    x.same(await guest.locator('#main [data-video-field]:visible').count(), 0, 'Khách');
    const page = await x.open('#/viet-bai', { user: WHO.lan });
    await page.locator('#main [data-video-field]').waitFor();
    await page.locator('#main input[name=anonymous]').check();
    x.same(await page.locator('#main [data-video-field]:visible').count(), 0, 'Ẩn danh');
    await page.locator('#main input[name=anonymous]').uncheck();
    await page.locator('#main [data-video-field] input[type=file]').setInputFiles({ name: 'a.avi', mimeType: 'video/x-msvideo', buffer: Buffer.alloc(100) });
    await page.getByText(x.t('chat.videoType')).waitFor();
  }],
  ['web chính chưa bật: không có ô video', async (x) => {
    const page = await x.open('#/viet-bai', { user: WHO.lan, host: LIVE });
    await page.locator('#main textarea[name=content]').waitFor();
    x.same(await page.locator('#main [data-video-field]').count(), 0, 'Ô video');
  }],
];
