// Lớp dữ liệu cộng đồng. Tin rao vặt trong dòng tin được đọc từ marketplace.js, không sao chép giá hay trạng thái.
// "Thích" một tin rao vặt chính là "yêu thích" tin đó, nên số đếm luôn khớp với trang chi tiết.
import { t } from '../core/i18n.js';
import { PEOPLE, POSTS, DEMO_USER_POSTS, COMMENTS } from '../data/social-sample.js';
import { DEMO_USER, DEMO_FOLLOWERS } from '../data/sample.js';
import { fold } from '../core/format.js';
import { own, save } from './local.js';
import { getUser, requireUser } from './session.js';
import { searchListings, getListing } from './marketplace.js';

export const TOPICS = { share: t('topic.share'), question: t('topic.question'), experience: t('topic.experience') };
export const VISIBILITY = { public: t('visibility.public'), followers: t('visibility.followers'), private: t('visibility.private') };
export const REPORT_REASONS = { spam: t('reason.spam'), abuse: t('reason.abuse'), illegal: t('reason.illegal'), false_info: t('reason.false_info'), privacy: t('reason.privacy'), other: t('reason.other') };
export const LIMITS = { post: 2000, comment: 1000, report: 500, images: 4 };
const LISTING_PREFIX = 'tin-';

const likes = () => own('postLikes', []);
const follows = () => own('userFollows', []);
const myPosts = () => own('posts', DEMO_USER_POSTS);
const myComments = () => own('comments', []);
const newId = (prefix) => `${prefix}-${crypto.randomUUID()}`;
const toggle = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [id, ...list]);

/* Người dùng */
function rawPerson(id) {
  if (id === DEMO_USER.id) return { ...DEMO_USER, isPublic: own('profilePublic', true), followerCount: DEMO_FOLLOWERS.length, followingCount: follows().length };
  return PEOPLE.find((p) => p.id === id) ?? null;
}
export async function getPerson(id) {
  const p = rawPerson(id);
  if (!p) return null;
  const isMe = getUser()?.id === id;
  const isFollowed = follows().includes(id);
  const base = { id, displayName: p.displayName, isPublic: p.isPublic, isMe, isFollowed };
  if (!p.isPublic && !isMe) return base; // hồ sơ riêng tư chỉ lộ tên
  return { ...base, bio: p.bio, createdAt: p.createdAt, followerCount: p.followerCount + (isFollowed ? 1 : 0), followingCount: p.followingCount };
}
export async function toggleFollowUser(id) {
  const me = requireUser();
  if (id === me.id) throw new Error(t('error.followSelf'));
  const person = rawPerson(id);
  if (!person) throw new Error(t('person.notFound'));
  if (!person.isPublic && !follows().includes(id)) throw new Error(t('error.privateProfile'));
  save('userFollows', toggle(follows(), id));
  return getPerson(id);
}
export async function listFollowedPeople() { requireUser(); return Promise.all(follows().map(getPerson)); }
export async function setProfilePublic(isPublic) { save('profilePublic', Boolean(isPublic)); }

function personAuthor(id, fallbackName = t('member')) {
  const p = rawPerson(id);
  return { kind: 'user', id, name: p?.displayName ?? fallbackName, href: p ? `#/nguoi-dung/${id}` : null,
    isMe: getUser()?.id === id, isFollowed: follows().includes(id), canFollow: Boolean(p?.isPublic) };
}

/* Bài viết */
const allPosts = () => [...myPosts(), ...POSTS];
function canRead(p) {
  if (p.authorId === getUser()?.id) return p.status !== 'deleted';
  if (p.status !== 'published') return false;
  if (p.visibility === 'public') return Boolean(rawPerson(p.authorId)?.isPublic);
  return p.visibility === 'followers' && follows().includes(p.authorId);
}
const commentsOf = (postId) => [...COMMENTS, ...myComments()].filter((c) => c.postId === postId);
const countComments = (postId) => commentsOf(postId).filter((c) => c.status === 'published').length;

