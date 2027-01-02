// Cộng đồng từ Supabase. Kiểu trả về giống demo/social.js. Tin rao vặt trong dòng tin đọc thẳng từ bảng tin đăng,
// "thích" một tin chính là "yêu thích" tin đó, nên giá, trạng thái và số đếm chỉ có một nguồn.
import { t } from '../../core/i18n.js';
import { PRESS_ID, hasFeature } from '../../core/config.js';
import { readPress } from '../../core/bao-meo.js';
import * as api from '../supabase.js';
import { getUser, requireUser, rememberProfile } from '../session.js';
import { LIMITS, REPORT_REASONS, validatePost, assertValid } from '../rules.js';
import { pageNumber } from '../../core/router.js';
import { sweepVideos } from '../video.js';
import { formatOf, score, mix, fitOf, detectDuplicates, rankFeed } from '../ranking.js';
import { assessListingRisk } from '../../core/rui-ro.js';
import { preferredArea } from '../../core/so-thich.js';
import { getCategory } from '../../data/categories.js';
import { coverSrc, isPresetCover, presetCoverValue, cleanProfileExtra } from '../../core/ho-so.js';
import { listFriends, forgetFriends } from './friends.js';
import { personPhoto, signPhotos, storeWithPhotos, dropFiles, toDrop } from './files.js';
import { searchListings, getListing, listListings, ANON, myAnon, ownedBy, mySet, orNone, forgetMine, toggleLink, isId, selectWholeFirst } from './marketplace.js';
import { wordsOf } from '../../core/format.js';

const LISTING_PREFIX = 'tin-';
const POST = 'id,author_id,topic,content,visibility,status,like_count,comment_count,created_at,edited_at,author:public_authors!posts_author_id_fkey(id,display_name,avatar_url,is_public),post_media(storage_path,sort_order)';
const COMMENT = 'id,post_id,parent_id,author_id,content,status,created_at,author:public_authors!post_comments_author_id_fkey(id,display_name,avatar_url,is_public)';
const PROFILE_BASE = 'display_name,avatar_url,bio,is_public,follower_count,following_count,created_at';
const PROFILE_FULL = `${PROFILE_BASE},cover_url,home_area,hometown,job_field,languages`;
const followSet = () => mySet('user_follows', 'following_id', 'follower_id');
/** Những người mình đã chặn. Không đọc được thì coi như chưa chặn ai: trang vẫn mở, chặn lại lần nữa không sao. */
const blockSet = () => mySet('user_blocks', 'blocked_id', 'blocker_id').catch((error) => { console.error(error); return new Set(); });

const CAT_FACE = 'assets/brand/meo-phong-vien.svg';

/* Người dùng */
const personAuthor = (id, p, follows) => (id === ANON ? { kind: 'user', id, name: t('anon.name'), avatar: null, href: null, isMe: false, isFollowed: false, canFollow: false, isAnon: true } : { kind: 'user', id, name: p?.display_name ?? t('member'), avatar: id === PRESS_ID ? CAT_FACE : personPhoto(p?.avatar_url), href: `#/nguoi-dung/${id}`, isMe: getUser()?.id === id, isFollowed: follows.has(id), canFollow: Boolean(p?.is_public) });

const readProfile = (id) => {
  const ask = (cols) => api.select('profiles', [['id', `eq.${id}`], ['select', cols]]);
  return hasFeature('banBe') ? ask(PROFILE_FULL).catch((error) => (error.code === '42703' ? ask(PROFILE_BASE) : Promise.reject(error))) : ask(PROFILE_BASE);
};

