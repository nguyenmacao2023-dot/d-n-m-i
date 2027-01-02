// Sao lưu và khôi phục toàn bộ dữ liệu cá nhân lưu trên máy (1 tệp JSON để đổi điện thoại).
// Tuyệt đối không đụng tới phiên đăng nhập (auth), chế độ xem thử (demo) và không nhập các tệp bản đồ nặng.
import { readStore, writeStore } from './storage.js';
import {
  readPapers, writePapers, readGoal, writeGoal, savedSearches, adoptSearches,
  readSenNotes, addSenNote, clearSenNotes, MAX_PAPERS, MAX_SEN_NOTES,
} from './mine.js';
import { cleanBook } from './ca.js';
import { cleanGoal } from './muc-tieu.js';
import { listRateAlerts, validateRateAlert, RATE_ALERT_KEY, MAX_RATE_ALERTS } from './canh-bao-ty-gia.js';
import { getPreferences, PREF_KEY } from './so-thich.js';

export const BACKUP_VERSION = 1;
const PIN_KEY = 'my-pins';
const SHIFT_KEY = 'lich-ca';
const MAX_PINS = 50;
const PIN_KINDS = new Set(['luu-y', 'quan-quen', 'nha-o', 'cho-lam', 'hen-gap', 'khac']);
const AREA_IDS = new Set(['peninsula', 'taipa', 'cotai', 'coloane']);
const DAY_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const inMacaoBox = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) && lat > 22.105 && lat < 22.222 && lng > 113.525 && lng < 113.605;
const cleanPin = (p, includePhotos = false) => {
  if (!p || typeof p !== 'object') return null;
  const title = String(p.title ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const lat = Number(p.lat);
  const lng = Number(p.lng);
  if (!title || !inMacaoBox(lat, lng)) return null;
  const out = {
    id: typeof p.id === 'string' && p.id ? p.id.slice(0, 80) : `pin-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    kind: PIN_KINDS.has(p.kind) ? p.kind : 'khac',
    note: String(p.note ?? '').replace(/\r\n/g, '\n').trim().slice(0, 300),
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    area: AREA_IDS.has(p.area) ? p.area : (lat >= 22.18 ? 'peninsula' : lat >= 22.15 ? 'taipa' : lat >= 22.133 ? 'cotai' : 'coloane'),
    remindOn: typeof p.remindOn === 'string' && DAY_RE.test(p.remindOn) ? p.remindOn : '',
    sourceRef: typeof p.sourceRef === 'string' && p.sourceRef.startsWith('#/') ? p.sourceRef.slice(0, 120) : '',
    createdAt: typeof p.createdAt === 'string' && !Number.isNaN(Date.parse(p.createdAt)) ? p.createdAt : new Date().toISOString(),
    updatedAt: typeof p.updatedAt === 'string' && !Number.isNaN(Date.parse(p.updatedAt)) ? p.updatedAt : new Date().toISOString(),
  };
  if (includePhotos && typeof p.photo === 'string' && p.photo.startsWith('data:image/jpeg;base64,') && p.photo.length <= 120000) {
    out.photo = p.photo;
  }
  return out;
};

const readLocalPins = (includePhotos = false) => {
  const raw = readStore(PIN_KEY, []);
  return (Array.isArray(raw) ? raw : []).map((p) => cleanPin(p, includePhotos)).filter(Boolean).slice(0, MAX_PINS);
};

const readShiftBook = () => {
  const raw = readStore(SHIFT_KEY, null);
  const days = cleanBook(raw?.days);
  return { ...(raw && typeof raw === 'object' ? { payDay: raw.payDay ?? null } : {}), days };
};

const cleanPapersList = (list) => (Array.isArray(list) ? list : [])
  .filter((p) => p && typeof p.id === 'string' && DAY_RE.test(p.date) && !Number.isNaN(Date.parse(p.date)))
  .map((p) => ({ id: p.id.slice(0, 80), kind: String(p.kind ?? 'khac').slice(0, 40), date: p.date, name: String(p.name ?? '').trim().slice(0, 60) }))
  .slice(0, MAX_PAPERS);

const cleanSearchesList = (list) => (Array.isArray(list) ? list : [])
  .filter((s) => s && /^#\/(danh-muc\/|kham-pha\?)/.test(s.hash ?? '') && !Number.isNaN(Date.parse(s.at)))
  .map((s) => ({ hash: String(s.hash).slice(0, 600), at: s.at }))
  .slice(0, 20);

const cleanAlertsList = (list) => (Array.isArray(list) ? list : [])
  .map((a) => {
    const check = validateRateAlert(a);
    if (!check.ok || !a?.id) return null;
    return { id: String(a.id).slice(0, 80), ...check.value, createdAt: a.createdAt || new Date().toISOString(), updatedAt: a.updatedAt || new Date().toISOString() };
  })
  .filter(Boolean)
  .slice(0, MAX_RATE_ALERTS);

const cleanSenNotesList = (list) => (Array.isArray(list) ? list : [])
  .filter((n) => n && typeof n.text === 'string' && n.text.trim() && !Number.isNaN(Date.parse(n.at)))
  .map((n) => ({ text: n.text.replace(/\s+/g, ' ').trim().slice(0, 120), at: n.at }))
  .slice(0, MAX_SEN_NOTES);

const cleanPrefs = (p) => {
  if (!p || typeof p !== 'object') return null;
  const pickNums = (obj, cap) => Object.fromEntries(
    Object.entries(obj && typeof obj === 'object' ? obj : {})
      .filter(([k, v]) => k && Number.isFinite(Number(v)) && Number(v) > 0)
      .slice(0, cap)
      .map(([k, v]) => [k, Number(v)]),
  );
  return {
    areas: pickNums(p.areas, 4),
    categories: pickNums(p.categories, 16),
    queries: Array.isArray(p.queries) ? p.queries.filter((q) => typeof q === 'string' && q.trim()).map((q) => q.trim().slice(0, 60)).slice(0, 12) : [],
    updatedAt: Number.isFinite(p.updatedAt) ? p.updatedAt : Date.now(),
  };
};

/** Xuất toàn bộ dữ liệu cá nhân trên máy thành một đối tượng JSON an toàn (không chứa token đăng nhập). */
export function exportLocalBackup({ includePhotos = false } = {}) {
  return {
    v: BACKUP_VERSION,
    app: 'cho-viet-macao',
    exportedAt: new Date().toISOString(),
    data: {
      papers: readPapers(),
      shifts: readShiftBook(),
      goal: readGoal(),
      pins: readLocalPins(includePhotos),
      rateAlerts: listRateAlerts(),
      prefs: getPreferences(),
      savedSearches: savedSearches(),
      senNotes: readSenNotes(),
    },
  };
}

/** Kiểm tra và làm sạch từng mục của gói sao lưu JSON (bỏ qua riêng các dòng hỏng). */
export function parseLocalBackup(raw) {
  let obj = raw;
  if (typeof raw === 'string') {
    try { obj = JSON.parse(raw); } catch { return { ok: false, error: 'json', data: null, summary: null }; }
  }
  if (!obj || typeof obj !== 'object' || obj.v !== BACKUP_VERSION || !obj.data || typeof obj.data !== 'object') {
    return { ok: false, error: 'format', data: null, summary: null };
  }
  const d = obj.data;
  const data = {
    papers: cleanPapersList(d.papers),
    shifts: { payDay: d.shifts?.payDay ?? null, days: cleanBook(d.shifts?.days) },
    goal: cleanGoal(d.goal),
    pins: (Array.isArray(d.pins) ? d.pins : []).map((p) => cleanPin(p, true)).filter(Boolean).slice(0, MAX_PINS),
    rateAlerts: cleanAlertsList(d.rateAlerts),
    prefs: cleanPrefs(d.prefs),
    savedSearches: cleanSearchesList(d.savedSearches),
    senNotes: cleanSenNotesList(d.senNotes),
  };
  const summary = {
    papers: data.papers.length,
    shifts: Object.keys(data.shifts.days).length,
    goal: data.goal ? 1 : 0,
    pins: data.pins.length,
    rateAlerts: data.rateAlerts.length,
    prefs: data.prefs ? 1 : 0,
    savedSearches: data.savedSearches.length,
    senNotes: data.senNotes.length,
  };
  return { ok: true, error: '', data, summary };
}

/** Khôi phục dữ liệu từ gói sao lưu ('merge' gộp không trùng; 'replace' ghi đè các mục có trong gói). */
export function importLocalBackup(raw, { mode = 'merge' } = {}) {
  const parsed = parseLocalBackup(raw);
  if (!parsed.ok) return { ok: false, error: parsed.error, imported: null };
  const { data } = parsed;
  const replace = mode === 'replace';

  // Papers
  const nextPapers = replace ? data.papers : [
    ...readPapers(),
    ...data.papers.filter((p) => !readPapers().some((x) => x.id === p.id)),
  ].slice(0, MAX_PAPERS);
  writePapers(nextPapers);

  // Shifts
  const curShift = readShiftBook();
  const nextShift = replace
    ? data.shifts
    : { payDay: curShift.payDay ?? data.shifts.payDay ?? null, days: { ...data.shifts.days, ...curShift.days } };
  writeStore(SHIFT_KEY, nextShift);

  // Goal
  if (replace || (!readGoal() && data.goal)) writeGoal(data.goal);

  // Personal pins
  const curPins = readLocalPins(true);
  const nextPins = replace ? data.pins : [
    ...curPins,
    ...data.pins.filter((p) => !curPins.some((x) => x.id === p.id)),
  ].slice(0, MAX_PINS);
  writeStore(PIN_KEY, nextPins);

  // Rate alerts
  const curAlerts = listRateAlerts();
  const nextAlerts = replace ? data.rateAlerts : [
    ...curAlerts,
    ...data.rateAlerts.filter((a) => !curAlerts.some((x) => x.id === a.id)),
  ].slice(0, MAX_RATE_ALERTS);
  writeStore(RATE_ALERT_KEY, nextAlerts);

  // Preferences
  if (data.prefs && (replace || !Object.keys(getPreferences().areas).length)) {
    writeStore(PREF_KEY, data.prefs);
  }

  // Saved searches
  if (data.savedSearches.length) adoptSearches(data.savedSearches);

  // Sen notes
  if (replace) {
    clearSenNotes();
    [...data.senNotes].reverse().forEach((n) => addSenNote(n.text));
  } else {
    [...data.senNotes].reverse().forEach((n) => addSenNote(n.text));
  }

  return { ok: true, error: '', imported: parsed.summary };
}
