// Bạn bè 2 chiều từ Supabase (supabase/proposals/ban_be.sql).
// Khi cờ banBe tắt hoặc database chưa chạy SQL mới thì rơi êm về dữ liệu rỗng để không làm hỏng trang.
import { t } from '../../core/i18n.js';
import { hasFeature } from '../../core/config.js';
import * as api from '../supabase.js';
import { getUser, requireUser, onSessionChange } from '../session.js';
import { personPhoto } from './files.js';

const EMPTY_LIST = { friends: [], incoming: [], outgoing: [] };
const EMPTY_STATUS = { state: 'none', mutualCount: 0 };
const isMissing = (error) => ['PGRST202', '42883', '42P01'].includes(error?.code);
const KNOWN = {
  CB001: 'chat.error.blocked',
  CB030: 'friends.error.full',
  CB031: 'friends.error.wait',
};
const mapError = (error) => (KNOWN[error?.code] ? new api.ApiError(t(KNOWN[error.code]), error) : error);

const toRow = (r) => ({
  id: r.id,
  displayName: r.display_name ?? t('member'),
  avatar: personPhoto(r.avatar_url),
  role: r.role ?? 'user',
  homeArea: r.home_area ?? '',
  hometown: r.hometown ?? '',
  note: r.note ?? '',
  createdAt: r.created_at ?? null,
  decidedAt: r.decided_at ?? null,
});

const TTL = 30000;
let cachedList = null;
let cachedCode = null;
let turn = 0;

export function forgetFriends() {
  cachedList = null;
  turn += 1;
}
onSessionChange(() => { cachedCode = null; forgetFriends(); });

export async function listFriends({ fresh = false } = {}) {
  const me = getUser();
  if (!hasFeature('banBe') || !me) return EMPTY_LIST;
  if (!fresh && cachedList?.uid === me.id && cachedList.until > Date.now()) return cachedList.value;
  const mineTurn = turn;
  try {
    const raw = await api.rpc('friend_list', {});
    const value = {
      friends: (raw?.friends ?? []).map(toRow),
      incoming: (raw?.incoming ?? []).map(toRow),
      outgoing: (raw?.outgoing ?? []).map(toRow),
    };
    if (mineTurn === turn && getUser()?.id === me.id) cachedList = { uid: me.id, until: Date.now() + TTL, value };
    return value;
  } catch (error) {
    if (isMissing(error)) return EMPTY_LIST;
    throw error;
  }
}

export async function countIncomingRequests() {
  if (!hasFeature('banBe') || !getUser()) return 0;
  try {
    return (await listFriends()).incoming.length;
  } catch {
    return 0;
  }
}

export async function getFriendStatus(userId) {
  const me = getUser();
  if (!hasFeature('banBe') || !me || !userId || userId === me.id) return EMPTY_STATUS;
  try {
    const raw = await api.rpc('friend_status', { p_user: userId });
    return { state: raw?.state ?? 'none', mutualCount: Number(raw?.mutual_count) || 0 };
  } catch (error) {
    if (isMissing(error)) return EMPTY_STATUS;
    return EMPTY_STATUS;
  }
}

export async function getMutuals(userIds) {
  const me = getUser();
  const list = [...new Set((userIds ?? []).filter((id) => id && id !== me?.id))].slice(0, 50);
  if (!hasFeature('banBe') || !me || !list.length) return {};
  try {
    const raw = await api.rpc('friend_mutuals', { p_users: list });
    return Object.fromEntries(Object.entries(raw ?? {}).map(([id, v]) => [id, { isFriend: Boolean(v?.is_friend), mutualCount: Number(v?.mutual_count) || 0 }]));
  } catch {
    return {};
  }
}

export async function sendFriendRequest(userId, { note = '', code = '' } = {}) {
  requireUser();
  if (!hasFeature('banBe')) throw new Error(t('friends.error.off'));
  try {
    const result = await api.rpc('friend_send', { p_user: userId, p_note: note.trim().slice(0, 120), p_code: code.trim().toUpperCase() });
    forgetFriends();
    return result === 'accepted' ? 'accepted' : 'pending';
  } catch (error) {
    throw mapError(error);
  }
}

export async function respondFriendRequest(userId, accept) {
  requireUser();
  if (!hasFeature('banBe')) throw new Error(t('friends.error.off'));
  try {
    await api.rpc('friend_respond', { p_user: userId, p_accept: Boolean(accept) });
    forgetFriends();
  } catch (error) {
    throw mapError(error);
  }
}

export async function cancelFriendRequest(userId) {
  requireUser();
  if (!hasFeature('banBe')) return;
  try {
    await api.rpc('friend_cancel', { p_user: userId });
    forgetFriends();
  } catch (error) {
    throw mapError(error);
  }
}

export async function removeFriend(userId) {
  requireUser();
  if (!hasFeature('banBe')) return;
  try {
    await api.rpc('friend_remove', { p_user: userId });
    forgetFriends();
  } catch (error) {
    throw mapError(error);
  }
}

export async function getMyFriendCode({ rotate = false } = {}) {
  const me = requireUser();
  if (!hasFeature('banBe')) return '';
  if (!rotate && cachedCode?.uid === me.id && cachedCode.value) return cachedCode.value;
  try {
    const code = await api.rpc('friend_code_get', { p_rotate: Boolean(rotate) });
    if (getUser()?.id === me.id && code) cachedCode = { uid: me.id, value: String(code) };
    return String(code ?? '');
  } catch (error) {
    if (isMissing(error)) return '';
    throw mapError(error);
  }
}

export async function lookupFriendCode(code) {
  requireUser();
  const clean = String(code ?? '').trim().toUpperCase();
  if (!hasFeature('banBe') || !/^[A-Z2-9]{10}$/.test(clean)) return null;
  try {
    const r = await api.rpc('friend_code_lookup', { p_code: clean });
    if (!r) return null;
    return {
      ...toRow(r),
      isMe: Boolean(r.is_me),
      state: r.state ?? 'none',
      mutualCount: Number(r.mutual_count) || 0,
    };
  } catch (error) {
    if (isMissing(error)) return null;
    throw mapError(error);
  }
}
