// Cảnh báo mốc tỷ giá trên máy người dùng (localStorage). Không gửi dữ liệu ra ngoài.
// Người dùng đặt ngưỡng mong muốn (vd: MOP >= 3250 VND), thẻ Sáng nay sẽ tự báo khi chạm mốc.
import { readStore, writeStore } from './storage.js';

export const RATE_ALERT_KEY = 'rate-alerts-v1';
export const MAX_RATE_ALERTS = 10;

const FROM_CODES = new Set(['MOP', 'HKD', 'CNY', 'USD']);
const TO_CODES = new Set(['VND', 'IDR', 'PHP']);
const DIRS = new Set(['above', 'below']);

const readAll = () => {
  const raw = readStore(RATE_ALERT_KEY, []);
  return Array.isArray(raw) ? raw : [];
};

/** Kiểm tra một cảnh báo tỷ giá hợp lệ. */
export function validateRateAlert(input = {}) {
  const code = String(input.code ?? 'MOP').toUpperCase();
  const to = String(input.to ?? 'VND').toUpperCase();
  const direction = String(input.direction ?? '').toLowerCase();
  const target = Number(input.target);
  if (!FROM_CODES.has(code)) return { ok: false, error: 'code', value: null };
  if (!TO_CODES.has(to)) return { ok: false, error: 'to', value: null };
  if (!DIRS.has(direction)) return { ok: false, error: 'direction', value: null };
  if (!Number.isFinite(target) || target <= 0 || target > 1e7) return { ok: false, error: 'target', value: null };
  return { ok: true, error: '', value: { code, to, direction, target } };
}

/** Danh sách cảnh báo tỷ giá đang lưu trên máy. */
export function listRateAlerts() {
  return readAll().filter((a) => a?.id && validateRateAlert(a).ok);
}

/** Lưu thêm (hoặc sửa theo `id`) một cảnh báo tỷ giá. */
export function saveRateAlert(input, now = new Date().toISOString()) {
  const check = validateRateAlert(input);
  if (!check.ok) return { ok: false, error: check.error, item: null };
  const all = listRateAlerts();
  const id = input.id ? String(input.id) : `fx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const idx = all.findIndex((a) => a.id === id);
  if (idx === -1 && all.length >= MAX_RATE_ALERTS) return { ok: false, error: 'limit', item: null };
  const item = { id, ...check.value, createdAt: idx >= 0 ? all[idx].createdAt : now, updatedAt: now };
  if (idx >= 0) all[idx] = item; else all.unshift(item);
  writeStore(RATE_ALERT_KEY, all);
  return { ok: true, error: '', item };
}

/** Xóa một cảnh báo tỷ giá theo mã `id`. */
export function removeRateAlert(id) {
  const next = listRateAlerts().filter((a) => a.id !== id);
  writeStore(RATE_ALERT_KEY, next);
  return next;
}

/**
 * So danh sách cảnh báo với bảng tỷ giá (`rates` từ services/rates.js: { MOP: 1, HKD, CNY, USD, VND, PHP, IDR }).
 * Trả về các cảnh báo đã chạm mốc kèm giá hiện tại.
 */
export function evaluateRateAlerts(alerts, rates) {
  if (!Array.isArray(alerts) || !rates || typeof rates !== 'object') return [];
  const out = [];
  for (const a of alerts) {
    const check = validateRateAlert(a);
    if (!check.ok) continue;
    const { code, to, direction, target } = check.value;
    const denom = code === 'MOP' ? 1 : Number(rates[code]);
    const num = Number(rates[to]);
    if (!Number.isFinite(denom) || denom <= 0 || !Number.isFinite(num) || num <= 0) continue;
    const current = num / denom;
    const hit = direction === 'above' ? current >= target : current <= target;
    if (hit) out.push({ id: a.id, code, to, direction, target, current });
  }
  return out;
}