export async function getPerson(id) {
  if (!isId(id) || id === ANON) return null;
  const isMe = getUser()?.id === id;
  const [[p], [name], follows, blocks] = await Promise.all([readProfile(id),
    api.select('public_authors', [['id', `eq.${id}`], ['select', 'display_name,role']]), followSet(), blockSet()]); // hồ sơ riêng tư chỉ lộ tên và vai trò
  const isFollowed = follows.has(id);
  const mark = { canBlock: Boolean(getUser()) && !isMe, isBlocked: blocks.has(id) };
  if (p) {
    const extra = hasFeature('banBe') ? {
      coverRaw: p.cover_url ?? null,
      cover: coverSrc(p.cover_url, personPhoto),
      homeArea: p.home_area ?? '',
      hometown: p.hometown ?? '',
      jobField: p.job_field ?? '',
      languages: Array.isArray(p.languages) ? p.languages : [],
    } : {};
    return { id, displayName: p.display_name, avatar: id === PRESS_ID ? CAT_FACE : personPhoto(p.avatar_url), role: name?.role ?? 'user', isPublic: p.is_public, isMe, isFollowed, bio: p.bio ?? '', createdAt: p.created_at, followerCount: p.follower_count, followingCount: p.following_count, ...extra, ...mark };
  }
  // Khách: database không đưa tên của hồ sơ riêng tư và của người chưa có gì công khai (authors_private.sql), nên trang mời đăng nhập.
  return name ? { id, displayName: name.display_name ?? t('member'), role: name.role, isPublic: false, isMe, isFollowed, needsSignIn: name.display_name == null && !getUser(), ...mark } : null;
}
/** Chặn hoặc bỏ chặn. Luôn gửi lên máy chủ, không dựa vào danh sách đang nhớ: có thể vừa chặn ở máy khác. */
export async function setBlocked(id, on) {
  const me = requireUser();
  if (on) await api.insert('user_blocks', { blocker_id: me.id, blocked_id: id }, { ignoreDuplicates: true });
  else await api.remove('user_blocks', [['blocker_id', `eq.${me.id}`], ['blocked_id', `eq.${id}`]], 'blocked_id');
  forgetMine('user_blocks', 'user_follows');
  forgetFriends();
}
export async function toggleFollowUser(id, on) {
  const me = requireUser();
  if (id === me.id) throw new Error(t('error.followSelf'));
  await toggleLink('user_follows', 'following_id', id, on, 'follower_id');
  return getPerson(id);
}
export async function listFollowedPeople() {
  requireUser();
  const ids = [...await followSet()].slice(0, 200);
  if (!ids.length) return [];
  return (await api.select('public_authors', [['id', `in.(${ids.join(',')})`], ['select', 'id,display_name,avatar_url,role']])).map((p) => ({ id: p.id, displayName: p.display_name, avatar: personPhoto(p.avatar_url), role: p.role }));
}
export async function getMyProfile() {
  const p = await getPerson(requireUser().id);
  return {
    displayName: p.displayName,
    avatar: p.avatar,
    bio: p.bio,
    isPublic: p.isPublic,
    ...(hasFeature('banBe') && { cover: p.cover, coverRaw: p.coverRaw, homeArea: p.homeArea, hometown: p.hometown, jobField: p.jobField, languages: p.languages }),
  };
}
const changeProfile = (values) => api.update('profiles', [['id', `eq.${requireUser().id}`]], values);
export const setProfilePublic = (isPublic) => changeProfile({ is_public: Boolean(isPublic) });
/** avatar/cover: ảnh mới (data URL), null để gỡ, undefined để giữ nguyên. cover nhận thêm 'preset:<id>'. */
export async function updateMyProfile({ displayName, bio, avatar, cover, homeArea, hometown, jobField, languages }) {
  const name = displayName.trim();
  if (!name || name.length > LIMITS.name) throw new Error(t('error.name', { n: LIMITS.name }));
  if (bio.trim().length > LIMITS.bio) throw new Error(t('error.maxChars', { n: LIMITS.bio }));
  const { id } = requireUser();
  const values = { display_name: name, bio: bio.trim() || null };
  const canExtra = hasFeature('banBe');
  if (canExtra && homeArea !== undefined) {
    const extra = cleanProfileExtra({ homeArea, hometown, jobField, languages });
    Object.assign(values, { home_area: extra.homeArea, hometown: extra.hometown, job_field: extra.jobField, languages: extra.languages });
  }
  const hasNewAvatar = typeof avatar === 'string' && avatar.startsWith('data:');
  const hasNewCover = canExtra && typeof cover === 'string' && cover.startsWith('data:');
  const presetCover = canExtra && isPresetCover(cover) ? presetCoverValue(cover.slice(7)) : undefined;
  const needBefore = avatar !== undefined || (canExtra && cover !== undefined);
  if (!needBefore) { await changeProfile(values); rememberProfile(id, { displayName: name }); return; }
  const cols = canExtra ? 'avatar_url,cover_url' : 'avatar_url';
  const [before] = await api.select('profiles', [['id', `eq.${id}`], ['select', cols]]).catch((e) => (e.code === '42703' ? api.select('profiles', [['id', `eq.${id}`], ['select', 'avatar_url']]) : Promise.reject(e)));
  const uploadList = [hasNewAvatar && avatar, hasNewCover && cover].filter(Boolean);
  let nextAvatar = before?.avatar_url ?? null;
  let nextCover = before?.cover_url ?? null;
  await storeWithPhotos('listing-images', uploadList, async (paths) => {
    let idx = 0;
    if (avatar !== undefined) { nextAvatar = hasNewAvatar ? paths[idx++] : null; values.avatar_url = nextAvatar; }
    if (canExtra && cover !== undefined) {
      nextCover = hasNewCover ? paths[idx++] : presetCover !== undefined ? presetCover : null;
      values.cover_url = nextCover;
    }
    await changeProfile(values);
  });
  rememberProfile(id, { displayName: name, ...(avatar !== undefined && { avatar: personPhoto(nextAvatar) }) });
  const toRemove = [];
  if (avatar !== undefined && before?.avatar_url && before.avatar_url !== nextAvatar) toRemove.push(before.avatar_url);
  if (canExtra && cover !== undefined && before?.cover_url && !isPresetCover(before.cover_url) && before.cover_url !== nextCover) toRemove.push(before.cover_url);
  if (toRemove.length) await dropFiles('listing-images', toRemove);
}

