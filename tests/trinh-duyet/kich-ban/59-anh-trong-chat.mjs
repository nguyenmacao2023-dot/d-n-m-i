// Ảnh trong chat: chọn tối đa 5 ảnh, mỗi ảnh một tin; mất mạng thì ảnh nằm lại chờ gửi; "Bỏ" và "Hủy gửi" không để lại tệp trong kho.
// Video: 5-tro-chuyen.mjs. Ghi âm không thử được trong bộ này (cần micro thật).
// Mất mạng được giả bằng cách cắt yêu cầu ở máy chủ giả: context.setOffline() không có tác dụng, vì yêu cầu bị chặn lại vẫn được bộ giả trả lời.
import { TIN, WHO, PNG } from '../may-chu-gia.mjs';

const pick = (page) => page.locator('[data-chat-form] [data-write] [data-photos]');
const picked = (page) => page.locator('[data-chat-form] [data-picked] img');
const sendButton = (page) => page.locator('[data-chat-form] [data-write] button.send');
const files = (n) => Array.from({ length: n }, (_, i) => ({ name: `anh-${i + 1}.png`, mimeType: 'image/png', buffer: PNG }));
const photos = (x) => x.s.db.messages.filter((m) => m.image_path);
const stored = (x) => x.s.db.files.filter((f) => f.bucket === 'chat-images').map((f) => f.path);
const waiting = (page) => page.locator('[data-chat] li.is-waiting');
const outbox = (page) => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('ctm17:outbox'))?.items ?? {}).flat().length);
/** Hai người đã chấp nhận nhau. */
function openTalk(x) {
  const c = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
  x.s.rpc('send_message', { p_conversation: c, p_body: 'Xe còn không chị?', p_client_id: 's1' }, WHO.minh);
  x.s.rpc('respond_chat_request', { p_conversation: c, p_accept: true }, WHO.lan);
  x.s.rpc('mark_conversation_read', { p_conversation: c }, WHO.lan);
  return c;
}
async function choose(page, n) { await pick(page).setInputFiles(files(n)); await page.waitForFunction(() => !document.querySelector('[data-chat-form] [data-write] button.send').disabled); }