function decoratePost(p) {
  const isLiked = likes().includes(p.id);
  return { ...p, type: 'community', author: personAuthor(p.authorId), isMine: p.authorId === getUser()?.id, isLiked, likeCount: p.likeCount + (isLiked ? 1 : 0), commentCount: countComments(p.id) };
}
/** Dạng trình bày: câu hỏi, bài có ảnh hay chỉ có chữ. */
export const formatOf = (p) => (p.type === 'listing' ? 'listing' : p.topic === 'question' ? 'question' : p.media.length ? 'photo' : 'text');
// Câu trả lời đầu tiên hiện ngay dưới câu hỏi trong dòng tin.
const withAnswer = (p) => {
  if (formatOf(p) !== 'question') return p;
  const [first] = commentsOf(p.id).filter((c) => c.status === 'published' && !c.parentId).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  return { ...p, answer: first ? decorateComment(first) : null };
};
function listingPost(l) {
  const id = LISTING_PREFIX + l.id;
  const author = l.store
    ? { kind: 'store', id: l.store.id, name: l.store.name, isVerified: l.store.isVerified, href: `#/cua-hang/${l.store.id}`, isFollowed: l.store.isFollowed, canFollow: true, isMe: false }
    : personAuthor(l.ownerId, l.sellerName);
  return { id, type: 'listing', author, listing: l, createdAt: l.publishedAt, visibility: 'public', status: 'published', content: l.description, media: [],
    isMine: l.ownerId === getUser()?.id, isLiked: l.isFavorited, likeCount: l.favoriteCount, commentCount: countComments(id) };
}

export async function getPost(id) {
  if (id.startsWith(LISTING_PREFIX)) { const l = await getListing(id.slice(LISTING_PREFIX.length)); return l && listingPost(l); }
  const p = allPosts().find((x) => x.id === id);
  return p && canRead(p) ? decoratePost(p) : null;
}

// "Dành cho bạn": người đã theo dõi lên trước, rồi đến bài mới và nhiều tương tác; tin có ảnh được ưu tiên.
const score = (p) => (p.listing?.images.length ? 2 : 0) + (p.author.isFollowed ? 6 : 0) + Math.log2(1 + p.likeCount + 2 * p.commentCount) - (Date.now() - Date.parse(p.createdAt)) / 3600000 / 6;

// Nhịp của dòng tin: hai bài cộng đồng khác dạng nhau rồi một tin rao vặt khác danh mục với tin trước. Hết bài cộng đồng thì tới các tin còn lại.
function mix(community, market) {
  const posts = [...community];
  const listings = [...market];
  const out = [];
  let last = null;
  let lastCategory = null;
  while (posts.length) {
    for (let i = 0; i < 2 && posts.length; i++) {
      const other = posts.findIndex((p) => formatOf(p) !== last);
      const [p] = posts.splice(Math.max(0, other), 1);
      last = formatOf(p);
      out.push(p);
    }
    if (listings.length) {
      const other = listings.findIndex((p) => p.listing.category !== lastCategory);
      const [p] = listings.splice(Math.max(0, other), 1);
      lastCategory = p.listing.category;
      out.push(p);
    }
  }
  return [...out, ...listings];
}

/** Câu hỏi của người khác đang có ít câu trả lời nhất; cùng số thì lấy câu mới hơn. */
export async function questionToAnswer() {
  const { items } = await listFeed({ tab: 'community', pageSize: Infinity });
  return items.filter((p) => p.topic === 'question' && !p.isMine).sort((a, b) => a.commentCount - b.commentCount)[0] ?? null;
}

/** @param {object} o tab: for-you | latest | community | market; q, page, pageSize, listing (bộ lọc tin rao vặt), authorId */
export async function listFeed(o = {}) {
  const words = fold(o.q).split(/\s+/).filter(Boolean);
  const posts = o.tab === 'market' ? [] : allPosts().filter(canRead).filter((p) => {
    if (o.authorId && p.authorId !== o.authorId) return false;
    const text = words.length ? fold(`${p.content} ${rawPerson(p.authorId)?.displayName} ${TOPICS[p.topic]}`) : '';
    return words.every((w) => text.includes(w));
  }).map(decoratePost);
  let listings = o.tab === 'community' ? [] : (await searchListings({ ...o.listing, q: o.q, page: 1, pageSize: Infinity })).items;
  if (o.authorId) listings = listings.filter((l) => !l.store && l.ownerId === o.authorId);
  let items = [...posts, ...listings.map(listingPost)];
  if (o.tab === 'for-you') {
    const s = new Map(items.map((p) => [p, score(p)]));
    items.sort((a, b) => s.get(b) - s.get(a));
    const community = items.filter((p) => p.type === 'community');
    const market = items.filter((p) => p.type === 'listing');
    items = mix(community, market);
  } else if (o.tab !== 'market') items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  if (words.length) {
    // Khớp trọn từ lên trước: tìm "pho" thì "phở" đứng trên "phòng".
    const whole = (p) => { const text = fold(`${p.listing?.title ?? ''} ${p.content} ${p.author.name}`).split(/[^a-z0-9]+/); return words.every((w) => text.includes(w)); };
    const hit = new Map(items.map((p) => [p, whole(p)]));
    items.sort((a, b) => hit.get(b) - hit.get(a));
  }
  const end = (Number(o.page) || 1) * (o.pageSize ?? 8);
  return { items: items.slice(0, end).map(withAnswer), total: items.length, hasMore: items.length > end };
}

