// Mô phỏng Biên bản nhận phòng mức 2 trên máy (localStorage) cho chế độ Xem thử hoặc khi máy chủ chưa chạy bien_ban_phong.sql.
// Đầy đủ quy tắc: 2 vai (chủ nhà/người thuê), mã mời dùng 1 lần hạn 72 giờ, sửa làm mất xác nhận cũ, đủ 2 bên xác nhận thì khóa cứng (CB041).
import { readStore, writeStore } from '../../core/storage.js';
import { getUser } from '../session.js';

const KEY = 'demo-room-records-v1';
const INVITE_MS = 72 * 3600000;
const CURRENCIES = new Set(['MOP', 'HKD', 'CNY', 'VND', 'USD']);
const SLOT_RE = /^[a-z0-9-]{1,40}$/;

const err = (code, msg = code) => Object.assign(new Error(msg), { code });
const meId = () => getUser()?.id ?? 'demo-me';
const readAll = () => {
  const raw = readStore(KEY, []);
  return Array.isArray(raw) ? raw : [];
};
const writeAll = (list) => writeStore(KEY, list);
const newHex12 = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
const isParty = (r, me) => r.owner_id === me || r.peer_id === me;
const isLocked = (r, phase) => Boolean(phase === 'in' ? r.locked_in_at : r.locked_out_at);

function viewOf(r, me) {
  return {
    id: r.id,
    mine: r.owner_id === me,
    owner_role: r.owner_role,
    has_peer: Boolean(r.peer_id),
    invited: Boolean(r.invite_code && r.invite_expires > Date.now()),
    room: r.room,
    check_in: r.check_in,
    check_out: r.check_out || null,
    landlord_name: r.landlord_name || '',
    tenant_name: r.tenant_name || '',
    deposit: r.deposit ?? null,
    currency: r.currency || 'MOP',
    locked_in_at: r.locked_in_at || null,
    locked_out_at: r.locked_out_at || null,
    updated_at: r.updated_at,
    items: (r.items ?? []).map((i) => ({ ...i, by_me: i.saved_by === me, photoUrl: i.photo || '' })),
    confirms: (r.confirms ?? []).map((c) => ({ phase: c.phase, me: c.user_id === me, at: c.at })),
  };
}

export async function listSharedRecordsDemo({ userId = null } = {}) {
  const me = userId || meId();
  return readAll()
    .filter((r) => isParty(r, me))
    .sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''))
    .slice(0, 50)
    .map((r) => ({
      id: r.id, mine: r.owner_id === me, room: r.room, check_in: r.check_in, check_out: r.check_out || null,
      has_peer: Boolean(r.peer_id), locked_in_at: r.locked_in_at || null, locked_out_at: r.locked_out_at || null, updated_at: r.updated_at,
    }));
}

export async function getSharedRecordDemo(id, { userId = null } = {}) {
  const me = userId || meId();
  const r = readAll().find((x) => x.id === id);
  if (!r || !isParty(r, me)) throw err('42501', 'Không có biên bản này');
  return viewOf(r, me);
}

export async function saveSharedRecordDemo(id, payload = {}, { userId = null } = {}) {
  const me = userId || meId();
  const room = String(payload.room ?? '').replace(/\s+/g, ' ').trim();
  const checkIn = String(payload.check_in ?? '').trim();
  const checkOut = String(payload.check_out ?? '').trim() || null;
  const deposit = payload.deposit === '' || payload.deposit == null ? null : Number(payload.deposit);
  const currency = CURRENCIES.has(payload.currency) ? payload.currency : 'MOP';
  if (!room || room.length > 60 || !/^\d{4}-\d\d-\d\d$/.test(checkIn) || (checkOut && checkOut < checkIn) || (deposit !== null && (!Number.isFinite(deposit) || deposit <= 0 || deposit >= 1e12))) {
    throw err('22023', 'Thông tin biên bản không hợp lệ');
  }
  const all = readAll();
  const now = new Date().toISOString();
  if (!id) {
    if (!['landlord', 'tenant'].includes(payload.owner_role)) throw err('22023', 'Thiếu vai của người lập');
    if (all.filter((x) => x.owner_id === me).length >= 20) throw err('CB040', 'Đã đủ số biên bản');
    const created = {
      id: crypto.randomUUID(), owner_id: me, peer_id: null, owner_role: payload.owner_role,
      room, check_in: checkIn, check_out: checkOut,
      landlord_name: String(payload.landlord_name ?? '').trim().slice(0, 40),
      tenant_name: String(payload.tenant_name ?? '').trim().slice(0, 40),
      deposit, currency, invite_code: null, invite_expires: 0,
      locked_in_at: null, locked_out_at: null, items: [], confirms: [], created_at: now, updated_at: now,
    };
    all.unshift(created);
    writeAll(all);
    return created.id;
  }
  const r = all.find((x) => x.id === id && x.owner_id === me);
  if (!r) throw err('P0002', 'Không có biên bản này');
  if (r.locked_in_at && (room !== r.room || checkIn !== r.check_in || deposit !== r.deposit || currency !== r.currency || String(payload.landlord_name ?? '').trim() !== r.landlord_name || String(payload.tenant_name ?? '').trim() !== r.tenant_name)) {
    throw err('CB041', 'Đợt nhận phòng đã khóa');
  }
  if (r.locked_out_at && checkOut !== r.check_out) throw err('CB041', 'Đợt trả phòng đã khóa');
  Object.assign(r, {
    room, check_in: checkIn, check_out: checkOut,
    landlord_name: String(payload.landlord_name ?? '').trim().slice(0, 40),
    tenant_name: String(payload.tenant_name ?? '').trim().slice(0, 40),
    deposit, currency, updated_at: now,
  });
  if (!r.locked_in_at) r.confirms = (r.confirms ?? []).filter((c) => c.phase !== 'in');
  writeAll(all);
  return r.id;
}

