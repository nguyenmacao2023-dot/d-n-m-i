import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isDemo, PRESS_ID, SUPPORT_ID } from '../core/config.js';
import { icon } from '../ui/icons.js';
import { getUser } from '../services/session.js';
import { formatDate, formatNumber } from '../core/format.js';
import { buildHash, pageNumber } from '../core/router.js';
import { getPerson, listFeed } from '../services/social.js';
import { searchListings, listStores } from '../services/marketplace.js';
import { topBar, notFound, emptyState, avatar, roleBadge, listingRow, storeRow } from '../ui/components.js';
import { postCard, followAuthor, blockButton } from '../ui/social.js';

/** Hai tab Tin đang đăng và Bài viết, mỗi tab tải từng phần. Không chọn tab thì mở tab có nội dung, ưu tiên tin đăng. */
export async function personPage({ id }, query = {}) {
  // Mã QR và link đã phát đi trỏ tới hồ sơ này: người lạ cần thấy chỗ hỏi và các mục, không phải một hồ sơ trống. Chủ tài khoản và quản trị viên vẫn xem hồ sơ thật.
  if (id === SUPPORT_ID && !query.tab && getUser()?.role !== 'admin') return (await import('./ho-tro.js')).supportPage();
  const path = `/nguoi-dung/${id}`;
  const pageOf = (tab) => (query.tab === tab ? pageNumber(query.page) : 1);
  // Gọi cùng lúc; hồ sơ không có hoặc đang ẩn thì bỏ các phần này.
  const parts = Promise.all([searchListings({ ownerId: id, page: pageOf('tin'), pageSize: 12 }), listFeed({ tab: 'community', authorId: id, page: pageOf('bai'), pageSize: 10 }),
    listStores({ ownerId: id }).then((all) => all.filter((s) => !s.isHidden), (error) => { console.error(error); return []; })]);
  parts.catch(() => {});
  const p = await getPerson(id);
  if (!p) return { title: t('profile.title'), nav: 'explore', body: html`${topBar({ title: t('profile.title'), back: '#/kham-pha' })}${notFound(t('person.notFound'), t('person.notFoundText'))}` };
  const hidden = !p.isPublic && !p.isMe;
  const none = { items: [], total: 0 };
  const [listings, posts, stores] = hidden ? [none, none, []] : await parts;
  const tab = ['tin', 'bai'].includes(query.tab) ? query.tab : listings.total || !posts.total ? 'tin' : 'bai';
  const shown = tab === 'tin' ? listings : posts;
  const content = () => html`${stores.length > 0 && html`<section class="block person-stores"><h2 class="sub-title">${t('person.stores')}</h2><div class="row-list">${stores.map(storeRow)}</div></section>`}
    <nav class="feed-tabs person-tabs" aria-label="${t('feed.kinds')}">${[['tin', 'person.listings', listings.total], ['bai', 'person.posts', posts.total]].map(([key, label, n]) => html`<a data-replace href="${buildHash(path, { tab: key })}" ${key === tab ? html`aria-current="true"` : ''}><span>${t(label, { n: formatNumber(n) })}</span></a>`)}</nav>
    ${!shown.items.length ? emptyState(tab === 'tin' ? { iconName: 'tag', title: t('person.noListings'), text: t(stores.length ? 'person.noListingsStore' : 'person.noListingsText') } : { iconName: 'file-text', title: t('feed.empty'), text: t('person.noPosts') })
      : tab === 'tin' ? html`<div class="row-list">${listings.items.map(listingRow)}</div>` : html`<div class="person-posts">${posts.items.map((x) => postCard(x, { showFollow: false }))}</div>`}
    ${shown.hasMore && html`<a class="btn btn-quiet btn-block feed-more" data-replace href="${buildHash(path, { tab, page: pageOf(tab) + 1 })}">${t('list.more')}</a>`}`;
  return {
    title: p.displayName, nav: 'explore',
    body: html`${topBar({ title: t('profile.title'), back: '#/kham-pha', actions: !p.isMe && html`<button class="icon-btn" data-action="report" data-type="profile" data-id="${id}" aria-label="${t('report.profile')}">${icon('flag')}</button>` })}
      <section class="person-head">${avatar(p.displayName, 'is-large', p.avatar)}<h2>${p.displayName}</h2>${roleBadge(p.role ?? 'user')}
        ${p.isMe && !p.isPublic && html`<p class="muted">${icon('lock')} ${t('person.onlyYou')}</p>`}
        ${!hidden && html`${p.bio && html`<p>${p.bio}</p>`}<p class="muted">${t('account.joined', { date: formatDate(p.createdAt) })}</p>
          <p class="person-counts"><span><b>${formatNumber(p.followerCount)}</b> ${t('person.followers')}</span><span><b>${formatNumber(p.followingCount)}</b> ${t('person.following')}</span></p>`}
        ${p.isBlocked ? html`<div class="chat-blocked person-blocked"><span>${t('chat.youBlocked', { name: p.displayName })}</span>${blockButton({ id, name: p.displayName, isBlocked: true }, { cls: 'btn btn-small btn-quiet' })}</div>` : !p.isMe && (p.isPublic || p.isFollowed) && html`<div class="person-actions">${followAuthor({ kind: 'user', id, isMe: p.isMe, isFollowed: p.isFollowed, canFollow: true })}
          ${p.isPublic && id !== PRESS_ID && html`<button class="btn btn-quiet" data-action="chat" data-user="${id}">${icon('message-circle')}${t('chat.person')}</button>`}</div>`}
        ${p.canBlock && !p.isBlocked && blockButton({ id, name: p.displayName }, { cls: 'text-btn person-block', label: t('chat.block') })}
        ${p.isMe && html`<a class="btn btn-small btn-quiet" href="#/tai-khoan/cai-dat">${t('person.privacy')}</a>`}
        ${p.avatar && !p.isMe && !isDemo && getUser()?.role === 'admin' && html`<button class="btn btn-small btn-quiet" data-action="ask-drop-avatar" data-id="${id}" data-name="${p.displayName}">${icon('trash-2')}${t('admin.dropAvatar')}</button>`}</section>
      ${hidden ? emptyState(p.needsSignIn ? { iconName: 'lock', title: t('person.signIn'), text: t('person.signInText') } : { iconName: 'lock', title: t('person.private'), text: t('person.privateText') }) : content()}`,
  };
}
