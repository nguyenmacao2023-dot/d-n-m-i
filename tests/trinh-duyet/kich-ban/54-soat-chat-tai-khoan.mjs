// Soát chat, cuộc gọi, bài viết, hồ sơ và trang quản trị (29/12/2026). Mỗi bài tái hiện đúng một lỗi, bằng thao tác trái thứ tự: mạng chậm, mất câu trả lời, hết phiên, rời trang giữa chừng.
import { POST, STORE, TIN, WHO } from '../may-chu-gia.mjs';

const main = (page, sel) => page.locator(`#main ${sel}`).first();
const box = (page) => page.locator('[data-chat-form] [name=body]');
const say = async (page, text) => { await box(page).fill(text); await page.locator('[data-chat-form] [data-write] button.send').click(); };
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
/** Hai người đã chấp nhận nhau. */
function openTalk(x) {
  const c = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
  x.s.rpc('send_message', { p_conversation: c, p_body: 'Xe còn không chị?', p_client_id: 's1' }, WHO.minh);
  x.s.rpc('respond_chat_request', { p_conversation: c, p_accept: true }, WHO.lan);
  x.s.rpc('mark_conversation_read', { p_conversation: c }, WHO.lan);
  return c;
}
const loginSheet = (x, page) => page.locator('#sheet[open] [data-auth], #sheet[open] [data-gate]').first().waitFor({ timeout: 4000 }).catch(async () => x.ok(false, `Hết phiên mà không mời đăng nhập lại, thông báo: "${await page.locator('#toast').innerText()}"`));
const comment = async (page, text) => { await page.locator('[data-comment-form] textarea').fill(text); await page.locator('[data-comment-form] .send').click(); };
const hash = (page) => page.evaluate(() => location.hash);
const visitAsked = (x) => x.s.db.stores.find((s) => s.id === STORE).verify_asked_at;
function askForVisit(x) { Object.assign(x.s.db.stores.find((s) => s.id === STORE), { is_verified: false, verify_asked_at: new Date().toISOString() }); }

