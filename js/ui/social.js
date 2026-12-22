import { html } from '../core/html.js';
import { icon } from './icons.js';
import { timeAgo } from '../core/format.js';
import { getCategory } from '../data/categories.js';
import { TOPICS, VISIBILITY } from '../services/social.js';
import { photo, avatar, priceText, statusLine, availabilityTag } from './components.js';

const LONG_TEXT = 260;

const authorName = (a) => html`${a.name}${a.isVerified && html`<span class="verified" title="Cửa hàng đã xác minh">${icon('badge-check')}<span class="sr-only">Đã xác minh</span></span>`}`;
export const authorLink = (a) => (a.href ? html`<a href="${a.href}">${authorName(a)}</a>` : authorName(a));

export const followAuthor = (a) => a.canFollow && !a.isMe && html`
  <button class="follow-btn" data-action="${a.kind === 'store' ? 'follow' : 'follow-user'}" data-id="${a.id}" aria-pressed="${String(a.isFollowed)}">${a.isFollowed ? 'Đang theo dõi' : 'Theo dõi'}</button>`;

function media(post, full) {
  if (!post.media.length) return '';
  const images = post.media.map((src, i) => photo(src, `Ảnh ${i + 1} trong bài của ${post.author.name}`));
  return html`<a class="post-media n${post.media.length}" ${full ? '' : html`href="#/bai/${post.id}"`}>${images}</a>`;
}

function listingEmbed(l) {
  const c = getCategory(l.category);
  return html`<a class="post-listing" href="#/tin/${l.id}">
    <span class="post-listing-photo">${photo(l.images[0], '', { emoji: c.icon })}${!l.available && availabilityTag(l)}</span>
    <span class="post-listing-body"><b>${l.title}</b>${priceText(l)}${statusLine(l)}</span></a>`;
}

/** Thẻ bài dùng chung cho dòng tin, trang bài viết và hồ sơ. full: hiện trọn nội dung; showFollow: tắt ở trang hồ sơ. */
export function postCard(p, { full = false, showFollow = true } = {}) {
  const isListing = p.type === 'listing';
  const long = !full && (p.content.length > LONG_TEXT || p.content.split('\n').length > 6);
  return html`<article class="post card" data-post="${p.id}" data-type="${p.type}">
    <header class="post-head">
      ${avatar(p.author.name, p.author.kind === 'store' ? 'is-store' : '')}
      <div class="post-author"><h2>${authorLink(p.author)}</h2>
        <p><time datetime="${p.createdAt}">${timeAgo(p.createdAt)}</time>${p.editedAt && ' · đã sửa'}
          <span class="post-kind ${isListing ? 'is-market' : ''}">${isListing ? 'Rao vặt' : TOPICS[p.topic]}</span>
          ${p.visibility !== 'public' && html`<span title="${VISIBILITY[p.visibility]}">${icon(p.visibility === 'private' ? 'lock' : 'users')}<span class="sr-only">${VISIBILITY[p.visibility]}</span></span>`}</p></div>
      ${showFollow && followAuthor(p.author)}
      <button class="post-more" data-action="post-menu" data-id="${p.id}" data-type="${p.type}" data-mine="${String(p.isMine)}" data-listing="${p.listing?.id ?? ''}" aria-label="Tùy chọn cho bài của ${p.author.name}">${icon('ellipsis')}</button>
    </header>
    ${p.content && html`<p class="post-text ${long ? 'is-clamped' : ''} ${isListing && !full ? 'is-brief' : ''}">${p.content}</p>`}
    ${long && !isListing && html`<a class="post-readmore" href="#/bai/${p.id}">Xem thêm</a>`}
    ${isListing ? listingEmbed(p.listing) : media(p, full)}
    <footer class="post-actions">
      <button data-action="${isListing ? 'favorite' : 'like'}" data-id="${isListing ? p.listing.id : p.id}" aria-pressed="${String(p.isLiked)}">${icon('heart')}<span>Thích</span><b data-count>${p.likeCount || ''}</b></button>
      <a href="#/bai/${p.id}?viet=1">${icon('message-circle')}<span>Bình luận</span><b>${p.commentCount || ''}</b></a>
      <button data-action="share" data-path="${isListing ? `#/tin/${p.listing.id}` : `#/bai/${p.id}`}">${icon('share-2')}<span>Chia sẻ</span></button>
    </footer>
  </article>`;
}

const commentBody = (c, parentId) => html`<div class="comment" data-comment="${c.id}">${avatar(c.author.name)}
  <div><div class="comment-bubble"><b>${authorLink(c.author)}</b><p>${c.content}</p></div>
    <p class="comment-meta"><time>${timeAgo(c.createdAt)}</time>
      <button data-reply="${parentId}" data-name="${c.author.name}">Trả lời</button>
      ${c.isMine ? html`<button data-action="delete-comment" data-id="${c.id}">Xóa</button>` : html`<button data-action="report" data-type="comment" data-id="${c.id}">Báo cáo</button>`}</p></div></div>`;

export const commentThread = (c) => html`<li>${c.status === 'published' ? commentBody(c, c.id) : html`<p class="comment-gone">Bình luận đã bị xóa</p>`}
  ${c.replies.length > 0 && html`<div class="replies">${c.replies.map((r) => commentBody(r, c.id))}</div>`}</li>`;
