// Bản đồ cá nhân (#/ban-do-cua-toi): lưu ghim riêng tư trên máy người dùng (localStorage). Không gửi vị trí hay ghi chú ra ngoài.
import { readStore, writeStore } from './storage.js';
import { fold } from './format.js';
import { AREAS, isDemo } from './config.js';
import { inMacao } from '../services/bus.js';
import { isDay } from '../services/rules.js';
import { findZone, zoneOf } from '../services/vn-map.js';

export const STORE_KEY = 'my-pins';
export const MAX_LOCAL_PINS = 50;
export const MAX_CLOUD_PINS = 200;
export const MAX_LOCAL_PHOTO_CHARS = 120000;
export const MAX_TITLE = 80;
export const MAX_NOTE = 300;

/** Sáu loại ghim cần lưu ý trên bản đồ cá nhân. */
export const PIN_KINDS = [
  { id: 'luu-y', face: '⚠️', icon: 'alert', tone: 'pm-luu-y' },
  { id: 'quan-quen', face: '🍜', icon: 'utensils', tone: 'pm-quan-quen' },
  { id: 'nha-o', face: '🏠', icon: 'house', tone: 'pm-nha-o' },
  { id: 'cho-lam', face: '💼', icon: 'briefcase-business', tone: 'pm-cho-lam' },
  { id: 'hen-gap', face: '🤝', icon: 'users', tone: 'pm-hen-gap' },
  { id: 'khac', face: '📌', icon: 'map-pin', tone: 'pm-khac' },
];

const KIND_SET = new Set(PIN_KINDS.map((k) => k.id));
const AREA_SET = new Set(AREAS.map((a) => a.id));

export const isPinKind = (kind) => KIND_SET.has(kind);
export const pinKind = (kind) => PIN_KINDS.find((k) => k.id === kind) ?? PIN_KINDS[0];

/** Ba điểm mẫu chỉ hiện ở chế độ Xem thử khi người dùng chưa tự sửa danh sách. */
export const DEMO_PINS = [
  { id: 'demo-pin-1', title: 'Chỗ dễ kẹt xe giờ tan ca', kind: 'luu-y', note: '18h hay tắc, rẽ sang đường đối diện nhanh hơn.', lat: 22.1592, lng: 113.5535, area: 'taipa', remindOn: '', sourceRef: '', photo: '', photoPath: '', createdAt: '2027-01-01T08:00:00.000Z', updatedAt: '2027-01-01T08:00:00.000Z' },
  { id: 'demo-pin-2', title: 'Quán phở ruột gần chợ', kind: 'quan-quen', note: 'Mở tới 23h, nước dùng thanh, có trà đá miễn phí.', lat: 22.1984, lng: 113.5462, area: 'peninsula', remindOn: '', sourceRef: '', photo: '', photoPath: '', createdAt: '2027-01-01T07:00:00.000Z', updatedAt: '2027-01-01T07:00:00.000Z' },
  { id: 'demo-pin-3', title: 'Cổng sau ca đêm', kind: 'cho-lam', note: 'Đi cổng B ra bắt xe buýt MT4 đỡ đi vòng.', lat: 22.1489, lng: 113.5625, area: 'cotai', remindOn: '', sourceRef: '', photo: '', photoPath: '', createdAt: '2027-01-01T06:00:00.000Z', updatedAt: '2027-01-01T06:00:00.000Z' },
];

const cleanText = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const cleanNote = (v) => String(v ?? '').replace(/\r\n/g, '\n').trim().slice(0, MAX_NOTE);
const cleanRef = (v) => { const s = String(v ?? '').trim().slice(0, 120); return s.startsWith('#/') ? s : ''; };
const cleanLocalPhoto = (v) => { const s = String(v ?? ''); return s.startsWith('data:image/jpeg;base64,') && s.length <= MAX_LOCAL_PHOTO_CHARS ? s : ''; };
const cleanPhotoPath = (v) => { const s = String(v ?? '').trim(); return /^[0-9a-f-]{36}\/[A-Za-z0-9_-]{1,64}\.jpg$/i.test(s) ? s : ''; };

/** Đoán khu vực lớn (Bán đảo, Taipa, Cotai, Coloane) từ tọa độ. */
export function guessArea(lat, lng) {
  const z = findZone(zoneOf({ lat, lng }));
  if (z && AREA_SET.has(z.area)) return z.area;
  if (lat >= 22.18) return 'peninsula';
  if (lat >= 22.15) return 'taipa';
  if (lat >= 22.133) return 'cotai';
  return 'coloane';
}

