// Cộng đồng ở chế độ xem thử, cùng tên hàm và kiểu trả về với live/social.js. Tin rao vặt trong dòng tin được đọc từ marketplace.js, không sao chép giá hay trạng thái.
// "Thích" một tin rao vặt chính là "yêu thích" tin đó, nên số đếm luôn khớp với trang chi tiết.
import { pageNumber } from '../../core/router.js';
import { t } from '../../core/i18n.js';
import { PEOPLE, POSTS, DEMO_USER_POSTS, COMMENTS } from '../../data/social-sample.js';
import { DEMO_USER } from '../../data/demo-user.js';
import { DEMO_FOLLOWERS } from '../../data/sample.js';
import { fold } from '../../core/format.js';
import { own, save } from './local.js';
import { getUser, requireUser } from '../session.js';
import { TOPICS, REPORT_REASONS, LIMITS, validatePost, assertValid } from '../rules.js';
import { formatOf, score, mix, fitOf, detectDuplicates, rankFeed } from '../ranking.js';
import { assessListingRisk } from '../../core/rui-ro.js';
import { preferredArea } from '../../core/so-thich.js';
import { coverSrc } from '../../core/ho-so.js';
import { demoFriendIds } from './friends.js';
import { searchListings, getListing } from './marketplace.js';

const LISTING_PREFIX = 'tin-';

const likes = () => own('postLikes', []);
const follows = () => own('userFollows', []);
const myPosts = () => own('posts', DEMO_USER_POSTS);
const myComments = () => own('comments', []);
const newId = (prefix) => `${prefix}-${crypto.randomUUID()}`;
const toggle = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [id, ...list]);

const DEMO_EXTRA = {
  'demo-user': { homeArea: 'taipa', hometown: 'TP.HCM', jobField: 'Dịch vụ', languages: ['vi', 'yue', 'en'], coverRaw: 'preset:dd-studio-city' },
  'u-lan': { homeArea: 'taipa', hometown: 'Nghệ An', jobField: 'Ẩm thực', languages: ['vi', 'yue'], coverRaw: 'preset:dd-hop-sai-van' },
  'u-kiet': { homeArea: 'peninsula', hometown: 'Hải Phòng', jobField: 'Kỹ thuật', languages: ['vi', 'zh'], coverRaw: 'preset:dd-tap-seac' },
  'u-ngoc': { homeArea: 'cotai', hometown: 'Hà Nội', jobField: 'Khách sạn', languages: ['vi', 'en'], coverRaw: 'preset:dd-londoner' },
  'u-phuong': { homeArea: 'coloane', hometown: 'Đà Nẵng', jobField: 'Văn phòng', languages: ['vi', 'yue'], coverRaw: 'preset:cv-ton-trung-son' },
};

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
  const isFriend = Boolean(getUser()) && demoFriendIds().includes(id);
  const base = { id, displayName: p.displayName, isPublic: p.isPublic, isMe, isFollowed };
  if (!p.isPublic && !isMe && !isFriend) return base; // hồ sơ riêng tư chỉ lộ tên với người chưa kết bạn
  const ex = DEMO_EXTRA[id] ?? {};
  return { ...base, bio: p.bio, createdAt: p.createdAt, followerCount: p.followerCount + (isFollowed ? 1 : 0), followingCount: p.followingCount,
    coverRaw: ex.coverRaw ?? null, cover: coverSrc(ex.coverRaw), homeArea: ex.homeArea ?? '', hometown: ex.hometown ?? '', jobField: ex.jobField ?? '', languages: ex.languages ?? [] };
}
export async function toggleFollowUser(id, on) {
  const me = requireUser();
  if (on === follows().includes(id)) return getPerson(id);
  if (id === me.id) throw new Error(t('error.followSelf'));
  const person = rawPerson(id);
  if (!person) throw new Error(t('person.notFound'));
  if (!person.isPublic && !follows().includes(id)) throw new Error(t('error.privateProfile'));
  save('userFollows', toggle(follows(), id));
  return getPerson(id);
}
export async function setBlocked() { throw new Error(t('demo.noProfile')); } // bản xem thử không hiện nút chặn
export async function listFollowedPeople() { requireUser(); return Promise.all(follows().map(getPerson)); }
export async function getMyProfile() { const me = requireUser(); const ex = DEMO_EXTRA[me.id] ?? {}; return { displayName: me.displayName, bio: me.bio, isPublic: own('profilePublic', true), coverRaw: ex.coverRaw ?? null, cover: coverSrc(ex.coverRaw), homeArea: ex.homeArea ?? '', hometown: ex.hometown ?? '', jobField: ex.jobField ?? '', languages: ex.languages ?? [] }; }
export async function updateMyProfile() { throw new Error(t('demo.noProfile')); }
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
  if (p.visibility === 'friends') return Boolean(getUser()) && demoFriendIds().includes(p.authorId);
  return p.visibility === 'followers' && follows().includes(p.authorId);
}
const commentsOf = (postId) => [...COMMENTS, ...myComments()].filter((c) => c.postId === postId);
const countComments = (postId) => commentsOf(postId).filter((c) => c.status === 'published').length;

