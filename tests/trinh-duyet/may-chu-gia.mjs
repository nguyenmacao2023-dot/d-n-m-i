// Supabase giả, có trạng thái, nằm trong bộ nhớ của bài thử. Trả lời đúng hình dạng PostgREST, Auth, Storage và Realtime mà js/services/** dùng,
// và làm lại các quy tắc trong supabase/migrations mà giao diện dựa vào (ai xem được gì, đếm, thông báo, yêu cầu trò chuyện).
// Bảng, cột, bộ lọc hay hàm chưa có ở đây: ghi vào `unsupported` và trả lỗi 501, bài thử hỏng. Không bao giờ trả rỗng im lặng.
// Đây KHÔNG phải bằng chứng RLS thật đúng: phần đó do supabase/tests kiểm trên Postgres.
import { randomUUID } from 'node:crypto';
import { Unsupported, compare, readColumn, parseFilter, parseLogic } from './bo-loc.mjs';
import { summarize, readReport, JOBS, JOB_AREAS } from '../../js/core/luong-nghe.js'; // phép tính gộp của Lương thật của nghề mình: bộ giả và chế độ Xem thử dùng chung, database thật tính bằng SQL

export const PRODUCTION = 'oblkqkabncxrkmldsckv.supabase.co';
export const STAGING = 'orxwmpcytgmdqzpwbwqy.supabase.co';
export const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().replace('Z', '+00:00');
const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
/** Mã khôi phục của mọi tài khoản có sẵn, và mã mới máy chủ giả phát ra. Mỗi mã chỉ dùng được một lần. */
export const CODE = 'MACAU-KHP2H-UC345-SEN67';
export const NEW_CODE = 'ABCDE-FGHIJ-KLMNO-PQRST';
export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

class DbError extends Error { constructor(code, message = code, status = null) { super(message); this.code = code; this.status = status; } }
const scamPhone = (text) => { const v = String(text ?? '').replace(/[\s.()-]/g, ''); if (!/^\+(853\d{8}|84[1-9]\d{8,9}|86[1-9]\d{9,10}|852[2-9]\d{7})$/.test(v)) throw new DbError('22023'); return v; };
const scamHint = (phone) => `${/^\+(?:853|852|84|86)/.exec(phone)[0]} •••${phone.slice(-3)}`;
const STATUS = { 23505: 409, 42501: 403, PT429: 429, PGRST202: 404 };

/* Cột có thật của từng bảng (supabase/schema.sql và migrations). Hỏi cột khác là lỗi. */
const COLUMNS = Object.fromEntries(Object.entries({
  profiles: 'id display_name avatar_url bio is_public follower_count following_count preferred_currency created_at cover_url home_area hometown job_field languages',
  public_authors: 'id display_name avatar_url is_public role',
  stores: 'id owner_id name store_type description logo_url cover_url area address latitude longitude opening_hours is_verified follower_count phone whatsapp zalo_url messenger_url facebook_url tiktok_url website_url is_hidden created_at area_only today_note today_at price_list gallery verify_asked_at boost_until boost_day', // supabase/proposals/merchant_pages.sql
  listings: 'id owner_id store_id category_id title description price currency price_unit price_group pay_month area is_available is_featured is_hidden favorite_count status published_at expires_at created_at category_data search_text',
  listing_images: 'listing_id storage_path sort_order', favorites: 'user_id listing_id created_at', store_follows: 'user_id store_id created_at', user_follows: 'follower_id following_id created_at',
  posts: 'id author_id post_type topic content listing_id visibility status like_count comment_count created_at edited_at search_text', post_media: 'post_id storage_path sort_order', post_likes: 'user_id post_id created_at',
  post_comments: 'id post_id parent_id author_id content status client_id created_at', notifications: 'id recipient_id actor_id type post_id comment_id read_at created_at',
  reports: 'id reporter_id target_type target_id reason details status created_at', user_blocks: 'blocker_id blocked_id created_at',
  messages: 'id conversation_id sender_id body image_path media_path media_kind media_seconds place read_at created_at client_id',
  merchant_requests: 'id user_id shop_name about status reply created_at', store_stats: 'store_id day views contacts directions langs', places: 'id user_id name kind about area address latitude longitude checked_at status reply created_at photo ask seen_at kind_text price hours owner_id is_home',
  saved_searches: 'user_id hash rule created_at', // supabase/proposals/saved_searches.sql
  thuc_don: 'store_id currency items checked_at updated_at', // supabase/proposals/thuc_don.sql
  videos: 'id owner_id listing_id post_id key mime size seconds ready created_at', // supabase/proposals/video.sql
}).map(([table, list]) => [table, new Set(list.split(' '))]));

/* Quan hệ để nhúng: [bảng đích, cột ở bảng này, cột ở bảng đích, nhiều dòng?] */
const LINKS = {
  favorites: { listings: ['listings', 'listing_id', 'id'] },
  listings: { listing_images: ['listing_images', 'id', 'listing_id', true], public_authors: ['public_authors', 'owner_id', 'id'], stores: ['stores', 'store_id', 'id'], posts: ['posts', 'id', 'listing_id'] },
  posts: { public_authors: ['public_authors', 'author_id', 'id'], post_media: ['post_media', 'id', 'post_id', true], listings: ['listings', 'listing_id', 'id'], post_comments: ['post_comments', 'id', 'post_id', true] },
  post_comments: { public_authors: ['public_authors', 'author_id', 'id'] },
  notifications: { public_authors: ['public_authors', 'actor_id', 'id'], posts: ['posts', 'post_id', 'id'], post_comments: ['post_comments', 'comment_id', 'id'] },
};
const splitTop = (text) => { const out = []; let depth = 0; let from = 0; [...text].forEach((ch, i) => { if (ch === '(') depth += 1; if (ch === ')') depth -= 1; if (ch === ',' && !depth) { out.push(text.slice(from, i)); from = i + 1; } }); return [...out, text.slice(from)].filter(Boolean); };

