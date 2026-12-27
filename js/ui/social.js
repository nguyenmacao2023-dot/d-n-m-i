// Mỗi loại nội dung có một hình dáng riêng để nhận ra ngay khi lướt:
// bài cộng đồng nằm thẳng trên nền và lấy chữ làm chính, câu hỏi hiện kèm câu trả lời, tin rao vặt là thẻ có ảnh và giá.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { timeAgo } from '../core/format.js';
import { shortAreaName } from '../core/config.js';
import { getCategory } from '../data/categories.js';
import { TOPICS, VISIBILITY } from '../services/rules.js';
import { formatOf } from '../services/ranking.js';
import { photoButton } from './viewer.js';
import { photosOf } from '../data/place-photos.js';
import { civicPhoto } from '../data/civic-photos.js';
import { LOOK } from '../core/bao-meo.js';
import { photo, avatar, priceText, statusLine, photoTag, favoriteButton } from './components.js';

const LONG_TEXT = 260;
const SHORT_TEXT = 110;

export const authorName = (a) => html`${a.name}${a.isVerified && html`<span class="verified" title="${t('store.verified')}">${icon('badge-check')}<span class="sr-only">${t('store.verifiedShort')}</span></span>`}`;
export const authorLink = (a) => (a.href ? html`<a href="${a.href}">${authorName(a)}</a>` : authorName(a));

export const followAuthor = (a) => a.canFollow && !a.isMe && html`
  <button class="follow-btn" data-action="${a.kind === 'store' ? 'follow' : 'follow-user'}" data-id="${a.id}" aria-pressed="${String(a.isFollowed)}">${a.isFollowed ? t('follow.following') : t('follow.follow')}</button>`;

const moreButton = (p) => html`<button class="post-more" data-action="post-menu" data-id="${p.id}" data-type="${p.type}" data-mine="${String(p.isMine)}" data-hidden="${p.status === 'hidden' ? 1 : ''}" data-listing="${p.listing?.id ?? ''}" aria-label="${t('post.optionsFor', { name: p.author.name })}">${icon('ellipsis')}</button>`;

function actions(p) {
  const isListing = p.type === 'listing';
  const verb = formatOf(p) === 'question' ? t('comment.answer') : t('comment.label');
  return html`<footer class="post-actions">
    <button data-action="${isListing ? 'favorite' : 'like'}" data-id="${isListing ? p.listing.id : p.id}" aria-pressed="${String(p.isLiked)}">${icon('m-heart')}<span>${t('post.like')}</span><b data-count>${p.likeCount || ''}</b></button>
    <a href="#/bai/${p.id}?viet=1">${icon('m-chat')}<span>${verb}</span><b>${p.commentCount || ''}</b></a>
    <button class="post-share" data-action="share" data-path="${isListing ? `#/tin/${p.listing.id}` : `#/bai/${p.id}`}" aria-label="${t('action.share')}">${icon('m-share')}</button>
  </footer>`;
}

function media(post, full) {
  if (!post.media.length) return '';
  const name = (i) => t('post.photoBy', { n: i + 1, name: post.author.name });
  const images = post.media.map((src, i) => photo(src, name(i)));
  if (full) return html`<div class="post-media n${images.length}" data-photos>${images.map((x, i) => photoButton(x, name(i)))}</div>`;
  return html`<a class="post-media n${images.length}" href="#/bai/${post.id}" aria-label="${t('post.viewPhotos', { name: post.author.name })}">${images}</a>`;
}

function postText(p, full) {
  if (!p.content) return '';
  const lines = p.content.split('\n');
  const long = !full && (p.content.length > LONG_TEXT || lines.length > 6);
  const size = p.content.length <= SHORT_TEXT && !p.media.length ? 'is-short' : '';
  // Bài kinh nghiệm nhiều dòng: dòng đầu là tiêu đề.
  const lead = p.topic === 'experience' && lines.length > 2 && lines[0].length <= 90 ? lines.shift() : '';
  return html`${lead && html`<h3 class="post-lead">${lead}</h3>`}
    <p class="post-text ${size} ${long ? 'is-clamped' : ''}">${lines.join('\n')}</p>
    ${long && html`<a class="post-readmore" href="#/bai/${p.id}">${t('post.more')}</a>`}`;
}

const answerPreview = (p) => (p.answer
  ? html`<a class="answer" href="#/bai/${p.id}">${avatar(p.answer.author.name, '', p.answer.author.avatar)}<span><b>${p.answer.author.name}</b><span>${p.answer.content}</span></span></a>`
  : html`<a class="answer is-empty" href="#/bai/${p.id}?viet=1">${t('question.none')}${icon('chevron-right')}</a>`);

/** Ảnh cho bài của mèo: chỉ ảnh thật đã có trong web (kèm tên người chụp) hoặc ảnh người đăng tin. Không có thì trả về null, mèo không tự vẽ ra ảnh. */
export function catPhoto(p) {
  if (p.adPhoto) return { src: p.adPhoto };
  const id = p.link?.split('/')[2];
  return (p.kind === 'dep' && photosOf(id)[0]) || (p.kind === 'noi' && civicPhoto(id)) || null;
}
const catChip = (p, cls = '') => html`<span class="cat-chip ${cls}">${cls !== 'is-plain' && `${LOOK[p.kind][0]} `}${t(`press.kind.${p.kind}`)}</span>`;

/** Bài của mèo Phóng viên: ảnh to, tựa, vài câu ngắn, một nút. Tên mèo và nhãn "Mèo AI viết" nằm dưới cùng. */
function catPost(p, full) {
  const pic = catPhoto(p);
  const to = `#/bai/${p.id}`;
  const title = p.title && html`<h3 class="cat-title">${full ? p.title : html`<a href="${to}">${p.title}</a>`}</h3>`;
  return html`<article class="post is-cat ${pic ? 'has-pic' : ''}" data-post="${p.id}" data-type="community">
    ${pic && html`<div class="cat-pic">${photo(pic.src, p.title)}${catChip(p, 'is-over')}</div>`}
    <div class="cat-in">${pic?.by && html`<small class="cat-by">${t('press.photoBy')} <a href="${pic.page}" target="_blank" rel="noopener">${pic.by}, ${pic.license}</a></small>`}
      ${p.quiz ? html`<span class="cat-chip is-plain">${LOOK.quang[0]} ${t('press.kind.quang')}</span>${title}<div class="cat-quiz"><b lang="zh-HK">${p.quiz.han}</b><span>${t('press.read')} <b>${p.quiz.read}</b></span></div>`
    : pic ? title : html`<div class="cat-row"><i style="background:${LOOK[p.kind][1]}" aria-hidden="true">${LOOK[p.kind][0]}</i><div>${catChip(p, 'is-plain')}${title}</div></div>`}
      ${p.content && html`<p class="post-text">${p.content}</p>`}
      ${p.quiz && html`<details class="cat-answer"><summary class="btn btn-quiet btn-block">${t('press.answer')}</summary><p>${p.quiz.means}</p></details>`}
      ${p.link && html`<a class="btn btn-primary btn-block post-go" href="${p.link}">${t(`press.go.${p.kind}`)}</a>`}
      <header class="post-head">${avatar(p.author.name, 'is-cat', p.author.avatar)}<div class="post-author"><h2>${authorLink(p.author)}</h2>
        <p><span class="cat-tag">${t('press.tag')}</span><time datetime="${p.createdAt}">${timeAgo(p.createdAt)}</time></p></div>${moreButton(p)}</header>
      ${actions(p)}</div></article>`;
}

