import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { formatDate, formatNumber } from '../core/format.js';
import { getPerson, listFeed } from '../services/social.js';
import { topBar, notFound, emptyState, avatar } from '../ui/components.js';
import { postCard, followAuthor } from '../ui/social.js';

export async function personPage({ id }) {
  const p = await getPerson(id);
  if (!p) return { title: 'Hồ sơ', nav: 'explore', body: html`${topBar({ title: 'Hồ sơ', back: '#/kham-pha' })}${notFound('Không tìm thấy người dùng', 'Tài khoản có thể đã bị xóa.')}` };
  const hidden = !p.isPublic && !p.isMe;
  const { items } = hidden ? { items: [] } : await listFeed({ tab: 'latest', authorId: id, pageSize: Infinity });
  return {
    title: p.displayName, nav: 'explore',
    body: html`${topBar({ title: 'Hồ sơ', back: '#/kham-pha', actions: !p.isMe && html`<button class="icon-btn" data-action="report" data-type="profile" data-id="${id}" aria-label="Báo cáo hồ sơ">${icon('flag')}</button>` })}
      <section class="person-head">${avatar(p.displayName, 'is-large')}<h2>${p.displayName}</h2>
        ${p.isMe && !p.isPublic && html`<p class="muted">${icon('lock')} Hồ sơ đang riêng tư, chỉ bạn thấy trang này.</p>`}
        ${!hidden && html`<p>${p.bio}</p><p class="muted">Tham gia ${formatDate(p.createdAt)}</p>
          <p class="person-counts"><span><b>${formatNumber(p.followerCount)}</b> người theo dõi</span><span><b>${formatNumber(p.followingCount)}</b> đang theo dõi</span></p>`}
        ${followAuthor({ kind: 'user', id, isMe: p.isMe, isFollowed: p.isFollowed, canFollow: p.isPublic || p.isFollowed })}
        ${p.isMe && html`<a class="btn btn-small btn-quiet" href="#/tai-khoan/cai-dat">Cài đặt quyền riêng tư</a>`}</section>
      ${hidden ? emptyState({ iconName: 'lock', title: 'Hồ sơ riêng tư', text: 'Người này không công khai bài viết và thông tin cá nhân.' })
        : items.length ? html`<div class="person-posts">${items.map((x) => postCard(x, { showFollow: false }))}</div>` : emptyState({ iconName: 'file-text', title: 'Chưa có bài viết', text: 'Bài viết công khai sẽ hiện ở đây.' })}`,
  };
}