/* Bài viết */
async function toPosts(rows) {
  const paths = rows.flatMap((r) => r.post_media.map((m) => m.storage_path));
  const read = rows.map(readPress);
  // Mèo kể về một tin đang bán: lấy ảnh người đăng đã chụp. Không lấy được thì bài vẫn đọc được.
  const ads = [...new Set(read.filter((p) => p.kind === 'tin').map((p) => p.link.slice(6)))];
  const [likes, follows, url, anon, listed] = await Promise.all([orNone(mySet('post_likes', 'post_id')), orNone(followSet()), signPhotos('post-images', paths), orNone(myAnon()), ads.length ? listListings(ads).catch((error) => { console.warn(error); return []; }) : []]);
  return rows.map((r, i) => ({ id: r.id, type: 'community', ...read[i], adPhoto: read[i].kind === 'tin' ? listed.find((l) => l.id === read[i].link.slice(6))?.images[0] ?? null : null, photosMissing: r.post_media.some((m) => !url(m.storage_path)), authorId: r.author_id, author: personAuthor(r.author_id, r.author, follows), topic: r.topic, visibility: r.visibility, status: r.status,
    media: r.post_media.sort((a, b) => a.sort_order - b.sort_order).map((m) => url(m.storage_path)).filter(Boolean), createdAt: r.created_at, editedAt: r.edited_at,
    isAnon: r.author_id === ANON, isMine: r.author_id === getUser()?.id || anon.has(r.id), isLiked: likes.has(r.id), likeCount: r.like_count, commentCount: r.comment_count }));
}
async function listingPosts(items) {
  const follows = await followSet();
  return items.map((l) => ({ id: LISTING_PREFIX + l.id, type: 'listing', listing: l, createdAt: l.publishedAt, visibility: 'public', status: 'published', content: l.description, media: [],
    author: l.store ? { kind: 'store', id: l.store.id, name: l.store.name, avatar: l.store.logo, isVerified: l.store.isVerified, href: `#/cua-hang/${l.store.id}`, isFollowed: l.store.isFollowed, canFollow: true, isMe: false }
      : { ...personAuthor(l.isAnon ? ANON : l.ownerId, { display_name: l.sellerName, is_public: l.sellerIsPublic }, follows), avatar: l.sellerAvatar, ...(l.proxyBy && { href: null, canFollow: false }) }, // tin đăng hộ: tên này không phải tài khoản của người đăng
    isMine: l.ownerId === getUser()?.id, isLiked: l.isFavorited, likeCount: l.favoriteCount, commentCount: l.commentCount }));
}
export async function getPost(id) {
  if (id.startsWith(LISTING_PREFIX)) { const l = await getListing(id.slice(LISTING_PREFIX.length)); return l && (await listingPosts([l]))[0]; }
  return isId(id) ? (await toPosts(await api.select('posts', [['select', POST], ['id', `eq.${id}`], ['post_type', 'eq.community']])))[0] ?? null : null;
}
async function searchPosts({ q, authorId, limit, extra = [], order = 'created_at.desc,id.desc' }) {
  const words = wordsOf(q);
  if (q?.trim() && !words.length) return { items: [], total: 0 };
  const { rows, total } = await selectWholeFirst('posts', [['select', POST], ['post_type', 'eq.community'], ['status', 'eq.published'], ['author_id', authorId && `eq.${authorId}`],
    ...words.map((w) => ['search_text', `ilike.*${w}*`]), ...extra], words, order, limit, { q, column: 'content' });
  return { items: await toPosts(rows), total };
}
// Câu trả lời đầu tiên hiện ngay dưới câu hỏi trong dòng tin.
async function withAnswers(items) {
  const asked = items.filter((p) => formatOf(p) === 'question');
  if (!asked.length) return items;
  const some = asked.filter((p) => p.commentCount);
  // Lấy đúng một câu trả lời cho mỗi câu hỏi, để câu hỏi đông người không chiếm hết chỗ của câu khác.
  const rows = some.length ? (await api.select('posts', [['select', `id,first:post_comments(${COMMENT})`], ['id', `in.(${some.map((p) => p.id).join(',')})`],
    ['first.parent_id', 'is.null'], ['first.status', 'eq.published'], ['first.order', 'created_at.asc'], ['first.limit', 1]])).flatMap((r) => r.first) : [];
  const follows = await followSet();
  return items.map((p) => { if (!asked.includes(p)) return p; const first = rows.find((c) => c.post_id === p.id); return { ...p, answer: first ? toComment(first, follows) : null }; });
}
/** Câu hỏi của người khác đang có ít câu trả lời nhất; cùng số thì lấy câu mới hơn. */
export async function questionToAnswer() {
  const me = getUser();
  const { items } = await searchPosts({ limit: 1, extra: [['topic', 'eq.question'], ['author_id', me && `neq.${me.id}`]], order: 'comment_count.asc,created_at.desc' });
  return items[0] ?? null;
}

