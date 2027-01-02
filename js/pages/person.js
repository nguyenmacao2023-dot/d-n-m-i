// Trang cá nhân (#/nguoi-dung/:id): hồ sơ cộng đồng chuẩn Macao (ảnh bìa, giới thiệu ngắn, trạng thái bạn bè, tab Bài viết / Tin đăng / Ảnh).
// Khi tắt cờ banBe thì giữ nguyên giao diện gọn cũ.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isDemo, hasFeature, areaName, PRESS_ID, SUPPORT_ID } from '../core/config.js';
import { collectProfilePhotos } from '../core/ho-so.js';
import { icon } from '../ui/icons.js';
import { getUser } from '../services/session.js';
import { formatDate, formatNumber } from '../core/format.js';
import { buildHash, pageNumber } from '../core/router.js';
import { getPerson, listFeed } from '../services/social.js';
import { getFriendStatus, listFriends } from '../services/friends.js';
import { searchListings, listStores } from '../services/marketplace.js';
import { listNear } from '../services/near.js';
import { callSetting } from '../services/calls.js';
import { photoButton } from '../ui/viewer.js';
import { topBar, notFound, emptyState, avatar, roleBadge, listingRow, storeRow, photo } from '../ui/components.js';
import { postCard, followAuthor, blockButton } from '../ui/social.js';

const introBlock = (p, liveNear) => {
  const langNames = (p.languages ?? []).map((code) => t(`profile.lang.${code}`)).filter(Boolean).join(' · ');
  const rows = [
    p.homeArea && ['map-pin', t('profile.livesIn', { area: areaName(p.homeArea) })],
    p.hometown && ['house', t('profile.fromWhere', { place: p.hometown })],
    p.jobField && ['briefcase-business', p.jobField],
    langNames && ['languages', t('profile.speaks', { langs: langNames })],
  ].filter(Boolean);
  if (!rows.length && !liveNear) return '';
  return html`<section class="card person-intro" aria-label="${t('profile.intro')}">
    <h2>${t('profile.intro')}</h2>
    ${rows.length > 0 && html`<ul>${rows.map(([ic, text]) => html`<li>${icon(ic)}<span>${text}</span></li>`)}</ul>`}
    ${liveNear && html`<a class="person-near-pill" href="#/quanh-day/${liveNear.id}">${icon('map-pin')}<span>${t('profile.nearNow', { body: liveNear.body })}</span>${icon('chevron-right')}</a>`}
  </section>`;
};

function actionBar(p, status, { id, canCall }) {
  if (p.isBlocked) {
    return html`<div class="chat-blocked person-blocked"><span>${t('chat.youBlocked', { name: p.displayName })}</span>${blockButton({ id, name: p.displayName, isBlocked: true }, { cls: 'btn btn-small btn-quiet' })}</div>`;
  }
  if (p.isMe) {
    return html`<div class="person-actions person-me-actions">
      <a class="btn btn-primary" href="#/tai-khoan/ho-so">${icon('pencil')}${t('profile.edit')}</a>
      <a class="btn btn-quiet" href="#/moi-ban-be">${icon('qr-code')}${t('friends.myQr')}</a>
    </div>`;
  }
  const canChat = (p.isPublic || status.state === 'friends') && id !== PRESS_ID;
  const canFollow = p.isPublic || p.isFollowed;
  if (!canChat && !canFollow && status.state === 'none') return '';
  const state = status.state;
  const friendBtn = id === PRESS_ID ? '' : state === 'friends'
    ? html`<button type="button" class="btn btn-soft friend-btn" data-action="friend-menu" data-id="${id}" data-name="${p.displayName}">${icon('check')}${t('friends.isFriend')}</button>`
    : state === 'incoming'
      ? html`<button type="button" class="btn btn-primary" data-action="friend-accept" data-id="${id}" data-name="${p.displayName}">${t('friends.accept')}</button><button type="button" class="btn btn-quiet" data-action="friend-decline" data-id="${id}" data-name="${p.displayName}">${t('friends.decline')}</button>`
      : state === 'outgoing'
        ? html`<button type="button" class="btn btn-quiet" data-action="friend-cancel" data-id="${id}" data-name="${p.displayName}">${icon('clock')}${t('friends.sent')}</button>`
        : p.isPublic && html`<button type="button" class="btn btn-primary" data-action="friend-send" data-id="${id}" data-name="${p.displayName}">${icon('user-plus')}${t('friends.add')}</button>`;
  return html`<div class="person-actions is-wrap">
    ${friendBtn}
    ${canChat && html`<button type="button" class="btn ${state === 'friends' ? 'btn-primary' : 'btn-quiet'}" data-action="chat" data-user="${id}">${icon('message-circle')}${t('chat.person')}</button>`}
    ${state === 'friends' && canCall && id !== PRESS_ID && html`<button type="button" class="icon-btn person-call-btn" data-action="call-user" data-user="${id}" aria-label="${t('call.start', { name: p.displayName })}">${icon('phone')}</button>`}
    ${canFollow && followAuthor({ kind: 'user', id, isMe: p.isMe, isFollowed: p.isFollowed, canFollow: true })}
  </div>`;
}