export default [
  ['chat: mạng chậm, gửi tin mở đầu thứ nhất không bị báo là đã hết lượt', async (x) => {
    const c = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
    const page = await x.open(`#/tro-chuyen/${c}`, { user: WHO.minh });
    await box(page).waitFor();
    await page.waitForTimeout(500); // kênh báo tức thì nối xong
    x.s.fail(/rpc\/send_message/, 'slow', 1, 1500);
    await say(page, 'Xe còn không chị?');
    await x.until(() => x.s.db.messages.length === 1, 'Tin chưa tới');
    await page.waitForTimeout(2200); // câu trả lời của lệnh gửi về sau tín hiệu báo tức thì
    x.same(await box(page).count(), 1, 'Ô nhập biến mất dù còn một tin mở đầu');
    await page.getByText(x.t('chat.firstLeft', { n: 1, max: 2 })).waitFor();
  }],
  ['chat: đang xin quyền micro thì bị chặn, micro phải tắt hẳn', async (x) => {
    x.allow(/Failed to load resource/);
    const c = openTalk(x);
    const page = await x.open(`#/tro-chuyen/${c}`, {
      user: WHO.minh,
      before: () => { if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => new Promise((done) => { window.__grant = () => { const stream = new AudioContext().createMediaStreamDestination().stream; window.__mic = stream.getTracks()[0]; done(stream); }; }); },
    });
    await box(page).waitFor();
    await page.locator('[data-mic]').click();
    await page.waitForFunction(() => window.__grant);
    x.s.db.user_blocks.push({ blocker_id: WHO.lan, blocked_id: WHO.minh, created_at: new Date().toISOString() });
    await box(page).fill('Chị ơi'); await box(page).press('Enter');
    await page.locator('[data-chat-form] [data-write] button.send').click({ timeout: 1000 }).catch(() => {});
    await page.locator('.chat-shut').waitFor();
    await page.evaluate(() => window.__grant());
    await page.waitForTimeout(600);
    x.same(await page.evaluate(() => window.__mic.readyState), 'ended', 'Micro vẫn đang mở sau khi ô ghi âm đã mất');
  }],
  ['chat: bấm Nhắn tin rồi sang trang khác trong lúc chờ thì không bị kéo về', async (x) => {
    const page = await x.open(`#/nguoi-dung/${WHO.lan}`, { user: WHO.minh });
    x.s.fail(/rpc\/start_direct_conversation/, 'slow', 1, 1200);
    await main(page, '[data-action=chat]').click();
    await x.go(page, '#/tai-khoan');
    await page.waitForTimeout(1600);
    x.same(await hash(page), '#/tai-khoan', 'Bị kéo sang khung chat');
  }],
  ['chat: chấp nhận yêu cầu trong hộp thư rồi sang trang khác thì không bị kéo về', async (x) => {
    const c = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
    x.s.rpc('send_message', { p_conversation: c, p_body: 'Xe còn không?', p_client_id: 's1' }, WHO.minh);
    const page = await x.open('#/tai-khoan/tin-nhan?muc=yeu-cau', { user: WHO.lan });
    x.s.fail(/rpc\/respond_chat_request/, 'slow', 1, 1200);
    await main(page, '[data-action=chat-accept]').click();
    await x.go(page, '#/tai-khoan');
    await page.waitForTimeout(1600);
    x.same(await hash(page), '#/tai-khoan', 'Bị kéo sang khung chat');
  }],
  ['gọi thoại: bấm Từ chối lúc mất mạng thì có mạng lại không reo tiếp', async (x) => {
    x.allow(/Failed to load resource|ERR_/);
    const c = openTalk(x);
    const page = await x.open('#/', { user: WHO.lan });
    await page.waitForTimeout(900); // phần gọi thoại tải xong, kênh báo đã nối
    x.s.rpc('start_call', { p_id: '11111111-1111-4111-8111-111111111111', p_conversation: c, p_offer: 'sdp' }, WHO.minh);
    const ring = page.locator('dialog.call[open]');
    await ring.waitFor();
    x.s.fail(/rpc\/end_call/, 'cut-before');
    await ring.locator('[data-call=decline]').click();
    await ring.waitFor({ state: 'hidden' });
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await x.until(() => x.s.talks[0].status === 'ended', 'Lời từ chối không được gửi lại');
    await page.waitForTimeout(500);
    x.same(await page.locator('dialog.call[open]').count(), 0, 'Cuộc gọi đã từ chối reo lại');
  }],
  ['hết phiên: bình luận dưới tin đăng mời đăng nhập, không báo "bài viết không còn"', async (x) => {
    x.allow(/Failed to load resource/);
    const page = await x.open(`#/bai/tin-${TIN.xe}`, { user: WHO.minh });
    await page.locator('[data-comment-form]').waitFor();
    x.s.revoke(WHO.minh);
    await comment(page, 'Còn không chị?');
    await loginSheet(x, page);
  }],
  ['hết phiên: lưu bài đang sửa mời đăng nhập, không báo "chỉ sửa được bài của mình"', async (x) => {
    x.allow(/Failed to load resource/);
    const page = await x.open(`#/bai/${POST.hoi}/sua`, { user: WHO.minh });
    await page.locator('form.compose textarea[name=content]').fill('Câu hỏi đã sửa');
    x.s.revoke(WHO.minh);
    await page.locator('form.compose [type=submit]').click();
    await loginSheet(x, page);
  }],
  ['hết phiên: xóa bài viết mời đăng nhập', async (x) => {
    x.allow(/Failed to load resource/);
    const page = await x.open(`#/bai/${POST.hoi}`, { user: WHO.minh });
    await main(page, '[data-action=post-menu]').click();
    await page.locator('#sheet[open] [data-action=ask-delete-post]').click();
    x.s.revoke(WHO.minh);
    await page.locator('#sheet[open] [data-action=delete-post]').click();
    await loginSheet(x, page);
    x.ok(x.s.db.posts.some((p) => p.id === POST.hoi), 'Bài mất dù chưa đăng nhập lại');
  }],
  ['hết phiên: xóa tin rao mời đăng nhập', async (x) => {
    x.allow(/Failed to load resource/);
    const page = await x.open(`#/tin/${TIN.xe}`, { user: WHO.lan });
    await page.locator('#main [data-action=manage-listing]').first().click();
    await page.locator('#sheet[open] [data-action=ask-delete]').click();
    x.s.revoke(WHO.lan);
    await page.locator('#sheet[open] [data-action=delete-listing]').click();
    await loginSheet(x, page);
    x.ok(x.s.db.listings.some((l) => l.id === TIN.xe), 'Tin mất dù chưa đăng nhập lại');
  }],
  ['sửa bài viết đã bị xóa giữa chừng: nói đúng là bài không còn', async (x) => {
    const page = await x.open(`#/bai/${POST.hoi}/sua`, { user: WHO.minh });
    await page.locator('form.compose textarea[name=content]').fill('Câu hỏi đã sửa');
    x.s.db.posts = x.s.db.posts.filter((p) => p.id !== POST.hoi);
    await page.locator('form.compose [type=submit]').click();
    await x.toast(page, x.t('error.postGone'));
  }],
  ['xóa bình luận: máy chủ đã xóa mà mất câu trả lời, bấm lại thì báo đã xóa', async (x) => {
    x.allow(/Failed to load resource|ERR_/);
    x.s.insert('post_comments', { post_id: POST.hoi, author_id: WHO.minh, parent_id: null, content: 'Mình cũng muốn hỏi', client_id: 'c1' }, WHO.minh);
    const page = await x.open(`#/bai/${POST.hoi}`, { user: WHO.minh });
    await main(page, '[data-action=ask-delete-comment]').click();
    x.s.fail(/rpc\/delete_comment/, 'cut-after');
    const yes = page.locator('#sheet[open] [data-action=delete-comment]');
    await yes.click();
    await x.toast(page, x.t('error.network'));
    await yes.click();
    await x.toast(page, x.t('comment.deleted'));
  }],
  ['xóa bài viết: máy chủ đã xóa mà mất câu trả lời, bấm lại thì báo đã xóa', async (x) => {
    x.allow(/Failed to load resource|ERR_/);
    const page = await x.open(`#/bai/${POST.hoi}`, { user: WHO.minh });
    await main(page, '[data-action=post-menu]').click();
    await page.locator('#sheet[open] [data-action=ask-delete-post]').click();
    x.s.fail(/^DELETE \/rest\/v1\/posts/, 'cut-after');
    const yes = page.locator('#sheet[open] [data-action=delete-post]');
    await yes.click();
    await x.toast(page, x.t('error.network'));
    await yes.click();
    await x.toast(page, x.t('post.deleted'));
  }],
  ['bình luận: gõ câu tiếp trong lúc câu trước đang gửi thì không bị xóa mất', async (x) => {
    const page = await x.open(`#/bai/${POST.hoi}`, { user: WHO.lan });
    x.s.fail(/^POST \/rest\/v1\/post_comments/, 'slow', 1, 1200);
    await comment(page, 'Câu thứ nhất');
    await page.locator('[data-comment-form] textarea').fill('Câu thứ hai đang gõ');
    await x.toast(page, x.t('comment.saved'));
    x.same(await page.locator('[data-comment-form] textarea').inputValue(), 'Câu thứ hai đang gõ', 'Chữ đang gõ');
  }],
  ['quản trị: bỏ được lời hẹn ghé xác minh, bấm hai lần chỉ gửi một lần', async (x) => {
    askForVisit(x);
    const page = await x.open('#/quan-tri?tab=don-xin', { user: WHO.sep });
    x.s.fail(/rpc\/dismiss_visit_request/, 'slow', 1, 600);
    await main(page, `[data-action=dismiss-visit][data-id="${STORE}"]`).dblclick();
    await x.toast(page, x.t('admin.visitDropped'));
    await page.locator('#main [data-visits]').waitFor({ state: 'detached' });
    x.same([visitAsked(x), x.s.calls(/rpc\/dismiss_visit_request/).length], [null, 1], 'Lời hẹn và số lần gửi');
  }],
  ['quản trị: database chưa có hàm bỏ lời hẹn thì nói rõ, lời hẹn còn nguyên', async (x) => {
    x.allow(/Failed to load resource/);
    askForVisit(x);
    x.s.state.hasDismissVisit = false;
    const page = await x.open('#/quan-tri?tab=don-xin', { user: WHO.sep });
    await main(page, '[data-action=dismiss-visit]').click();
    await x.toast(page, x.t('admin.visitDropMissing'));
    x.ok(visitAsked(x), 'Lời hẹn bị mất');
    x.same(await page.locator('#main [data-action=dismiss-visit]').count(), 1, 'Nút phải còn để bấm lại');
  }],
];