/** Dải "Báo Mèo hôm nay" ở đầu trang Cộng đồng, vuốt ngang. */
export function catStrip(items) {
  if (!items.length) return '';
  const by = [...new Map(items.map(catPhoto).filter((x) => x?.by).map((x) => [x.by, x])).values()];
  return html`<section class="cat-paper" aria-label="${t('press.paper')}"><div class="cat-paper-head"><img src="assets/brand/meo-phong-vien.svg" alt="" width="46" height="46"><h2>${t('press.paper')}</h2><a href="#/kham-pha?tab=cong-dong&loai=bao-meo">${t('list.viewAll')}</a></div>
    <div class="cat-track">${items.map((p) => { const pic = catPhoto(p); return html`<a class="cat-card" href="#/bai/${p.id}">${pic ? photo(pic.small ?? pic.src, '') : html`<i style="background:${LOOK[p.kind][1]}" aria-hidden="true">${p.quiz ? html`<b lang="zh-HK">${p.quiz.han}</b>` : LOOK[p.kind][0]}</i>`}<b>${p.title || p.content}</b></a>`; })}</div>
    ${by.length > 0 && html`<small>${t('press.photoBy')} ${by.map((x) => `${x.by} (${x.license})`).join(', ')}</small>`}</section>`;
}

function communityPost(p, { full, showFollow, showAnswer }) {
  if (p.isCat) return catPost(p, full);
  return html`<article class="post is-${formatOf(p)} ${p.media.length ? 'has-photo' : ''}" data-post="${p.id}" data-type="community">
    <header class="post-head">${avatar(p.author.name, '', p.author.avatar)}
      <div class="post-author"><h2>${authorLink(p.author)}</h2>
        <p><span class="post-kind">${TOPICS[p.topic]}</span><time datetime="${p.createdAt}">${timeAgo(p.createdAt)}</time>${p.editedAt && html`<span>${t('post.edited')}</span>`}
          ${p.visibility !== 'public' && html`<span title="${VISIBILITY[p.visibility]}">${icon(p.visibility === 'private' ? 'lock' : 'users')}<span class="sr-only">${VISIBILITY[p.visibility]}</span></span>`}</p></div>
      ${showFollow && followAuthor(p.author)}${moreButton(p)}</header>
    ${p.isMine && p.status === 'hidden' && html`<p class="notice">${icon('info')}<span>${t('post.state.hidden')}</span></p>`}
    ${postText(p, full)}
    ${media(p, full)}
    ${!full && showAnswer && 'answer' in p && answerPreview(p)}
    ${actions(p)}
  </article>`;
}

