// Nhóm tương trợ chạy cục bộ trên máy (dùng cho chế độ Xem thử hoặc khi máy chủ chưa chạy groups.sql).
import { readStore, writeStore } from '../../core/storage.js';
import { getUser } from '../session.js';
import {
  MAX_OWNED_GROUPS, makeDemoGroups, validateGroup, validateGroupPost,
  validateMeetup, validateGroupPin, filterGroups,
} from '../../core/nhom.js';

const KEY = 'demo-groups-v1';

const meInfo = () => {
  const u = getUser();
  return u ? { id: u.id, name: u.displayName || 'Bạn', avatar: u.avatar || null } : { id: 'demo-me', name: 'Bạn (Xem thử)', avatar: null };
};

const readAll = () => {
  const raw = readStore(KEY, null);
  if (Array.isArray(raw)) return raw;
  const fresh = makeDemoGroups();
  writeStore(KEY, fresh);
  return fresh;
};

const writeAll = (list) => writeStore(KEY, list);

const summarize = (g, meId) => {
  const my = (g.members ?? []).find((m) => m.user_id === meId);
  const active = (g.members ?? []).filter((m) => m.status === 'active').length;
  const cutoff = Date.now() - 3 * 3600000;
  const meetups = (g.meetups ?? []).filter((m) => !m.is_cancelled && Date.parse(m.starts_at) >= cutoff).length;
  return {
    id: g.id, name: g.name, category: g.category, area: g.area, description: g.description,
    join_mode: g.join_mode, owner_id: g.owner_id, is_hidden: Boolean(g.is_hidden),
    created_at: g.created_at, updated_at: g.updated_at,
    member_count: active, meetup_count: meetups, pin_count: (g.pins ?? []).length,
    my_role: my?.status === 'active' ? my.role : null,
    my_status: my?.status ?? null,
  };
};

const detailOf = (g, meId) => {
  const my = (g.members ?? []).find((m) => m.user_id === meId);
  const myRole = my?.status === 'active' ? my.role : null;
  const isStaff = ['owner', 'mod'].includes(myRole);
  const locked = g.join_mode === 'approval' && my?.status !== 'active';
  const posts = [...(g.posts ?? [])].sort((a, b) => Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned)) || (b.created_at || '').localeCompare(a.created_at || ''));
  const meetups = [...(g.meetups ?? [])]
    .sort((a, b) => Number(Boolean(a.is_cancelled)) - Number(Boolean(b.is_cancelled)) || (a.starts_at || '').localeCompare(b.starts_at || ''))
    .map((m) => ({
      id: m.id, group_id: g.id, creator_id: m.creator_id, creator_name: m.creator_name,
      title: m.title, note: m.note, starts_at: m.starts_at, max_people: m.max_people,
      place_name: m.place_name, lat: m.lat, lng: m.lng, area: m.area,
      is_cancelled: Boolean(m.is_cancelled), created_at: m.created_at,
      going_count: (m.rsvps ?? []).length,
      is_going: (m.rsvps ?? []).includes(meId),
    }));
  return {
    id: g.id, name: g.name, category: g.category, area: g.area, description: g.description,
    join_mode: g.join_mode, owner_id: g.owner_id, is_hidden: Boolean(g.is_hidden),
    created_at: g.created_at, updated_at: g.updated_at,
    my_role: myRole, my_status: my?.status ?? null, is_staff: isStaff, locked,
    member_count: (g.members ?? []).filter((m) => m.status === 'active').length,
    posts: locked ? [] : posts.map((p) => ({ ...p, group_id: g.id })),
    meetups: locked ? [] : meetups,
    pins: locked ? [] : [...(g.pins ?? [])].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')).map((p) => ({ ...p, group_id: g.id })),
    members_pending: isStaff ? (g.members ?? []).filter((m) => m.status === 'pending') : [],
    members_active: locked ? [] : (g.members ?? []).filter((m) => m.status === 'active'),
  };
};

export async function listGroupsDemo(filters = {}) {
  const me = meInfo();
  const list = readAll().filter((g) => !g.is_hidden).map((g) => summarize(g, me.id));
  return filterGroups(list, filters);
}

export async function getGroupDemo(id) {
  const me = meInfo();
  const g = readAll().find((x) => x.id === id && !x.is_hidden);
  return g ? detailOf(g, me.id) : null;
}

