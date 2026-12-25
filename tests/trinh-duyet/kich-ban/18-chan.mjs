// Chặn: không nhắn tin, không theo dõi, không bình luận bài của nhau (supabase/proposals/block_scope.sql).
import { POST, WHO } from '../may-chu-gia.mjs';
import { main } from '../thao-tac.mjs';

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
];