function decoratePost(p) {
  const isLiked = likes().includes(p.id);
  return { ...p, type: 'community', author: personAuthor(p.authorId), isMine: p.authorId === getUser()?.id, isLiked, likeCount: p.likeCount + (isLiked ? 1 : 0), commentCount: countComments(p.id) };
}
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

/** Câu hỏi của người khác đang có ít câu trả lời nhất; cùng số thì lấy câu mới hơn. */
export async function questionToAnswer() {
  const { items } = await listFeed({ tab: 'community', pageSize: Infinity });
  return items.filter((p) => p.topic === 'question' && !p.isMine).sort((a, b) => a.commentCount - b.commentCount)[0] ?? null;
}

/** @param {object} o tab: for-you | latest | community | market; q, page, pageSize, listing (bộ lọc tin rao vặt), authorId */
export async function listFeed(o = {}) {
  const words = fold(o.q).split(/\s+/).filter(Boolean);
  const friendSet = o.friends ? new Set(getUser() ? demoFriendIds() : []) : null;
  const posts = o.tab === 'market' || o.cat === 'only' ? [] : allPosts().filter(canRead).filter((p) => {
    if (o.authorId && p.authorId !== o.authorId) return false;
    if ((o.topics && !o.topics.includes(p.topic)) || (o.followed && !follows().includes(p.authorId)) || (friendSet && !friendSet.has(p.authorId))) return false;
    const text = words.length ? fold(`${p.content} ${rawPerson(p.authorId)?.displayName} ${TOPICS[p.topic]}`) : '';
    return words.every((w) => text.includes(w));
  }).map(decoratePost);
  let listings = o.tab === 'community' ? [] : (await searchListings({ ...o.listing, q: o.q, page: 1, pageSize: Infinity })).items;
  if (o.authorId) listings = listings.filter((l) => !l.store && l.ownerId === o.authorId);
  let items = [...posts, ...listings.map(listingPost)];
  if (o.tab === 'for-you') {
    const s = new Map(posts.map((p) => [p, score(p)]));
    const rankedPosts = [...posts].sort((a, b) => s.get(b) - s.get(a));
    const market = listings.map(listingPost);
    const demoteIds = detectDuplicates(listings);
    const prefArea = o.preferredArea ?? preferredArea();
    const rankedMarket = rankFeed(market, {
      preferredArea: prefArea,
      demoteIds,
      riskPenalty: (p) => { const lvl = p.listing ? assessListingRisk(p.listing).level : 'safe'; return lvl === 'high' ? 20 : lvl === 'caution' ? 4 : 0; },
    });
    items = mix(rankedPosts, rankedMarket);
  } else if (o.tab !== 'market') items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  if (words.length) {
    // Khớp sát hơn lên trước: đúng dấu, rồi trọn từ (tìm "pho" thì "phở" đứng trên "phòng").
    const hit = new Map(items.map((p) => [p, fitOf(p.listing?.title ?? p.content, `${p.listing?.title ?? ''} ${p.content} ${p.author.name}`, o.q, words)]));
    items.sort((a, b) => hit.get(b) - hit.get(a));
  }
  const end = pageNumber(o.page) * (o.pageSize ?? 8);
  return { items: items.slice(0, end).map(withAnswer), total: items.length, hasMore: items.length > end };
}

export async function createPost(input) {
  const me = requireUser();
  assertValid(validatePost(input));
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
  assertValid(validatePost(input));
  const { topic, visibility, media } = input;
  save('posts', myPosts().map((p) => (p.id === id ? { ...p, topic, visibility, media, content: input.content.trim(), editedAt: new Date().toISOString() } : p)));
}
export async function deletePost(id) {
  ownPost(id);
  save('posts', myPosts().filter((p) => p.id !== id));
  save('comments', myComments().filter((c) => c.postId !== id));
}
export async function toggleLike(id, on) {
  requireUser();
  if (on === likes().includes(id)) return getPost(id);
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
  if (!['post', 'comment', 'profile', 'listing', 'store'].includes(targetType)) throw new Error(t('error.cannotReport'));
  if (!REPORT_REASONS[reason]) throw new Error(t('error.chooseReason'));
  if (reason === 'other' && !details.trim()) throw new Error(t('error.reasonDetails'));
  const reports = own('reports', []);
  if (reports.some((r) => r.targetType === targetType && r.targetId === targetId && r.status === 'open')) throw new Error(t('error.alreadyReported'));
  save('reports', [{ id: newId('r'), targetType, targetId, reason, details: details.trim().slice(0, LIMITS.report), status: 'open', createdAt: new Date().toISOString() }, ...reports]);
}
export async function listMyReports() { requireUser(); return own('reports', []); }