export function createServer({ categories = {} } = {}) {
  const db = Object.fromEntries([...Object.keys(COLUMNS).filter((t) => t !== 'public_authors'), 'conversations', 'pairs', 'contacts', 'files', 'sen_wrong', 'shots', 'scam_reports', 'scam_disputes', 'place_claims', 'luong_nghe', 'friendships', 'friend_codes'].map((t) => [t, []]));
  const accounts = new Map(); // id -> { username, password, role, email, hasRecovery, code, acceptsCalls }
  const tokens = new Map(); // access token -> id
  const refreshTokens = new Map();
  const partner = new Map(); // access token -> refresh token của cùng phiên
  const sockets = new Set();
  const unsupported = [];
  const log = [];
  const faults = [];
  let clock = Date.now(); // thời điểm sau luôn lớn hơn thời điểm trước, như clock_timestamp()
  const now = () => { clock = Math.max(clock + 1, Date.now()); return iso(clock); };

  /* ---- Người dùng ---- */
  const roleOf = (user) => accounts.get(user)?.role ?? 'user';
  function addUser({ id: user = randomUUID(), username, password = `mat-khau-${username}`, name, role = 'user', isPublic = true, bio = '' }) {
    accounts.set(user, { username, password, role, email: `${username}@tai-khoan.test`, hasRecovery: true, code: CODE, acceptsCalls: true });
    db.profiles.push({ id: user, display_name: name ?? username, avatar_url: null, bio, is_public: isPublic, follower_count: 0, following_count: 0, preferred_currency: 'MOP', created_at: iso(Date.now() - 40 * DAY), cover_url: null, home_area: null, hometown: null, job_field: null, languages: [] });
    return user;
  }
  const profile = (user) => db.profiles.find((p) => p.id === user);
  function openSession(user) {
    const access = `gia-truy-cap-${randomUUID()}`;
    const again = `gia-lam-moi-${randomUUID()}`;
    tokens.set(access, user);
    refreshTokens.set(again, user);
    partner.set(access, again);
    const a = accounts.get(user);
    return { access_token: access, refresh_token: again, expires_in: 3600, token_type: 'bearer', user: { id: user, email: a.email, app_metadata: { username: a.username, providers: ['email'] } } };
  }
  /** Giá trị cho localStorage 'ctm17:auth', để vào thẳng mà không qua form. */
  const storedSession = (user) => { const s = openSession(user); return { access_token: s.access_token, refresh_token: s.refresh_token, expiresAt: Date.now() + 3600000, user: { id: user, email: s.user.email, username: accounts.get(user).username, hasPassword: true } }; };
  /** Máy chủ hủy mọi phiên của người này, như khi đổi mật khẩu trên máy khác. */
  const revoke = (user) => { for (const map of [tokens, refreshTokens]) for (const [k, v] of map) if (v === user) map.delete(k); };

  const PRESS = '00000000-0000-4000-8000-0000000000c1';
  const near = []; const tips = []; const snap = (v, step) => Math.round(v / step) * step;
  const boss = (me) => { if (roleOf(me) !== 'admin') throw new DbError('42501'); };
  const tonguesOn = () => { if (!state.hasTongues) throw new DbError('PGRST202', 'Could not find the function'); };
  const setTongues = (id, list) => { const clean = ['vi', 'id', 'tl', 'en', 'zh'].filter((x) => (list ?? []).includes(x)); if ((list ?? []).some((x) => !['vi', 'id', 'tl', 'en', 'zh'].includes(x))) throw new DbError('22023'); if (clean.length) state.tongues[id] = clean; else delete state.tongues[id]; return clean; };
  const claimsOn = () => { if (!state.hasClaims) throw new DbError('PGRST202', 'Could not find the function'); };
  /* Cửa hàng gắn với một yêu cầu nhận quán: cửa hàng đã chọn, không thì cửa hàng đầu tiên chưa ẩn của người đó (private.claim_store). */
  const claimStore = (c) => (db.stores.find((s) => s.id === c.store_id && s.owner_id === c.user_id && !s.is_hidden) ?? db.stores.find((s) => s.owner_id === c.user_id && !s.is_hidden))?.id ?? null;
  const posts = () => db.posts.filter((p) => p.author_id === PRESS).map((p) => ({ id: p.id, text: p.content, created_at: p.created_at, like_count: 0, comment_count: 0 })).reverse();
  const palOf = (x, me) => x.pals?.find((p) => p.user_id === me)?.state ?? '';
  const exactNear = (x, me) => x.is_live && !x.is_paused && (x.user_id === me || x.is_open || palOf(x, me) === 'yes');
  const pairKey = (a, b) => (a < b ? [a, b] : [b, a]);
  const isFriend = (a, b) => { if (!a || !b || a === b) return false; const [low, high] = pairKey(a, b); return db.friendships.some((f) => f.status === 'accepted' && f.low === low && f.high === high); };
  const openFriendChat = (a, b) => { const p = pairOf(a, b); if (p) p.status = 'accepted'; else db.pairs.push({ a, b, requester: a, status: 'accepted', sent: 0 }); };
  const friendSet = (u) => new Set(db.friendships.filter((f) => f.status === 'accepted' && (f.low === u || f.high === u)).map((f) => (f.low === u ? f.high : f.low)));
  const mutualCount = (a, b) => { if (!a || !b || a === b || blocked(a, b)) return 0; const fa = friendSet(a); return [...friendSet(b)].filter((x) => fa.has(x)).length; };
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const makeFriendCode = () => { let out = ''; for (let i = 0; i < 10; i += 1) out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; return out; };
  const canNear = (x, me) => x.user_id === me || (!x.held && !blocked(x.user_id, me) && (x.is_all || palOf(x, me) === 'yes' || (x.is_friends && isFriend(me, x.user_id)) || (!x.is_pick && !x.is_friends && db.user_follows.some((f) => f.follower_id === me && f.following_id === x.user_id))));
  const nearOf = (x, me) => { const n = near.find((y) => y.id === x); if (!n || !canNear(n, me)) throw new DbError('P0002'); return n; };

  /* supabase/functions/account: checkPassword. Trả về mã lỗi hoặc null. */
  const COMMON = ['12345678', '123456789', '1234567890', '11111111', '00000000', '88888888', 'password', 'matkhau', 'qwertyui', 'abc12345', 'abcd1234', 'iloveyou'];
  function passwordProblem(value, name) {
    const password = typeof value === 'string' ? value : '';
    if ([...password].length < 8) return 'password_short';
    if (Buffer.byteLength(password) > 72) return 'password_long';
    const low = password.toLowerCase();
    return (name.length > 4 ? low.includes(name) : low === name) || new Set(low).size < 3 || COMMON.some((c) => low === c || low === `${c}123`) ? 'password_weak' : null;
  }
  /** Xóa tài khoản: mọi dòng có dấu vết của người đó mất theo (on delete cascade), số đếm của người khác được tính lại, tệp trong kho bị xóa. Xem supabase/tests/90_delete_account_test.sql. */
  function dropUser(user) {
    revoke(user);
    accounts.delete(user);
    const mine = db.listings.filter((l) => l.owner_id === user).map((l) => l.id);
    const shops = db.stores.filter((x) => x.owner_id === user).map((x) => x.id);
    const talks = db.conversations.filter((c) => inTalk(c, user)).map((c) => c.id);
    db.favorites.filter((f) => f.user_id === user).forEach((f) => { const l = listingOf(f.listing_id); if (l) l.favorite_count -= 1; });
    db.store_follows.filter((f) => f.user_id === user).forEach((f) => { const x = db.stores.find((y) => y.id === f.store_id); if (x) x.follower_count -= 1; });
    db.user_follows.filter((f) => [f.follower_id, f.following_id].includes(user)).forEach((f) => { if (f.follower_id === user) profile(f.following_id).follower_count -= 1; else profile(f.follower_id).following_count -= 1; });
    db.post_likes.filter((k) => k.user_id === user).forEach((k) => { const p = db.posts.find((y) => y.id === k.post_id); if (p) p.like_count -= 1; });
    const said = db.post_comments.filter((c) => c.author_id === user).map((c) => c.id);
    db.post_comments.filter((c) => (said.includes(c.id) || said.includes(c.parent_id)) && c.status === 'published').forEach((c) => { const p = db.posts.find((y) => y.id === c.post_id); if (p) p.comment_count -= 1; });
    db.post_comments = db.post_comments.filter((c) => !said.includes(c.id) && !said.includes(c.parent_id));
    dropPosts((p) => p.author_id === user || mine.includes(p.listing_id));
    for (const t of ['favorites', 'listing_images', 'contacts']) db[t] = db[t].filter((x) => !mine.includes(x.listing_id));
    db.listings = db.listings.filter((l) => l.owner_id !== user);
    db.stores = db.stores.filter((x) => x.owner_id !== user);
    for (const t of ['store_follows', 'store_stats']) db[t] = db[t].filter((x) => !shops.includes(x.store_id));
    for (const [t, ...keys] of [['favorites', 'user_id'], ['store_follows', 'user_id'], ['user_follows', 'follower_id', 'following_id'], ['post_likes', 'user_id'], ['notifications', 'recipient_id', 'actor_id'], ['reports', 'reporter_id'], ['user_blocks', 'blocker_id', 'blocked_id'], ['merchant_requests', 'user_id'], ['saved_searches', 'user_id'], ['luong_nghe', 'user_id'], ['pairs', 'a', 'b'], ['personal_pins', 'user_id'], ['group_members', 'user_id'], ['group_posts', 'author_id'], ['group_meetup_rsvps', 'user_id'], ['group_pins', 'shared_by'], ['group_reports', 'reporter_id'], ['paper_reminders', 'user_id'], ['rate_alert_subs', 'user_id'], ['friendships', 'low', 'high'], ['friend_codes', 'user_id']]) {
      if (Array.isArray(db[t])) db[t] = db[t].filter((x) => !keys.some((k) => x[k] === user));
    }
    if (Array.isArray(db.groups)) {
      const goneGroups = new Set(db.groups.filter((g) => g.owner_id === user).map((g) => g.id));
      db.groups = db.groups.filter((g) => g.owner_id !== user);
      const goneMeetups = new Set((db.group_meetups ?? []).filter((m) => m.creator_id === user || goneGroups.has(m.group_id)).map((m) => m.id));
      if (Array.isArray(db.group_members)) db.group_members = db.group_members.filter((m) => !goneGroups.has(m.group_id));
      if (Array.isArray(db.group_posts)) db.group_posts = db.group_posts.filter((p) => !goneGroups.has(p.group_id));
      if (Array.isArray(db.group_meetups)) db.group_meetups = db.group_meetups.filter((m) => !goneMeetups.has(m.id));
      if (Array.isArray(db.group_meetup_rsvps)) db.group_meetup_rsvps = db.group_meetup_rsvps.filter((r) => !goneMeetups.has(r.meetup_id));
      if (Array.isArray(db.group_pins)) db.group_pins = db.group_pins.filter((p) => !goneGroups.has(p.group_id));
    }
    const sent = db.messages.filter((m) => talks.includes(m.conversation_id)).flatMap((m) => [m.image_path, m.media_path]); // tệp người kia gửi trong các cuộc đó cũng không còn ai xem được
    db.files = db.files.filter((f) => !(['chat-images', 'chat-media'].includes(f.bucket) && sent.includes(f.path)));
    db.messages = db.messages.filter((m) => !talks.includes(m.conversation_id));
    db.conversations = db.conversations.filter((c) => !talks.includes(c.id));
    db.files = db.files.filter((f) => f.owner !== user);
    db.profiles = db.profiles.filter((p) => p.id !== user);
  }

  /* ---- Ai xem được dòng nào ---- */
  const isAdmin = (me) => roleOf(me) === 'admin';
  const shown = (l) => l?.status === 'published' && !l.is_hidden;
  const listingOf = (x) => db.listings.find((l) => l.id === x);
  const canViewPost = (p, me) => Boolean(p) && (isAdmin(me) || (p.author_id === me && p.status !== 'deleted') || (p.status === 'published' && (p.post_type === 'listing' ? shown(listingOf(p.listing_id)) : p.visibility === 'public' ? profile(p.author_id)?.is_public : p.visibility === 'followers' ? db.user_follows.some((f) => f.follower_id === me && f.following_id === p.author_id) : p.visibility === 'friends' && isFriend(me, p.author_id))));
  const inTalk = (c, me) => Boolean(me) && [c?.buyer_id, c?.seller_id].includes(me);
  // supabase/proposals/authors_private.sql: khách chỉ thấy tên, ảnh, vai trò của người có hồ sơ công khai VÀ đang có nội dung khách xem được.
  const guestSees = (id) => Boolean(profile(id)?.is_public) && (db.listings.some((l) => l.owner_id === id && shown(l)) || db.posts.some((p) => p.author_id === id && p.post_type === 'community' && p.status === 'published' && p.visibility === 'public')
    || db.stores.some((x) => x.owner_id === id && !x.is_hidden) || db.post_comments.some((c) => c.author_id === id && c.status === 'published' && canViewPost(db.posts.find((p) => p.id === c.post_id), null)));
  const named = (id, me) => Boolean(me) || !state.hasPrivateAuthors || guestSees(id);
  const READ = {
    profiles: (r, me) => (r.is_public && named(r.id, me)) || r.id === me || isAdmin(me) || isFriend(me, r.id), public_authors: () => true, stores: (r, me) => !r.is_hidden || r.owner_id === me || isAdmin(me),
    listings: (r, me) => shown(r) || r.owner_id === me || isAdmin(me), listing_images: (r, me) => READ.listings(listingOf(r.listing_id), me),
    favorites: (r, me) => r.user_id === me, store_follows: (r, me) => r.user_id === me, user_follows: (r, me) => [r.follower_id, r.following_id].includes(me), post_likes: (r, me) => r.user_id === me,
    posts: canViewPost, post_media: (r, me) => canViewPost(db.posts.find((p) => p.id === r.post_id), me), post_comments: (r, me) => canViewPost(db.posts.find((p) => p.id === r.post_id), me) && (r.status !== 'hidden' || r.author_id === me || isAdmin(me)),
    notifications: (r, me) => r.recipient_id === me, reports: (r, me) => r.reporter_id === me, user_blocks: (r, me) => r.blocker_id === me, messages: (r, me) => inTalk(db.conversations.find((c) => c.id === r.conversation_id), me),
    store_stats: (r, me) => isAdmin(me) || db.stores.some((x) => x.id === r.store_id && x.owner_id === me),
    videos: (r, me) => READ.listings(listingOf(r.listing_id) ?? {}, me) || canViewPost(db.posts.find((p) => p.id === r.post_id), me),
    thuc_don: (r, me) => READ.stores(db.stores.find((x) => x.id === r.store_id) ?? { is_hidden: true }, me),
    saved_searches: (r, me) => r.user_id === me, merchant_requests: (r, me) => r.user_id === me, places: (r) => r.status === 'approved' && !r.is_hidden,
  };
  const NEED_LOGIN = new Set(['favorites', 'store_follows', 'user_follows', 'post_likes', 'notifications', 'reports', 'user_blocks', 'messages', 'merchant_requests', 'saved_searches']);
  function rowsOf(table, me) {
    if (!COLUMNS[table]) throw new Unsupported(`bảng ${table}`);
    if (table === 'saved_searches' && !state.hasSearches) throw new DbError('PGRST205', 'Could not find the table', 404);
    if (NEED_LOGIN.has(table) && !me) throw new DbError('42501', `permission denied for table ${table}`, 401);
    const all = table === 'public_authors' ? db.profiles.map((p) => (named(p.id, me) ? { id: p.id, display_name: p.display_name, avatar_url: (p.is_public || p.id === me || isAdmin(me) || isFriend(me, p.id)) ? p.avatar_url : null, is_public: p.is_public, role: roleOf(p.id) } : { id: p.id, display_name: null, avatar_url: null, is_public: p.is_public, role: 'user' })) : db[table];
    return all.filter((r) => READ[table](r, me)).map((r) => (table === 'listings' ? { ...r, price_group: r.price === null ? 9 : { MOP: 1, VND: 2, HKD: 3, CNY: 4 }[r.currency] ?? 5, pay_month: payMonth(r), search_text: fold(`${r.title} ${r.description} ${categories[r.category_id] ?? ''}`) }
      : table === 'posts' ? { ...r, search_text: fold(r.content) } : r));
  }

  /* ---- Đọc tham số PostgREST ---- */
  /* Cột pay_month của supabase/proposals/salary_unit.sql: lương tin việc làm quy về một tháng. state.hasPayMonth = false: database chưa chạy tệp đó (như Production lúc này), hỏi tới cột là lỗi. */
  const payMonth = (r) => (r.category_id !== 'viec-lam' || r.price === null ? null : Math.round(r.price * ({ 'giờ': 208, 'ngày': 26, 'tuần': 52 / 12 }[r.category_data?.payPer] ?? 1) * 100) / 100);
  const cell = (table, row, column) => { if (column === 'pay_month' && !state.hasPayMonth) throw new DbError('42703', 'column listings.pay_month does not exist', 400);
    if (table === 'store_stats' && column === 'langs' && !state.hasLangs) throw new DbError('42703', 'column store_stats.langs does not exist', 400); /* bao_cao_quan.sql chưa chạy */
    return readColumn(row, column, (name) => COLUMNS[table].has(name)); };
  const valueOf = (table, row, column) => cell(table, row, column).value;
  const sorted = (table, rows, order) => {
    const keys = order.split(',').map((x) => { const [column, dir = 'asc', extra] = x.split('.'); if (extra || !['asc', 'desc'].includes(dir)) throw new Unsupported(`order=${order}`); return [column, dir === 'asc' ? 1 : -1]; });
    return [...rows].sort((a, b) => { for (const [column, dir] of keys) { const [x, y] = [valueOf(table, a, column), valueOf(table, b, column)]; const c = x === y ? 0 : x === null || x === undefined ? 1 : y === null || y === undefined ? -1 : compare(x, y); if (c) return c * dir; } return 0; });
  };
  function query(table, params, me) {
    const inner = {};
    let rows = rowsOf(table, me);
    let order = null; let limit = Infinity; let select = '*';
    const keep = (check) => {
      const names = new Set();
      check((column) => { names.add(column); return { value: null, kind: 'column' }; }); // không còn dòng nào thì hỏi sai cột vẫn phải báo
      names.forEach((column) => valueOf(table, {}, column));
      rows = rows.filter((r) => check((column) => cell(table, r, column)) === true);
    };
    for (const [key, value] of params) {
      const nested = /^(\w+)\.(\w+)$/.exec(key);
      if (key === 'select') select = value;
      else if (key === 'order') order = value;
      else if (key === 'limit') limit = Number(value);
      else if (/^(not\.)?(or|and)$/.test(key)) keep(parseLogic(key, value)); // nhiều or cùng lúc thì dòng phải qua hết
      else if (nested) (inner[nested[1]] ??= []).push([nested[2], value]);
      else keep(parseFilter(key, value));
    }
    const fields = pick(table, select, inner, me);
    if (Object.keys(inner).length) throw new Unsupported(`điều kiện cho phần nhúng không có trong select: ${Object.keys(inner)}`);
    const total = rows.length;
    if (order) rows = sorted(table, rows, order);
    return { rows: rows.slice(0, limit).map((r) => Object.fromEntries(fields.map((f) => f(r)))), raw: rows, total };
  }
  function pick(table, select, inner, me) {
    return splitTop(select).map((item) => {
      const embed = /^(?:(\w+):)?(\w+)(?:!(\w+))?\((.*)\)$/s.exec(item);
      const path = /^(\w+):(\w+->.+)$/.exec(item); // bí danh:cột->khóa
      if (path) { valueOf(table, {}, path[2]); return (r) => [path[1], valueOf(table, r, path[2]) ?? null]; }
      if (!embed) { if (item === '*' || !COLUMNS[table].has(item)) throw new Unsupported(`select ${table}.${item}`); return (r) => [item, r[item] ?? null]; }
      const [, alias, name, , columns] = embed;
      const link = LINKS[table]?.[name];
      if (!link) throw new Unsupported(`nhúng ${table} → ${name}`);
      const [target, mine, theirs, many] = link;
      const key = alias ?? name;
      const extra = inner[key] ?? [];
      delete inner[key];
      return (r) => { const found = r[mine] ? query(target, [[theirs, `eq.${r[mine]}`], ...extra, ['select', columns]], me).rows : []; return [key, many ? found : found[0] ?? null]; };
    });
  }

  /* ---- Việc database tự làm khi có thay đổi ---- */
  const notify = (recipient, actor, type, more = {}) => { if (recipient) db.notifications.push({ id: randomUUID(), recipient_id: recipient, actor_id: actor, type, post_id: null, comment_id: null, read_at: null, created_at: now(), ...more }); };
  const forget = (test_) => { db.notifications = db.notifications.filter((n) => !test_(n)); };
  const blocked = (a, b) => db.user_blocks.some((x) => (x.blocker_id === a && x.blocked_id === b) || (x.blocker_id === b && x.blocked_id === a));
  function stampListing(l, before = null) {
    if (l.status === 'published') {
      if (before && before.status !== 'published' && before.expires_at && Date.parse(before.expires_at) <= Date.now()) l.published_at = now();
      l.published_at ??= now();
      if (l.store_id || l.category_id === 'tin-tuc-luat') l.expires_at = null;
      else if (!l.expires_at || (before && before.status !== 'published')) l.expires_at = iso(Date.now() + 60 * DAY);
      if (!db.posts.some((p) => p.listing_id === l.id)) {
        const post = { id: randomUUID(), author_id: l.owner_id, post_type: 'listing', topic: null, content: '', listing_id: l.id, visibility: 'public', status: 'published', like_count: 0, comment_count: 0, created_at: now(), edited_at: null };
        db.posts.push(post);
        const fans = l.store_id ? db.store_follows.filter((f) => f.store_id === l.store_id).map((f) => f.user_id) : db.user_follows.filter((f) => f.following_id === l.owner_id).map((f) => f.follower_id);
        fans.filter((u) => u !== l.owner_id && !blocked(u, l.owner_id)).forEach((u) => notify(u, l.owner_id, 'listing_new', { post_id: post.id }));
      }
    }
    const post = db.posts.find((p) => p.listing_id === l.id);
    if (before && (before.status !== l.status || before.expires_at !== l.expires_at)) forget((n) => n.post_id === post?.id && ['listing_expiring', 'listing_expired'].includes(n.type));
    if (before?.status === 'published' && l.status !== 'published') forget((n) => n.post_id === post?.id && n.type === 'listing_new');
  }
  function addListing(l) {
    const row = { id: randomUUID(), store_id: null, description: 'Mô tả đủ dài của tin này.', price: null, currency: 'MOP', price_unit: null, area: null, is_available: true, is_featured: false, is_hidden: false, favorite_count: 0, status: 'published', published_at: null, expires_at: null, created_at: now(), category_data: {}, ...l };
    const { images = [], phone = '+853 6200 0000', ...rest } = row;
    db.listings.push(rest);
    stampListing(rest);
    db.contacts.push({ listing_id: rest.id, phone, whatsapp: null });
    images.forEach((path, i) => { db.files.push({ bucket: 'listing-images', path, owner: rest.owner_id }); db.listing_images.push({ listing_id: rest.id, storage_path: path, sort_order: i }); });
    return rest.id;
  }
  const addStore = (s) => { const row = { id: randomUUID(), store_type: 'Quán ăn', description: '', logo_url: null, cover_url: null, area: 'taipa', address: 'Rua do Cunha 1', latitude: null, longitude: null, opening_hours: {}, is_verified: false, follower_count: 0, phone: '+853 6300 0000', whatsapp: null, zalo_url: null, messenger_url: null, facebook_url: null, tiktok_url: null, website_url: null, is_hidden: false, created_at: now(), area_only: false, today_note: null, today_at: null, price_list: [], gallery: [], verify_asked_at: null, boost_until: null, boost_day: null, ...s }; db.stores.push(row); return row.id; };
  const calls = []; // cuộc gọi thật giữa hai người trong bài thử: { id, conversation_id, from, to, offer, answer, status }
  const rings = []; // cuộc gọi đang đổ chuông tới người mở ứng dụng: { id, conversation_id, offer }
  const addPost = (p) => { const row = { id: randomUUID(), post_type: 'community', topic: 'share', content: '', listing_id: null, visibility: 'public', status: 'published', like_count: 0, comment_count: 0, created_at: now(), edited_at: null, ...p }; db.posts.push(row); return row.id; };

  const TABLE_KEYS = { favorites: ['user_id', 'listing_id'], store_follows: ['user_id', 'store_id'], user_follows: ['follower_id', 'following_id'], post_likes: ['user_id', 'post_id'], user_blocks: ['blocker_id', 'blocked_id'], saved_searches: ['user_id', 'hash'] };
  const OWNER = { saved_searches: 'user_id', favorites: 'user_id', store_follows: 'user_id', user_follows: 'follower_id', post_likes: 'user_id', user_blocks: 'blocker_id', post_comments: 'author_id', reports: 'reporter_id' };
  const TARGET_OWNER = {
    listing: (x) => { const l = listingOf(x); return shown(l) ? l.owner_id : null; }, store: (x) => db.stores.find((s) => s.id === x)?.owner_id, profile: (x) => profile(x)?.id, post: (x, me) => { const p = db.posts.find((y) => y.id === x); return canViewPost(p, me) ? p.author_id : null; },
    comment: (x) => db.post_comments.find((c) => c.id === x && c.status === 'published')?.author_id, place: (x) => db.places.find((p) => p.id === x)?.user_id,
    message: (x, me) => { const m = db.messages.find((y) => y.id === x); return m && READ.messages(m, me) ? m.sender_id : null; }, conversation: (x, me) => { const c = db.conversations.find((y) => y.id === x); return inTalk(c, me) ? (c.buyer_id === me ? c.seller_id : c.buyer_id) : null; },
  };
  function insert(table, body, me, ignore) {
    if (!OWNER[table]) throw new Unsupported(`thêm dòng vào ${table}`);
    const extra = Object.keys(body).filter((k) => !COLUMNS[table].has(k));
    if (extra.length) throw new Unsupported(`thêm ${table} với cột ${extra}`);
    if (!me) throw new DbError('42501', 'permission denied', 401);
    if (body[OWNER[table]] !== me) throw new DbError('42501', 'new row violates row-level security policy');
    const key = TABLE_KEYS[table];
    if (key) {
      if (db[table].some((r) => key.every((k) => r[k] === body[k]))) { if (ignore) return null; throw new DbError('23505'); }
      if (table === 'user_follows' && blocked(me, body.following_id)) throw new DbError('CB001'); // block_scope.sql
      if (table === 'saved_searches' && (!body.rule || typeof body.rule !== 'object' || !/^#\/(danh-muc\/|kham-pha\?)/.test(body.hash))) throw new DbError('23514');
      if (table === 'saved_searches' && db[table].filter((r) => r.user_id === me).length >= 10) throw new DbError('CB008');
      if (table === 'user_follows' && !profile(body.following_id)?.is_public) throw new DbError('42501');
      const row = { ...body, created_at: now() };
      db[table].push(row);
      if (table === 'user_blocks') {
        db.user_follows = db.user_follows.filter((f) => { const gone = [f.follower_id, f.following_id].every((k) => k === me || k === row.blocked_id); if (gone) { profile(f.follower_id).following_count -= 1; profile(f.following_id).follower_count -= 1; } return !gone; });
        const [low, high] = pairKey(me, row.blocked_id);
        db.friendships = db.friendships.filter((f) => !(f.low === low && f.high === high));
      }
      if (table === 'favorites') listingOf(row.listing_id).favorite_count += 1;
      if (table === 'store_follows') db.stores.find((s) => s.id === row.store_id).follower_count += 1;
      if (table === 'user_follows') { profile(me).following_count += 1; profile(row.following_id).follower_count += 1; notify(row.following_id, me, 'follow'); }
      if (table === 'post_likes') { const p = db.posts.find((x) => x.id === row.post_id); p.like_count += 1; if (p.author_id !== me) notify(p.author_id, me, 'like', { post_id: p.id }); }
      return row;
    }
    if (table === 'reports') {
      if (!TARGET_OWNER[body.target_type]) throw new Unsupported(`báo cáo loại ${body.target_type}`);
      const owner = TARGET_OWNER[body.target_type](body.target_id, me);
      if (!owner || owner === me || (body.reason === 'other' && !body.details?.trim())) throw new DbError('23514');
      if (db.reports.some((r) => r.reporter_id === me && r.target_type === body.target_type && r.target_id === body.target_id && r.status === 'open')) throw new DbError('23505', 'duplicate key value violates unique constraint "reports_one_open"');
      db.reports.push({ id: randomUUID(), status: 'open', created_at: now(), details: null, ...body });
      return db.reports.at(-1);
    }
    const post = db.posts.find((p) => p.id === body.post_id);
    if (!canViewPost(post, me)) throw new DbError('42501');
    if (db.post_comments.some((c) => c.author_id === me && c.client_id === body.client_id)) throw new DbError('23505');
    const linked = (text) => /https?:\/\/[^/\s]+\/(#\/)?(tin|cua-hang|bai|dia-diem|co-quan|su-kien|phap-luat|ban-do|xe-buyt\/tuyen)\//.test(text); // link_limit.sql
    if (linked(body.content) && db.post_comments.filter((c) => c.post_id === body.post_id && c.author_id === me && c.status === 'published' && linked(c.content)).length >= 3) throw new DbError('CB015');
    const parent = body.parent_id && db.post_comments.find((c) => c.id === body.parent_id && c.post_id === post.id && !c.parent_id && c.status === 'published');
    if (body.parent_id && !parent) throw new DbError('23514');
    if (blocked(me, post.author_id) || (parent && blocked(me, parent.author_id))) throw new DbError('CB001');
    const row = { id: randomUUID(), status: 'published', created_at: now(), ...body };
    db.post_comments.push(row);
    post.comment_count += 1;
    if (parent && parent.author_id !== me) notify(parent.author_id, me, 'reply', { post_id: post.id, comment_id: row.id });
    if (post.author_id !== me && post.author_id !== parent?.author_id) notify(post.author_id, me, 'comment', { post_id: post.id, comment_id: row.id });
    return row;
  }
  const EDITABLE = { stores: [['area_only', 'today_note', 'price_list', 'gallery', 'verify_asked_at'], 'owner_id'], listings: [['status', 'is_available', 'title', 'description', 'price', 'currency', 'area', 'category_data', 'store_id'], 'owner_id'], profiles: [['display_name', 'avatar_url', 'bio', 'is_public', 'phone', 'whatsapp', 'preferred_currency', 'cover_url', 'home_area', 'hometown', 'job_field', 'languages'], 'id'], notifications: [['read_at'], 'recipient_id'] };
  function patch(table, params, change, me) {
    if (!EDITABLE[table]) throw new Unsupported(`sửa ${table}`);
    const [columns, owner] = EDITABLE[table];
    if (Object.keys(change).some((k) => !columns.includes(k))) throw new DbError('42501', `permission denied for column ${Object.keys(change)}`);
    const hit = query(table, params, me);
    const rows = db[table].filter((r) => r[owner] === me && hit.raw.some((x) => x.id === r.id));
    rows.forEach((r) => { const before = { ...r }; Object.assign(r, change); if (table === 'listings') stampListing(r, before); if (table === 'stores') guardStorePage(r, before); if (table === 'profiles') guardProfile(r, before); });
    return hit.rows.filter((_, i) => rows.some((r) => r.id === hit.raw[i].id));
  }
  /* supabase/proposals/merchant_pages.sql: ràng buộc và trigger của trang cửa hàng. */
  function guardProfile(r, before) {
    const AREAS = ['peninsula', 'taipa', 'cotai', 'coloane'];
    const LANGS = ['vi', 'yue', 'zh', 'en', 'id', 'tl'];
    const ownCover = new RegExp("^" + r.id + "/[A-Za-z0-9_-]+\\.(jpg|jpeg|png|webp)$");
    const bad = (r.cover_url !== null && r.cover_url !== undefined && !ownCover.test(r.cover_url) && !/^preset:[a-z0-9-]{2,40}$/.test(r.cover_url))
      || (r.home_area !== null && r.home_area !== undefined && !AREAS.includes(r.home_area))
      || (r.hometown !== null && r.hometown !== undefined && String(r.hometown).trim().length > 40)
      || (r.job_field !== null && r.job_field !== undefined && String(r.job_field).trim().length > 40)
      || !Array.isArray(r.languages ?? []) || (r.languages ?? []).length > 6 || (r.languages ?? []).some((x) => !LANGS.includes(x));
    if (bad) { Object.assign(r, before); throw new DbError('23514'); }
  }
  function guardStorePage(r, before) {
    const bad = (r.today_note?.length > 120) || !Array.isArray(r.price_list) || r.price_list.length > 40 || r.price_list.some((x) => typeof x.n !== 'string' || typeof x.p !== 'string' || !x.n.trim() || x.n.trim().length > 60 || x.p.length > 20)
      || r.gallery.length > 6 || r.gallery.some((f) => !f.startsWith(`${r.owner_id}/`));
    if (bad) { Object.assign(r, before); throw new DbError('23514'); }
    r.today_note = r.today_note?.trim() || null;
    if (r.area_only) { r.latitude = null; r.longitude = null; r.address = ''; }
    if (r.today_note !== before.today_note) r.today_at = r.today_note ? now() : null;
    if (r.verify_asked_at && r.verify_asked_at !== before.verify_asked_at) r.verify_asked_at = r.is_verified ? null : now();
  }
  const DELETABLE = { ...OWNER, listings: 'owner_id', stores: 'owner_id', posts: 'author_id', merchant_requests: 'user_id' };
  delete DELETABLE.post_comments; delete DELETABLE.reports;
  function remove(table, params, me) {
    if (!DELETABLE[table]) throw new Unsupported(`xóa ${table}`);
    if (!me) throw new DbError('42501', 'permission denied', 401);
    const hit = query(table, [...params, [DELETABLE[table], `eq.${me}`], ...(table === 'merchant_requests' ? [['status', 'eq.pending']] : [])], me); // đơn đã duyệt hay bị từ chối thì không rút được
    const key = TABLE_KEYS[table] ?? (COLUMNS[table].has('id') ? ['id'] : ['user_id']);
    const gone = db[table].filter((r) => hit.raw.some((x) => key.every((k) => x[k] === r[k])));
    db[table] = db[table].filter((r) => !gone.includes(r));
    for (const r of gone) {
      if (table === 'favorites') { const l = listingOf(r.listing_id); if (l) l.favorite_count -= 1; }
      if (table === 'store_follows') db.stores.find((s) => s.id === r.store_id).follower_count -= 1;
      if (table === 'user_follows') { profile(me).following_count -= 1; profile(r.following_id).follower_count -= 1; forget((n) => n.type === 'follow' && n.recipient_id === r.following_id && n.actor_id === me); }
      if (table === 'post_likes') { const p = db.posts.find((x) => x.id === r.post_id); if (p) p.like_count -= 1; forget((n) => n.type === 'like' && n.post_id === r.post_id && n.actor_id === me); }
      if (table === 'listings') { for (const t of ['favorites', 'listing_images', 'contacts']) db[t] = db[t].filter((x) => x.listing_id !== r.id); db.conversations.forEach((c) => { if (c.listing_id === r.id) c.listing_id = null; }); dropPosts((p) => p.listing_id === r.id); }
      if (table === 'posts') dropPosts((p) => p.id === r.id, [r]);
      if (table === 'merchant_requests') requestChanged({ user_id: r.user_id }, me);
      if (table === 'stores') for (const t of ['store_follows', 'store_stats']) db[t] = db[t].filter((x) => x.store_id !== r.id);
      if (table === 'stores') db.listings.forEach((l) => { if (l.store_id === r.id) { const before = { ...l }; l.store_id = null; stampListing(l, before); } });
    }
    return hit.rows;
  }
  function dropPosts(test_, more = []) {
    const ids = [...db.posts.filter(test_), ...more].map((p) => p.id);
    db.posts = db.posts.filter((p) => !ids.includes(p.id));
    for (const t of ['post_media', 'post_likes', 'post_comments']) db[t] = db[t].filter((x) => !ids.includes(x.post_id));
    forget((n) => ids.includes(n.post_id));
  }

  /* ---- Trò chuyện (supabase/migrations/20261224020000_v17_message_requests.sql) ---- */
  const pairOf = (a, b) => db.pairs.find((p) => [p.a, p.b].includes(a) && [p.a, p.b].includes(b));
  const otherOf = (c, me) => (c.buyer_id === me ? c.seller_id : c.buyer_id);
  function ping(user, event, conversation, call) {
    for (const s of sockets) if (s.user === user) s.ws.send(JSON.stringify({ topic: `realtime:user:${user}`, event: 'broadcast', ref: null, payload: { type: 'broadcast', event, payload: { conversation_id: conversation, ...(call && { call_id: call }) } } }));
  }
  function talkFor(cid, me) { const c = db.conversations.find((x) => x.id === cid); if (!inTalk(c, me)) throw new DbError('42501', 'Bạn không ở trong cuộc trò chuyện này'); return c; }
  function conversationRow(c, me) {
    const other = otherOf(c, me);
    const p = pairOf(me, other);
    const iBlock = db.user_blocks.some((b) => b.blocker_id === me && b.blocked_id === other);
    const state = db.user_blocks.some((b) => b.blocker_id === other && b.blocked_id === me) ? 'closed' : !p ? 'new' : p.status === 'accepted' ? 'open' : p.requester === me ? (p.status === 'pending' ? 'waiting' : 'closed') : p.status === 'pending' ? 'request' : 'declined';
    const l = listingOf(c.listing_id);
    const visible = l && READ.listings(l, me) ? l : null;
    const store = visible && db.stores.find((s) => s.id === visible.store_id);
    const mine = db.messages.filter((m) => m.conversation_id === c.id);
    const last = mine.at(-1);
    return { id: c.id, listing_id: visible?.id ?? null, listing_title: c.listing_title, listing_image: visible ? db.listing_images.filter((i) => i.listing_id === visible.id).sort((a, b) => a.sort_order - b.sort_order)[0]?.storage_path ?? null : null,
      other_id: other, other_name: (me === c.buyer_id && store?.name) || profile(other).display_name, is_seller: me === c.seller_id, last_body: last?.body.slice(0, 200) ?? null, last_mine: last ? last.sender_id === me : null, last_message_at: c.last_message_at,
      unread: mine.filter((m) => m.sender_id !== me && !m.read_at).length, is_blocked: iBlock, state, left_count: state === 'new' ? 2 : state === 'waiting' ? Math.max(2 - p.sent, 0) : null, last_kind: last?.image_path ? 'image' : last?.place ? 'place' : last?.media_kind ?? null };
  }
  const hits = new Set();
  const ROLES = ['user', 'merchant', 'admin'];
  /* Nội dung đứng sau một báo cáo: { owner, content, hidden, post, listing }, hoặc null khi đã mất. */
  const REPORTED = {
    listing: (x) => { const l = listingOf(x); return l && { owner: l.owner_id, content: l.title, hidden: l.is_hidden, listing: l.id }; },
    post: (x) => { const p = db.posts.find((y) => y.id === x); return p && { owner: p.author_id, content: p.content, hidden: p.status === 'hidden', post: p.id, listing: p.listing_id }; },
    comment: (x) => { const c = db.post_comments.find((y) => y.id === x); const p = c && db.posts.find((y) => y.id === c.post_id); return p && { owner: c.author_id, content: c.content, hidden: c.status === 'hidden', post: p.id, listing: p.listing_id }; },
    profile: (x) => { const f = profile(x); return f && { owner: f.id, content: f.display_name }; },
    store: (x) => { const row = db.stores.find((y) => y.id === x); return row && { owner: row.owner_id, content: [row.name, row.description].filter(Boolean).join(': '), hidden: row.is_hidden }; },
    place: (x) => { const c = db.places.find((y) => y.id === x); return c && { owner: c.user_id, content: [c.name, c.address].filter(Boolean).join(': '), hidden: Boolean(c.is_hidden) }; },
    message: (x) => { const m = db.messages.find((y) => y.id === x); return m && { owner: m.sender_id, content: m.body }; },
    conversation: (x, r) => { const v = db.conversations.find((y) => y.id === x); return v && { owner: v.buyer_id === r.reporter_id ? v.seller_id : v.buyer_id, content: v.listing_title }; },
  };
  /* private.on_merchant_request: báo mọi quản trị viên khi có đơn, gỡ lời báo đó khi đơn đã xong, rồi báo kết quả cho người xin. row.status trống: đơn vừa bị rút. */
  function requestChanged(row, actor) {
    forget((n) => n.actor_id === row.user_id && n.type === 'merchant_request');
    if (!row.status) return;
    forget((n) => n.recipient_id === row.user_id && ['merchant_approved', 'merchant_rejected'].includes(n.type));
    if (row.status === 'pending') [...accounts].filter(([user, a]) => a.role === 'admin' && user !== row.user_id).forEach(([user]) => notify(user, row.user_id, 'merchant_request'));
    else if (actor) notify(row.user_id, actor, `merchant_${row.status}`);
  }
  /* Phần chat đi kèm một báo cáo: đúng tin bị báo cáo, hoặc 20 tin cuối tính tới lúc báo cáo. */
  const chatAccess = []; // private.chat_access_log
  const reportedMessages = (r) => (r.target_type === 'message' ? db.messages.filter((m) => m.id === r.target_id) : db.messages.filter((m) => m.conversation_id === r.target_id && m.created_at <= r.created_at).slice(-20));
  /* private.can_view_chat_image: hai người trong cuộc; quản trị viên chỉ sau khi đã mở báo cáo còn mở bằng admin_report_chat. */
  const canViewChatFile = (name, me) => db.messages.some((m) => [m.image_path, m.media_path].includes(name) && inTalk(db.conversations.find((c) => c.id === m.conversation_id), me))
    || (isAdmin(me) && db.reports.some((r) => ['open', 'reviewing'].includes(r.status) && ['conversation', 'message'].includes(r.target_type) && chatAccess.some((a) => a.report === r.id && a.admin === me) && reportedMessages(r).some((m) => [m.image_path, m.media_path].includes(name))));
  const CHAT_BUCKETS = { 'chat-images': 60, 'chat-media': 30 }; // số tệp mỗi người được tải lên trong một giờ (mọi tệp của bộ giả đều vừa tải)
  const RPC = {
    login_handle: ({ p_username }) => `${p_username.trim().toLowerCase()}@tai-khoan.test`,
    my_account: (_, me) => (me ? [{ username: accounts.get(me).username, role: roleOf(me), has_recovery: accounts.get(me).hasRecovery }] : []),
    listing_contact: ({ p_listing }, me) => { const l = listingOf(p_listing); if (!READ.listings(l ?? {}, me)) return []; const c = db.contacts.find((x) => x.listing_id === p_listing); return [{ phone: c.phone, whatsapp: c.whatsapp }]; },
    save_listing({ p_id, p_data: d, p_images }, me) {
      if ((d.title?.trim().length ?? 0) < 5 || !d.category_id || !/^\+?\d[\d -]*$/.test(d.phone ?? '')) throw new DbError('23514');
      if ((p_images ?? []).some((p) => !p?.startsWith(`${me}/`) || !db.files.some((f) => f.bucket === 'listing-images' && f.path === p))) throw new DbError('42501', 'ảnh không có trong kho');
      if (typeof d.price === 'number' ? d.price < 0 : d.price !== null) throw new DbError('23514', 'listing_price_nonnegative');
      const data = d.category_data ?? {};
      if (typeof data !== 'object' || Array.isArray(data) || Buffer.byteLength(JSON.stringify(data)) > 8000) throw new DbError('23514', 'listing_data_shape');
      if (d.store_id && db.stores.find((s) => s.id === d.store_id)?.owner_id !== me) throw new DbError('42501');
      const values = { category_id: d.category_id, title: d.title.trim(), description: d.description.trim(), price: d.price, currency: d.currency, area: d.area, category_data: data };
      const old = listingOf(p_id);
      if (old && old.owner_id !== me) throw new DbError('42501');
      if (old) { const before = { ...old }; Object.assign(old, values, 'store_id' in d && { store_id: d.store_id }); stampListing(old, before); db.contacts.find((c) => c.listing_id === p_id).phone = d.phone.trim(); } else addListing({ id: p_id, owner_id: me, store_id: d.store_id ?? null, ...values, phone: d.phone.trim() });
      db.listing_images = db.listing_images.filter((i) => i.listing_id !== p_id);
      (p_images ?? []).forEach((path, i) => db.listing_images.push({ listing_id: p_id, storage_path: path, sort_order: i }));
      return null;
    },
    renew_listing({ p_id }, me) { const l = listingOf(p_id); if (l?.owner_id !== me || !['published', 'archived'].includes(l.status)) throw new DbError('P0002'); const before = { ...l }; Object.assign(l, { status: 'published', expires_at: iso(Date.now() + 60 * DAY) }); stampListing(l, before); return l.expires_at; },
    save_post({ p_id, p_topic, p_content, p_visibility, p_images }, me) {
      if (!p_content?.trim() && !p_images?.length) throw new DbError('23514');
      const old = db.posts.find((p) => p.id === p_id);
      if (old && old.author_id !== me) throw new DbError('42501');
      if (old) Object.assign(old, { topic: p_topic, visibility: p_visibility, edited_at: old.content === p_content.trim() ? old.edited_at : now(), content: p_content.trim() }); else addPost({ id: p_id, author_id: me, topic: p_topic, content: p_content.trim(), visibility: p_visibility });
      db.post_media = db.post_media.filter((m) => m.post_id !== p_id);
      (p_images ?? []).forEach((path, i) => db.post_media.push({ post_id: p_id, storage_path: path, sort_order: i }));
      return null;
    },
    video_detach({ p_listing, p_post }, me) {
      if (!(listingOf(p_listing)?.owner_id === me || db.posts.some((p) => p.id === p_post && p.author_id === me))) throw new DbError('42501');
      for (const v of db.videos) if ((p_listing && v.listing_id === p_listing) || (p_post && v.post_id === p_post)) Object.assign(v, { listing_id: null, post_id: null });
      return null;
    },
    video_attach({ p_video, p_listing, p_post }, me) {
      const v = db.videos.find((x) => x.id === p_video && x.owner_id === me && x.ready && !x.listing_id && !x.post_id);
      if (!v) throw new DbError('42501');
      RPC.video_detach({ p_listing, p_post }, me);
      Object.assign(v, { listing_id: p_listing, post_id: p_post });
      return null;
    },
    my_anon: (_, me) => [...(db.anon ?? new Map())].filter(([, u]) => u === me).map(([id]) => ({ id })),
    save_anon_post({ p_id, p_topic, p_content }, me) { if (!p_content?.trim()) throw new DbError('23514'); addPost({ id: p_id, author_id: '00000000-0000-4000-8000-00000000a0a0', topic: p_topic, content: p_content.trim() }); (db.anon ??= new Map()).set(p_id, me); return null; },
    add_anon_comment({ p_post, p_parent, p_content, p_client }, me) { const id = randomUUID(); db.post_comments.push({ id, post_id: p_post, author_id: '00000000-0000-4000-8000-00000000a0a0', parent_id: p_parent, content: p_content, status: 'published', client_id: p_client, created_at: now(), edited_at: null }); db.posts.find((p) => p.id === p_post).comment_count += 1; (db.anon ??= new Map()).set(id, me); return id; },
    save_anon_listing({ p_id, p_data: d, p_images }, me) {
      const anon = '00000000-0000-4000-8000-00000000a0a0';
      if (['gui-tien', 'viec-lam'].includes(d.category_id) || d.store_id) throw new DbError('23514');
      if ((p_images ?? []).some((p) => !p.startsWith(`${anon}/`))) throw new DbError('23514');
      (db.anon ??= new Map()).set(p_id, me);
      addListing({ id: p_id, owner_id: anon, category_id: d.category_id, title: d.title, description: d.description, price: d.price, currency: d.currency, area: d.area, category_data: d.category_data, phone: d.phone, images: p_images });
      return null;
    },
    admin_anon_author: ({ p_id }) => accounts.get(db.anon?.get(p_id))?.username ?? null,
    delete_comment({ p_comment }, me) { const c = db.post_comments.find((x) => x.id === p_comment && x.author_id === me && x.status === 'published'); if (!c) throw new DbError('42501'); db.posts.find((p) => p.id === c.post_id).comment_count -= 1; Object.assign(c, { status: 'deleted', content: '' }); forget((n) => n.comment_id === c.id); return null; },
    save_store({ p_id, p_data }, me) {
      if (!['merchant', 'admin'].includes(roleOf(me))) throw new DbError('42501');
      const unknown = Object.keys(p_data).filter((k) => !COLUMNS.stores.has(k));
      if (unknown.length) throw new Unsupported(`save_store với cột ${unknown}`);
      const old = db.stores.find((s) => s.id === p_id);
      if (old && old.owner_id !== me) throw new DbError('42501');
      if (!old && db.stores.filter((s) => s.owner_id === me).length >= 3) throw new DbError('CB002');
      const values = Object.fromEntries(Object.entries(p_data).map(([k, v]) => [k, v ?? null]));
      values.area_only ??= old?.area_only ?? false;
      if (values.area_only) { values.latitude = null; values.longitude = null; }
      if (old) {
        // supabase/proposals/badge_reset.sql: không chỉ đổi tên, đổi nghề, số, khu, địa chỉ hay dời, bỏ ghim đang có cũng mất dấu. Quản trị viên sửa thì giữ.
        const digits = (v) => String(v ?? '').replace(/\D/g, ''); const text = (v) => String(v ?? '').trim();
        const address = (r) => (r.area_only ? '' : text(r.address));
        const risky = old.name !== p_data.name || (state.hasBadgeReset && (text(old.store_type) !== text(values.store_type) || digits(old.phone) !== digits(values.phone) || digits(old.whatsapp) !== digits(values.whatsapp)
          || (old.area ?? null) !== (values.area ?? null) || address(old) !== address(values) || (old.latitude != null && (old.latitude !== values.latitude || old.longitude !== values.longitude))));
        if (risky && !isAdmin(me)) { old.is_verified = false; old.boost_until = null; }
        Object.assign(old, values);
      } else addStore({ ...values, id: p_id, owner_id: me });
      return null;
    },
    set_store_verified({ p_store, p_verified }, me) {
      if (roleOf(me) !== 'admin') throw new DbError('42501');
      const row = db.stores.find((x) => x.id === p_store && !(p_verified && x.is_hidden)); // cửa hàng đang bị ẩn thì không cấp huy hiệu được
      if (!row) throw new DbError('P0002');
      if (p_verified && !row.is_verified && row.owner_id !== me) notify(row.owner_id, me, 'store_verified');
      row.is_verified = Boolean(p_verified);
      if (row.is_verified) row.verify_asked_at = null; else row.boost_until = null;
      return null;
    },
    // supabase/proposals/soat_loi_1230.sql. hasDismissVisit = false: database chưa chạy tệp đó.
    dismiss_visit_request({ p_store }, me) {
      if (!state.hasDismissVisit) throw new DbError('PGRST202', 'Could not find the function');
      boss(me);
      const row = db.stores.find((x) => x.id === p_store && x.verify_asked_at);
      if (row) row.verify_asked_at = null;
      return Boolean(row);
    },
    log_store_hit({ p_store, p_kind }, me) {
      const column = { view: 'views', contact: 'contacts', direction: 'directions' }[p_kind];
      if (!column || !db.stores.some((x) => x.id === p_store && !x.is_hidden && x.owner_id !== me)) return null;
      const day = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
      const who = `${p_store}|${p_kind}|${day}|${me ?? 'khách'}`;
      if (hits.has(who)) return null;
      hits.add(who);
      let row = db.store_stats.find((r) => r.store_id === p_store && r.day === day);
      if (!row) db.store_stats.push(row = { store_id: p_store, day, views: 0, contacts: 0, directions: 0, langs: {} });
      row[column] += 1;
      return null;
    },
    // supabase/proposals/bao_cao_quan.sql: ngôn ngữ giao diện của người xem, mỗi người một lần mỗi ngày. hasLangs = false: database chưa chạy tệp đó.
    log_store_lang({ p_store, p_lang }, me) {
      if (!state.hasLangs) throw new DbError('PGRST202', 'Could not find the function');
      if (!['vi', 'zh-CN', 'en', 'id', 'tl'].includes(p_lang) || !db.stores.some((x) => x.id === p_store && !x.is_hidden && x.owner_id !== me)) return null;
      const day = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
      const who = `${p_store}|lang|${day}|${me ?? 'khách'}`;
      if (hits.has(who)) return null;
      hits.add(who);
      let row = db.store_stats.find((r) => r.store_id === p_store && r.day === day);
      if (!row) db.store_stats.push(row = { store_id: p_store, day, views: 0, contacts: 0, directions: 0, langs: {} });
      row.langs = { ...row.langs, [p_lang]: (row.langs?.[p_lang] ?? 0) + 1 };
      return null;
    },
    // supabase/proposals/noi_tieng.sql: tiếng nói được ở cửa hàng và ở nơi bà con mách. hasTongues = false: database chưa chạy tệp đó.
    spoken_list(_, me) {
      tonguesOn();
      const of = (id) => state.tongues[id] ?? [];
      return { stores: db.stores.filter((x) => !x.is_hidden && of(x.id).length).map((x) => ({ id: x.id, tongues: of(x.id) })),
        places: db.places.filter((x) => of(x.id).length && !x.is_hidden && (x.status === 'approved' || (x.status === 'pending' && roleOf(me) === 'admin'))).map((x) => ({ id: x.id, tongues: of(x.id), pending: x.status !== 'approved' })) };
    },
    spoken_at({ p_kind, p_id }, me) {
      tonguesOn();
      const row = p_kind === 'store' ? db.stores.find((x) => x.id === p_id) : db.places.find((x) => x.id === p_id);
      if (!row) return [];
      const mine = p_kind === 'store' ? row.owner_id === me : row.user_id === me;
      const open = p_kind === 'store' ? !row.is_hidden : row.status === 'approved' && !row.is_hidden;
      return open || mine || roleOf(me) === 'admin' ? state.tongues[p_id] ?? [] : [];
    },
    set_store_tongues({ p_store, p_tongues }, me) {
      tonguesOn();
      const row = db.stores.find((x) => x.id === p_store);
      if (!me || !row || (row.owner_id !== me && roleOf(me) !== 'admin')) throw new DbError('42501');
      return setTongues(p_store, p_tongues);
    },
    set_place_tongues({ p_place, p_tongues }, me) {
      tonguesOn();
      const row = db.places.find((x) => x.id === p_place);
      if (!me || !row || !(roleOf(me) === 'admin' || (row.user_id === me && row.status === 'pending'))) throw new DbError('42501');
      return setTongues(p_place, p_tongues);
    },
    // supabase/proposals/nhan_quan.sql: nhận một nơi trên bản đồ. hasClaims = false: database chưa chạy tệp đó.
    claim_state({ p_place }, me) {
      claimsOn();
      const ok = db.place_claims.find((c) => c.place_id === p_place && c.status === 'approved');
      const mine = me ? db.place_claims.filter((c) => c.place_id === p_place && c.user_id === me).at(-1) : null;
      return { claimed: Boolean(ok) || db.places.some((p) => p.id === p_place && p.owner_id), store_id: ok ? claimStore(ok) : null, mine: mine ? { status: mine.status, reply: mine.reply, created_at: mine.created_at } : null };
    },
    claim_place({ p_place, p_phone, p_note = '', p_store = null }, me) {
      claimsOn();
      if (!me) throw new DbError('42501');
      const phone = String(p_phone ?? '').replace(/[\s.()-]/g, '');
      if (!/^\+?\d{8,15}$/.test(phone) || (p_note ?? '').trim().length > 300) throw new DbError('22023');
      const place = db.places.find((p) => p.id === p_place && p.status === 'approved' && !p.is_hidden);
      if (!place) throw new DbError('P0002');
      if (place.owner_id || db.place_claims.some((c) => c.place_id === p_place && c.status === 'approved')) throw new DbError('CB031');
      if (p_store && !db.stores.some((s) => s.id === p_store && s.owner_id === me)) throw new DbError('42501');
      if (db.place_claims.some((c) => c.place_id === p_place && c.user_id === me && c.status === 'pending')) throw new DbError('23505');
      if (db.place_claims.filter((c) => c.user_id === me && Date.parse(c.created_at) > Date.now() - 86400000).length >= 3) throw new DbError('PT429');
      db.place_claims.push({ id: randomUUID(), place_id: p_place, user_id: me, store_id: p_store, phone, note: (p_note ?? '').trim(), status: 'pending', reply: '', created_at: now() });
      return null;
    },
    drop_claim({ p_place }, me) {
      claimsOn();
      const i = db.place_claims.findIndex((c) => c.place_id === p_place && c.user_id === me && c.status === 'pending');
      if (i < 0) throw new DbError('P0002');
      db.place_claims.splice(i, 1);
      return null;
    },
    admin_claims(_, me) {
      claimsOn(); boss(me);
      return db.place_claims.filter((c) => c.status === 'pending').map((c) => { const p = db.places.find((x) => x.id === c.place_id); const store = db.stores.find((s) => s.id === claimStore(c));
        return { id: c.id, place_id: c.place_id, place_name: p.name, kind: p.kind, area: p.area, address: p.address, user_id: c.user_id, display_name: profile(c.user_id)?.display_name ?? null, phone: c.phone, note: c.note, created_at: c.created_at,
          store_id: store?.id ?? null, store_name: store?.name ?? null, same: db.place_claims.filter((o) => o.place_id === c.place_id && o.status === 'pending').length }; });
    },
    review_claim({ p_id, p_approve, p_reply = '' }, me) {
      claimsOn(); boss(me);
      if (typeof p_approve !== 'boolean') throw new DbError('22023');
      const c = db.place_claims.find((x) => x.id === p_id && x.status === 'pending');
      if (!c) throw new DbError('P0002');
      if (!p_approve) { Object.assign(c, { status: 'rejected', reply: (p_reply ?? '').trim().slice(0, 300) }); return null; }
      if (db.places.some((p) => p.id === c.place_id && p.owner_id) || db.place_claims.some((x) => x.place_id === c.place_id && x.status === 'approved')) throw new DbError('CB031');
      if (c.user_id !== me && roleOf(c.user_id) === 'user') RPC.set_user_role({ p_user: c.user_id, p_role: 'merchant' }, me);
      Object.assign(c, { status: 'approved', reply: '', store_id: claimStore(c) });
      db.place_claims.filter((x) => x.place_id === c.place_id && x.status === 'pending').forEach((x) => { x.status = 'rejected'; });
      return null;
    },
    boost_store({ p_store }, me) {
      const row = db.stores.find((x) => x.id === p_store && x.owner_id === me);
      if (!row) throw new DbError('42501');
      if (row.is_hidden || !row.is_verified) throw new DbError('CB012');
      if (!row.area_only && (row.latitude === null || row.store_type === 'Dịch vụ tại nhà')) throw new DbError('CB014');
      const day = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
      if (row.boost_day === day) throw new DbError('CB013');
      row.boost_day = day;
      row.boost_until = new Date(Date.now() + 4 * 3600000).toISOString(); // supabase/proposals/boost_4h.sql
      return row.boost_until;
    },
    unboost_store({ p_store }, me) {
      const row = db.stores.find((x) => x.id === p_store && x.owner_id === me);
      if (!row) throw new DbError('42501');
      row.boost_until = null;
      return null;
    },
    request_merchant({ p_shop, p_about }, me) {
      const old = db.merchant_requests.find((r) => r.user_id === me);
      if (roleOf(me) !== 'user') return false;
      if (old?.status === 'pending') return old.shop_name === p_shop.trim() && old.about === p_about.trim(); // gửi lại y hệt sau khi mất mạng vẫn là một đơn
      if (p_shop.trim().length < 2 || p_shop.trim().length > 80 || p_about.trim().length < 10 || p_about.trim().length > 500) throw new DbError('23514');
      db.merchant_requests = db.merchant_requests.filter((r) => r !== old);
      db.merchant_requests.push({ id: randomUUID(), user_id: me, shop_name: p_shop.trim(), about: p_about.trim(), status: 'pending', reply: '', created_at: now() });
      requestChanged(db.merchant_requests.at(-1), me);
      return true;
    },
    start_conversation({ p_listing }, me) {
      const old = db.conversations.find((c) => c.listing_id === p_listing && c.buyer_id === me);
      if (old) return old.id;
      const l = listingOf(p_listing);
      if (!shown(l)) throw new DbError('P0002');
      if (l.owner_id === me) throw new DbError('22023');
      const p = pairOf(me, l.owner_id);
      if (blocked(me, l.owner_id) || (p?.status === 'declined' && p.requester === me)) throw new DbError('CB001');
      db.conversations.push({ id: randomUUID(), listing_id: p_listing, listing_title: l.title, buyer_id: me, seller_id: l.owner_id, last_message_at: null, seller_opened: false });
      return db.conversations.at(-1).id;
    },
    start_direct_conversation({ p_user }, me) {
      if (p_user === me) throw new DbError('22023');
      const old = db.conversations.find((c) => !c.listing_id && !c.listing_title && inTalk(c, me) && inTalk(c, p_user));
      if (old && (old.last_message_at || old.buyer_id === me)) return old.id;
      if (!profile(p_user)?.is_public && !isFriend(me, p_user)) throw new DbError('P0002');
      if (blocked(me, p_user)) throw new DbError('CB001');
      if (old) { old.seller_opened = true; return old.id; }
      db.conversations.push({ id: randomUUID(), listing_id: null, listing_title: '', buyer_id: me, seller_id: p_user, last_message_at: null, seller_opened: false });
      return db.conversations.at(-1).id;
    },
    my_conversations: ({ p_id = null }, me) => db.conversations.filter((c) => inTalk(c, me) && (me === c.buyer_id || c.last_message_at || c.seller_opened) && (p_id ? c.id === p_id : c.last_message_at)).map((c) => conversationRow(c, me))
      .filter((r) => p_id || (r.state !== 'declined' && !(r.state === 'request' && r.is_blocked))).sort((a, b) => String(b.last_message_at).localeCompare(String(a.last_message_at))),
    send_message({ p_conversation, p_body, p_client_id, p_image = null, p_media = null, p_kind = null, p_seconds = null, p_place = null }, me) {
      const c = talkFor(p_conversation, me);
      const other = otherOf(c, me);
      const old = db.messages.find((m) => m.conversation_id === c.id && m.sender_id === me && m.client_id === p_client_id);
      if (old) return [{ id: old.id, created_at: old.created_at }];
      if (blocked(me, other)) throw new DbError('CB001');
      let p = pairOf(me, other);
      if (!p) { p = { a: me, b: other, requester: me, status: 'pending', sent: 0 }; db.pairs.push(p); }
      if (p.status !== 'accepted') {
        if (p.requester !== me) p.status = 'accepted'; else {
          if (p.status === 'declined') throw new DbError('CB001');
          if (p.sent >= 2) throw new DbError('CB003');
          if (p_image || p_media || p_place) throw new DbError('CB004');
          p.sent += 1;
        }
      }
      if ((p_image && !db.files.some((f) => f.bucket === 'chat-images' && f.path === p_image)) || (p_media && !db.files.some((f) => f.bucket === 'chat-media' && f.path === p_media))) throw new DbError('22023', 'Chưa có tệp này trong kho');
      if (!p_body?.trim() && !p_image && !p_media && !p_place) throw new DbError('23514');
      const m = { id: randomUUID(), conversation_id: c.id, sender_id: me, body: (p_body ?? '').trim(), client_id: p_client_id, image_path: p_image, media_path: p_media, media_kind: p_kind, media_seconds: p_seconds, place: p_place, read_at: null, created_at: now() };
      db.messages.push(m);
      c.last_message_at = m.created_at;
      ping(other, 'message', c.id);
      ping(me, 'message', c.id);
      return [{ id: m.id, created_at: m.created_at }];
    },
    respond_chat_request({ p_conversation, p_accept }, me) { const c = talkFor(p_conversation, me); const other = otherOf(c, me); const p = pairOf(me, other); if (!p || p.requester === me) throw new DbError('42501'); if (p.status === 'accepted') { if (p_accept) return null; throw new DbError('22023'); } p.status = p_accept ? 'accepted' : 'declined'; if (p_accept) ping(other, 'message', c.id); ping(me, 'read', c.id); return null; },
    mark_conversation_read({ p_conversation }, me) { const c = talkFor(p_conversation, me); const other = otherOf(c, me); const p = pairOf(me, other); if (p?.requester === other && p.status !== 'accepted') return null; const fresh = db.messages.filter((m) => m.conversation_id === c.id && m.sender_id === other && !m.read_at); fresh.forEach((m) => { m.read_at = now(); }); if (fresh.length) { ping(other, 'read', c.id); ping(me, 'read', c.id); } return null; },
    unread_messages: (_, me) => db.messages.filter((m) => { const c = db.conversations.find((x) => x.id === m.conversation_id); const p = pairOf(me, m.sender_id); return inTalk(c, me) && m.sender_id !== me && !m.read_at && !(p?.requester === m.sender_id && p.status === 'declined') && !db.user_blocks.some((b) => b.blocker_id === me && b.blocked_id === m.sender_id); }).length,
    accepts_calls: (_, me) => accounts.get(me).acceptsCalls, set_accepts_calls: ({ p_on }, me) => { accounts.get(me).acceptsCalls = p_on; return null; }, 
    incoming_call: (_, me) => [...rings, ...calls.filter((k) => k.to === me && k.status === 'ringing')].map(({ id, conversation_id, offer }) => ({ id, conversation_id, offer })),
    call_state: ({ p_id }, me) => { const k = calls.find((x) => x.id === p_id); return k ? [{ status: k.status, answer: k.from === me ? k.answer : null }] : rings.filter((r) => r.id === p_id).map(() => ({ status: 'ringing', answer: null })); },
    start_call: ({ p_id, p_conversation, p_offer }, me) => { const to = otherOf(talkFor(p_conversation, me), me); calls.push({ id: p_id, conversation_id: p_conversation, from: me, to, offer: state.sdp(p_offer), answer: null, status: 'ringing' }); ping(to, 'call', p_conversation, p_id); return 'ringing'; },
    answer_call: ({ p_id, p_answer }, me) => { const k = calls.find((x) => x.id === p_id && x.to === me && x.status === 'ringing'); if (!k) return false; k.status = 'active'; k.answer = state.sdp(p_answer); ping(k.from, 'call', k.conversation_id, p_id); return true; },
    end_call: ({ p_id }, me) => { const k = calls.find((x) => x.id === p_id && [x.from, x.to].includes(me)); if (k && k.status !== 'ended') { k.status = 'ended'; ping(k.from === me ? k.to : k.from, 'call', k.conversation_id, p_id); } return null; },
    my_places: (_, me) => db.places.filter((p) => p.user_id === me).map(({ id: x, name, kind, status, reply, created_at }) => ({ id: x, name, kind, status, reply, created_at })),
    // supabase/migrations/20261224030000_v17_places.sql: nội dung bị báo cáo đã mất thì các cột về nó đều trống.
    admin_reports: ({ p_open = true }) => db.reports.filter((r) => ['open', 'reviewing'].includes(r.status) === p_open).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 100).map((r) => {
      const x = REPORTED[r.target_type]?.(r.target_id, r) ?? null;
      return { id: r.id, target_type: r.target_type, target_id: r.target_id, reason: r.reason, details: r.details, status: r.status, created_at: r.created_at, reporter_name: profile(r.reporter_id)?.display_name ?? null,
        owner_id: x?.owner ?? null, owner_name: profile(x?.owner)?.display_name ?? null, content: x ? x.content?.slice(0, 200) ?? null : null, is_hidden: x?.hidden ?? null, post_id: x?.post ?? null, listing_id: x?.listing ?? null };
    }),
    review_report({ p_report, p_status }, me) {
      boss(me);
      if (!['open', 'reviewing', 'resolved', 'dismissed'].includes(p_status)) throw new DbError('22P02');
      const r = db.reports.find((x) => x.id === p_report);
      if (!r) throw new DbError('P0002');
      r.status = p_status;
      return null;
    },
    // supabase/proposals/audit_fixes.sql (đã áp dụng): bỏ ẩn cửa hàng chỉ hiện lại những tin bị ẩn theo cửa hàng.
    moderate_content({ p_type, p_id, p_hidden }, me) {
      boss(me);
      const status = p_hidden ? 'hidden' : 'published';
      const hideListing = (l, more) => { const was = shown(l); Object.assign(l, more); if (was && !shown(l)) forget((n) => n.type === 'listing_new' && n.post_id === db.posts.find((p) => p.listing_id === l.id)?.id); };
      let found;
      if (p_type === 'post') { found = db.posts.find((p) => p.id === p_id && p.post_type === 'community' && p.status !== 'deleted'); if (found) found.status = status; }
      else if (p_type === 'comment') { found = db.post_comments.find((c) => c.id === p_id && c.status !== 'deleted'); if (found) found.status = status; }
      else if (p_type === 'listing') { found = listingOf(p_id); if (found) hideListing(found, { is_hidden: Boolean(p_hidden), hidden_by_store: false }); }
      else if (p_type === 'store') {
        found = db.stores.find((x) => x.id === p_id);
        const own = db.listings.filter((l) => l.store_id === p_id);
        if (p_hidden) own.filter((l) => !l.is_hidden).forEach((l) => hideListing(l, { is_hidden: true, hidden_by_store: true })); else own.filter((l) => l.hidden_by_store).forEach((l) => hideListing(l, { is_hidden: false, hidden_by_store: false }));
        if (found) found.is_hidden = Boolean(p_hidden);
      } else if (p_type === 'avatar') { found = p_hidden && profile(p_id); if (found) found.avatar_url = null; }
      else if (p_type === 'place') { found = db.places.find((x) => x.id === p_id && x.status === 'approved'); if (found) found.is_hidden = Boolean(p_hidden); }
      else throw new DbError('22023');
      if (!found) throw new DbError('P0002');
      return null;
    },
    // supabase/migrations/20261222236000_v17_merchant_requests.sql
    set_user_role({ p_user, p_role }, me) {
      boss(me);
      if (p_user === me) throw new DbError('42501', 'Không tự đổi vai trò của mình');
      if (p_role !== null && !['user', 'merchant', 'admin'].includes(p_role)) throw new DbError('22P02');
      if (p_role === null || !profile(p_user)) throw new DbError('P0002');
      if (roleOf(p_user) === p_role) return null;
      accounts.get(p_user).role = p_role;
      const waiting = db.merchant_requests.find((r) => r.user_id === p_user && r.status === 'pending');
      if (p_role !== 'user' && waiting) { waiting.status = 'approved'; requestChanged(waiting, me); } // cấp vai trò ngoài trang đơn thì đơn đang chờ coi như đã duyệt
      return null;
    },
    review_merchant_request({ p_id, p_approve, p_reply = '' }, me) {
      boss(me);
      if (typeof p_approve !== 'boolean') throw new DbError('22023');
      const r = db.merchant_requests.find((x) => x.id === p_id && x.status === 'pending');
      if (!r) throw new DbError('P0002');
      if (!p_approve && (p_reply ?? '').trim().length > 300) throw new DbError('23514');
      if (p_approve && roleOf(r.user_id) === 'user') RPC.set_user_role({ p_user: r.user_id, p_role: 'merchant' }, me);
      if (r.status !== 'pending') return null;
      Object.assign(r, { status: p_approve ? 'approved' : 'rejected', reply: p_approve ? '' : (p_reply ?? '').trim() });
      requestChanged(r, me);
      return null;
    },
    admin_members: ({ p_query = '' }) => db.profiles.filter((p) => fold(p.display_name).includes(fold(p_query.trim())) || accounts.get(p.id).username.includes(p_query.trim().toLowerCase()))
      .sort((a, b) => ROLES.indexOf(roleOf(b.id)) - ROLES.indexOf(roleOf(a.id)) || b.created_at.localeCompare(a.created_at)).slice(0, 50).map((p) => ({ id: p.id, display_name: p.display_name, username: accounts.get(p.id).username, role: roleOf(p.id), created_at: p.created_at })),
    admin_merchant_requests: () => db.merchant_requests.filter((r) => r.status === 'pending' && roleOf(r.user_id) === 'user').sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(0, 100).map((r) => ({ id: r.id, user_id: r.user_id, display_name: profile(r.user_id).display_name, username: accounts.get(r.user_id).username, joined_at: profile(r.user_id).created_at, shop_name: r.shop_name, about: r.about, created_at: r.created_at })),
    // supabase/migrations/20261224020000_v17_message_requests.sql: chỉ khi báo cáo còn mở; mỗi lần mở được ghi lại, ghi rồi kho mới cho quản trị viên xem tệp.
    admin_report_chat({ p_report }, me) {
      boss(me);
      const r = db.reports.find((x) => x.id === p_report && ['conversation', 'message'].includes(x.target_type) && ['open', 'reviewing'].includes(x.status));
      if (!r) throw new DbError('P0002');
      chatAccess.push({ admin: me, report: r.id });
      return reportedMessages(r).map((m) => ({ sender_name: profile(m.sender_id).display_name, body: m.body, created_at: m.created_at, image_path: m.image_path, media_path: m.media_path, media_kind: m.media_kind, media_seconds: m.media_seconds, place: m.place }));
    },
    admin_places: () => [],
    report_sen({ p_question, p_answer, p_note }, me) { if (state.wrongLimit) throw new DbError('PT429'); const [question, answer, note] = [p_question, p_answer, p_note].map((x) => (x ?? '').trim()); if (!question || !answer || question.length > 500 || answer.length > 1500 || note.length > 300) throw new DbError('22023'); db.sen_wrong.push({ id: randomUUID(), user_id: me, question, answer, note: note || null, created_at: new Date().toISOString() }); return null; },
    sen_wrong_list(_, me) { if (!isAdmin(me)) throw new DbError('42501'); return db.sen_wrong.map(({ user_id: _by, ...r }) => r).reverse(); },
    sen_wrong_done({ p_id }, me) { if (!isAdmin(me)) throw new DbError('42501'); db.sen_wrong = db.sen_wrong.filter((r) => r.id !== p_id); return null; },
    // Thực đơn nhiều thứ tiếng, theo supabase/proposals/thuc_don.sql: chỉ chủ cửa hàng, phải xác nhận đã kiểm, đúng khuôn.
    save_thuc_don({ p_store, p_currency, p_items, p_checked }, me) {
      if (!me || !db.stores.some((x) => x.id === p_store && x.owner_id === me)) throw new DbError('42501');
      const names = (t) => t && typeof t === 'object' && Object.keys(t).sort().join() === 'en,id,tl,vi,zh-CN' && Object.values(t).every((v) => typeof v === 'string' && v.length <= 80 && !/[<>]/.test(v));
      const good = Array.isArray(p_items) && p_items.length >= 1 && p_items.length <= 60 && p_items.some((r) => r?.k === 'm') && p_items.every((r) => r && ['m', 'g'].includes(r.k) && typeof r.n === 'string' && r.n.trim() && r.n.length <= 80 && !/[<>]/.test(r.n)
        && (r.p === null || (r.k === 'm' && typeof r.p === 'number' && r.p > 0 && r.p <= 99999999)) && (r.heo === undefined || (r.k === 'm' && r.heo === true)) && names(r.t) && Object.keys(r).every((k) => ['k', 'n', 'p', 't', 'heo'].includes(k)));
      if (p_checked !== true || !['MOP', 'HKD', 'CNY', 'VND', 'USD'].includes(p_currency) || !good) throw new DbError('22023');
      db.thuc_don = db.thuc_don.filter((x) => x.store_id !== p_store);
      db.thuc_don.push({ store_id: p_store, currency: p_currency, items: p_items, checked_at: now(), updated_at: now() });
      return null;
    },
    delete_thuc_don({ p_store }, me) {
      if (!me || !db.stores.some((x) => x.id === p_store && x.owner_id === me)) throw new DbError('42501');
      db.thuc_don = db.thuc_don.filter((x) => x.store_id !== p_store);
      return null;
    },
    // Kiểm tra lừa đảo, theo supabase/proposals/scam_reports.sql. Bộ giả giữ số nguyên văn trong `phone` để bài thử soi được; database thật chỉ lưu mã băm.
    scam_check({ p_phone }, me) {
      const phone = scamPhone(p_phone);
      if (state.scamLimit) throw new DbError('PT429');
      const ok = db.scam_reports.filter((r) => r.phone === phone && r.status === 'approved' && Date.parse(r.created_at) > Date.now() - 90 * 86400000);
      const count = new Set(ok.map((r) => r.user_id)).size;
      const tally = Object.entries(ok.reduce((n, r) => ({ ...n, [r.kind]: (n[r.kind] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k);
      return { count: count >= 3 ? count : 0, kinds: count >= 3 ? tally : [], days: 90, mine: Boolean(me) && db.scam_reports.some((r) => r.phone === phone && r.user_id === me) };
    },
    scam_report({ p_phone, p_kind, p_details }, me) {
      if (!me) throw new DbError('42501');
      const phone = scamPhone(p_phone); const details = (p_details ?? '').trim();
      if (!['coc', 'phi-viec', 'giay-to', 'chuyen-khoan', 'hang', 'khac'].includes(p_kind) || details.length < 10 || details.length > 500) throw new DbError('22023');
      if (db.scam_reports.some((r) => r.phone === phone && r.user_id === me)) throw new DbError('23505');
      db.scam_reports.push({ id: randomUUID(), phone, phone_hint: scamHint(phone), user_id: me, kind: p_kind, details, status: 'pending', created_at: now() });
      return null;
    },
    scam_dispute({ p_phone, p_note }, me) {
      if (!me) throw new DbError('42501');
      const phone = scamPhone(p_phone); const note = (p_note ?? '').trim();
      if (note.length < 10 || note.length > 500) throw new DbError('22023');
      if (!db.scam_disputes.some((d) => d.phone === phone && d.user_id === me)) db.scam_disputes.push({ id: randomUUID(), phone, phone_hint: scamHint(phone), user_id: me, note, status: 'open', created_at: now() });
      return null;
    },
    scam_admin_list(_, me) {
      if (!isAdmin(me)) throw new DbError('42501');
      const nameOf = (u) => db.profiles.find((x) => x.id === u)?.display_name ?? null;
      const of = (phone, status) => db.scam_reports.filter((r) => r.phone === phone && (!status || r.status === status)).length;
      return {
        reports: db.scam_reports.filter((r) => r.status !== 'rejected').sort((a, b) => b.status.localeCompare(a.status) || a.created_at.localeCompare(b.created_at))
          .map((r) => ({ id: r.id, phone_hint: r.phone_hint, kind: r.kind, details: r.details, status: r.status, created_at: r.created_at, user_id: r.user_id, reporter_name: nameOf(r.user_id), same: of(r.phone), approved: of(r.phone, 'approved') })),
        disputes: db.scam_disputes.filter((d) => d.status === 'open').map((d) => ({ id: d.id, phone_hint: d.phone_hint, note: d.note, created_at: d.created_at, user_id: d.user_id, sender_name: nameOf(d.user_id), approved: of(d.phone, 'approved'), pending: of(d.phone, 'pending') })),
      };
    },
    scam_review({ p_id, p_approve }, me) {
      if (!isAdmin(me)) throw new DbError('42501');
      const r = db.scam_reports.find((x) => x.id === p_id);
      if (!r) throw new DbError('P0002');
      r.status = p_approve ? 'approved' : 'rejected';
      return null;
    },
    scam_resolve({ p_dispute, p_remove }, me) {
      if (!isAdmin(me)) throw new DbError('42501');
      const d = db.scam_disputes.find((x) => x.id === p_dispute && x.status === 'open');
      if (!d) throw new DbError('P0002');
      d.status = 'closed';
      if (p_remove) db.scam_reports.filter((r) => r.phone === d.phone).forEach((r) => { r.status = 'rejected'; });
      return null;
    },
    // Lương thật của nghề mình, theo supabase/proposals/luong_nghe.sql. state.newUsers: các tài khoản coi như mới tạo chưa đủ 24 giờ (bản báo chưa được tính). state.luongLimit: giả hết lượt.
    luong_bao({ p_job, p_area, p_pay, p_meals, p_housing, p_overtime, p_fee = null, ...more }, me) {
      if (!me) throw new DbError('42501');
      const { data, errors } = readReport({ job: p_job, area: p_area, pay: p_pay, meals: p_meals, housing: p_housing, overtime: p_overtime, fee: p_fee ?? '' });
      if (Object.keys(more).length) throw new DbError('PGRST202'); // hàm thật không có tham số nào khác
      if (Object.keys(errors).length || [p_pay, p_fee].some((n) => n !== null && !Number.isInteger(n)) || [p_meals, p_housing, p_overtime].some((b) => typeof b !== 'boolean')) throw new DbError('22023');
      if (state.luongLimit) throw new DbError('PT429');
      db.luong_nghe = [...db.luong_nghe.filter((r) => !(r.user_id === me && r.job === data.job)), { user_id: me, ...data }];
      return null;
    },
    luong_xoa({ p_job }, me) {
      if (!me) throw new DbError('42501');
      if (!db.luong_nghe.some((r) => r.user_id === me && r.job === p_job)) throw new DbError('P0002');
      db.luong_nghe = db.luong_nghe.filter((r) => !(r.user_id === me && r.job === p_job));
      return null;
    },
    luong_cua_toi(_, me) {
      if (!me) throw new DbError('42501');
      return db.luong_nghe.filter((r) => r.user_id === me).sort((a, b) => a.job.localeCompare(b.job)).map(({ user_id: by, ...r }) => ({ ...r, counted: !(state.newUsers ?? []).includes(by) }));
    },
    luong_xem({ p_job, p_area = null }, me) {
      if (!JOBS.includes(p_job) || (p_area !== null && !JOB_AREAS.includes(p_area))) throw new DbError('22023');
      if (state.luongLimit) throw new DbError('PT429');
      return summarize(db.luong_nghe.map((r) => ({ ...r, userId: r.user_id, accountAt: (state.newUsers ?? []).includes(r.user_id) ? new Date().toISOString() : '2026-01-01T00:00:00.000Z' })), { job: p_job, area: p_area, me });
    },
    admin_office() { // số thật do Postgres đếm, xem supabase/proposals/office_test.sql
      const live = db.listings.filter((l) => l.status === 'published' && !l.is_hidden); const today = (at) => Date.parse(at) > Date.now() - 3600000;
      const odd = live.filter((l) => /chuyển khoản trước/i.test(l.description) && !db.office_ok?.includes(l.id)).map((l) => ({ id: l.id, title: l.title, why: 'prepay', mark: 'm1', note: '' }));
      const n = { gate: quick.length, reports: db.reports.filter((r) => ['open', 'reviewing'].includes(r.status)).length, host: db.merchant_requests.filter((r) => r.status === 'pending').length, suspects: odd.length };
      return { ...n, cats: Object.fromEntries('sen gate guard land press host tidy notes watch money hunt invite boss near'.split(' ').map((d) => [d, { on: state.cats[d]?.on ?? true, every: d === 'press' ? state.cats.press?.every ?? 30 : null }])), press: posts().length, press_at: posts()[0]?.created_at ?? null, spots: db.places.filter((p) => p.status === 'pending').length, tips: tips.filter((x) => x.status === 'pending').length, old: 0, near: near.length, held: near.filter((x) => x.held).length, wait: n.gate + n.reports + n.host + n.suspects, shop: live.length, posts: live.filter((l) => today(l.published_at)).length, people: db.profiles.filter((p) => today(p.created_at)).length, tidy: 0, odd, web: { ok: true, at: now() }, missed: 0, jobs: 0, sen: 3, help: 1, brain: 0, note: null, db: 17176243, files: 372734 };
    },
    /* Đội mèo, bản đồ người Việt, Quanh đây: bản rút gọn của doi_meo.sql, ban_do_viet.sql, quanh_day.sql. */
    admin_cat_set({ p_desk, p_on, p_every }, me) { boss(me); const c = state.cats[p_desk] ??= { on: true }; if (p_on !== null) c.on = p_on; if (p_every) c.every = p_every; return null; },
    press_now: (_, me) => { boss(me); if (state.cats.press?.on === false) throw new DbError('CB030'); state.pressed = true; return null; },
    press_posts: (_, me) => { boss(me); return posts(); },
    press_drop: ({ p_id }, me) => { boss(me); db.posts = db.posts.filter((p) => p.id !== p_id); return null; },
    suggest_spot({ p_id, p_data: d }, me) {
      const old = db.places.find((p) => p.id === p_id && p.user_id === me); if (old && old.status !== 'pending') return null;
      const row = { id: p_id, user_id: me, name: d.name, kind: d.kind, about: d.about ?? '', area: d.area, address: d.address ?? '', latitude: d.latitude, longitude: d.longitude, photo: d.photo || null, ask: old || d.photo || d.is_mine ? null : 'photo', kind_text: d.kind_text ?? '', price: d.price ?? '', hours: d.hours ?? '', owner_id: d.is_mine ? me : null, is_home: Boolean(d.is_home), checked_at: null, seen_at: null, status: 'pending', reply: '', created_at: old?.created_at ?? now() };
      if (old) Object.assign(old, row); else db.places.push(row); return null;
    },
    my_spots: (_, me) => db.places.filter((p) => p.user_id === me).map(({ user_id, checked_at, seen_at, is_hidden, ...p }) => ({ ...p, is_mine: Boolean(p.owner_id) })),
    spot_people: () => db.places.filter((p) => p.owner_id && p.status === 'approved' && !p.is_hidden).map((p) => ({ place_id: p.id, user_id: p.owner_id, display_name: profile(p.owner_id).display_name, avatar_url: null })),
    drop_spot: ({ p_id }, me) => { const i = db.places.findIndex((p) => p.id === p_id && (p.owner_id === me || p.user_id === me)); if (i < 0) throw new DbError('P0002'); db.places.splice(i, 1); return null; },
    admin_spots: (_, me) => { boss(me); return { places: db.places.filter((p) => p.status !== 'rejected').map((p) => ({ ...p, is_mine: Boolean(p.owner_id), is_hidden: Boolean(p.is_hidden), display_name: profile(p.user_id).display_name, is_old: Boolean(p.is_old), reports: db.reports.filter((r) => r.target_id === p.id).length, report_text: '' })), tips: tips.filter((x) => x.status === 'pending').map((x) => ({ id: x.id, place_id: x.place_id, place_name: x.place_name, body: x.body, created_at: x.created_at, display_name: profile(x.user_id).display_name })) }; },
    review_spot({ p_id, p_result, p_reply, p_data }, me) {
      boss(me); const p = db.places.find((x) => x.id === p_id); if (!p) throw new DbError('P0002');
      if (p_data) Object.assign(p, p_data);
      if (p_result === 'ask') p.ask = p_reply; else if (p_result === 'hide' || p_result === 'show') p.is_hidden = p_result === 'hide'; else if (p_result === 'seen') { p.seen_at = now(); p.is_old = false; } else { p.status = p_result === 'rejected' ? 'rejected' : 'approved'; p.reply = p_reply; if (p_result === 'checked') p.checked_at = now(); }
      return null;
    },
    add_shot({ p_id, p_place, p_name, p_path }, me) { // anh_noi.sql
      if (!me || !p_path.startsWith(`${me}/`) || !db.files.some((f) => f.bucket === 'listing-images' && f.path === p_path)) throw new DbError('42501');
      if (!db.shots.some((x) => x.id === p_id)) db.shots.push({ id: p_id, place_id: p_place, place_name: p_name, user_id: me, path: p_path, is_shown: false, created_at: now() }); return null;
    },
    shots: () => db.shots.filter((x) => x.is_shown).map((x) => ({ place_id: x.place_id, path: x.path })),
    admin_shots: (_, me) => { boss(me); return db.shots.filter((x) => !x.is_shown).map((x) => ({ id: x.id, place_id: x.place_id, place_name: x.place_name, path: x.path, display_name: profile(x.user_id).display_name, created_at: x.created_at })); },
    show_shot({ p_id }, me) { boss(me); const x = db.shots.find((y) => y.id === p_id); if (!x) throw new DbError('P0002'); db.shots = db.shots.filter((y) => y === x || y.place_id !== x.place_id || !y.is_shown); x.is_shown = true; return null; },
    drop_shot({ p_id }, me) { const x = db.shots.find((y) => y.id === p_id && (y.user_id === me || isAdmin(me))); if (!x) throw new DbError('P0002'); db.shots = db.shots.filter((y) => y !== x); return null; },
    add_tip({ p_id, p_place, p_name, p_body }, me) { tips.push({ id: p_id, place_id: p_place, place_name: p_name, body: p_body, user_id: me, status: 'pending', created_at: now() }); return null; },
    tips_of: ({ p_place }, me) => tips.filter((x) => x.place_id === p_place && x.status === 'approved').map((x) => ({ id: x.id, body: x.body, display_name: profile(x.user_id).display_name, created_at: x.created_at, is_mine: x.user_id === me })),
    show_tip: ({ p_id }, me) => { boss(me); tips.find((x) => x.id === p_id).status = 'approved'; return null; },
    drop_tip: ({ p_id }) => { tips.splice(tips.findIndex((x) => x.id === p_id), 1); return null; },
    near_put({ p }, me) {
      if (state.cats.near?.on === false) throw new DbError('CB020'); if (/phòng \d|số nhà|\d{8}/i.test(p.body)) throw new DbError('CB021');
      near.splice(0, near.length, ...near.filter((x) => x.user_id !== me)); const x = { id: randomUUID(), user_id: me, is_live: Boolean(p.live), is_open: Boolean(p.open), is_pick: Boolean(p.pick), is_friends: Boolean(p.friends) && !p.pick && !p.all, is_paused: false, moved_at: p.live ? now() : null, x: p.live ? [p.lat, p.lng] : null, pals: (p.pals ?? []).map((u) => ({ user_id: u, state: 'yes' })), mood: p.mood, body: p.body, lat: p.live ? snap(p.lat, 0.0023) : p.lat, lng: p.live ? snap(p.lng, 0.0025) : p.lng, spot: p.spot || null, is_all: Boolean(p.all) && !p.pick && !p.friends, held: null, created_at: now(), ends_at: iso(Date.now() + p.hours * 3600000), talk: [] }; near.push(x); return x.id;
    },
    near_list: (_, me) => (state.cats.near?.on === false ? { off: true, items: [] } : { off: false, items: near.filter((x) => canNear(x, me)).sort((a, b) => (b.user_id === me) - (a.user_id === me)).map(({ talk, x: point, pals, ...x }) => ({ ...x, ...(x.is_paused ? { lat: null, lng: null } : exactNear({ ...x, pals }, me) && { lat: point[0], lng: point[1] }), is_exact: Boolean(exactNear({ ...x, pals }, me)), asked: palOf({ pals }, me), follows: db.user_follows.some((f) => f.follower_id === me && f.following_id === x.user_id), is_friend: isFriend(me, x.user_id), is_friends: Boolean(x.is_friends), pals: x.user_id === me ? pals.filter((p) => p.state !== 'no').map((p) => ({ ...p, display_name: profile(p.user_id).display_name, avatar_url: null })) : null, display_name: profile(x.user_id).display_name, avatar_url: null, is_mine: x.user_id === me, held: Boolean(x.held), joins: talk.filter((y) => y.kind === 'join').length, likes: talk.filter((y) => y.kind === 'like').length, talks: talk.filter((y) => y.kind === 'reply').length })) }),
    near_story: ({ p_id }, me) => nearOf(p_id, me).talk.map((y) => ({ ...y, display_name: profile(y.user_id).display_name, avatar_url: null, is_mine: y.user_id === me })),
    near_say({ p_id, p_kind, p_body, p_image, p_zone }, me) {
      const x = nearOf(p_id, me); const had = x.talk.findIndex((y) => y.kind === p_kind && y.user_id === me);
      if (['join', 'like'].includes(p_kind) && had >= 0) x.talk.splice(had, 1); else x.talk.push({ id: randomUUID(), kind: p_kind, body: p_body ?? '', image: p_image || null, zone: p_zone || null, created_at: now(), user_id: me }); return null;
    },
    near_move({ p_id, p_lat, p_lng }, me) { const x = nearOf(p_id, me); if (x.user_id !== me) throw new DbError('P0002'); x.lat = p_lat; x.lng = p_lng; x.spot = null; x.is_live = false; return null; },
    near_track({ p_id, p_lat, p_lng }, me) { const x = near.find((y) => y.id === p_id && y.user_id === me && y.is_live); if (!x) return null; Object.assign(x, { x: [p_lat, p_lng], lat: snap(p_lat, 0.0023), lng: snap(p_lng, 0.0025), moved_at: now(), is_paused: false }); return { asks: x.pals.filter((p) => p.state === 'ask').length, ends_at: x.ends_at }; },
    near_pause({ p_id }, me) { const x = near.find((y) => y.id === p_id && y.user_id === me); if (x) Object.assign(x, { is_paused: true, x: null }); return null; },
    near_ask({ p_id }, me) { const x = nearOf(p_id, me); if (!palOf(x, me)) x.pals.push({ user_id: me, state: 'ask' }); return null; },
    near_answer({ p_user, p_ok }, me) { const p = near.find((y) => y.user_id === me)?.pals.find((y) => y.user_id === p_user); if (!p) throw new DbError('P0002'); p.state = p_ok ? 'yes' : 'no'; return null; },
    near_more: (_, me) => { const x = near.find((y) => y.user_id === me); x.ends_at = iso(Date.parse(x.ends_at) + 3600000); return x.ends_at; },
    near_off: (_, me) => { near.splice(0, near.length, ...near.filter((x) => x.user_id !== me)); return null; },
    near_report: ({ p_id }, me) => { nearOf(p_id, me).held = 'report'; return null; },
    near_admin: (_, me) => { boss(me); return { held: near.filter((x) => x.held).map((x) => ({ id: x.id, user_id: x.user_id, display_name: profile(x.user_id).display_name, body: x.body, held: x.held, created_at: x.created_at, notes: x.talk.filter((y) => y.kind === 'note').map((y) => y.body), reasons: 'Lý do khác' })), past: [] }; },
    near_review: ({ p_id, p_ok }, me) => { boss(me); const i = near.findIndex((x) => x.id === p_id); if (p_ok) near[i].held = null; else near.splice(i, 1); return null; },
    keep_push_device({ p_endpoint }, me) { (db.push_kept ??= []).push([me, p_endpoint]); return null; },
    office_listing_ok({ p_listing }, me) { if (!isAdmin(me)) throw new DbError('42501'); (db.office_ok ??= []).push(p_listing); return true; },
    friend_send({ p_user, p_note = '', p_code = '' }, me) {
      if (!me) throw new DbError('42501');
      if (!p_user || p_user === me || p_user === PRESS || p_user === '00000000-0000-4000-8000-00000000a0a0') throw new DbError('22023');
      const target = profile(p_user);
      if (!target) throw new DbError('P0002');
      if (blocked(me, p_user)) throw new DbError('CB001');
      const cleanCode = String(p_code ?? '').trim().toUpperCase();
      let codeOk = false;
      if (cleanCode) {
        codeOk = db.friend_codes.some((c) => c.user_id === p_user && c.code === cleanCode);
        if (!codeOk) throw new DbError('P0002');
      }
      const [low, high] = pairKey(me, p_user);
      const row = db.friendships.find((f) => f.low === low && f.high === high);
      if (row?.status === 'accepted') return 'accepted';
      if (row?.status === 'pending' && row.requester_id === me) return 'pending';
      if (!codeOk && !target.is_public) throw new DbError('P0002');
      if (row?.status === 'pending' && row.requester_id === p_user) {
        if (friendSet(me).size >= 500 || friendSet(p_user).size >= 500) throw new DbError('CB030');
        row.status = 'accepted'; row.decided_at = now();
        openFriendChat(me, p_user);
        notify(p_user, me, 'friend_accepted');
        return 'accepted';
      }
      if (row?.status === 'declined' && row.requester_id === me && Date.now() - Date.parse(row.decided_at ?? 0) < 7 * DAY) throw new DbError('CB031');
      if (friendSet(me).size >= 500) throw new DbError('CB030');
      const note = String(p_note ?? '').trim().slice(0, 120);
      if (row) Object.assign(row, { requester_id: me, status: 'pending', note, created_at: now(), decided_at: null });
      else db.friendships.push({ low, high, requester_id: me, status: 'pending', note, created_at: now(), decided_at: null });
      db.notifications = db.notifications.filter((n) => !(n.recipient_id === p_user && n.actor_id === me && n.type === 'friend_request'));
      notify(p_user, me, 'friend_request');
      return 'pending';
    },
    friend_respond({ p_user, p_accept }, me) {
      if (!me) throw new DbError('42501');
      const [low, high] = pairKey(me, p_user);
      const row = db.friendships.find((f) => f.low === low && f.high === high);
      if (!row || row.status !== 'pending' || row.requester_id === me) throw new DbError('P0002');
      if (p_accept) {
        if (blocked(me, p_user)) throw new DbError('CB001');
        if (friendSet(me).size >= 500 || friendSet(p_user).size >= 500) throw new DbError('CB030');
        row.status = 'accepted'; row.decided_at = now();
        openFriendChat(me, p_user);
        notify(p_user, me, 'friend_accepted');
      } else {
        row.status = 'declined'; row.decided_at = now();
      }
      db.notifications = db.notifications.filter((n) => !(n.recipient_id === me && n.actor_id === p_user && n.type === 'friend_request'));
      return null;
    },
    friend_cancel({ p_user }, me) {
      if (!me) throw new DbError('42501');
      const [low, high] = pairKey(me, p_user);
      db.friendships = db.friendships.filter((f) => !(f.low === low && f.high === high && f.status === 'pending' && f.requester_id === me));
      db.notifications = db.notifications.filter((n) => !(n.recipient_id === p_user && n.actor_id === me && n.type === 'friend_request'));
      return null;
    },
    friend_remove({ p_user }, me) {
      if (!me) throw new DbError('42501');
      const [low, high] = pairKey(me, p_user);
      db.friendships = db.friendships.filter((f) => !(f.low === low && f.high === high && f.status === 'accepted'));
      return null;
    },
    friend_list(_, me) {
      if (!me) throw new DbError('42501');
      const row = (f, uid) => { const p = profile(uid); return { id: p.id, display_name: p.display_name, avatar_url: p.avatar_url, role: roleOf(p.id), home_area: p.home_area, hometown: p.hometown, note: f.note, created_at: f.created_at, decided_at: f.decided_at }; };
      const friends = db.friendships.filter((f) => f.status === 'accepted' && (f.low === me || f.high === me)).map((f) => [f, f.low === me ? f.high : f.low]).filter(([, uid]) => !blocked(me, uid)).map(([f, uid]) => row(f, uid)).sort((a, b) => a.display_name.localeCompare(b.display_name));
      const incoming = db.friendships.filter((f) => f.status === 'pending' && f.requester_id !== me && (f.low === me || f.high === me) && !blocked(me, f.requester_id)).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).map((f) => row(f, f.requester_id));
      const outgoing = db.friendships.filter((f) => f.status === 'pending' && f.requester_id === me && (f.low === me || f.high === me)).map((f) => [f, f.low === me ? f.high : f.low]).filter(([, uid]) => !blocked(me, uid)).sort(([a], [b]) => String(b.created_at).localeCompare(String(a.created_at))).map(([f, uid]) => row(f, uid));
      return { friends, incoming, outgoing };
    },
    friend_status({ p_user }, me) {
      if (!me) throw new DbError('42501');
      if (!p_user || p_user === me || blocked(me, p_user)) return { state: 'none', mutual_count: 0 };
      const [low, high] = pairKey(me, p_user);
      const row = db.friendships.find((f) => f.low === low && f.high === high);
      const state_ = row?.status === 'accepted' ? 'friends' : row?.status === 'pending' ? (row.requester_id === me ? 'outgoing' : 'incoming') : 'none';
      return { state: state_, mutual_count: mutualCount(me, p_user) };
    },
    friend_mutuals({ p_users }, me) {
      const out = {};
      for (const uid of [...new Set((p_users ?? []).slice(0, 50))].filter((u) => u && u !== me)) {
        out[uid] = { is_friend: Boolean(me) && !blocked(me, uid) && isFriend(me, uid), mutual_count: me ? mutualCount(me, uid) : 0 };
      }
      return out;
    },
    friend_code_get({ p_rotate = false }, me) {
      if (!me) throw new DbError('42501');
      const cur = db.friend_codes.find((c) => c.user_id === me);
      if (cur && !p_rotate) return cur.code;
      let code;
      do { code = makeFriendCode(); } while (db.friend_codes.some((c) => c.code === code));
      if (cur) { cur.code = code; cur.created_at = now(); } else db.friend_codes.push({ user_id: me, code, created_at: now() });
      return code;
    },
    friend_code_lookup({ p_code }, me) {
      if (!me) throw new DbError('42501');
      const clean = String(p_code ?? '').trim().toUpperCase();
      if (!/^[A-Z2-9]{10}$/.test(clean)) return null;
      const entry = db.friend_codes.find((c) => c.code === clean);
      if (!entry || blocked(me, entry.user_id)) return null;
      const p = profile(entry.user_id);
      const st = RPC.friend_status({ p_user: p.id }, me);
      return { id: p.id, display_name: p.display_name, avatar_url: p.avatar_url, role: roleOf(p.id), home_area: p.home_area, hometown: p.hometown, is_me: p.id === me, state: st.state, mutual_count: st.mutual_count };
    },
  };
  const PUBLIC_RPC = new Set(['scam_check', 'luong_xem', 'login_handle', 'shots', 'tips_of', 'spot_people', 'log_store_hit', 'log_store_lang', 'claim_state', 'spoken_list', 'spoken_at', 'group_list', 'group_detail']);

  /* ---- Cổng vào ---- */
  function answer({ method, url, body, token, prefer }) {
    const u = new URL(url);
    const path = decodeURIComponent(u.pathname);
    const params = [...u.searchParams];
    const me = tokens.get(token) ?? null;
    // Hàm "account" tự kiểm tra phiên và trả lời bằng mã của nó (supabase/functions/account).
    if (path === '/functions/v1/account' && ['delete', 'new-code'].includes(body?.action)) {
      if (!me) return { status: 401, json: { error_code: 'sign_in' } };
      if (body.password !== accounts.get(me).password) return { status: 400, json: { error_code: 'password_wrong' } };
      if (body.action === 'new-code') { Object.assign(accounts.get(me), { code: NEW_CODE, hasRecovery: true }); return { json: { recoveryCode: NEW_CODE } }; }
      // Không để ứng dụng mất người quản trị cuối cùng. Kho ảnh hỏng (state.storageDown) thì dừng trước khi xóa, tài khoản còn nguyên để thử lại.
      if (isAdmin(me) && [...accounts.values()].filter((a) => a.role === 'admin').length === 1) return { status: 409, json: { error_code: 'last_admin' } };
      if (state.storageDown) return { status: 500, json: { error_code: 'server' } };
      dropUser(me);
      return { json: { deleted: true } };
    }
    // Lấy lại mật khẩu bằng mã khôi phục: không nói rõ sai tên hay sai mã; mã dùng xong là hết, máy chủ phát mã mới và đuổi các máy đang đăng nhập.
    if (path === '/functions/v1/account' && body?.action === 'recover') {
      const name = String(body.username ?? '').trim().toLowerCase();
      if (!/^[a-z][a-z0-9_]{2,19}$/.test(name)) return { status: 400, json: { error_code: 'username_invalid' } };
      const weak = passwordProblem(body.password, name);
      if (weak) return { status: 400, json: { error_code: weak } };
      const plain = (code) => String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      const [user, a] = [...accounts].find(([, x]) => x.username === name && x.code && plain(x.code) === plain(body.code)) ?? [];
      if (!user) return { status: 400, json: { error_code: 'recovery_wrong' } };
      Object.assign(a, { password: body.password, code: NEW_CODE, hasRecovery: true });
      revoke(user);
      return { json: { session: openSession(user), recoveryCode: NEW_CODE } };
    }
    if (token && !me) return { status: 401, json: { code: 'PGRST301', message: 'JWT expired' } };
    let m;
    if (path === '/auth/v1/token') {
      const kind = u.searchParams.get('grant_type');
      if (kind === 'password') { const [user] = [...accounts].find(([, a]) => a.email === body.email?.toLowerCase() && a.password === body.password) ?? []; return user ? { json: openSession(user) } : { status: 400, json: { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' } }; }
      if (kind === 'refresh_token') { const user = refreshTokens.get(body.refresh_token); refreshTokens.delete(body.refresh_token); return user ? { json: openSession(user) } : { status: 400, json: { error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' } }; }
    }
    if (path === '/auth/v1/logout') { tokens.delete(token); return { status: 204 }; }
    if (path === '/auth/v1/settings') return { json: { external: state.providers ?? { google: false, facebook: false } } };
    if (path === '/auth/v1/authorize') return { status: 204 };
    if (path === '/auth/v1/user' && method === 'PUT' && me) {
      // Supabase Auth: mật khẩu mới phải khác mật khẩu cũ; đổi xong thì mọi phiên khác của người này bị hủy, phiên đang dùng còn.
      if (body.password === accounts.get(me).password) return { status: 422, json: { code: 422, error_code: 'same_password', msg: 'New password should be different from the old password.' } };
      accounts.get(me).password = body.password;
      for (const [k, v] of tokens) if (v === me && k !== token) tokens.delete(k);
      for (const [k, v] of refreshTokens) if (v === me && k !== partner.get(token)) refreshTokens.delete(k);
      return { json: { id: me } };
    }
    if (path === '/auth/v1/user' && method === 'GET' && me) return { json: { id: me, email: accounts.get(me).email, app_metadata: { username: accounts.get(me).username, providers: ['email'] } } };
    // Tự dịch nội dung công khai: mặc định trả "không cần dịch"; kịch bản đặt state.dichCong = (body) => câu trả lời để thử.
    if (path === '/functions/v1/dich-cong') { (state.dichCongAsked ??= []).push(body); return state.dichCong ? state.dichCong(body) : { json: { same: true, from: 'vi' } }; }
    if (path === '/functions/v1/viet-tin' && body?.photos) return state.photoCheck ? { json: state.photoCheck } : { json: {} };
    if (path === '/functions/v1/viet-tin' && body?.mine) return { status: 202, json: { queued: 1 } };
    if (path === '/functions/v1/viet-tin' && state.writing && body?.wait) return { status: 202, json: { writing: true } }; // máy chủ đang viết ngầm đúng tin này
    if (path === '/functions/v1/viet-tin' && state.aiDown) return { status: 502, json: { code: 'ai_failed' } };
    if (path === '/functions/v1/viet-tin' && state.split) return { json: { split: state.split } };
    if (path === '/functions/v1/viet-tin') if (quick.some((r) => r.body.startsWith('Hỏi'))) return { json: { verdict: 'not_listing', ask_message: '', category: 'cho-viet', title: 'Hỏi thẻ xanh', description: 'Câu hỏi.', price: '', currency: 'MOP', area: '', attributes: [], warnings: [], crops: [] } };
    if (path === '/functions/v1/viet-tin') return { json: { verdict: 'ready', ask_message: '', posted_at: '3 phút', category: 'thanh-ly', title: 'Thanh lý nồi cơm điện còn mới', description: 'Nồi cơm còn mới, lấy tại Taipa.', price: '100', currency: 'MOP', area: 'taipa', attributes: [{ key: 'condition', value: 'Như mới' }], warnings: ['Chưa ghi dung tích nồi'], crops: quick.some((r) => r.shots.length) ? [{ shot: 0, x1: 10, y1: 10, x2: 210, y2: 210 }] : [] } };
    if (path === '/functions/v1/viet-giup') state.helpAsked = body;
    if (path === '/functions/v1/viet-giup' && state.help === 502) return { status: 502, json: { code: 'ai_failed' } };
    if (path === '/functions/v1/viet-giup' && state.help === 422) return { status: 422, json: { code: 'not_listing' } };
    if (path === '/functions/v1/viet-giup') return state.help ? { json: state.help } : { status: 503, json: { code: 'not_ready' } };
    if (path === '/functions/v1/van-phong') { if (!isAdmin(me)) return { status: 403, json: { code: 'denied' } }; state.catAsked = body; return state.cat ? { json: { text: state.cat } } : { status: 503, json: { code: 'not_ready' } }; }
    if (path === '/functions/v1/sen') { if (!me) return { status: 401, json: { code: 'sign_in' } }; if (body.warm) return { status: 204 }; state.senAsked = body; (state.senAll ??= []).push(body); if (state.senNext?.length) state.sen = state.senNext.shift(); return state.sen ? { lines: [...(state.sen.reply.match(/[^]{1,9}/gu) ?? []).map((t) => ({ t })), { done: state.sen }] } : { status: 503, json: { code: 'not_ready' } }; }
    // functions/video: kho thật là Supabase hoặc R2 (trình duyệt chỉ thấy một đường dẫn ký sẵn), ở đây tệp nằm trong `stored`.
    if (path === '/functions/v1/video') {
      if (body.action === 'view') { const v = db.videos.find((x) => x.id === body.id); return v && READ.videos(v, me) ? { json: { url: `https://acc.r2.cloudflarestorage.com/kho/${v.key}?X-Amz-Signature=gia` } } : { status: 404, json: { error_code: 'not_found' } }; }
      if (!me) return { status: 401, json: { error_code: 'sign_in' } };
      if (body.action === 'upload') {
        if (state.videoRefuse) return { status: 507, json: { error_code: state.videoRefuse } };
        const id = randomUUID();
        db.videos.push({ id, owner_id: me, listing_id: null, post_id: null, key: `${id}.mp4`, mime: body.type, size: body.size, seconds: body.seconds, ready: false, created_at: now() });
        return { json: { id, url: `https://acc.r2.cloudflarestorage.com/kho/${id}.mp4?X-Amz-Signature=gia` } };
      }
      if (body.action === 'done') db.videos.find((x) => x.id === body.id).ready = true;
      return { json: { ok: true } };
    }
    // ---- Chụp là hiểu và Viết giúp thư: state.paper / state.letter là { status, json } máy chủ giả trả; không đặt thì 503 như khi chưa cài secret. Lời gọi được ghi lại để kịch bản soi. ----
    if (path === '/functions/v1/doc-giay' || path === '/functions/v1/viet-thu') {
      const key = path.endsWith('doc-giay') ? 'paper' : 'letter';
      if (!me) return { status: 401, json: { error_code: 'sign_in' } };
      (state[`${key}Asked`] ??= []).push(body);
      return state[key] ?? { status: 503, json: { error_code: 'not_ready' } };
    }
    // ---- Thực đơn nhiều thứ tiếng: state.menu là { status, json } máy chủ giả trả (không đặt thì 503). Chỉ chủ cửa hàng gọi được, như hàm thật. ----
    if (path === '/functions/v1/thuc-don') {
      if (!me) return { status: 401, json: { error_code: 'sign_in' } };
      if (!db.stores.some((x) => x.id === body?.store && x.owner_id === me)) return { status: 403, json: { error_code: 'not_owner' } };
      (state.menuAsked ??= []).push(body);
      return state.menu ?? { status: 503, json: { error_code: 'not_ready' } };
    }
    if (path === '/functions/v1/turn') return me ? { json: state.relay } : { status: 401, json: { code: 'sign_in' } };
    if (path === '/functions/v1/account' && body?.action === 'signup') {
      if ([...accounts.values()].some((a) => a.username === body.username.toLowerCase())) return { status: 409, json: { code: 'username_taken' } };
      const made = addUser({ username: body.username.toLowerCase(), password: body.password, name: 'Thành viên 4821' });
      accounts.get(made).code = NEW_CODE;
      return { json: { session: openSession(made), recoveryCode: NEW_CODE } };
    }
    if ((m = /^\/storage\/v1\/object\/public\/([\w-]+)\/(.+)$/.exec(path)) && method === 'GET') return { image: true };
    if ((m = /^\/storage\/v1\/object\/sign\/([\w-]+)$/.exec(path)) && method === 'POST') {
      const can = (p) => (m[1] === 'personal-pins' ? (Boolean(me) && p.startsWith(`${me}/`)) : !CHAT_BUCKETS[m[1]] || (Boolean(me) && (p.startsWith(`${me}/`) || canViewChatFile(p, me))));
      return { json: body.paths.map((p) => (can(p) ? { path: p, signedURL: `/object/sign/${m[1]}/${p}?token=gia`, error: null } : { path: p, signedURL: null, error: 'Either the object does not exist or you do not have access to it' })) };
    }
    if (/^\/storage\/v1\/object\/sign\/.+/.test(path) && method === 'GET') return { image: true };
    if ((m = /^\/storage\/v1\/object\/([\w-]+)\/(.+)$/.exec(path)) && method === 'POST') {
      if (!me || !m[2].startsWith(`${me}/`)) return { status: 403, json: { statusCode: '403', message: 'row-level security' } };
      if (db.files.some((f) => f.bucket === m[1] && f.path === m[2])) return { status: 409, json: { statusCode: '409', code: 'KeyAlreadyExists' } };
      const cap = m[1] === 'personal-pins' ? 200 : CHAT_BUCKETS[m[1]];
      if (cap && db.files.filter((f) => f.bucket === m[1] && f.owner === me).length >= cap) return { status: 403, json: { statusCode: '403', message: 'row-level security' } };
      db.files.push({ bucket: m[1], path: m[2], owner: me });
      return { json: { Key: `${m[1]}/${m[2]}` } };
    }
    if ((m = /^\/storage\/v1\/object\/([\w-]+)$/.exec(path)) && method === 'DELETE') { const sent = (f) => Boolean(CHAT_BUCKETS[f.bucket]) && db.messages.some((x) => [x.image_path, x.media_path].includes(f.path)); db.files = db.files.filter((f) => !(f.bucket === m[1] && f.owner === me && body.prefixes.includes(f.path) && !sent(f))); return { json: [] }; } // tệp đã gửi trong chat thì người gửi không xóa được
    if ((m = /^\/rest\/v1\/rpc\/(\w+)$/.exec(path)) && method === 'POST') {
      if (!RPC[m[1]]) throw new Unsupported(`hàm ${m[1]}`);
      if (!me && !PUBLIC_RPC.has(m[1])) throw new DbError('42501', 'permission denied for function', 401);
      if (m[1].startsWith('admin_') && !isAdmin(me)) throw new DbError('42501');
      const out = RPC[m[1]](body ?? {}, me);
      // Hàm trả về nhiều dòng thì nhận bộ lọc id và chọn cột trên địa chỉ, như máy chủ thật.
      const [one, cols] = [u.searchParams.get('id')?.slice(3), u.searchParams.get('select')?.split(',')];
      if (!Array.isArray(out) || (!one && !cols)) return { json: out };
      return { json: out.filter((r) => !one || r.id === one).map((r) => (cols ? Object.fromEntries(cols.map((k) => [k, r[k] ?? null])) : r)) };
    }
    if ((m = /^\/rest\/v1\/(\w+)$/.exec(path))) {
      const table = m[1];
      if (method === 'GET') { const { rows, total } = query(table, params, me); return { json: rows, headers: /count=exact/.test(prefer) ? { 'content-range': `${rows.length ? `0-${rows.length - 1}` : '*'}/${total}` } : {} }; }
      if (method === 'POST') { const row = insert(table, body, me, /ignore-duplicates/.test(prefer)); return /return=representation/.test(prefer) ? { status: 201, json: [Object.fromEntries((u.searchParams.get('select') ?? 'id').split(',').map((k) => [k, row[k]]))] } : { status: 201 }; }
      if (method === 'PATCH') { if (!me) throw new DbError('42501', 'permission denied', 401); return { json: patch(table, params, body, me) }; }
      if (method === 'DELETE') return { json: remove(table, params, me) };
    }
    throw new Unsupported('đường dẫn');
  }

  const stored = []; // tệp đã tải lên kho video
  async function keep(route) {
    const request = route.request();
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (request.method() === 'PUT') stored.push(request.postDataBuffer());
    await route.fulfill(request.method() === 'GET' ? { status: 200, headers, contentType: 'video/mp4', body: stored.at(-1) ?? '' } : { status: request.method() === 'OPTIONS' ? 204 : 200, headers });
  }
  const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': 'content-range' };
  async function handle(route) {
    const request = route.request();
    const method = request.method();
    const url = request.url();
    if (method === 'OPTIONS') { await route.fulfill({ status: 204, headers: CORS }); return; }
    const headers = request.headers();
    const raw = /^image|^video|^audio/.test(headers['content-type'] ?? '') ? null : request.postData();
    const entry = { method, path: decodeURIComponent(url.replace(/^https:\/\/[^/]+/, '')), body: raw ? JSON.parse(raw) : null };
    log.push(entry);
    const fault = faults.find((f) => f.left > 0 && f.match.test(`${method} ${entry.path}`));
    if (fault) { fault.left -= 1; fault.hits += 1; entry.fault = fault.kind; }
    if (fault?.kind === 'cut-before') { await route.abort('connectionreset'); return; }
    if (typeof fault?.kind === 'number') { await route.fulfill({ status: fault.kind, headers: CORS, json: { code: String(fault.kind), message: 'lỗi giả' } }); return; }
    let out;
    try {
      out = answer({ method, url, body: entry.body, token: headers.authorization?.replace(/^Bearer /, ''), prefer: headers.prefer ?? '' });
    } catch (error) {
      if (error instanceof DbError) out = { status: error.status ?? STATUS[error.code] ?? 400, json: { code: error.code, message: error.message, details: null, hint: null } };
      else { unsupported.push(`${method} ${entry.path} (${error instanceof Unsupported ? error.message : error.stack})`); out = { status: 501, json: { code: 'chua-ho-tro', message: error.message } }; }
    }
    entry.status = out.status ?? 200;
    if (fault?.kind === 'slow') await new Promise((done) => { setTimeout(done, fault.ms); });
    if (fault?.kind === 'cut-after') { await route.abort('connectionreset'); return; } // máy chủ đã ghi xong, câu trả lời không về tới máy
    await route.fulfill(out.lines ? { status: 200, headers: { ...CORS, 'content-type': 'application/x-ndjson' }, body: out.lines.map((l) => `${JSON.stringify(l)}\n`).join('') } : out.image ? { status: 200, headers: CORS, contentType: 'image/png', body: PNG } : { status: out.status ?? 200, headers: { ...CORS, ...out.headers, 'content-type': 'application/json' }, body: out.json === undefined ? '' : JSON.stringify(out.json) }).catch(() => {}); // trang vừa đóng
  }
  const state = { cats: {}, live: true, hasSearches: true, hasDismissVisit: true, hasPayMonth: true, hasLangs: true, hasClaims: true, hasTongues: true, hasPersonalPins: true, hasGroups: true, hasPersonalAlerts: true, tongues: {}, /* hasLangs, hasClaims, hasTongues: bao_cao_quan.sql, nhan_quan.sql và noi_tieng.sql; đặt false để thử web chạy trên database chưa có các tệp đó. tongues: tiếng đã tick theo mã cửa hàng hoặc mã nơi */ hasBadgeReset: true, hasPrivateAuthors: true, sdp: (text) => text, relay: { iceServers: [], ttl: 0 } }; // hasBadgeReset, hasPrivateAuthors: đã chạy trên Production ngày 02/01/2027. // sdp: sửa lời mời kết nối để giả một mạng không cho nối thẳng; relay: câu trả lời của functions/turn
  function socket(ws) {
    if (!state.live) { ws.close(); return; }
    const s = { ws, user: null };
    ws.onMessage((text) => {
      const m = JSON.parse(text);
      const reply = (status) => ws.send(JSON.stringify({ topic: m.topic, event: 'phx_reply', ref: m.ref, payload: { status, response: {} } }));
      if (m.event !== 'phx_join') { reply('ok'); return; }
      const user = tokens.get(m.payload.access_token);
      if (!user || m.topic !== `realtime:user:${user}`) { reply('error'); return; }
      s.user = user;
      sockets.add(s);
      reply('ok');
    });
    ws.onClose(() => { sockets.delete(s); });
  }

  // Đăng nhanh (supabase/proposals/quick_posts.sql).
  // Web chính vẫn nhận khách; bản thử nghiệm đăng nhập trước khi gửi (bài 16 kiểm user_id).
  /** Chỉ mã đang dùng hết hạn, mã làm mới còn tốt: như khi đồng hồ máy người dùng chạy chậm. */
  const expire = (user) => { for (const [k, v] of tokens) if (v === user) tokens.delete(k); };

  PUBLIC_RPC.add('submit_quick_post');
  const quick = [];
  const lessons = [];
  // Gợi ý tin có sẵn cho người đang tìm (supabase/proposals/listing_offers.sql).
  db.offers = [];
  const seeking = (l) => l.category_data?.roomKind === 'Cần thuê' || l.category_data?.jobKind === 'Tìm việc' || ['Cần mua', 'Cần dịch vụ'].includes(l.category_data?.needKind) || l.category_data?.adType === 'Cần tìm';
  const GOODS = ['cho-viet', 'am-thuc', 'thanh-ly', 'cong-nghe', 'thuoc-my-pham'];
  const onShow = (l) => l?.status === 'published' && !l.is_hidden && l.is_available;
  const liveOffers = (id) => db.offers.filter((o) => o.wanted_id === id && o.status === 'new' && !blocked(listingOf(id).owner_id, o.user_id) && (o.store_id || onShow(listingOf(o.listing_id))));
  Object.assign(RPC, {
    offer_listing({ p_wanted, p_listing, p_store, p_message }, me) {
      const w = listingOf(p_wanted); const l = listingOf(p_listing);
      if (!onShow(w) || !seeking(w) || w.owner_id === me || w.category_data.proxy) throw new DbError('CB010');
      if (blocked(w.owner_id, me)) throw new DbError('CB001');
      if (p_store ? !db.stores.some((s) => s.id === p_store && s.owner_id === me) : !onShow(l) || l.owner_id !== me || seeking(l) || (w.category_id !== 'rao-vat' && w.category_id !== l.category_id && !(GOODS.includes(w.category_id) && GOODS.includes(l.category_id)))) throw new DbError('CB010');
      const old = db.offers.find((o) => o.wanted_id === p_wanted && o.user_id === me);
      if (old && old.status !== 'withdrawn') throw new DbError('CB009');
      const row = { listing_id: p_listing, store_id: p_store, message: p_message, status: 'new', created_at: now() };
      if (old) { Object.assign(old, row); return null; }
      db.offers.push({ id: randomUUID(), wanted_id: p_wanted, user_id: me, ...row });
      notify(w.owner_id, me, 'listing_offer', { post_id: db.posts.find((p) => p.listing_id === p_wanted).id });
      return null;
    },
    offer_state: ({ p_wanted }, me) => { const own = db.offers.find((o) => o.wanted_id === p_wanted && o.user_id === me); return [{ total: liveOffers(p_wanted).length, mine: { new: 'new', declined: 'closed' }[own?.status] ?? '' }]; },
    my_offers: ({ p_wanted }, me) => (listingOf(p_wanted)?.owner_id === me ? liveOffers(p_wanted).map((o) => ({ ...o, user_name: db.profiles.find((p) => p.id === o.user_id).display_name })) : []),
    decline_offer({ p_id }, me) { const o = db.offers.find((x) => x.id === p_id && listingOf(x.wanted_id).owner_id === me && x.status === 'new'); if (!o) throw new DbError('P0002'); o.status = 'declined'; return null; },
    withdraw_offer({ p_wanted }, me) { const o = db.offers.find((x) => x.wanted_id === p_wanted && x.user_id === me && x.status === 'new'); if (!o) throw new DbError('P0002'); o.status = 'withdrawn'; return null; },
    submit_quick_post: (a, me) => { quick.push({ user_id: me?.id ?? me, id: crypto.randomUUID(), body: a.p_body, phone: a.p_phone, images: a.p_images, shots: a.p_shots ?? [], seller: a.p_seller ?? '', source: a.p_source ?? '', created_at: new Date().toISOString() }); return null; },
    submit_quick_post_at: (a, me) => { RPC.submit_quick_post(a, me); quick.at(-1).place = a.p_place; return null; },
    admin_quick_posts: () => quick,
    hand_over_listing: ({ p_listing, p_quick }, me) => {
      const from = quick.find((r) => r.id === p_quick); const l = db.listings.find((x) => x.id === p_listing);
      const admin = me?.id ?? me;
      if (!from?.user_id || from.user_id === admin || l?.owner_id !== admin) return false;
      l.owner_id = from.user_id; delete l.category_data.proxy; delete l.category_data.seller;
      return true;
    },
    my_quick_posts: (a, me) => quick.filter((q) => q.user_id === (me?.id ?? me)).map((q) => ({ answers: 0, draft: null, ...q })),
    skip_quick_question: (a) => { const q = quick.find((x) => x.id === a.p_id); q.draft = { ...q.draft, ask_message: '', skipped: true }; return null; },
    answer_quick_post: (a) => { const q = quick.find((x) => x.id === a.p_id); Object.assign(q, { body: `${q.body}\n\nNgười gửi trả lời: ${a.p_text}`, draft: null, answers: (q.answers ?? 0) + 1 }); return null; },
    add_quick_lesson: (a) => { lessons.push({ ...a, changed: JSON.stringify(a.p_bot) !== JSON.stringify(a.p_final) }); return null; },
    quick_lesson_stats: () => ({ total: lessons.length, same: lessons.filter((x) => !x.changed).length }),
    delete_quick_post: (a) => { quick.splice(quick.findIndex((r) => r.id === a.p_id), 1); return null; },
  });

  // Bản đồ cá nhân (supabase/proposals/personal_pins.sql) và Nhóm tương trợ (supabase/proposals/groups.sql).
  db.personal_pins = [];
  db.groups = [];
  db.group_members = [];
  db.group_posts = [];
  db.group_meetups = [];
  db.group_meetup_rsvps = [];
  db.group_pins = [];
  db.group_reports = [];
  const pinsOn = () => { if (!state.hasPersonalPins) throw new DbError('PGRST202', 'Could not find the function'); };
  const groupsOn = () => { if (!state.hasGroups) throw new DbError('PGRST202', 'Could not find the function'); };
  const pinArea = (lat, area) => (['peninsula', 'taipa', 'cotai', 'coloane'].includes(area) ? area : (lat >= 22.18 ? 'peninsula' : lat >= 22.15 ? 'taipa' : lat >= 22.133 ? 'cotai' : 'coloane'));
  const grpRole = (gid, uid) => db.group_members.find((m) => m.group_id === gid && m.user_id === uid && m.status === 'active')?.role ?? null;
  const grpStaff = (gid, uid) => isAdmin(uid) || ['owner', 'mod'].includes(grpRole(gid, uid));
  const pinRow = (r) => ({ id: r.id, title: r.title, kind: r.kind, note: r.note, lat: r.lat, lng: r.lng, area: r.area, photo_path: r.photo_path ?? null, remind_on: r.remind_on ?? null, source_ref: r.source_ref ?? '', created_at: r.created_at, updated_at: r.updated_at });
  const grpSummary = (g, me) => ({
    id: g.id, name: g.name, category: g.category, area: g.area, description: g.description, join_mode: g.join_mode, owner_id: g.owner_id, is_hidden: g.is_hidden, created_at: g.created_at, updated_at: g.updated_at,
    member_count: db.group_members.filter((m) => m.group_id === g.id && m.status === 'active').length,
    meetup_count: db.group_meetups.filter((mt) => mt.group_id === g.id && !mt.is_cancelled).length,
    pin_count: db.group_pins.filter((pn) => pn.group_id === g.id && !pn.is_hidden).length,
    my_role: me ? grpRole(g.id, me) : null,
    my_status: me ? (db.group_members.find((m) => m.group_id === g.id && m.user_id === me)?.status ?? null) : null,
  });
  Object.assign(RPC, {
    my_personal_pins(_, me) {
      pinsOn();
      if (!me) throw new DbError('42501');
      return db.personal_pins.filter((x) => x.user_id === me).sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 200).map(pinRow);
    },
    save_personal_pin({ p_id, p }, me) {
      pinsOn();
      if (!me) throw new DbError('42501');
      const title = String(p?.title ?? '').replace(/\s+/g, ' ').trim();
      const lat = Number(p?.lat); const lng = Number(p?.lng);
      const kind = String(p?.kind || 'luu-y');
      const note = String(p?.note ?? '').trim();
      const src = String(p?.source_ref ?? '').trim();
      const photo = p?.photo_path ? String(p.photo_path).trim() : null;
      if (!title || title.length > 80 || !['luu-y', 'quan-quen', 'nha-o', 'cho-lam', 'hen-gap', 'khac'].includes(kind) || note.length > 300 || !(lat > 22.105 && lat < 22.222 && lng > 113.525 && lng < 113.605) || (src && (!src.startsWith('#/') || src.length > 120)) || (photo && !photo.startsWith(`${me}/`))) throw new DbError('22023');
      if (photo && !db.files.some((f) => f.bucket === 'personal-pins' && f.path === photo)) throw new DbError('P0002');
      const ts = now();
      if (!p_id) {
        if (db.personal_pins.filter((x) => x.user_id === me).length >= 200) throw new DbError('CB043');
        const row = { id: randomUUID(), user_id: me, title, kind, note, lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), area: pinArea(lat, p?.area), photo_path: photo, remind_on: p?.remind_on || null, source_ref: src, created_at: ts, updated_at: ts };
        db.personal_pins.push(row);
        return pinRow(row);
      }
      const row = db.personal_pins.find((x) => x.id === p_id && x.user_id === me);
      if (!row) throw new DbError('P0002');
      Object.assign(row, { title, kind, note, lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), area: pinArea(lat, p?.area), photo_path: photo, remind_on: p?.remind_on || null, source_ref: src, updated_at: ts });
      return pinRow(row);
    },
    delete_personal_pin({ p_id }, me) {
      pinsOn();
      if (!me) throw new DbError('42501');
      const i = db.personal_pins.findIndex((x) => x.id === p_id && x.user_id === me);
      if (i === -1) return false;
      db.personal_pins.splice(i, 1);
      return true;
    },
    merge_personal_pins({ p_pins }, me) {
      pinsOn();
      if (!me) throw new DbError('42501');
      if (!Array.isArray(p_pins)) throw new DbError('22023');
      let added = 0;
      for (const item of p_pins.slice(0, 50)) {
        if (db.personal_pins.filter((x) => x.user_id === me).length >= 200) break;
        const title = String(item?.title ?? '').replace(/\s+/g, ' ').trim();
        const lat = Number(item?.lat); const lng = Number(item?.lng);
        if (!title || !(lat > 22.105 && lat < 22.222 && lng > 113.525 && lng < 113.605)) continue;
        const src = String(item?.source_ref ?? '').trim();
        const dup = db.personal_pins.some((x) => x.user_id === me && ((src && x.source_ref === src) || (x.title.toLowerCase() === title.toLowerCase() && x.lat.toFixed(5) === lat.toFixed(5) && x.lng.toFixed(5) === lng.toFixed(5))));
        if (dup) continue;
        const ts = now();
        db.personal_pins.push({ id: randomUUID(), user_id: me, title, kind: ['luu-y', 'quan-quen', 'nha-o', 'cho-lam', 'hen-gap', 'khac'].includes(item?.kind) ? item.kind : 'khac', note: String(item?.note ?? '').slice(0, 300), lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), area: pinArea(lat, item?.area), photo_path: null, remind_on: item?.remind_on || null, source_ref: src.startsWith('#/') ? src : '', created_at: ts, updated_at: ts });
        added += 1;
      }
      const list = RPC.my_personal_pins({}, me);
      return { added, total: list.length, pins: list };
    },
    group_list({ p_category, p_area, p_q, p_mine } = {}, me) {
      groupsOn();
      const needle = String(p_q ?? '').trim().toLowerCase();
      return db.groups.filter((g) => {
        if (g.is_hidden && !isAdmin(me) && g.owner_id !== me) return false;
        if (p_category && g.category !== p_category) return false;
        if (p_area && g.area !== p_area) return false;
        if (needle && !`${g.name} ${g.description}`.toLowerCase().includes(needle)) return false;
        if (p_mine && (!me || !db.group_members.some((m) => m.group_id === g.id && m.user_id === me && ['active', 'pending'].includes(m.status)))) return false;
        return true;
      }).sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map((g) => grpSummary(g, me));
    },
    group_detail({ p_group }, me) {
      groupsOn();
      const g = db.groups.find((x) => x.id === p_group);
      if (!g || (g.is_hidden && !isAdmin(me) && g.owner_id !== me)) return null;
      const mem = me ? db.group_members.find((m) => m.group_id === g.id && m.user_id === me) : null;
      const myRole = mem?.status === 'active' ? mem.role : null;
      const myStatus = mem?.status ?? null;
      const isStaff = isAdmin(me) || ['owner', 'mod'].includes(myRole);
      const locked = g.join_mode === 'approval' && myStatus !== 'active' && !isAdmin(me);
      return {
        ...grpSummary(g, me), is_staff: isStaff, locked,
        posts: locked ? [] : db.group_posts.filter((p) => p.group_id === g.id && !p.is_hidden).sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned) || b.created_at.localeCompare(a.created_at)).map((p) => ({ ...p, author_name: profile(p.author_id)?.display_name ?? 'Thành viên', author_avatar: profile(p.author_id)?.avatar_url ?? null })),
        meetups: locked ? [] : db.group_meetups.filter((mt) => mt.group_id === g.id).sort((a, b) => Number(a.is_cancelled) - Number(b.is_cancelled) || a.starts_at.localeCompare(b.starts_at)).map((mt) => ({ ...mt, creator_name: profile(mt.creator_id)?.display_name ?? 'Thành viên', going_count: db.group_meetup_rsvps.filter((r) => r.meetup_id === mt.id && r.status === 'going').length, is_going: Boolean(me && db.group_meetup_rsvps.some((r) => r.meetup_id === mt.id && r.user_id === me && r.status === 'going')) })),
        pins: locked ? [] : db.group_pins.filter((pn) => pn.group_id === g.id && !pn.is_hidden).sort((a, b) => b.created_at.localeCompare(a.created_at)).map((pn) => ({ ...pn, shared_by_name: profile(pn.shared_by)?.display_name ?? 'Thành viên' })),
        members_pending: !isStaff ? [] : db.group_members.filter((m) => m.group_id === g.id && m.status === 'pending').map((m) => ({ user_id: m.user_id, display_name: profile(m.user_id)?.display_name ?? 'Thành viên', avatar_url: profile(m.user_id)?.avatar_url ?? null, joined_at: m.joined_at })),
        members_active: locked ? [] : db.group_members.filter((m) => m.group_id === g.id && m.status === 'active').map((m) => ({ user_id: m.user_id, display_name: profile(m.user_id)?.display_name ?? 'Thành viên', avatar_url: profile(m.user_id)?.avatar_url ?? null, role: m.role, joined_at: m.joined_at })),
      };
    },
    group_create({ p }, me) {
      groupsOn();
      if (!me) throw new DbError('42501');
      const name = String(p?.name ?? '').replace(/\s+/g, ' ').trim();
      const cat = String(p?.category ?? '');
      if (name.length < 3 || name.length > 60 || !['nhau', 'di-choi', 'lam-viec', 'ban-be', 'o-ghep', 'khac'].includes(cat)) throw new DbError('22023');
      if (!isAdmin(me) && db.groups.filter((g) => g.owner_id === me && !g.is_hidden).length >= 2) throw new DbError('CB044');
      const ts = now();
      const g = { id: randomUUID(), name, category: cat, area: String(p?.area ?? ''), description: String(p?.description ?? '').trim().slice(0, 400), join_mode: p?.join_mode === 'approval' ? 'approval' : 'open', owner_id: me, pinned_post_id: null, is_hidden: false, created_at: ts, updated_at: ts };
      db.groups.push(g);
      db.group_members.push({ group_id: g.id, user_id: me, role: 'owner', status: 'active', joined_at: ts });
      return grpSummary(g, me);
    },
    group_join({ p_group }, me) {
      groupsOn();
      if (!me) throw new DbError('42501');
      const g = db.groups.find((x) => x.id === p_group && !x.is_hidden);
      if (!g) throw new DbError('P0002');
      const cur = db.group_members.find((m) => m.group_id === p_group && m.user_id === me);
      if (cur?.status === 'banned') throw new DbError('42501');
      if (cur) return cur.status;
      const st = g.join_mode === 'approval' ? 'pending' : 'active';
      db.group_members.push({ group_id: p_group, user_id: me, role: 'member', status: st, joined_at: now() });
      return st;
    },
    group_leave({ p_group }, me) {
      groupsOn();
      if (!me) throw new DbError('42501');
      const i = db.group_members.findIndex((m) => m.group_id === p_group && m.user_id === me);
      if (i === -1) return false;
      if (db.group_members[i].role === 'owner') throw new DbError('22023');
      db.group_members.splice(i, 1);
      return true;
    },
    group_decide_member({ p_group, p_user, p_action }, me) {
      groupsOn();
      if (!grpStaff(p_group, me)) throw new DbError('42501');
      const i = db.group_members.findIndex((m) => m.group_id === p_group && m.user_id === p_user);
      if (i === -1) throw new DbError('P0002');
      const m = db.group_members[i];
      if (m.role === 'owner') throw new DbError('22023');
      if (p_action === 'approve') { m.status = 'active'; m.role = 'member'; return 'active'; }
      if (p_action === 'reject') { db.group_members.splice(i, 1); return 'rejected'; }
      if (p_action === 'ban') { m.status = 'banned'; m.role = 'member'; return 'banned'; }
      if (p_action === 'make_mod') { m.role = 'mod'; return 'mod'; }
      m.role = 'member'; return 'member';
    },
    group_post_add({ p_group, p_content }, me) {
      groupsOn();
      if (!grpRole(p_group, me)) throw new DbError('42501');
      const content = String(p_content ?? '').trim();
      if (content.length < 2 || content.length > 1200) throw new DbError('22023');
      const ts = now();
      const post = { id: randomUUID(), group_id: p_group, author_id: me, content, is_pinned: false, is_hidden: false, created_at: ts };
      db.group_posts.push(post);
      const g = db.groups.find((x) => x.id === p_group); if (g) g.updated_at = ts;
      return { ...post, author_name: profile(me)?.display_name ?? 'Thành viên', author_avatar: profile(me)?.avatar_url ?? null };
    },
    group_post_drop({ p_post }, me) {
      groupsOn();
      const p = db.group_posts.find((x) => x.id === p_post && !x.is_hidden);
      if (!p) return false;
      if (p.author_id !== me && !grpStaff(p.group_id, me)) throw new DbError('42501');
      p.is_hidden = true; p.is_pinned = false;
      return true;
    },
    group_post_pin({ p_post, p_pin }, me) {
      groupsOn();
      const p = db.group_posts.find((x) => x.id === p_post && !x.is_hidden);
      if (!p) throw new DbError('P0002');
      if (!grpStaff(p.group_id, me)) throw new DbError('42501');
      db.group_posts.filter((x) => x.group_id === p.group_id).forEach((x) => { x.is_pinned = false; });
      p.is_pinned = Boolean(p_pin);
      return p.is_pinned;
    },
    group_meetup_create({ p_group, p }, me) {
      groupsOn();
      if (!grpRole(p_group, me)) throw new DbError('42501');
      const title = String(p?.title ?? '').trim();
      const hasPin = p?.lat != null && p?.lng != null;
      const lat = hasPin ? Number(p.lat) : null; const lng = hasPin ? Number(p.lng) : null;
      if (title.length < 2 || !p?.starts_at || (hasPin && !(lat > 22.105 && lat < 22.222 && lng > 113.525 && lng < 113.605))) throw new DbError('22023');
      const ts = now();
      const mt = { id: randomUUID(), group_id: p_group, creator_id: me, title, note: String(p?.note ?? '').trim(), starts_at: new Date(p.starts_at).toISOString(), max_people: p?.max_people ? Number(p.max_people) : null, place_name: String(p?.place_name ?? '').trim(), lat, lng, area: hasPin ? pinArea(lat, p?.area) : String(p?.area ?? ''), is_cancelled: false, created_at: ts };
      db.group_meetups.push(mt);
      db.group_meetup_rsvps.push({ meetup_id: mt.id, user_id: me, status: 'going', updated_at: ts });
      const g = db.groups.find((x) => x.id === p_group); if (g) g.updated_at = ts;
      return { ...mt, creator_name: profile(me)?.display_name ?? 'Thành viên', going_count: 1, is_going: true };
    },
    group_meetup_rsvp({ p_meetup, p_going }, me) {
      groupsOn();
      const mt = db.group_meetups.find((x) => x.id === p_meetup && !x.is_cancelled);
      if (!mt) throw new DbError('P0002');
      if (!grpRole(mt.group_id, me)) throw new DbError('42501');
      let r = db.group_meetup_rsvps.find((x) => x.meetup_id === p_meetup && x.user_id === me);
      if (p_going) {
        if (r?.status !== 'going') {
          const cnt = db.group_meetup_rsvps.filter((x) => x.meetup_id === p_meetup && x.status === 'going').length;
          if (mt.max_people && cnt >= mt.max_people) throw new DbError('CB045');
          if (r) r.status = 'going'; else db.group_meetup_rsvps.push({ meetup_id: p_meetup, user_id: me, status: 'going', updated_at: now() });
        }
      } else if (r) r.status = 'left';
      return { meetup_id: p_meetup, going_count: db.group_meetup_rsvps.filter((x) => x.meetup_id === p_meetup && x.status === 'going').length, is_going: Boolean(p_going) };
    },
    group_meetup_cancel({ p_meetup }, me) {
      groupsOn();
      const mt = db.group_meetups.find((x) => x.id === p_meetup && !x.is_cancelled);
      if (!mt) return false;
      if (mt.creator_id !== me && !grpStaff(mt.group_id, me)) throw new DbError('42501');
      mt.is_cancelled = true;
      return true;
    },
    group_pin_share({ p_group, p }, me) {
      groupsOn();
      if (!grpRole(p_group, me)) throw new DbError('42501');
      const title = String(p?.title ?? '').trim();
      const lat = Number(p?.lat); const lng = Number(p?.lng);
      if (!title || !(lat > 22.105 && lat < 22.222 && lng > 113.525 && lng < 113.605)) throw new DbError('22023');
      if (db.group_pins.filter((x) => x.group_id === p_group && !x.is_hidden).length >= 200) throw new DbError('CB046');
      const ts = now();
      const pn = { id: randomUUID(), group_id: p_group, shared_by: me, title, kind: ['luu-y', 'quan-quen', 'nha-o', 'cho-lam', 'hen-gap', 'khac'].includes(p?.kind) ? p.kind : 'luu-y', note: String(p?.note ?? '').trim(), lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), area: pinArea(lat, p?.area), is_hidden: false, created_at: ts };
      db.group_pins.push(pn);
      return { ...pn, shared_by_name: profile(me)?.display_name ?? 'Thành viên' };
    },
    group_pin_drop({ p_pin }, me) {
      groupsOn();
      const pn = db.group_pins.find((x) => x.id === p_pin && !x.is_hidden);
      if (!pn) return false;
      if (pn.shared_by !== me && !grpStaff(pn.group_id, me)) throw new DbError('42501');
      pn.is_hidden = true;
      return true;
    },
    group_report({ p_target_type, p_target_id, p_reason, p_details }, me) {
      groupsOn();
      if (!me) throw new DbError('42501');
      const id = randomUUID();
      db.group_reports.push({ id, reporter_id: me, target_type: p_target_type, target_id: p_target_id, reason: p_reason, details: p_details ?? '' });
      return id;
    },
    admin_group_hide({ p_group, p_hidden }, me) {
      groupsOn();
      boss(me);
      const g = db.groups.find((x) => x.id === p_group);
      if (!g) return false;
      g.is_hidden = Boolean(p_hidden);
      return true;
    },
  });

  // Nhắc hạn giấy tờ và mốc tỷ giá nền (supabase/proposals/personal_alerts_push.sql).
  db.paper_reminders = [];
  db.rate_alert_subs = [];
  const alertsOn = () => { if (!state.hasPersonalAlerts) throw new DbError('PGRST202', 'Could not find the function'); };
  Object.assign(RPC, {
    my_paper_reminders(_, me) {
      alertsOn();
      if (!me) throw new DbError('42501');
      return db.paper_reminders.filter((r) => r.user_id === me).sort((a, b) => a.due_on.localeCompare(b.due_on));
    },
    save_paper_reminder({ p }, me) {
      alertsOn();
      if (!me) throw new DbError('42501');
      const localId = String(p?.local_id ?? '').trim();
      const name = String(p?.name ?? '').replace(/\s+/g, ' ').trim();
      const kind = String(p?.kind ?? 'khac').trim() || 'khac';
      const due = String(p?.due_on ?? '').trim();
      if (!localId || localId.length > 80 || !name || name.length > 80 || !/^\d{4}-\d{2}-\d{2}$/.test(due) || (p?.enabled !== undefined && typeof p.enabled !== 'boolean')) throw new DbError('22023');
      let row = db.paper_reminders.find((r) => r.user_id === me && r.local_id === localId);
      const ts = now();
      if (!row) {
        if (db.paper_reminders.filter((r) => r.user_id === me).length >= 20) throw new DbError('CB047');
        row = { id: randomUUID(), user_id: me, local_id: localId, name, kind, due_on: due, enabled: p?.enabled !== false, updated_at: ts };
        db.paper_reminders.push(row);
      } else {
        Object.assign(row, { name, kind, due_on: due, enabled: p?.enabled !== false, updated_at: ts });
      }
      return { id: row.id, local_id: row.local_id, name: row.name, kind: row.kind, due_on: row.due_on, enabled: row.enabled, updated_at: row.updated_at };
    },
    delete_paper_reminder({ p_local_id }, me) {
      alertsOn();
      if (!me) throw new DbError('42501');
      const i = db.paper_reminders.findIndex((r) => r.user_id === me && r.local_id === String(p_local_id ?? '').trim());
      if (i === -1) return false;
      db.paper_reminders.splice(i, 1);
      return true;
    },
    my_rate_alerts(_, me) {
      alertsOn();
      if (!me) throw new DbError('42501');
      return db.rate_alert_subs.filter((r) => r.user_id === me).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    },
    save_rate_alert({ p }, me) {
      alertsOn();
      if (!me) throw new DbError('42501');
      const localId = String(p?.local_id ?? '').trim();
      const code = String(p?.code ?? 'MOP').trim().toUpperCase();
      const to = String(p?.to ?? 'VND').trim().toUpperCase();
      const direction = String(p?.direction ?? '').trim().toLowerCase();
      const target = Number(p?.target);
      if (!localId || localId.length > 80 || !['MOP', 'HKD', 'CNY', 'USD'].includes(code) || !['VND', 'IDR', 'PHP'].includes(to) || !['above', 'below'].includes(direction) || !Number.isFinite(target) || target <= 0 || target > 10000000 || (p?.enabled !== undefined && typeof p.enabled !== 'boolean')) throw new DbError('22023');
      let row = db.rate_alert_subs.find((r) => r.user_id === me && r.local_id === localId);
      const ts = now();
      if (!row) {
        if (db.rate_alert_subs.filter((r) => r.user_id === me).length >= 10) throw new DbError('CB047');
        row = { id: randomUUID(), user_id: me, local_id: localId, code, to, direction, target, enabled: p?.enabled !== false, last_notified_on: null, updated_at: ts };
        db.rate_alert_subs.push(row);
      } else {
        Object.assign(row, { code, to, direction, target, enabled: p?.enabled !== false, updated_at: ts });
      }
      return { id: row.id, local_id: row.local_id, code: row.code, to: row.to, direction: row.direction, target: row.target, enabled: row.enabled, last_notified_on: row.last_notified_on, updated_at: row.updated_at };
    },
    delete_rate_alert({ p_local_id }, me) {
      alertsOn();
      if (!me) throw new DbError('42501');
      const i = db.rate_alert_subs.findIndex((r) => r.user_id === me && r.local_id === String(p_local_id ?? '').trim());
      if (i === -1) return false;
      db.rate_alert_subs.splice(i, 1);
      return true;
    },
  });

  return {
    /** live = false: không nối được kênh báo tức thì, ứng dụng phải tự hỏi lại. */
    state, db, quick, lessons, accounts, unsupported, log, rings, talks: calls, addUser, addListing, addStore, addPost, handle, keep, stored, socket, storedSession, revoke, expire, shown, notify, rpc: (name, args, me) => RPC[name](args, me), insert: (table, row, me) => insert(table, row, me, false),
    /** kind: 'cut-before' đứt mạng trước khi tới máy chủ, 'cut-after' máy chủ đã ghi nhưng câu trả lời bị mất, 'slow' chậm, hoặc mã HTTP. */
    fail(match, kind, times = 1, ms = 0) { const f = { match, kind, left: times, hits: 0, ms }; faults.push(f); return f; },
    calls: (pattern) => log.filter((x) => pattern.test(`${x.method} ${x.path}`)),
  };
}

/* ---- Dữ liệu ban đầu: ít nhưng có đủ trường hợp khó (tên dài, HTML trong tiêu đề, tin đã bán, sắp hết hạn, hồ sơ riêng tư) ---- */
export const WHO = { lan: id(1), minh: id(2), hoa: id(3), quan: id(4), sep: id(5) };
export const TIN = { xe: id(101), ban: id(102), nha: id(103), viec: id(104), pho: id(105), sapHet: id(106), hetHan: id(107), daBan: id(108), dai: id(109), hoa: id(110) };
export const STORE = id(201);
export const POST = { hoi: id(301), rieng: id(302) };
export const LONG = 'KhôngCóDấuCáchNàoTrongTiêuĐềRấtDàiNàyĐểXemGiaoDiệnCóBịVỡKhông';
export function seed(categories) {
  const s = createServer({ categories });
  s.addUser({ id: WHO.lan, username: 'lan_banhang', name: 'Nguyễn Thị Lan', bio: 'Bán đồ cũ ở Taipa' });
  s.addUser({ id: WHO.minh, username: 'minh_mua', name: 'Trần Minh' });
  s.addUser({ id: WHO.hoa, username: 'hoa_kin', name: 'Lê Hoa', isPublic: false, bio: 'Lời giới thiệu riêng của Hoa' });
  s.addUser({ id: WHO.quan, username: 'chu_quan', name: 'Phạm Văn Quán', role: 'merchant' });
  s.addUser({ id: WHO.sep, username: 'quan_tri', name: 'Quản Trị Viên', role: 'admin' });
  const at = (hours) => iso(Date.now() - hours * 3600000);
  const day = [['00:00', '24:00']];
  s.addStore({ id: STORE, owner_id: WHO.quan, name: 'Phở Đậm Đà', description: 'Phở nấu mỗi sáng', is_verified: true, latitude: 22.1535, longitude: 113.5571, opening_hours: Array(7).fill(day), phone: '+853 6333 1111', zalo_url: 'https://zalo.me/85363331111' });
  const add = (key, hours, l) => s.addListing({ id: TIN[key], owner_id: WHO.lan, created_at: at(hours), published_at: at(hours), ...l });
  add('xe', 5, { category_id: 'thanh-ly', title: 'Xe đạp gấp còn tốt', description: 'Xe chạy êm, đã thay lốp mới.', price: 350, area: 'taipa', category_data: { condition: 'Đã qua sử dụng', reason: 'Chuyển nhà' }, phone: '+853 6200 1111', images: [`${WHO.lan}/xe-1.jpg`, `${WHO.lan}/xe-2.jpg`] });
  add('ban', 6, { category_id: 'thanh-ly', title: 'Bàn <img src=x onerror="window.__xss=1"> gỗ', description: '<script>window.__xss=1</script> bàn học', price: 120, area: 'peninsula', category_data: { condition: 'Như mới' } });
  add('nha', 7, { category_id: 'tim-tro', title: 'Phòng riêng gần chợ Đỏ', description: 'Phòng có cửa sổ, ở được ngay.', price: 3200, price_unit: 'tháng', area: 'peninsula', category_data: { roomType: 'Phòng riêng', size: 12 } });
  add('viec', 8, { category_id: 'viec-lam', title: 'Cần người phụ bếp buổi tối', description: 'Làm từ sáu giờ tối, trả lương tuần.', price: 9000, area: 'cotai', category_data: { jobType: 'Bán thời gian', position: 'Phụ bếp' } });
  add('pho', 9, { owner_id: WHO.quan, store_id: STORE, category_id: 'am-thuc', title: 'Phở bò tái nạm', description: 'Tô lớn, nước dùng hầm xương.', price: 48, area: 'taipa', is_featured: true, category_data: { dishType: 'Phở & Bún', tags: ['Không cay', 'Ăn sáng'] }, images: [`${WHO.quan}/pho.jpg`] });
  add('sapHet', 1300, { category_id: 'cong-nghe', title: 'Điện thoại cũ còn dùng tốt', price: 800, category_data: { deviceType: 'Điện thoại', condition: 'Đã qua sử dụng' }, expires_at: iso(Date.now() + 3 * DAY) });
  add('hetHan', 1600, { category_id: 'cong-nghe', title: 'Máy tính đã hết hạn đăng', price: 1500, category_data: { deviceType: 'Máy tính', condition: 'Như mới' }, status: 'archived', expires_at: iso(Date.now() - 2 * DAY) });
  add('daBan', 100, { category_id: 'thanh-ly', title: 'Tủ lạnh nhỏ đã bán rồi', price: 500, category_data: { condition: 'Như mới' }, status: 'sold' });
  add('dai', 10, { category_id: 'thanh-ly', title: LONG, description: LONG.repeat(3), price: 1234567890.5, currency: 'VND', area: 'coloane', category_data: { condition: 'Mới', reason: LONG } });
  add('hoa', 11, { owner_id: WHO.hoa, category_id: 'rao-vat', title: 'Cần tìm người cùng học tiếng Bồ', price: null, category_data: { adType: 'Cần tìm' } });
  for (let i = 1; i <= 20; i += 1) s.addListing({ id: id(400 + i), owner_id: WHO.lan, category_id: 'thanh-ly', title: `Đồ thanh lý số ${i}`, price: 10 * i, area: 'taipa', category_data: { condition: 'Mới' }, created_at: at(20 + i), published_at: at(20 + i) });
  s.addPost({ id: POST.hoi, author_id: WHO.minh, topic: 'question', content: 'Gia hạn thẻ lao động cần giấy tờ gì?', created_at: at(3) });
  s.addPost({ id: POST.rieng, author_id: WHO.lan, visibility: 'private', content: 'Ghi chú riêng chỉ mình Lan đọc', created_at: at(4) });
  s.db.notifications.length = 0;
  return s;
}