export function validatePost({ content = '', media = [], topic, visibility }) {
  const errors = {};
  const text = content.trim();
  if (!text && !media.length) errors.content = t('error.emptyPost');
  if (text.length > LIMITS.post) errors.content = t('error.maxChars', { n: LIMITS.post });
  if (media.length > LIMITS.images) errors.media = t('error.maxPhotos', { n: LIMITS.images });
  if (!TOPICS[topic]) errors.topic = t('error.chooseTopic');
  if (!VISIBILITY[visibility]) errors.visibility = t('error.chooseVisibility');
  return errors;
}
function assertValid(input) {
  const errors = validatePost(input);
  if (Object.keys(errors).length) throw Object.assign(new Error(Object.values(errors)[0]), { errors });
}
export async function createPost(input) {
  const me = requireUser();
  assertValid(input);
  const post = { id: newId('p'), authorId: me.id, topic: input.topic, content: input.content.trim(), media: input.media, visibility: input.visibility, status: 'published', createdAt: new Date().toISOString(), editedAt: null, likeCount: 0 };
  save('posts', [post, ...myPosts()]);
  return decoratePost(post);
}
function ownPost(id) {
  requireUser();
  const p = myPosts().find((x) => x.id === id && x.authorId === getUser().id);
  if (!p) throw new Error(t('error.ownPostOnly'));
  return p;
}
export async function updatePost(id, input) {
  ownPost(id);
  assertValid(input);
  const { topic, visibility, media } = input;
  save('posts', myPosts().map((p) => (p.id === id ? { ...p, topic, visibility, media, content: input.content.trim(), editedAt: new Date().toISOString() } : p)));
}
export async function deletePost(id) {
  ownPost(id);
  save('posts', myPosts().filter((p) => p.id !== id));
  save('comments', myComments().filter((c) => c.postId !== id));
}
export async function toggleLike(id) {
  requireUser();
  const p = await getPost(id);
  if (!p || p.type !== 'community') throw new Error(t('error.postGone'));
  save('postLikes', toggle(likes(), id));
  return getPost(id);
}
export async function listMyPosts() { const me = requireUser(); return (await listFeed({ tab: 'community', authorId: me.id, pageSize: Infinity })).items; }

/* Bình luận: hai tầng. Trả lời một câu trả lời sẽ nằm chung dưới bình luận gốc. */
const decorateComment = (c) => ({ ...c, author: personAuthor(c.authorId), isMine: c.authorId === getUser()?.id });
export async function listComments(postId) {
  const all = commentsOf(postId).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)).map(decorateComment);
  return all.filter((c) => !c.parentId).map((c) => ({ ...c, replies: all.filter((r) => r.parentId === c.id && r.status === 'published') }))
    .filter((c) => c.status === 'published' || c.replies.length);
}
export async function addComment({ postId, parentId = null, content }) {
  const me = requireUser();
  const text = content.trim();
  if (!text) throw new Error(t('error.emptyComment'));
  if (text.length > LIMITS.comment) throw new Error(t('error.maxComment', { n: LIMITS.comment }));
  if (!await getPost(postId)) throw new Error(t('error.postGone'));
  const parent = parentId && commentsOf(postId).find((c) => c.id === parentId && c.status === 'published');
  if (parentId && !parent) throw new Error(t('error.commentGone'));
  const comment = { id: newId('c'), postId, parentId: parent ? parent.parentId ?? parent.id : null, authorId: me.id, content: text, status: 'published', createdAt: new Date().toISOString() };
  save('comments', [...myComments(), comment]);
  return comment;
}
export async function deleteComment(id) {
  const me = requireUser();
  const target = myComments().find((c) => c.id === id && c.authorId === me.id);
  if (!target) throw new Error(t('error.ownCommentOnly'));
  // Giữ chỗ để các câu trả lời không bị mất ngữ cảnh.
  save('comments', myComments().map((c) => (c.id === id ? { ...c, status: 'deleted', content: '' } : c)));
}

/* Báo cáo */
export async function reportContent({ targetType, targetId, reason, details = '' }) {
  requireUser();
  if (!['post', 'comment', 'profile', 'listing'].includes(targetType)) throw new Error(t('error.cannotReport'));
  if (!REPORT_REASONS[reason]) throw new Error(t('error.chooseReason'));
  if (reason === 'other' && !details.trim()) throw new Error(t('error.reasonDetails'));
  const reports = own('reports', []);
  if (reports.some((r) => r.targetType === targetType && r.targetId === targetId && r.status === 'open')) throw new Error(t('error.alreadyReported'));
  save('reports', [{ id: newId('r'), targetType, targetId, reason, details: details.trim().slice(0, LIMITS.report), status: 'open', createdAt: new Date().toISOString() }, ...reports]);
}
export async function listMyReports() { requireUser(); return own('reports', []); }