export async function createGroupDemo(input) {
  const me = meInfo();
  const check = validateGroup(input);
  if (!check.ok) throw Object.assign(new Error(check.error), { code: '22023' });
  const all = readAll();
  const owned = all.filter((g) => g.owner_id === me.id && !g.is_hidden).length;
  if (owned >= MAX_OWNED_GROUPS) throw Object.assign(new Error('max_owned'), { code: 'CB044' });
  const now = new Date().toISOString();
  const g = {
    id: `grp-${crypto.randomUUID().slice(0, 8)}`,
    ...check.value,
    owner_id: me.id,
    is_hidden: false,
    created_at: now,
    updated_at: now,
    members: [{ user_id: me.id, display_name: me.name, avatar_url: me.avatar, role: 'owner', status: 'active', joined_at: now }],
    posts: [], meetups: [], pins: [],
  };
  all.unshift(g);
  writeAll(all);
  return summarize(g, me.id);
}

export async function joinGroupDemo(id) {
  const me = meInfo();
  const all = readAll();
  const g = all.find((x) => x.id === id && !x.is_hidden);
  if (!g) throw Object.assign(new Error('not_found'), { code: 'P0002' });
  const cur = (g.members ?? []).find((m) => m.user_id === me.id);
  if (cur?.status === 'banned') throw Object.assign(new Error('banned'), { code: '42501' });
  if (cur) return cur.status;
  const next = g.join_mode === 'approval' ? 'pending' : 'active';
  g.members.push({ user_id: me.id, display_name: me.name, avatar_url: me.avatar, role: 'member', status: next, joined_at: new Date().toISOString() });
  writeAll(all);
  return next;
}

export async function leaveGroupDemo(id) {
  const me = meInfo();
  const all = readAll();
  const g = all.find((x) => x.id === id);
  if (!g) return false;
  const cur = (g.members ?? []).find((m) => m.user_id === me.id);
  if (!cur) return false;
  if (cur.role === 'owner') throw Object.assign(new Error('owner_cant_leave'), { code: '22023' });
  g.members = g.members.filter((m) => m.user_id !== me.id);
  writeAll(all);
  return true;
}

export async function decideMemberDemo(groupId, userId, action) {
  const me = meInfo();
  const all = readAll();
  const g = all.find((x) => x.id === groupId);
  if (!g) throw Object.assign(new Error('not_found'), { code: 'P0002' });
  const mine = g.members.find((m) => m.user_id === me.id && m.status === 'active');
  if (!mine || !['owner', 'mod'].includes(mine.role)) throw Object.assign(new Error('denied'), { code: '42501' });
  const target = g.members.find((m) => m.user_id === userId);
  if (!target || target.role === 'owner') throw Object.assign(new Error('invalid'), { code: '22023' });
  if (action === 'approve') { target.status = 'active'; target.role = 'member'; }
  else if (action === 'reject') g.members = g.members.filter((m) => m.user_id !== userId);
  else if (action === 'ban') { target.status = 'banned'; target.role = 'member'; }
  else if (action === 'make_mod' && mine.role === 'owner') target.role = 'mod';
  else if (action === 'unmod' && mine.role === 'owner') target.role = 'member';
  writeAll(all);
  return action === 'reject' ? 'rejected' : target.status;
}

export async function addGroupPostDemo(groupId, content) {
  const me = meInfo();
  const check = validateGroupPost(content);
  if (!check.ok) throw Object.assign(new Error(check.error), { code: '22023' });
  const all = readAll();
  const g = all.find((x) => x.id === groupId && !x.is_hidden);
  if (!g) throw Object.assign(new Error('not_found'), { code: 'P0002' });
  if (!g.members.some((m) => m.user_id === me.id && m.status === 'active')) throw Object.assign(new Error('join_first'), { code: '42501' });
  const post = { id: `gp-${crypto.randomUUID().slice(0, 8)}`, author_id: me.id, author_name: me.name, author_avatar: me.avatar, content: check.value, is_pinned: false, created_at: new Date().toISOString() };
  g.posts.unshift(post);
  g.updated_at = post.created_at;
  writeAll(all);
  return { ...post, group_id: groupId };
}

export async function dropGroupPostDemo(postId) {
  const me = meInfo();
  const all = readAll();
  for (const g of all) {
    const idx = (g.posts ?? []).findIndex((p) => p.id === postId);
    if (idx === -1) continue;
    const p = g.posts[idx];
    const staff = g.members.some((m) => m.user_id === me.id && m.status === 'active' && ['owner', 'mod'].includes(m.role));
    if (p.author_id !== me.id && !staff) throw Object.assign(new Error('denied'), { code: '42501' });
    g.posts.splice(idx, 1);
    writeAll(all);
    return true;
  }
  return false;
}