const WINDOW = 60; // "Dành cho bạn" xếp hạng trong số bài và tin mới nhất này
/** cat: 'none' bỏ bài của mèo Phóng viên, 'only' chỉ lấy bài của mèo. */
export async function listFeed(o = {}) {
  const end = Math.min(pageNumber(o.page) * (o.pageSize ?? 8), 500);
  const limit = o.tab === 'for-you' ? Math.max(WINDOW, end) : end;
  const follows = o.followed ? [...await followSet()].slice(0, 200) : null; // chỉ bài của người mình theo dõi
  const friends = o.friends ? (await listFriends()).friends.map((f) => f.id).slice(0, 200) : null;
  const noAuthors = (follows && !follows.length) || (friends && !friends.length);
  const [posts, listings] = await Promise.all([
    o.tab === 'market' || noAuthors ? { items: [], total: 0 } : searchPosts({ q: o.q, authorId: o.authorId, limit, extra: [['topic', o.topics && `in.(${o.topics.join(',')})`], ['author_id', follows && `in.(${follows.join(',')})`], ['author_id', friends && `in.(${friends.join(',')})`], ['author_id', o.cat === 'only' ? `eq.${PRESS_ID}` : o.cat === 'none' ? `neq.${PRESS_ID}` : null]] }),
    o.tab === 'community' ? { items: [], total: 0 } : searchListings({ ...o.listing, q: o.q, ownerId: o.authorId, page: 1, pageSize: limit })]);
  const market = await listingPosts(listings.items);
  let items = [...posts.items, ...market];
  if (o.tab === 'for-you') {
    const s = new Map(posts.items.map((p) => [p, score(p)]));
    const rankedPosts = [...posts.items].sort((a, b) => s.get(b) - s.get(a));
    const demoteIds = detectDuplicates(listings.items);
    const prefArea = o.preferredArea ?? preferredArea();
    const rankedMarket = rankFeed(market, {
      preferredArea: prefArea,
      demoteIds,
      riskPenalty: (p) => { const lvl = p.listing ? assessListingRisk(p.listing).level : 'safe'; return lvl === 'high' ? 20 : lvl === 'caution' ? 4 : 0; },
    });
    items = mix(rankedPosts, rankedMarket);
  } else if (o.tab !== 'market') items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  // Trộn xong thì xếp lại: khớp sát hơn lên trước, trong mỗi nhóm giữ nguyên thứ tự.
  const words = wordsOf(o.q);
  if (words.length && o.tab !== 'market') {
    const hit = new Map(items.map((p) => [p, fitOf(p.listing?.title ?? p.content, `${p.listing ? `${p.listing.title} ${getCategory(p.listing.category)?.nameVi}` : ''} ${p.content}`, o.q, words)]));
    items.sort((a, b) => hit.get(b) - hit.get(a));
  }
  const total = posts.total + listings.total;
  return { items: await withAnswers(items.slice(0, end)), total, hasMore: total > end && end < 500 };
}
export async function listMyPosts() {
  const me = requireUser();
  // Gồm cả bài bị quản trị viên ẩn, để chủ bài biết và xóa được.
  return toPosts(await api.select('posts', [['select', POST], ['or', ownedBy('author_id', me.id, await myAnon())], ['post_type', 'eq.community'], ['order', 'created_at.desc'], ['limit', 200]]));
}