const listingPhoto = (l) => html`${photo(l.images[0], '', { emoji: getCategory(l.category).icon })}${!l.images.length && html`<span class="no-photo-note">${t('listing.noPhoto')}</span>`}${photoTag(l)}`;

/** Tin rao vặt cỡ lớn: ảnh, giá, tên hàng, tình trạng, người bán. */
function listingPost(p, { full }) {
  const l = p.listing;
  return html`<article class="post sale ${l.available ? '' : 'is-off'}" data-post="${p.id}" data-type="listing">
    <a class="post-listing" href="#/tin/${l.id}">
      <span class="sale-photo ${l.images.length ? '' : 'no-photo'}">${listingPhoto(l)}</span>
      <span class="sale-body">${priceText(l)}<b class="sale-title">${l.title}</b>${statusLine(l)}</span></a>
    ${full && html`<p class="post-text">${p.content}</p>`}
    <div class="sale-seller">${avatar(p.author.name, p.author.kind === 'store' ? 'is-store' : '', p.author.avatar)}
      <div><h2>${p.author.href ? authorLink(p.author) : html`<a href="#/tin/${l.id}">${authorName(p.author)}</a>`}</h2><p><span class="post-kind">${t('listing.tag')}</span><span>${shortAreaName(l.area)}</span><time datetime="${p.createdAt}">${timeAgo(p.createdAt)}</time></p></div>${moreButton(p)}</div>
    ${actions(p)}
  </article>`;
}

/** Tin rao vặt dạng ô, xếp hai cột để so ảnh và giá nhanh. */
export function saleTile(p) {
  const l = p.listing;
  return html`<article class="post tile ${l.available ? '' : 'is-off'}" data-post="${p.id}" data-type="listing">
    <div class="tile-photo">${listingPhoto(l)}</div>
    <div class="tile-body">${priceText(l)}<h2><a class="post-listing stretched sale-title" href="#/tin/${l.id}">${l.title}</a></h2>
      ${statusLine(l)}
      <p class="tile-seller"><span class="ellipsis">${authorName(p.author)}</span><span>${shortAreaName(l.area)}</span><time datetime="${p.createdAt}">${timeAgo(p.createdAt)}</time></p></div>
    ${favoriteButton(l)}
  </article>`;
}

/** Bài viết hoặc tin rao vặt đầy đủ. full: hiện trọn nội dung; showFollow: tắt ở trang hồ sơ. */
export const postCard = (p, { full = false, showFollow = true, showAnswer = true } = {}) => (p.type === 'listing' ? listingPost(p, { full }) : communityPost(p, { full, showFollow, showAnswer }));

/** Dòng tin: một tin rao vặt lẻ thì hiện lớn, nhiều tin liền nhau thì gom thành lưới. */
export function feedList(items, options) {
  const blocks = [];
  for (const p of items) {
    const last = blocks.at(-1);
    if (p.type === 'listing' && Array.isArray(last)) last.push(p);
    else blocks.push(p.type === 'listing' ? [p] : p);
  }
  return html`<div class="feed">${blocks.map((b) => {
    if (!Array.isArray(b)) return postCard(b, options);
    const lead = b.length % 2 ? postCard(b[0]) : '';
    const rest = lead ? b.slice(1) : b;
    return html`${lead}${rest.length > 0 && html`<div class="tile-grid">${rest.map(saleTile)}</div>`}`;
  })}</div>`;
}

/** Nút Chặn hoặc Bỏ chặn một người, ở bình luận và trang cá nhân. Chặn thì hỏi lại trước (actions.js). */
export const blockButton = ({ id, name, isBlocked }, { cls = '', label = '' } = {}) => html`<button class="${cls}" data-action="${isBlocked ? 'unblock' : 'ask-block'}" data-id="${id}" data-name="${name}" aria-label="${t(isBlocked ? 'block.undoName' : 'block.name', { name })}">${label || t(isBlocked ? 'chat.unblock' : 'block.short')}</button>`;

const commentBody = (c, parentId) => html`<div class="comment" data-comment="${c.id}">${avatar(c.author.name, '', c.author.avatar)}
  <div><div class="comment-bubble"><b>${authorLink(c.author)}</b><p>${c.content}</p></div>
    <p class="comment-meta"><time>${timeAgo(c.createdAt)}</time>
      <button data-reply="${parentId}" data-name="${c.author.name}">${t('comment.reply')}</button>
      ${c.isMine ? html`<button data-action="ask-delete-comment" data-id="${c.id}">${t('action.delete')}</button>` : html`<button data-action="report" data-type="comment" data-id="${c.id}">${t('action.report')}</button>`}
      ${c.canBlock && blockButton({ id: c.author.id, name: c.author.name, isBlocked: c.isBlocked })}</p></div></div>`;

export const commentThread = (c) => html`<li>${c.status === 'published' ? commentBody(c, c.id) : html`<p class="comment-gone">${t('comment.gone')}</p>`}
  ${c.replies.length > 0 && html`<div class="replies">${c.replies.map((r) => commentBody(r, c.id))}</div>`}</li>`;