export default [
  ['gửi 5 ảnh một lượt: chọn ảnh thứ sáu thì báo, gỡ được ảnh đã chọn; mỗi ảnh một tin, chữ đi cùng ảnh cuối, bên kia thấy đủ', async (x) => {
    const c = openTalk(x);
    const lan = await x.open(`#/tro-chuyen/${c}`, { user: WHO.lan });
    const minh = await x.open(`#/tro-chuyen/${c}`, { user: WHO.minh });
    await choose(minh, 6);
    await x.toast(minh, x.t('chat.maxPhotos', { n: 5 }));
    x.same(await picked(minh).count(), 5, 'Số ảnh đã chọn');
    await minh.locator('[data-chat-form] [data-picked] [data-remove="0"]').click();
    x.same([await picked(minh).count(), x.s.calls(/POST \/storage\/v1\/object\/chat-images/).length], [4, 0], 'Sau khi gỡ một ảnh; chưa bấm gửi thì chưa tải gì lên');
    await choose(minh, 1);
    x.same(await picked(minh).count(), 5, 'Chọn thêm sau khi gỡ');
    await minh.locator('[data-chat-form] [name=body]').fill('Ảnh xe của em đây');
    await sendButton(minh).click();
    await x.until(() => photos(x).length === 5, 'Chưa đủ 5 tin ảnh trên máy chủ');
    const sent = photos(x);
    x.same(sent.map((m) => m.body), ['', '', '', '', 'Ảnh xe của em đây'], 'Chữ phải đi cùng ảnh cuối');
    x.ok(sent.every((m) => m.sender_id === WHO.minh && m.image_path === `${WHO.minh}/${m.client_id}.jpg`), 'Ảnh không nằm trong thư mục của người gửi, theo mã của tin');
    x.same(stored(x).sort(), sent.map((m) => m.image_path).sort(), 'Tệp trong kho');
    await waiting(minh).first().waitFor({ state: 'detached' });
    x.same([await picked(minh).count(), await minh.locator('[data-chat] li.is-mine .bubble-photo img').count(), await outbox(minh)], [0, 5, 0], 'Ô chọn ảnh, ảnh trong khung chat, tin còn kẹt trên máy');
    await x.until(async () => await lan.locator('[data-chat] li:not(.is-mine) .bubble-photo img').count() === 5, 'Bên kia chưa thấy đủ 5 ảnh');
    await lan.locator('[data-chat] li').filter({ hasText: 'Ảnh xe của em đây' }).waitFor();
    // Hộp thư ghi là ảnh khi tin cuối không có chữ.
    x.s.db.files.push({ bucket: 'chat-images', path: `${WHO.lan}/tra-loi.jpg`, owner: WHO.lan });
    x.s.rpc('send_message', { p_conversation: c, p_body: '', p_client_id: 's9', p_image: `${WHO.lan}/tra-loi.jpg` }, WHO.lan);
    await x.go(minh, '#/tai-khoan/tin-nhan');
    await minh.locator('#main').getByText(x.t('chat.photo'), { exact: true }).first().waitFor();
  }],
  ['chưa được chấp nhận thì chỉ gửi được chữ: không có nút chọn ảnh', async (x) => {
    const c = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
    const page = await x.open(`#/tro-chuyen/${c}`, { user: WHO.minh });
    await page.locator('[data-chat-form] [name=body]').waitFor();
    x.same(await page.locator('[data-chat-form] [data-photos]').count(), 0, 'Tin mở đầu mà có nút gửi ảnh');
  }],
  ['mất mạng lúc gửi ảnh: ảnh nằm lại kèm nút Gửi lại, tải lại trang vẫn còn; có mạng lại thì tự gửi, đúng một lần', async (x) => {
    x.allow(/chat-images|send_message|ERR_|Failed to load resource/);
    const c = openTalk(x);
    const page = await x.open(`#/tro-chuyen/${c}`, { user: WHO.minh });
    const cut = x.s.fail(/POST \/storage\/v1\/object\/chat-images/, 'cut-before', 99);
    await choose(page, 2);
    await sendButton(page).click();
    await page.locator('[data-chat] li.is-failed [data-retry]').nth(1).waitFor();
    x.ok((await page.locator('[data-chat] li.is-failed').first().innerText()).includes(x.t('chat.notSent')), 'Không nói là chưa gửi được');
    x.same([photos(x).length, stored(x).length, await outbox(page), await waiting(page).locator('.bubble-photo img').count()], [0, 0, 2, 2], 'Tin trên máy chủ, tệp trong kho, tin giữ trên máy, ảnh đang chờ trên màn hình');
    await page.reload();
    await page.locator('[data-chat] li.is-failed [data-retry]').nth(1).waitFor();
    x.same([await waiting(page).locator('.bubble-photo img').count(), photos(x).length], [2, 0], 'Sau khi tải lại trang: ảnh chờ gửi, tin trên máy chủ');
    // Có mạng lại. Lần đầu máy chủ ghi xong tin thứ nhất nhưng câu trả lời bị mất: gửi lại không được thành hai tin.
    cut.left = 0;
    const lost = x.s.fail(/rpc\/send_message/, 'cut-after', 1);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    // Tin kẹt vì mất câu trả lời thì người dùng bấm Gửi lại.
    await x.until(async () => { const again = page.locator('[data-chat] li.is-failed [data-retry]').first(); if (await again.count()) await again.click({ timeout: 1000 }).catch(() => {}); return photos(x).length === 2 && !await waiting(page).count(); }, 'Ảnh chưa tới sau khi có mạng lại');
    await page.waitForTimeout(500);
    x.same(lost.hits, 1, 'Bài thử chưa làm mất câu trả lời nào');
    x.same([photos(x).length, stored(x).length, await outbox(page), await page.locator('[data-chat] li.is-mine .bubble-photo img').count()], [2, 2, 0, 2], 'Tin trên máy chủ, tệp trong kho, tin còn kẹt, ảnh trên màn hình');
  }],
  ['bấm Bỏ ở ảnh chưa gửi được: ảnh đã lỡ tải lên bị xóa khỏi kho, tải lại trang không còn, tin chữ gửi sau vẫn đi', async (x) => {
    x.allow(/send_message|ERR_|Failed to load resource/);
    const c = openTalk(x);
    const page = await x.open(`#/tro-chuyen/${c}`, { user: WHO.minh });
    const cut = x.s.fail(/rpc\/send_message/, 'cut-before', 99);
    await choose(page, 1);
    await sendButton(page).click();
    await page.locator('[data-chat] li.is-failed [data-forget]').waitFor();
    x.same([stored(x).length, photos(x).length], [1, 0], 'Ảnh đã lên kho nhưng tin chưa ghi');
    await page.locator('[data-chat] li.is-failed [data-forget]').getByText(x.t('chat.discard')).click();
    await waiting(page).first().waitFor({ state: 'detached' });
    await x.until(() => stored(x).length === 0, 'Ảnh của tin đã bỏ còn nằm trong kho');
    x.same(await outbox(page), 0, 'Tin đã bỏ còn giữ trên máy');
    cut.left = 0;
    await page.reload();
    await page.locator('[data-chat-form] [name=body]').waitFor();
    await page.waitForTimeout(400);
    x.same([await waiting(page).count(), photos(x).length], [0, 0], 'Tải lại trang: tin đã bỏ hiện lại hoặc tự gửi đi');
    await page.locator('[data-chat-form] [name=body]').fill('Em gửi ảnh sau nhé');
    await sendButton(page).click();
    await x.until(() => x.s.db.messages.some((m) => m.body === 'Em gửi ảnh sau nhé'), 'Tin chữ sau đó không đi');
  }],
  ['Hủy gửi lúc ảnh đang tải lên: không thành tin, không để tệp trong kho', async (x) => {
    x.allow(/chat-images|ERR_|Failed to load resource/);
    const c = openTalk(x);
    const page = await x.open(`#/tro-chuyen/${c}`, { user: WHO.minh });
    x.s.fail(/POST \/storage\/v1\/object\/chat-images/, 'slow', 1, 2500);
    await choose(page, 1);
    await sendButton(page).click();
    await page.locator('[data-chat] li.is-waiting [data-stop]').getByText(x.t('chat.stop')).click();
    await waiting(page).first().waitFor({ state: 'detached' });
    await x.until(() => stored(x).length === 0, 'Ảnh đã hủy còn nằm trong kho');
    await page.waitForTimeout(600);
    x.same([photos(x).length, x.s.calls(/rpc\/send_message/).length, await outbox(page)], [0, 0, 0], 'Tin ảnh trên máy chủ, số lần gọi gửi tin, tin giữ trên máy');
  }],
  ['gửi quá nhiều ảnh trong một giờ: nói rõ lý do, không tự gửi lại, Bỏ được', async (x) => {
    x.allow(/chat-images|Failed to load resource/);
    const c = openTalk(x);
    for (let i = 0; i < 60; i += 1) x.s.db.files.push({ bucket: 'chat-images', path: `${WHO.minh}/cu-${i}.jpg`, owner: WHO.minh });
    const page = await x.open(`#/tro-chuyen/${c}`, { user: WHO.minh });
    await choose(page, 1);
    await sendButton(page).click();
    await page.locator('[data-chat] li.is-failed').getByText(x.t('chat.photoQuota')).waitFor();
    const tries = x.s.calls(/POST \/storage\/v1\/object\/chat-images/).length;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.waitForTimeout(500);
    x.same([x.s.calls(/POST \/storage\/v1\/object\/chat-images/).length, photos(x).length], [tries, 0], 'Bị từ chối rồi mà có mạng lại vẫn tự gửi');
    await page.locator('[data-chat] li.is-failed [data-forget]').click();
    await waiting(page).first().waitFor({ state: 'detached' });
    x.same(await outbox(page), 0, 'Tin đã bỏ còn giữ trên máy');
  }],
];
