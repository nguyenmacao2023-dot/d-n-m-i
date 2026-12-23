import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isDemo } from '../core/config.js';
import { icon } from '../ui/icons.js';
import { getUser } from '../services/session.js';
import { formatDate, formatNumber } from '../core/format.js';
import { getPerson, listFeed } from '../services/social.js';
import { topBar, notFound, emptyState, avatar, roleBadge } from '../ui/components.js';
import { postCard, followAuthor } from '../ui/social.js';

export async function personPage({ id }) {
  // Gọi cùng lúc; hồ sơ không có hoặc đang ẩn thì bỏ phần bài viết.
  const feed = listFeed({ tab: 'latest', authorId: id, pageSize: Infinity });
  feed.catch(() => {});
  const p = await getPerson(id);
  if (!p) return { title: t('profile.title'), nav: 'explore', body: html`${topBar({ title: t('profile.title'), back: '#/kham-pha' })}${notFound(t('person.notFound'), t('person.notFoundText'))}` };
  const hidden = !p.isPublic && !p.isMe;
  const { items } = hidden ? { items: [] } : await feed;
  return {
    title: p.displayName, nav: 'explore',
    body: html`${topBar({ title: t('profile.title'), back: '#/kham-pha', actions: !p.isMe && html`<button class="icon-btn" data-action="report" data-type="profile" data-id="${id}" aria-label="${t('report.profile')}">${icon('flag')}</button>` })}
      <section class="person-head">${avatar(p.displayName, 'is-large', p.avatar)}<h2>${p.displayName}</h2>${roleBadge(p.role ?? 'user')}
        ${p.isMe && !p.isPublic && html`<p class="muted">${icon('lock')} ${t('person.onlyYou')}</p>`}
        ${!hidden && html`${p.bio && html`<p>${p.bio}</p>`}<p class="muted">${t('account.joined', { date: formatDate(p.createdAt) })}</p>
          <p class="person-counts"><span><b>${formatNumber(p.followerCount)}</b> ${t('person.followers')}</span><span><b>${formatNumber(p.followingCount)}</b> ${t('person.following')}</span></p>`}
        ${!p.isMe && (p.isPublic || p.isFollowed) && html`<div class="person-actions">${followAuthor({ kind: 'user', id, isMe: p.isMe, isFollowed: p.isFollowed, canFollow: true })}
          ${p.isPublic && html`<button class="btn btn-quiet" data-action="chat" data-user="${id}">${icon('message-circle')}${t('chat.person')}</button>`}</div>`}
        ${p.isMe && html`<a class="btn btn-small btn-quiet" href="#/tai-khoan/cai-dat">${t('person.privacy')}</a>`}
        ${p.avatar && !p.isMe && !isDemo && getUser()?.role === 'admin' && html`<button class="btn btn-small btn-quiet" data-action="ask-drop-avatar" data-id="${id}" data-name="${p.displayName}">${icon('trash-2')}${t('admin.dropAvatar')}</button>`}</section>
      ${hidden ? emptyState({ iconName: 'lock', title: t('person.private'), text: t('person.privateText') })
        : items.length ? html`<div class="person-posts">${items.map((x) => postCard(x, { showFollow: false }))}</div>` : emptyState({ iconName: 'file-text', title: t('feed.empty'), text: t('person.noPosts') })}`,
  };
}
