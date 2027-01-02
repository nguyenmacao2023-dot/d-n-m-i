// Bạn bè ở chế độ Xem thử: cùng tên hàm và kiểu trả về với live/friends.js. Lưu trên máy qua local.js.
import { t } from '../../core/i18n.js';
import { PEOPLE } from '../../data/social-sample.js';
import { DEMO_USER } from '../../data/demo-user.js';
import { own, save } from './local.js';
import { getUser, requireUser } from '../session.js';

const DEMO_CODE_KEY = 'friendCode';
const STORE_KEY = 'friendships';
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const DEFAULT_ROWS = () => [
  { id: 'u-lan', status: 'accepted', dir: 'in', note: 'Cùng nấu phở cuối tuần nha!', createdAt: new Date(Date.now() - 86400000 * 14).toISOString(), decidedAt: new Date(Date.now() - 86400000 * 13).toISOString() },
  { id: 'u-kiet', status: 'accepted', dir: 'out', note: '', createdAt: new Date(Date.now() - 86400000 * 7).toISOString(), decidedAt: new Date(Date.now() - 86400000 * 6).toISOString() },
  { id: 'u-ngoc', status: 'pending', dir: 'in', note: 'Chào bạn, mình cũng hay chia sẻ tin phòng trọ khu Taipa.', createdAt: new Date(Date.now() - 3600000 * 5).toISOString(), decidedAt: null },
];
const SAMPLE_MUTUALS = { 'u-ngoc': 2, 'u-phuong': 1 };

const rows = () => own(STORE_KEY, DEFAULT_ROWS());
const put = (next) => save(STORE_KEY, next);
const personOf = (id) => (id === DEMO_USER.id ? DEMO_USER : PEOPLE.find((p) => p.id === id) ?? null);
const makeCode = () => Array.from({ length: 10 }, (_, i) => CHARS[(Math.floor(Math.random() * 1024) + i * 7) % CHARS.length]).join('');

const toRow = (entry) => {
  const p = personOf(entry.id);
  return {
    id: entry.id,
    displayName: p?.displayName ?? t('member'),
    avatar: null,
    role: 'user',
    homeArea: p?.homeArea ?? (entry.id === 'u-lan' ? 'taipa' : entry.id === 'u-ngoc' ? 'peninsula' : ''),
    hometown: p?.hometown ?? (entry.id === 'u-lan' ? 'Nghệ An' : entry.id === 'u-kiet' ? 'Hải Phòng' : ''),
    note: entry.note ?? '',
    createdAt: entry.createdAt ?? null,
    decidedAt: entry.decidedAt ?? null,
  };
};

export const forgetFriends = () => {};

/** Dùng nội bộ bởi demo/social.js để kiểm quyền đọc bài chỉ bạn bè. */
export const demoFriendIds = () => rows().filter((r) => r.status === 'accepted').map((r) => r.id);

export async function listFriends() {
  if (!getUser()) return { friends: [], incoming: [], outgoing: [] };
  const all = rows();
  return {
    friends: all.filter((r) => r.status === 'accepted').map(toRow),
    incoming: all.filter((r) => r.status === 'pending' && r.dir === 'in').map(toRow),
    outgoing: all.filter((r) => r.status === 'pending' && r.dir === 'out').map(toRow),
  };
}

export async function countIncomingRequests() {
  return getUser() ? rows().filter((r) => r.status === 'pending' && r.dir === 'in').length : 0;
}

export async function getFriendStatus(userId) {
  const me = getUser();
  if (!me || !userId || userId === me.id) return { state: 'none', mutualCount: 0 };
  const entry = rows().find((r) => r.id === userId);
  const state = entry?.status === 'accepted' ? 'friends' : entry?.status === 'pending' ? (entry.dir === 'in' ? 'incoming' : 'outgoing') : 'none';
  return { state, mutualCount: SAMPLE_MUTUALS[userId] ?? 0 };
}

export async function getMutuals(userIds) {
  const me = getUser();
  if (!me) return {};
  const accepted = new Set(demoFriendIds());
  return Object.fromEntries((userIds ?? []).filter((id) => id && id !== me.id).map((id) => [id, { isFriend: accepted.has(id), mutualCount: SAMPLE_MUTUALS[id] ?? 0 }]));
}

export async function sendFriendRequest(userId, { note = '', code = '' } = {}) {
  const me = requireUser();
  if (!userId || userId === me.id) throw new Error(t('friends.error.self'));
  const target = personOf(userId);
  if (!target) throw new Error(t('person.notFound'));
  const all = rows();
  const existing = all.find((r) => r.id === userId);
  if (existing?.status === 'accepted') return 'accepted';
  if (existing?.status === 'pending' && existing.dir === 'out') return 'pending';
  if (existing?.status === 'pending' && existing.dir === 'in') {
    put(all.map((r) => (r.id === userId ? { ...r, status: 'accepted', decidedAt: new Date().toISOString() } : r)));
    return 'accepted';
  }
  const cleanCode = String(code ?? '').trim().toUpperCase();
  const codeOk = cleanCode && (['MCVN2727AB', 'PHNG2727XY'].includes(cleanCode) || cleanCode === own(DEMO_CODE_KEY, 'MCVN2727AB'));
  if (!target.isPublic && !codeOk) throw new Error(t('person.notFound'));
  if (existing?.status === 'declined' && existing.dir === 'out' && Date.now() - Date.parse(existing.decidedAt ?? 0) < 7 * 86400000) {
    throw new Error(t('friends.error.wait'));
  }
  const fresh = { id: userId, status: 'pending', dir: 'out', note: note.trim().slice(0, 120), createdAt: new Date().toISOString(), decidedAt: null };
  put(existing ? all.map((r) => (r.id === userId ? fresh : r)) : [fresh, ...all]);
  return 'pending';
}

export async function respondFriendRequest(userId, accept) {
  requireUser();
  const all = rows();
  const existing = all.find((r) => r.id === userId && r.status === 'pending' && r.dir === 'in');
  if (!existing) throw new Error(t('friends.error.gone'));
  put(all.map((r) => (r.id === userId ? { ...r, status: accept ? 'accepted' : 'declined', decidedAt: new Date().toISOString() } : r)));
}

export async function cancelFriendRequest(userId) {
  requireUser();
  put(rows().filter((r) => !(r.id === userId && r.status === 'pending' && r.dir === 'out')));
}

export async function removeFriend(userId) {
  requireUser();
  put(rows().filter((r) => !(r.id === userId && r.status === 'accepted')));
}

export async function getMyFriendCode({ rotate = false } = {}) {
  requireUser();
  const saved = own(DEMO_CODE_KEY, 'MCVN2727AB');
  if (saved && !rotate) return saved;
  const next = makeCode();
  save(DEMO_CODE_KEY, next);
  return next;
}

export async function lookupFriendCode(code) {
  const me = requireUser();
  const clean = String(code ?? '').trim().toUpperCase();
  if (!/^[A-Z2-9]{10}$/.test(clean)) return null;
  if (clean === own(DEMO_CODE_KEY, 'MCVN2727AB')) {
    return { id: me.id, displayName: me.displayName, avatar: null, role: 'user', homeArea: 'taipa', hometown: '', isMe: true, state: 'none', mutualCount: 0 };
  }
  if (clean === 'MCVN2727AB' || clean === 'PHNG2727XY') {
    const p = personOf('u-phuong');
    const st = await getFriendStatus(p.id);
    return { id: p.id, displayName: p.displayName, avatar: null, role: 'user', homeArea: 'cotai', hometown: 'TP.HCM', isMe: false, state: st.state, mutualCount: st.mutualCount };
  }
  return null;
}