export async function saveSharedItemDemo(recordId, phase, slot, payload = {}, { photoDataUrl = '', userId = null } = {}) {
  const me = userId || meId();
  if (!['in', 'out'].includes(phase) || !SLOT_RE.test(slot || '')) throw err('22023', 'Hạng mục không hợp lệ');
  const all = readAll();
  const r = all.find((x) => x.id === recordId);
  if (!r || !isParty(r, me)) throw err('42501', 'Không có biên bản này');
  if (isLocked(r, phase)) throw err('CB041', 'Đợt này đã khóa');
  const idx = r.items.findIndex((i) => i.phase === phase && i.slot === slot);
  if (idx === -1 && r.items.filter((i) => i.phase === phase).length >= 24) throw err('CB040', 'Đã đủ số hạng mục');
  const prev = idx >= 0 ? r.items[idx] : null;
  const photo = photoDataUrl !== '' ? photoDataUrl : (payload.photo !== undefined ? payload.photo : (prev?.photo ?? null));
  const state = ['ok', 'issue', ''].includes(payload.state) ? (payload.state || (photo ? 'ok' : '')) : '';
  const now = new Date().toISOString();
  const next = {
    phase, slot,
    name: String(payload.name ?? prev?.name ?? '').trim().slice(0, 40),
    state,
    note: String(payload.note ?? '').trim().slice(0, 120),
    photo: photo || null,
    taken_at: photo ? (photo !== prev?.photo ? now : prev?.taken_at ?? now) : null,
    saved_by: me,
  };
  if (idx >= 0) r.items[idx] = next; else r.items.push(next);
  r.confirms = (r.confirms ?? []).filter((c) => c.phase !== phase);
  r.updated_at = now;
  writeAll(all);
  return { photo: next.photo };
}

export async function dropSharedItemDemo(recordId, phase, slot, { userId = null } = {}) {
  const me = userId || meId();
  const all = readAll();
  const r = all.find((x) => x.id === recordId);
  if (!r || !isParty(r, me)) throw err('42501', 'Không có biên bản này');
  if (isLocked(r, phase)) throw err('CB041', 'Đợt này đã khóa');
  const before = r.items.length;
  r.items = r.items.filter((i) => !(i.phase === phase && i.slot === slot));
  if (r.items.length === before) throw err('P0002', 'Không có hạng mục này');
  r.confirms = (r.confirms ?? []).filter((c) => c.phase !== phase);
  r.updated_at = new Date().toISOString();
  writeAll(all);
}

export async function createInviteCodeDemo(recordId, { userId = null } = {}) {
  const me = userId || meId();
  const all = readAll();
  const r = all.find((x) => x.id === recordId && x.owner_id === me);
  if (!r) throw err('P0002', 'Không có biên bản này');
  if (r.peer_id) throw err('23505', 'Biên bản đã có bên kia');
  const code = newHex12();
  r.invite_code = code;
  r.invite_expires = Date.now() + INVITE_MS;
  writeAll(all);
  return code;
}

export async function joinByInviteCodeDemo(rawCode, { userId = null } = {}) {
  const me = userId || meId();
  const code = String(rawCode ?? '').toUpperCase().replace(/[\s-]/g, '');
  if (!/^[0-9A-F]{12}$/.test(code)) return null;
  const all = readAll();
  const r = all.find((x) => x.invite_code === code && x.invite_expires > Date.now() && !x.peer_id && x.owner_id !== me);
  if (!r) return null;
  r.peer_id = me;
  r.invite_code = null;
  r.invite_expires = 0;
  r.updated_at = new Date().toISOString();
  writeAll(all);
  return r.id;
}

export async function confirmSharedPhaseDemo(recordId, phase, { userId = null } = {}) {
  const me = userId || meId();
  if (!['in', 'out'].includes(phase)) throw err('22023', 'Đợt không hợp lệ');
  const all = readAll();
  const r = all.find((x) => x.id === recordId);
  if (!r || !isParty(r, me)) throw err('42501', 'Không có biên bản này');
  if (isLocked(r, phase)) return true;
  if (phase === 'out' && !r.locked_in_at) throw err('CB042', 'Đợt nhận phòng chưa khóa');
  if (!r.items.some((i) => i.phase === phase && i.photo)) throw err('CB042', 'Chưa có ảnh nào');
  r.confirms ??= [];
  if (!r.confirms.some((c) => c.phase === phase && c.user_id === me)) {
    r.confirms.push({ phase, user_id: me, at: new Date().toISOString() });
  }
  const parties = new Set([r.owner_id, r.peer_id].filter(Boolean));
  const count = r.confirms.filter((c) => c.phase === phase && parties.has(c.user_id)).length;
  const locked = Boolean(r.peer_id && count >= 2);
  if (locked) {
    const now = new Date().toISOString();
    if (phase === 'in') r.locked_in_at = now;
    else { r.locked_out_at = now; r.check_out ||= now.slice(0, 10); }
    r.updated_at = now;
  }
  writeAll(all);
  return locked;
}

export async function deleteSharedRecordDemo(recordId, { userId = null } = {}) {
  const me = userId || meId();
  const all = readAll();
  const r = all.find((x) => x.id === recordId && x.owner_id === me);
  if (!r) throw err('P0002', 'Không có biên bản này');
  if (r.locked_in_at) throw err('CB041', 'Hai bên đã xác nhận, không xóa được');
  writeAll(all.filter((x) => x.id !== recordId));
}
