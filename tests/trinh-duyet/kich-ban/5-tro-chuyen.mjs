import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TIN, WHO } from '../may-chu-gia.mjs';

const main = (page, sel) => page.locator(`#main ${sel}`).first();
const box = (page) => page.locator('[data-chat-form] [name=body]');
async function say(page, text) { await box(page).fill(text); await page.locator('[data-chat-form] [data-write] button.send').click(); }
const bubble = (page, text) => page.locator('[data-chat] li').filter({ hasText: text });
/** Hai người đã chấp nhận nhau, có sẵn một tin mỗi bên. */
function openTalk(x) {
  const c = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
  x.s.rpc('send_message', { p_conversation: c, p_body: 'Xe còn không chị?', p_client_id: 's1' }, WHO.minh);
  x.s.rpc('respond_chat_request', { p_conversation: c, p_accept: true }, WHO.lan);
  x.s.rpc('mark_conversation_read', { p_conversation: c }, WHO.lan);
  return c;
}

export default [
  ['người mua nhắn, người bán chấp nhận, hai bên nhận tin ngay', async (x) => {
    const minh = await x.open(`#/tin/${TIN.xe}`, { user: WHO.minh });
    const lan = await x.open('#/', { user: WHO.lan });
    await main(minh, `[data-action=chat][data-listing="${TIN.xe}"]`).click();
    await box(minh).waitFor();
    await say(minh, 'Xe còn không chị?');
    await bubble(minh, 'Xe còn không chị?').waitFor();
    await say(minh, 'Em ở Taipa.');
    await minh.getByText(x.t('chat.firstDone', { n: 2, name: 'Nguyễn Thị Lan' })).waitFor(); // hết hai tin mở đầu
    await lan.locator('a.chat-btn[href="#/tai-khoan/tin-nhan"]').getByText('2').waitFor();
    await x.go(lan, '#/tai-khoan/tin-nhan?muc=yeu-cau');
    await main(lan, '[data-action=chat-accept]').click();
    if (!await lan.evaluate(() => location.hash.startsWith('#/tro-chuyen/'))) await x.go(lan, `#/tro-chuyen/${x.s.db.conversations[0].id}`);
    await box(lan).waitFor();
    await box(minh).waitFor(); // bên kia mở khóa không cần tải lại
    await say(lan, 'Còn em nhé, qua xem được.');
    await bubble(minh, 'Còn em nhé, qua xem được.').waitFor();
    await say(minh, 'Tối em qua.');
    await bubble(lan, 'Tối em qua.').waitFor();
    x.same(x.s.db.messages.length, 4, 'Số tin trên máy chủ');
  }],
  ['số chưa đọc: tăng khi có tin, mở ra thì hết', async (x) => {
    const c = openTalk(x);
    const minh = await x.open('#/', { user: WHO.minh });
    x.s.rpc('send_message', { p_conversation: c, p_body: 'Còn nhé', p_client_id: 'l1' }, WHO.lan);
    const dot = minh.locator('a.chat-btn[href="#/tai-khoan/tin-nhan"]').getByText('1');
    await dot.waitFor();
    await x.toast(minh, x.t('chat.newMessage'));
    await x.go(minh, '#/tai-khoan/tin-nhan');
    await main(minh, `a[href="#/tro-chuyen/${c}"]`).click();
    await bubble(minh, 'Còn nhé').waitFor();
    await x.until(() => x.s.db.messages.every((m) => m.sender_id !== WHO.lan || m.read_at), 'Máy chủ chưa ghi đã đọc');
    await dot.waitFor({ state: 'detached' });
  }],
  ...[['chưa tới máy chủ', 'cut-before'], ['máy chủ đã nhận nhưng mất câu trả lời', 'cut-after']].map(([when, kind]) => [`gửi lỗi (${when}): báo lỗi, bấm Gửi lại, chỉ một tin`, async (x) => {
    x.allow(/send_message|ERR_/);
    const c = openTalk(x);
    const page = await x.open(`#/tro-chuyen/${c}`, { user: WHO.minh });
    const cut = x.s.fail(/rpc\/send_message/, kind, 99);
    await say(page, 'Tối nay em qua');
    if (kind === 'cut-before') {
      await page.locator('[data-chat] [data-retry]').waitFor();
      await bubble(page, x.t('chat.notSent')).waitFor();
      cut.left = 0;
      await page.locator('[data-chat] [data-retry]').click();
    } else await x.until(() => cut.hits > 0, 'Chưa cắt mạng'); // kênh báo tức thì có thể tự gỡ lỗi trước khi kịp bấm
    cut.left = 0;
    await page.locator('[data-chat] [data-retry]').waitFor({ state: 'detached' }).catch(async () => { await page.locator('[data-chat] [data-retry]').click(); });
    await x.until(() => x.s.db.messages.filter((m) => m.body === 'Tối nay em qua').length === 1, 'Tin chưa tới');
    await page.waitForTimeout(500);
    x.same([x.s.db.messages.filter((m) => m.body === 'Tối nay em qua').length, await bubble(page, 'Tối nay em qua').count()], [1, 1], 'Số tin trên máy chủ và trên màn hình');
  }]),
  ['tin kẹt của người trước không được gửi dưới tên người sau', async (x) => {
    x.allow(/send_message|ERR_/);
    const c = openTalk(x);
    const page = await x.open(`#/tro-chuyen/${c}`, { user: WHO.minh });
    const cut = x.s.fail(/rpc\/send_message/, 'cut-before', 99);
    await say(page, 'Tin kẹt của Minh');
    await page.locator('[data-chat] [data-retry]').waitFor();
    await x.go(page, '#/tai-khoan');
    await main(page, '[data-action=logout]').click();
    await main(page, '[data-action=login]:not([data-start])').click();
    cut.left = 0;
    const form = page.locator('#sheet form[data-auth=in]');
    await form.locator('[name=username]').fill('lan_banhang');
    await form.locator('[name=password]').fill('mat-khau-lan_banhang');
    await form.locator('[name=password]').press('Enter');
    await page.getByRole('heading', { name: 'Nguyễn Thị Lan' }).waitFor();
    await x.go(page, `#/tro-chuyen/${c}`);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.waitForTimeout(500);
    x.same([x.s.db.messages.filter((m) => m.body === 'Tin kẹt của Minh').length, await bubble(page, 'Tin kẹt của Minh').count()], [0, 0], 'Tin kẹt trên máy chủ và màn hình của người sau');
  }],
  ['từ chối và chặn: người kia không gửi được nữa', async (x) => {
    x.allow(/send_message/);
    const c = x.s.rpc('start_conversation', { p_listing: TIN.xe }, WHO.minh);
    x.s.rpc('send_message', { p_conversation: c, p_body: 'Alo', p_client_id: 's1' }, WHO.minh);
    const minh = await x.open(`#/tro-chuyen/${c}`, { user: WHO.minh });
    const lan = await x.open(`#/tro-chuyen/${c}`, { user: WHO.lan });
    await main(lan, '[data-action=chat-decline]').click();
    await x.until(() => x.s.db.pairs[0].status === 'declined', 'Chưa ghi từ chối');
    await say(minh, 'Alo lần nữa');
    await minh.getByText(x.t('chat.error.blocked')).first().waitFor();
    x.same(x.s.db.messages.length, 1, 'Số tin trên máy chủ');
    await x.go(lan, `#/tro-chuyen/${c}`);
    await main(lan, '[data-action=chat-accept]').waitFor();
  }],
  ['chat với tin của chính mình bị từ chối rõ ràng; người ngoài không mở được cuộc của người khác', async (x) => {
    const c = openTalk(x);
    const lan = await x.open(`#/tin/${TIN.xe}`, { user: WHO.lan });
    x.same(await lan.locator('#main [data-action=chat]').count(), 0, 'Chủ tin không có nút chat với chính mình');
    x.allow(/messages|my_conversations/);
    const quan = await x.open(`#/tro-chuyen/${c}`, { user: WHO.quan });
    await quan.getByText(x.t('chat.notFound')).first().waitFor();
    x.ok(!(await quan.locator('#main').innerText()).includes('Xe còn không'), 'Người ngoài đọc được tin nhắn');
  }],
  ['nút trong ô soạn tin có tên đúng việc', async (x) => {
    const page = await x.open(`#/tro-chuyen/${openTalk(x)}`, { user: WHO.minh });
    const name = await page.locator('[data-chat-form] [data-write] button.send').getAttribute('aria-label');
    x.ok(name !== x.t('comment.send'), `Nút gửi tin nhắn đọc là "${name}"`);
  }],
  ['video gửi đi không còn tọa độ nơi quay', async (x) => {
    const page = await x.open(`#/tro-chuyen/${openTalk(x)}`, { user: WHO.minh });
    await page.evaluate(() => { const send = XMLHttpRequest.prototype.send; window.sent = []; XMLHttpRequest.prototype.send = function go(body) { if (body instanceof Blob) body.arrayBuffer().then((b) => window.sent.push([...new Uint8Array(b)])); return send.call(this, body); }; });
    const file = new URL('../../mau/video-co-vi-tri.mp4', import.meta.url);
    await page.locator('[data-chat-form] [data-video]').setInputFiles(fileURLToPath(file));
    await page.locator('[data-picked] video').waitFor();
    await page.locator('[data-chat-form] [data-write] button.send').click();
    await x.until(() => page.evaluate(() => window.sent.length), 'Video chưa được tải lên');
    const sent = Buffer.from((await page.evaluate(() => window.sent))[0]);
    x.same(sent.length, readFileSync(file).length, 'Độ dài tệp');
    x.ok(!/22\.20561|113\.54789/.test(sent.toString('latin1')), 'Tệp tải lên còn tọa độ');
  }],
];
