// Logic thuần cho hồ sơ cá nhân: ảnh bìa Macao có sẵn, chuẩn hóa mục giới thiệu, và gom ảnh từ bài viết/tin đăng.
// Không gọi mạng, không đọc kho lưu.
import { civicPhoto } from '../data/civic-photos.js';

export const COVER_PRESETS = ['dd-studio-city', 'dd-hop-sai-van', 'dd-londoner', 'dd-grand-lisboa-palace', 'cv-ton-trung-son', 'dd-tap-seac'];
export const DEFAULT_COVER = 'dd-studio-city';
export const PROFILE_LANGS = ['vi', 'yue', 'zh', 'en', 'id', 'tl'];
export const HOME_AREAS = ['peninsula', 'taipa', 'cotai', 'coloane'];
const PRESET_PREFIX = 'preset:';
const MAX_TEXT = 40;
const MAX_PHOTOS = 60;

/** Đổi giá trị cover_url trong database (preset:<id>, đường dẫn kho ảnh, hoặc trống) sang đường dẫn hiển thị. */
export function coverSrc(raw, resolveUpload) {
  if (typeof raw === 'string' && raw.startsWith(PRESET_PREFIX)) {
    const id = raw.slice(PRESET_PREFIX.length);
    const chosen = COVER_PRESETS.includes(id) ? id : DEFAULT_COVER;
    return civicPhoto(chosen)?.src ?? null;
  }
  if (typeof raw === 'string' && raw.trim()) {
    const resolved = resolveUpload ? resolveUpload(raw) : raw;
    if (resolved) return resolved;
  }
  return civicPhoto(DEFAULT_COVER)?.src ?? null;
}

export const isPresetCover = (raw) => typeof raw === 'string' && raw.startsWith(PRESET_PREFIX);
export const presetCoverValue = (id) => (COVER_PRESETS.includes(id) ? `${PRESET_PREFIX}${id}` : null);

/** Chuẩn hóa các mục giới thiệu tùy chọn trước khi lưu. Giá trị lạ hoặc rỗng đều bỏ về null / mảng rỗng. */
export function cleanProfileExtra({ homeArea = '', hometown = '', jobField = '', languages = [] } = {}) {
  const cleanText = (v) => {
    const s = String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
    return s || null;
  };
  const area = HOME_AREAS.includes(homeArea) ? homeArea : null;
  const rawLangs = Array.isArray(languages) ? languages : [];
  const langs = [...new Set(rawLangs.filter((code) => PROFILE_LANGS.includes(code)))].slice(0, PROFILE_LANGS.length);
  return { homeArea: area, hometown: cleanText(hometown), jobField: cleanText(jobField), languages: langs };
}

/** Gom ảnh từ bài viết và tin đăng đã tải để hiển thị tab Ảnh. Xếp mới nhất trước, bỏ trùng, tối đa 60 ảnh. */
export function collectProfilePhotos(posts = [], listings = []) {
  const items = [];
  for (const p of posts ?? []) {
    const at = Date.parse(p?.createdAt ?? '') || 0;
    for (const src of p?.media ?? []) {
      if (src) items.push({ src, href: `#/bai/${p.id}`, title: String(p.content ?? '').slice(0, 80), at });
    }
  }
  for (const l of listings ?? []) {
    const at = Date.parse(l?.publishedAt ?? l?.createdAt ?? '') || 0;
    for (const src of l?.images ?? []) {
      if (src) items.push({ src, href: `#/tin/${l.id}`, title: String(l.title ?? '').slice(0, 80), at });
    }
  }
  items.sort((a, b) => b.at - a.at);
  const seen = new Set();
  const out = [];
  for (const it of items) {
    if (seen.has(it.src)) continue;
    seen.add(it.src);
    out.push({ src: it.src, href: it.href, title: it.title });
    if (out.length >= MAX_PHOTOS) break;
  }
  return out;
}
