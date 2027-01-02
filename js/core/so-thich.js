// Hồ sơ sở thích trên máy người dùng (chỉ lưu localStorage, không gửi ra ngoài).
// Tự học khu vực hay xem, danh mục hay tìm và từ khóa gần đây với độ suy giảm 30 ngày.
import { readStore, writeStore } from './storage.js';
import { AREAS } from './config.js';
import { fold } from './format.js';

export const PREF_KEY = 'so-thich-v1';
const DECAY_MS = 30 * 86400000;
const MAX_AREAS = 4;
const MAX_CATS = 16;
const MAX_QUERIES = 12;
const AREA_IDS = new Set(AREAS.map((a) => a.id));
const PHONE_SCRUB = /(?<!\d)(?:\+?(?:853|852|84|86)[ .\-–()]?)?(?:\d[ .\-–()]?){7,11}\d(?!\d)/g;

const cleanQuery = (q) => String(q ?? '').replace(PHONE_SCRUB, '').replace(/\s+/g, ' ').trim().slice(0, 60);

const readRaw = () => {
  const raw = readStore(PREF_KEY, null);
  if (!raw || typeof raw !== 'object') return { areas: {}, categories: {}, queries: [], updatedAt: 0 };
  return {
    areas: raw.areas && typeof raw.areas === 'object' ? raw.areas : {},
    categories: raw.categories && typeof raw.categories === 'object' ? raw.categories : {},
    queries: Array.isArray(raw.queries) ? raw.queries.filter((x) => typeof x === 'string' && x.trim()) : [],
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0,
  };
};

const decayMap = (map, factor, cap) => {
  const kept = Object.entries(map)
    .map(([k, v]) => [k, Number(v) * factor])
    .filter(([k, v]) => k && Number.isFinite(v) && v >= 0.05)
    .sort((a, b) => b[1] - a[1])
    .slice(0, cap);
  return Object.fromEntries(kept.map(([k, v]) => [k, Math.round(v * 1000) / 1000]));
};

const decayed = (raw, now) => {
  const age = raw.updatedAt > 0 && now > raw.updatedAt ? now - raw.updatedAt : 0;
  const factor = age > 0 ? Math.pow(0.5, age / DECAY_MS) : 1;
  return {
    areas: decayMap(raw.areas, factor, MAX_AREAS),
    categories: decayMap(raw.categories, factor, MAX_CATS),
    queries: raw.queries.slice(0, MAX_QUERIES),
    updatedAt: raw.updatedAt,
  };
};

/** Ghi nhận một tín hiệu sở thích (khu vực, danh mục, từ khóa) ngay trên máy. */
export function recordInterest({ area = '', category = '', query = '' } = {}, now = Date.now()) {
  const state = decayed(readRaw(), now);
  let changed = false;
  if (area && AREA_IDS.has(area)) {
    state.areas[area] = Math.round(((state.areas[area] ?? 0) + 1) * 1000) / 1000;
    changed = true;
  }
  const cat = String(category ?? '').trim().toLowerCase();
  if (cat && /^[a-z0-9-]{2,40}$/.test(cat)) {
    state.categories[cat] = Math.round(((state.categories[cat] ?? 0) + 1) * 1000) / 1000;
    changed = true;
  }
  const q = cleanQuery(query);
  if (q && q.length >= 2) {
    const key = fold(q);
    state.queries = [q, ...state.queries.filter((x) => fold(x) !== key)].slice(0, MAX_QUERIES);
    changed = true;
  }
  if (!changed) return state;
  const next = {
    areas: decayMap(state.areas, 1, MAX_AREAS),
    categories: decayMap(state.categories, 1, MAX_CATS),
    queries: state.queries,
    updatedAt: now,
  };
  writeStore(PREF_KEY, next);
  return next;
}

/** Đọc hồ sơ sở thích đã suy giảm theo thời gian hiện tại. */
export const getPreferences = (now = Date.now()) => decayed(readRaw(), now);

/** Khu vực người dùng quan tâm nhất (hoặc '' nếu chưa có). */
export const preferredArea = (now = Date.now()) => Object.keys(getPreferences(now).areas)[0] ?? '';

/** Các danh mục quan tâm nhất, xếp theo điểm giảm dần. */
export const preferredCategories = (limit = 3, now = Date.now()) => Object.keys(getPreferences(now).categories).slice(0, Math.max(0, limit));

/** Các từ khóa tìm kiếm gần đây (đã bỏ số điện thoại). */
export const recentQueries = (limit = 5) => readRaw().queries.slice(0, Math.max(0, limit));

/** Xóa sạch hồ sơ sở thích trên máy. */
export function clearPreferences() {
  writeStore(PREF_KEY, null);
}