/** Hai hoặc ba tab (Tin đang đăng, Bài viết, Ảnh), tự ưu tiên tab có nội dung. */
export async function personPage({ id }, query = {}) {
  // Mã QR và link đã phát đi trỏ tới hồ sơ này: người lạ cần thấy chỗ hỏi và các mục, không phải một hồ sơ trống. Chủ tài khoản và quản trị viên vẫn xem hồ sơ thật.
  if (id === SUPPORT_ID && !query.tab && getUser()?.role !== 'admin') return (await import('./ho-tro.js')).supportPage();
  const path = `/nguoi-dung/${id}`;
  const pageOf = (tab) => (query.tab === tab ? pageNumber(query.page) : 1);
  const friendsOn = hasFeature('banBe');
  const me = getUser();

  // Gọi cùng lúc; hồ sơ không có hoặc đang ẩn thì bỏ các phần này.
  const parts = Promise.all([
    searchListings({ ownerId: id, page: pageOf('tin'), pageSize: 12 }),
    listFeed({ tab: 'community', authorId: id, page: pageOf('bai'), pageSize: 10 }),
    listStores({ ownerId: id }).then((all) => all.filter((s) => !s.isHidden), (error) => { console.error(error); return []; }),
  ]);
  parts.catch(() => {});

  const [p, friendStatus, myFriends, liveNear, callOn] = await Promise.all([
    getPerson(id),
    friendsOn && me && me.id !== id ? getFriendStatus(id) : { state: 'none', mutualCount: 0 },
    friendsOn && me && me.id === id ? listFriends().catch(() => null) : null,
    friendsOn && me && !isDemo && hasFeature('quanhDay') ? listNear().then((r) => r.items.find((n) => n.userId === id) ?? null, () => null) : null,
    friendsOn && me && !isDemo && me.id !== id ? callSetting().catch(() => null) : null,
  ]);

  if (!p) return { title: t('profile.title'), nav: 'explore', body: html`${topBar({ title: t('profile.title'), back: '#/kham-pha' })}${notFound(t('person.notFound'), t('person.notFoundText'))}` };
  const isFriend = friendStatus.state === 'friends';
  const hidden = !p.isPublic && !p.isMe && !(friendsOn && isFriend);
  const none = { items: [], total: 0 };
  const [listings, posts, stores] = hidden ? [none, none, []] : await parts;
  const photos = friendsOn && !hidden ? collectProfilePhotos(posts.items, listings.items) : [];
  const validTabs = friendsOn ? ['tin', 'bai', 'anh'] : ['tin', 'bai'];
  const tab = validTabs.includes(query.tab) ? query.tab : listings.total || !posts.total ? 'tin' : 'bai';
  const shown = tab === 'tin' ? listings : posts;

  const content = () => html`${stores.length > 0 && html`<section class="block person-stores"><h2 class="sub-title">${t('person.stores')}</h2><div class="row-list">${stores.map(storeRow)}</div></section>`}
    <nav class="feed-tabs person-tabs" aria-label="${t('feed.kinds')}">
      ${[['tin', 'person.listings', listings.total], ['bai', 'person.posts', posts.total], ...(friendsOn ? [['anh', 'person.photos', photos.length]] : [])].map(([key, label, n]) => html`<a data-replace href="${buildHash(path, { tab: key })}" ${key === tab ? html`aria-current="true"` : ''}><span>${t(label, { n: formatNumber(n) })}</span></a>`)}
    </nav>
    ${tab === 'anh'
      ? (photos.length
        ? html`<div class="person-photo-grid" data-photos>${photos.map((x) => photoButton(photo(x.src, x.title || p.displayName), x.title || p.displayName, 'person-photo-tile'))}</div>`
        : emptyState({ iconName: 'camera', title: t('person.noPhotos'), text: t('person.noPhotosText') }))
      : !shown.items.length ? emptyState(tab === 'tin' ? { iconName: 'tag', title: t('person.noListings'), text: t(stores.length ? 'person.noListingsStore' : 'person.noListingsText') } : { iconName: 'file-text', title: t('feed.empty'), text: t('person.noPosts') })
        : tab === 'tin' ? html`<div class="row-list">${listings.items.map(listingRow)}</div>` : html`<div class="person-posts">${posts.items.map((x) => postCard(x, { showFollow: false }))}</div>`}
    ${tab !== 'anh' && shown.hasMore && html`<a class="btn btn-quiet btn-block feed-more" data-replace href="${buildHash(path, { tab, page: pageOf(tab) + 1 })}">${t('list.more')}</a>`}`;

  const top = topBar({ title: t('profile.title'), back: '#/kham-pha', actions: !p.isMe && html`<button class="icon-btn" data-action="report" data-type="profile" data-id="${id}" aria-label="${t('report.profile')}">${icon('flag')}</button>` });

  if (!friendsOn) {
    return {
      title: p.displayName, nav: 'explore',
      body: html`${top}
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

  const friendCard = p.isMe && myFriends && html`<a class="card person-friends-card" href="#/ban-be">${icon('users')}<span><b>${t('friends.mine')}</b><small>${t('friends.mineSummary', { n: formatNumber(myFriends.friends.length), m: formatNumber(myFriends.incoming.length) })}</small></span>${myFriends.incoming.length > 0 && html`<b class="badge">${myFriends.incoming.length}</b>`}${icon('chevron-right')}</a>`;

  return {
    title: p.displayName, nav: 'explore',
    body: html`${top}
      <section class="person-head ${!hidden ? 'has-cover' : ''}">
        ${!hidden && p.cover && html`<div class="person-cover"><img src="${p.cover}" alt="" decoding="async"></div>`}
        <div class="person-avatar-wrap">${avatar(p.displayName, 'is-large', p.avatar)}</div>
        <h2>${p.displayName}</h2>
        ${roleBadge(p.role ?? 'user')}
        ${p.isMe && !p.isPublic && html`<p class="muted">${icon('lock')} ${t('person.onlyYou')}</p>`}
        ${!hidden && html`
          ${p.bio && html`<p class="person-bio">${p.bio}</p>`}
          <p class="muted person-joined">${t('account.joined', { date: formatDate(p.createdAt) })}</p>
          ${!p.isMe && friendStatus.mutualCount > 0 && html`<p class="friend-mutual">${icon('users')} ${t('friends.mutual', { n: formatNumber(friendStatus.mutualCount) })}</p>`}
          <p class="person-counts"><span><b>${formatNumber(p.followerCount)}</b> ${t('person.followers')}</span><span><b>${formatNumber(p.followingCount)}</b> ${t('person.following')}</span></p>`}
        ${actionBar(p, friendStatus, { id, canCall: callOn !== null })}
        ${p.canBlock && !p.isBlocked && blockButton({ id, name: p.displayName }, { cls: 'text-btn person-block', label: t('chat.block') })}
        ${p.isMe && html`<a class="text-btn person-privacy-link" href="#/tai-khoan/cai-dat">${icon('settings')}${t('person.privacy')}</a>`}
        ${p.avatar && !p.isMe && !isDemo && getUser()?.role === 'admin' && html`<button class="btn btn-small btn-quiet" data-action="ask-drop-avatar" data-id="${id}" data-name="${p.displayName}">${icon('trash-2')}${t('admin.dropAvatar')}</button>`}
      </section>
      ${friendCard}
      ${!hidden && introBlock(p, liveNear)}
      ${hidden ? emptyState(p.needsSignIn ? { iconName: 'lock', title: t('person.signIn'), text: t('person.signInText') } : { iconName: 'lock', title: t('person.private'), text: t('person.privateText') }) : content()}`,
  };
}