async function savePost(id, input) {
  assertValid(validatePost(input));
  // Ẩn danh chỉ có chữ: đường dẫn ảnh tải lên mang mã tài khoản, sẽ lộ người đăng.
  if (input.anonymous) { await api.rpc('save_anon_post', { p_id: id, p_topic: input.topic, p_content: input.content }); return; }
  const mediaOf = async () => (await api.select('post_media', [['select', 'storage_path'], ['post_id', `eq.${id}`]])).map((m) => m.storage_path);
  const before = await mediaOf();
  await storeWithPhotos('post-images', input.media, async (paths) => {
    await api.rpc('save_post', { p_id: id, p_topic: input.topic, p_content: input.content, p_visibility: input.visibility, p_images: paths });
    await dropFiles('post-images', before.filter((p) => !paths.includes(p)));
  });
}
export async function createPost(input) {
  requireUser();
  const id = input.draftId ?? crypto.randomUUID();
  await savePost(id, input);
  return { id };
}
export async function updatePost(id, input) {
  const post = await getPost(id);
  requireUser(); // phiên hết hạn giữa lúc đọc thì đọc như khách: mời đăng nhập lại, đừng báo "không phải bài của bạn"
  if (!post) throw new Error(t('error.postGone'));
  if (!post.isMine) throw new Error(t('error.ownPostOnly'));
  await savePost(id, { ...input, anonymous: post.isAnon });
}
export async function deletePost(id) {
  requireUser();
  const drop = toDrop(id, (await api.select('post_media', [['select', 'storage_path'], ['post_id', `eq.${id}`]])).map((m) => m.storage_path));
  requireUser(); // phiên hết hạn giữa lúc đọc thì mời đăng nhập lại
  // Không xóa được dòng nào mà bài cũng không còn: lần trước đã xóa xong, chỉ mất câu trả lời.
  if (!await api.remove('posts', [['id', `eq.${id}`]]) && await getPost(id)) throw new Error(t('error.ownPostOnly'));
  await drop('post-images');
  if (hasFeature('video')) sweepVideos(); // video của bài vừa mất theo
}
export async function toggleLike(id, on) {
  await toggleLink('post_likes', 'post_id', id, on);
  const post = await getPost(id);
  if (!post) throw new Error(t('error.postGone'));
  return post;
}