export async function pinGroupPostDemo(postId, on) {
  const me = meInfo();
  const all = readAll();
  for (const g of all) {
    const p = (g.posts ?? []).find((x) => x.id === postId);
    if (!p) continue;
    const staff = g.members.some((m) => m.user_id === me.id && m.status === 'active' && ['owner', 'mod'].includes(m.role));
    if (!staff) throw Object.assign(new Error('denied'), { code: '42501' });
    g.posts.forEach((x) => { x.is_pinned = false; });
    p.is_pinned = Boolean(on);
    writeAll(all);
    return Boolean(on);
  }
  return false;
}

export async function createMeetupDemo(groupId, input) {
  const me = meInfo();
  const check = validateMeetup(input);
  if (!check.ok) throw Object.assign(new Error(check.error), { code: '22023' });
  const all = readAll();
  const g = all.find((x) => x.id === groupId && !x.is_hidden);
  if (!g) throw Object.assign(new Error('not_found'), { code: 'P0002' });
  if (!g.members.some((m) => m.user_id === me.id && m.status === 'active')) throw Object.assign(new Error('join_first'), { code: '42501' });
  const now = new Date().toISOString();
  const m = { id: `gm-${crypto.randomUUID().slice(0, 8)}`, creator_id: me.id, creator_name: me.name, ...check.value, is_cancelled: false, rsvps: [me.id], created_at: now };
  g.meetups.unshift(m);
  g.updated_at = now;
  writeAll(all);
  return { ...m, group_id: groupId, going_count: 1, is_going: true };
}

export async function rsvpMeetupDemo(meetupId, going) {
  const me = meInfo();
  const all = readAll();
  for (const g of all) {
    const m = (g.meetups ?? []).find((x) => x.id === meetupId && !x.is_cancelled);
    if (!m) continue;
    if (!g.members.some((x) => x.user_id === me.id && x.status === 'active')) throw Object.assign(new Error('join_first'), { code: '42501' });
    m.rsvps ??= [];
    if (going) {
      if (!m.rsvps.includes(me.id)) {
        if (m.max_people && m.rsvps.length >= m.max_people) throw Object.assign(new Error('full'), { code: 'CB045' });
        m.rsvps.push(me.id);
      }
    } else {
      m.rsvps = m.rsvps.filter((id) => id !== me.id);
    }
    writeAll(all);
    return { meetup_id: meetupId, going_count: m.rsvps.length, is_going: Boolean(going) };
  }
  throw Object.assign(new Error('not_found'), { code: 'P0002' });
}

export async function cancelMeetupDemo(meetupId) {
  const me = meInfo();
  const all = readAll();
  for (const g of all) {
    const m = (g.meetups ?? []).find((x) => x.id === meetupId && !x.is_cancelled);
    if (!m) continue;
    const staff = g.members.some((x) => x.user_id === me.id && x.status === 'active' && ['owner', 'mod'].includes(x.role));
    if (m.creator_id !== me.id && !staff) throw Object.assign(new Error('denied'), { code: '42501' });
    m.is_cancelled = true;
    writeAll(all);
    return true;
  }
  return false;
}

export async function shareGroupPinDemo(groupId, input) {
  const me = meInfo();
  const check = validateGroupPin(input);
  if (!check.ok) throw Object.assign(new Error(check.error), { code: '22023' });
  const all = readAll();
  const g = all.find((x) => x.id === groupId && !x.is_hidden);
  if (!g) throw Object.assign(new Error('not_found'), { code: 'P0002' });
  if (!g.members.some((x) => x.user_id === me.id && x.status === 'active')) throw Object.assign(new Error('join_first'), { code: '42501' });
  if ((g.pins ?? []).length >= 200) throw Object.assign(new Error('full'), { code: 'CB046' });
  const now = new Date().toISOString();
  const pin = { id: `gn-${crypto.randomUUID().slice(0, 8)}`, shared_by: me.id, shared_by_name: me.name, ...check.value, created_at: now };
  g.pins.unshift(pin);
  g.updated_at = now;
  writeAll(all);
  return { ...pin, group_id: groupId };
}

export async function dropGroupPinDemo(pinId) {
  const me = meInfo();
  const all = readAll();
  for (const g of all) {
    const idx = (g.pins ?? []).findIndex((p) => p.id === pinId);
    if (idx === -1) continue;
    const p = g.pins[idx];
    const staff = g.members.some((x) => x.user_id === me.id && x.status === 'active' && ['owner', 'mod'].includes(x.role));
    if (p.shared_by !== me.id && !staff) throw Object.assign(new Error('denied'), { code: '42501' });
    g.pins.splice(idx, 1);
    writeAll(all);
    return true;
  }
  return false;
}

export async function reportGroupDemo() {
  return `rep-${crypto.randomUUID().slice(0, 8)}`;
}