const sanitizeStored = (raw) => {
  if (!raw || typeof raw !== 'object') return null;
  const lat = Number(raw.lat);
  const lng = Number(raw.lng);
  const title = cleanText(raw.title, MAX_TITLE);
  if (!raw.id || !title || !inMacao({ lat, lng })) return null;
  return {
    id: String(raw.id),
    title,
    kind: isPinKind(raw.kind) ? raw.kind : 'khac',
    note: cleanNote(raw.note),
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    area: AREA_SET.has(raw.area) ? raw.area : guessArea(lat, lng),
    remindOn: isDay(raw.remindOn) ? raw.remindOn : '',
    sourceRef: cleanRef(raw.sourceRef),
    photo: cleanLocalPhoto(raw.photo),
    photoPath: '',
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
};

const sortNewest = (list) => [...list].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

/** Đọc danh sách ghim trên máy. Ở chế độ Xem thử, nếu chưa từng ghi gì thì hiện 3 điểm mẫu. */
export function listMyPins({ demo = isDemo } = {}) {
  const stored = readStore(STORE_KEY, null);
  if (stored === null) return demo ? DEMO_PINS.map((p) => ({ ...p })) : [];
  if (!Array.isArray(stored)) return [];
  return sortNewest(stored.map(sanitizeStored).filter(Boolean));
}

/** Chỉ đọc các ghim thật đã lưu trên máy để gộp lên tài khoản (không bao giờ gồm điểm mẫu). */
export function localPinsToMerge() {
  const stored = readStore(STORE_KEY, null);
  if (!Array.isArray(stored)) return [];
  return sortNewest(stored.map(sanitizeStored).filter(Boolean));
}

/** Dọn sạch bản lưu trên máy sau khi đã gộp xong lên tài khoản. */
export function clearLocalPins() {
  return writeStore(STORE_KEY, []);
}

/** Chuẩn hóa một dòng ghim trả về từ Supabase RPC. */
export function normalizeCloudPin(row, photoUrl = '') {
  if (!row || typeof row !== 'object') return null;
  const lat = Number(row.lat);
  const lng = Number(row.lng);
  const title = cleanText(row.title, MAX_TITLE);
  if (!row.id || !title || !inMacao({ lat, lng })) return null;
  return {
    id: String(row.id),
    title,
    kind: isPinKind(row.kind) ? row.kind : 'khac',
    note: cleanNote(row.note),
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    area: AREA_SET.has(row.area) ? row.area : guessArea(lat, lng),
    remindOn: isDay(row.remind_on ?? row.remindOn) ? (row.remind_on ?? row.remindOn) : '',
    sourceRef: cleanRef(row.source_ref ?? row.sourceRef),
    photo: photoUrl || '',
    photoPath: cleanPhotoPath(row.photo_path ?? row.photoPath),
    createdAt: typeof (row.created_at ?? row.createdAt) === 'string' ? (row.created_at ?? row.createdAt) : new Date().toISOString(),
    updatedAt: typeof (row.updated_at ?? row.updatedAt) === 'string' ? (row.updated_at ?? row.updatedAt) : new Date().toISOString(),
  };
}

export const getMyPin = (id, opts) => listMyPins(opts).find((p) => p.id === id) ?? null;

export const findPinBySource = (sourceRef, opts) => {
  const ref = cleanRef(sourceRef);
  return ref ? listMyPins(opts).find((p) => p.sourceRef === ref) ?? null : null;
};

/** Kiểm tra dữ liệu ghim trước khi lưu. Trả về { ok, error, value }. */
export function validatePin(input, { existingCount = 0, isEdit = false, max = MAX_LOCAL_PINS } = {}) {
  if (!isEdit && existingCount >= max) return { ok: false, error: 'full' };
  const title = cleanText(input?.title, MAX_TITLE);
  if (!title) return { ok: false, error: 'title' };
  const lat = Number(input?.lat);
  const lng = Number(input?.lng);
  if (!inMacao({ lat, lng })) return { ok: false, error: 'pin' };
  const kind = input?.kind ? (isPinKind(input.kind) ? input.kind : null) : 'luu-y';
  if (!kind) return { ok: false, error: 'kind' };
  const remindOn = String(input?.remindOn ?? '').trim();
  if (remindOn && !isDay(remindOn)) return { ok: false, error: 'date' };
  const area = AREA_SET.has(input?.area) ? input.area : guessArea(lat, lng);
  return {
    ok: true,
    error: '',
    value: {
      title,
      kind,
      note: cleanNote(input?.note),
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      area,
      remindOn,
      sourceRef: cleanRef(input?.sourceRef),
    },
  };
}

/** Thêm hoặc sửa một ghim trên máy. Trả về { ok, error, pin }. */
export function saveMyPin(input, { demo = isDemo, now = new Date().toISOString() } = {}) {
  const current = listMyPins({ demo });
  const existing = input?.id ? current.find((p) => p.id === input.id) : null;
  const check = validatePin(input, { existingCount: current.length, isEdit: Boolean(existing) });
  if (!check.ok) return { ok: false, error: check.error, pin: null };
  const photo = input?.photo === undefined ? (existing?.photo ?? '') : cleanLocalPhoto(input.photo);
  const pin = existing
    ? { ...existing, ...check.value, photo, photoPath: '', updatedAt: now }
    : { id: crypto.randomUUID(), ...check.value, photo, photoPath: '', createdAt: now, updatedAt: now };
  const next = existing ? current.map((p) => (p.id === pin.id ? pin : p)) : [pin, ...current];
  if (!writeStore(STORE_KEY, next)) return { ok: false, error: 'storage', pin: null };
  return { ok: true, error: '', pin };
}

/** Xóa một ghim khỏi máy. */
export function deleteMyPin(id, { demo = isDemo } = {}) {
  const current = listMyPins({ demo });
  const next = current.filter((p) => p.id !== id);
  if (next.length === current.length) return false;
  return writeStore(STORE_KEY, next);
}

/** Lọc theo loại và từ khóa (không phân biệt dấu). */
export function filterMyPins(pins, { kind = '', q = '' } = {}) {
  const needle = fold(String(q ?? '').trim());
  return pins.filter((p) => {
    if (kind && p.kind !== kind) return false;
    if (!needle) return true;
    return fold(`${p.title} ${p.note} ${p.area}`).includes(needle);
  });
}

/** Đổi ghim cá nhân sang dạng createMap.show() hiểu được. */
export function pinToMapItem(p) {
  const k = pinKind(p.kind);
  return { id: p.id, name: p.title, kind: p.kind, tone: k.tone, face: k.face, lat: p.lat, lng: p.lng, area: p.area, isLabelled: true };
}

/** Xuất gói ghim JSON (tối đa 50 ghim, luôn bỏ ảnh để gọn và giữ riêng tư). */
export function exportPinPack(pins, { name = '', kind = '' } = {}) {
  const chosen = (Array.isArray(pins) ? pins : [])
    .filter((p) => !kind || p.kind === kind)
    .slice(0, MAX_LOCAL_PINS)
    .map((p) => ({
      title: cleanText(p.title, MAX_TITLE),
      kind: isPinKind(p.kind) ? p.kind : 'khac',
      note: cleanNote(p.note),
      lat: Number(Number(p.lat).toFixed(6)),
      lng: Number(Number(p.lng).toFixed(6)),
      area: AREA_SET.has(p.area) ? p.area : guessArea(Number(p.lat), Number(p.lng)),
      remindOn: isDay(p.remindOn) ? p.remindOn : '',
      sourceRef: cleanRef(p.sourceRef),
    }))
    .filter((p) => p.title && inMacao({ lat: p.lat, lng: p.lng }));
  return { v: 1, name: cleanText(name, 60), exportedAt: new Date().toISOString(), pins: chosen };
}

/** Đọc và kiểm tra an toàn một gói ghim nhập từ JSON hoặc object. */
export function parsePinPack(raw) {
  let data = raw;
  if (typeof raw === 'string') {
    try { data = JSON.parse(raw); } catch { return { ok: false, error: 'json', name: '', pins: [] }; }
  }
  if (!data || typeof data !== 'object' || data.v !== 1 || !Array.isArray(data.pins)) {
    return { ok: false, error: 'format', name: '', pins: [] };
  }
  const pins = [];
  for (const item of data.pins.slice(0, MAX_LOCAL_PINS)) {
    const check = validatePin(item, { existingCount: pins.length, max: MAX_LOCAL_PINS });
    if (check.ok) pins.push(check.value);
  }
  if (!pins.length && data.pins.length > 0) return { ok: false, error: 'invalid', name: '', pins: [] };
  return { ok: true, error: '', name: cleanText(data.name, 60), pins };
}

/** Trả về các ghim có ngày nhắc trong khoảng [today - 1, today + withinDays], xếp gấp nhất lên trước. */
export function upcomingReminders(pins, todayIso, withinDays = 7) {
  if (!isDay(todayIso)) return [];
  const base = Date.parse(`${todayIso}T00:00:00Z`);
  return (Array.isArray(pins) ? pins : [])
    .filter((p) => isDay(p?.remindOn))
    .map((p) => ({ ...p, daysLeft: Math.round((Date.parse(`${p.remindOn}T00:00:00Z`) - base) / 86400000) }))
    .filter((p) => p.daysLeft >= -1 && p.daysLeft <= withinDays)
    .sort((a, b) => a.daysLeft - b.daysLeft || (a.title || '').localeCompare(b.title || ''));
}