/* Bình luận: hai tầng. Trả lời một câu trả lời sẽ nằm chung dưới bình luận gốc. */
const toComment = (c, follows, anon) => ({ id: c.id, postId: c.post_id, parentId: c.parent_id, content: c.content, status: c.status, createdAt: c.created_at, author: personAuthor(c.author_id, c.author, follows), isMine: c.author_id === getUser()?.id || Boolean(anon?.has(c.id)) });
// Tin đăng có một dòng tương ứng trong bảng bài viết; bình luận gắn vào dòng đó.
async function postIdOf(id) {
  if (!id.startsWith(LISTING_PREFIX)) return isId(id) ? id : null;
  const listing = id.slice(LISTING_PREFIX.length);
  return isId(listing) ? (await api.select('posts', [['select', 'id'], ['listing_id', `eq.${listing}`]]))[0]?.id ?? null : null;
}
export async function listComments(postId) {
  const id = await postIdOf(postId);
  if (!id) return [];
  const [rows, follows, blocks, anon] = await Promise.all([api.select('post_comments', [['select', COMMENT], ['post_id', `eq.${id}`], ['order', 'created_at.asc'], ['limit', 1000]]), followSet(), blockSet(), myAnon()]);
  const all = rows.map((c) => ({ ...toComment(c, follows, anon), canBlock: Boolean(getUser()) && c.author_id !== getUser().id && c.author_id !== ANON, isBlocked: blocks.has(c.author_id) }));
  return all.filter((c) => !c.parentId).map((c) => ({ ...c, replies: all.filter((r) => r.parentId === c.id && r.status === 'published') }))
    .filter((c) => c.status === 'published' || c.replies.length);
}
/** clientId: mã của lần viết này, để gửi lại sau khi mất mạng không tạo bình luận trùng. */
export async function addComment({ postId, parentId = null, content, clientId = crypto.randomUUID(), anonymous = false }) {
  const me = requireUser();
  const text = content.trim();
  if (!text) throw new Error(t('error.emptyComment'));
  if (text.length > LIMITS.comment) throw new Error(t('error.maxComment', { n: LIMITS.comment }));
  const id = await postIdOf(postId);
  requireUser(); // tin đăng phải đọc trước để tìm bài; phiên hết hạn đúng lúc đó thì mời đăng nhập lại
  if (!id) throw new Error(t('error.postGone'));
  try {
    if (anonymous) return { id: await api.rpc('add_anon_comment', { p_post: id, p_parent: parentId, p_content: text, p_client: clientId }) };
    return await api.insert('post_comments', { post_id: id, author_id: me.id, parent_id: parentId, content: text, client_id: clientId }, { returning: 'id' });
  } catch (error) {
    if (error.code === '23505') { // lần gửi trước đã tới nơi dù máy này báo lỗi
      const [old] = await api.select('post_comments', [['select', 'id,content'], ['author_id', `eq.${me.id}`], ['client_id', `eq.${clientId}`]]);
      if (old && old.content !== text) throw new api.ApiError(t('comment.sentBefore'), { code: 'sent-before' }); // người dùng đã sửa chữ sau đó
      return old;
    }
    if (error.code === '23514') throw new Error(t('error.commentGone'));
    if (error.code === '42501') throw new Error(t('error.postGone'));
    throw error;
  }
}
export async function deleteComment(id) {
  requireUser();
  try { await api.rpc('delete_comment', { p_comment: id }); } catch (error) {
    // Database từ chối cả bình luận đã xóa rồi. Không còn hiện nữa tức là lần trước đã xóa xong, chỉ mất câu trả lời.
    if (error.code !== '42501' || (await api.select('post_comments', [['select', 'id'], ['id', `eq.${id}`], ['status', 'eq.published']])).length) throw error;
  }
}

/* Báo cáo */
export async function reportContent({ targetType, targetId, reason, details = '' }) {
  const me = requireUser();
  if (!REPORT_REASONS[reason]) throw new Error(t('error.chooseReason'));
  if (reason === 'other' && !details.trim()) throw new Error(t('error.reasonDetails'));
  try {
    await api.insert('reports', { reporter_id: me.id, target_type: targetType, target_id: targetId, reason, details: details.trim().slice(0, LIMITS.report) || null });
  } catch (error) {
    if (error.code === '23505') throw new Error(t('error.alreadyReported'));
    if (error.code === '23514') throw new Error(t('error.cannotReport'));
    throw error;
  }
}
export async function listMyReports() {
  const me = requireUser();
  return (await api.select('reports', [['select', 'id,target_type,target_id,reason,details,status,created_at'], ['reporter_id', `eq.${me.id}`], ['order', 'created_at.desc'], ['limit', 100]]))
    .map((r) => ({ id: r.id, targetType: r.target_type, targetId: r.target_id, reason: r.reason, details: r.details ?? '', status: r.status, createdAt: r.created_at }));
}
