// Chặn: không nhắn tin, không theo dõi, không bình luận bài của nhau (supabase/proposals/block_scope.sql).
import { POST, WHO } from '../may-chu-gia.mjs';
import { main } from '../thao-tac.mjs';
import { sideways } from '../do-trang.mjs';

const block = (x, a, b) => x.s.db.user_blocks.push({ blocker_id: a, blocked_id: b, created_at: new Date().toISOString() });
const say = async (page, text) => { const form = page.locator('[data-comment-form]'); await form.locator('[name=content]').fill(text); await form.locator('button:not([type=button])').click(); return form; };

export default [
  ['chặn từ màn hình chat: lời hỏi nói rõ hậu quả, đang theo dõi nhau thì thôi, số đếm đúng', async (x) => {
    const chat = x.s.rpc('start_direct_conversation', { p_user: WHO.lan }, WHO.minh);
    x.s.rpc('send_message', { p_conversation: chat, p_body: 'Chào chị', p_client_id: 'c1' }, WHO.minh);
    x.s.insert('user_follows', { follower_id: WHO.minh, following_id: WHO.lan }, WHO.minh);
    x.s.insert('user_follows', { follower_id: WHO.lan, following_id: WHO.minh }, WHO.lan);
    x.s.insert('user_follows', { follower_id: WHO.quan, following_id: WHO.lan }, WHO.quan);
    const page = await x.open(`#/tro-chuyen/${chat}`, { user: WHO.lan });
    await page.locator('#main [data-action=ask-block]').first().click();
    x.same(await page.locator('#sheet .sheet-text').innerText(), x.t('chat.blockText'), 'Lời hỏi trước khi chặn');
    await page.locator('#sheet [data-action=block]').click();
    await x.toast(page, x.t('chat.blocked'));
    const lan = x.s.db.profiles.find((p) => p.id === WHO.lan);
    x.same([x.s.db.user_follows.map((f) => f.follower_id), lan.follower_count, lan.following_count], [[WHO.quan], 1, 0], 'Theo dõi còn lại');
  }],
  ['người bị chặn: bình luận và theo dõi đều bị từ chối bằng lời lịch sự, chữ đang gõ còn nguyên, bài vẫn đọc được', async (x) => {
    x.allow(/400|CB001|ApiError/);
    block(x, WHO.minh, WHO.lan);
    const page = await x.open(`#/bai/${POST.hoi}`, { user: WHO.lan });
    const form = await say(page, 'Cho mình hỏi với');
    await x.toast(page, x.t('error.blockedPerson'));
    x.same([await form.locator('[name=content]').inputValue(), x.s.db.post_comments.length, x.s.db.notifications.length], ['Cho mình hỏi với', 0, 0], 'Chữ đang gõ, bình luận, thông báo');
    await x.go(page, `#/nguoi-dung/${WHO.minh}`);
    const follow = main(page, `[data-action=follow-user][data-id="${WHO.minh}"]`);
    await follow.click();
    await x.toast(page, x.t('error.blockedPerson'));
    x.same([await follow.innerText(), x.s.db.user_follows.length], [x.t('follow.follow'), 0], 'Nút theo dõi');
  }],
  ['người đã chặn cũng không bình luận được bài người kia; người thứ ba thì bình thường; bỏ chặn thì lại được', async (x) => {
    x.allow(/400|CB001|ApiError/);
    block(x, WHO.lan, WHO.minh);
    const lan = await x.open(`#/bai/${POST.hoi}`, { user: WHO.lan });
    await say(lan, 'Mình trả lời nhé');
    await x.toast(lan, x.t('error.blockedPerson'));
    const quan = await x.open(`#/bai/${POST.hoi}`, { user: WHO.quan });
    await say(quan, 'Lên quầy số ba là được');
    await quan.locator('#main').getByText('Lên quầy số ba là được').waitFor();
    x.same(x.s.db.post_comments.map((c) => c.author_id), [WHO.quan], 'Bình luận đã nhận');
    x.s.db.user_blocks.length = 0;
    await lan.locator('[data-comment-form] button:not([type=button])').click();
    await lan.locator('#main').getByText('Mình trả lời nhé').waitFor();
    x.same(x.s.db.post_comments.length, 2, 'Bình luận sau khi bỏ chặn');
  }],
  ['chặn ngay ở bình luận: hỏi lại trước, xong thì đổi thành Bỏ chặn; nút theo dõi không còn ghi Đang theo dõi; bỏ chặn được', async (x) => {
    x.s.insert('post_comments', { post_id: POST.hoi, author_id: WHO.quan, parent_id: null, content: 'Câu gây khó chịu', client_id: 'k1' }, WHO.quan);
    x.s.insert('post_comments', { post_id: POST.hoi, author_id: WHO.lan, parent_id: null, content: 'Câu của mình', client_id: 'k2' }, WHO.lan);
    x.s.insert('user_follows', { follower_id: WHO.lan, following_id: WHO.quan }, WHO.lan);
    const page = await x.open(`#/nguoi-dung/${WHO.quan}`, { user: WHO.lan });
    x.same(await main(page, `[data-action=follow-user]`).getAttribute('aria-pressed'), 'true', 'Trước khi chặn');
    await x.go(page, `#/bai/${POST.hoi}`);
    x.same(await page.locator('#main .comment [data-action=ask-block]').evaluateAll((l) => l.map((e) => e.dataset.id)), [WHO.quan], 'Nút Chặn chỉ ở bình luận của người khác');
    await main(page, '.comment [data-action=ask-block]').click();
    await page.locator('#sheet [data-action=close-sheet]').last().click();
    x.same(x.s.db.user_blocks.length, 0, 'Bấm giữ lại mà vẫn chặn');
    await main(page, '.comment [data-action=ask-block]').click();
    await page.locator('#sheet [data-action=block]').click();
    await main(page, `.comment [data-action=unblock][data-id="${WHO.quan}"]`).waitFor();
    x.same([x.s.db.user_blocks.map((b) => [b.blocker_id, b.blocked_id]), x.s.db.user_follows.length], [[[WHO.lan, WHO.quan]], 0], 'Máy chủ sau khi chặn');
    await x.go(page, `#/nguoi-dung/${WHO.quan}`);
    x.same([await page.locator('#main .person-blocked').count(), await page.locator('#main .person-head [data-action=follow-user], #main .person-head [data-action=chat]').count()], [1, 0], 'Trang cá nhân sau khi chặn');
    await main(page, '.person-blocked [data-action=unblock]').click();
    await x.toast(page, x.t('chat.unblocked'));
    x.same([await main(page, '.person-head [data-action=follow-user]').getAttribute('aria-pressed'), x.s.db.user_blocks.length], ['false', 0], 'Bỏ chặn xong: chưa theo dõi lại');
  }],
  ['chặn ở trang cá nhân, kể cả hồ sơ riêng tư; đã chặn ở máy khác thì máy này vẫn bỏ chặn được', async (x) => {
    x.s.db.profiles.find((p) => p.id === WHO.minh).is_public = false;
    const page = await x.open(`#/nguoi-dung/${WHO.minh}`, { user: WHO.lan });
    await main(page, '.person-block').click();
    await page.locator('#sheet [data-action=block]').click();
    await main(page, '.person-blocked').waitFor();
    x.same(x.s.db.user_blocks.length, 1, 'Đã chặn');
    const chat = await x.open('#/tai-khoan', { user: WHO.lan });
    await x.go(chat, `#/nguoi-dung/${WHO.quan}`);
    block(x, WHO.lan, WHO.quan); // vừa chặn ở máy khác, máy này còn nhớ là chưa
    await main(chat, '.person-block').click();
    await chat.locator('#sheet [data-action=block]').click();
    await main(chat, '.person-blocked [data-action=unblock]').click();
    await main(chat, '.person-block').waitFor();
    x.same(x.s.db.user_blocks.map((b) => b.blocked_id), [WHO.minh], 'Còn lại');
  }],
  ['khách và chính mình không thấy nút chặn; hàng nút dưới bình luận không tràn ở 320, ba thứ tiếng', async (x) => {
    const root = x.s.insert('post_comments', { post_id: POST.hoi, author_id: WHO.quan, parent_id: null, content: 'Câu gốc', client_id: 'g1' }, WHO.quan);
    x.s.insert('post_comments', { post_id: POST.hoi, author_id: WHO.quan, parent_id: root.id, content: 'Câu trả lời', client_id: 'g2' }, WHO.quan);
    const guest = await x.open(`#/bai/${POST.hoi}`);
    await guest.locator('#main .comment').first().waitFor();
    x.same(await guest.locator('#main [data-action=ask-block]').count(), 0, 'Khách');
    const own = await x.open(`#/nguoi-dung/${WHO.lan}`, { user: WHO.lan });
    x.same(await own.locator('#main [data-action=ask-block]').count(), 0, 'Trang của mình');
    for (const lang of ['vi', 'en', 'zh-CN']) {
      const page = await x.open(`#/bai/${POST.hoi}`, { user: WHO.lan, lang, width: 320 });
      x.same(await page.locator('#main .comment [data-action=ask-block]').count(), 2, `${lang}: số nút`);
      for (const hash of [`#/bai/${POST.hoi}`, `#/nguoi-dung/${WHO.quan}`]) { await x.go(page, hash); x.same(await page.evaluate(sideways), [], `${lang} ${hash}`); }
    }
  }],
];
