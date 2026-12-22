// Lớp truy cập dữ liệu. Giao diện chỉ gọi các hàm bất đồng bộ ở đây, không đọc thẳng dữ liệu mẫu.
// Giai đoạn 2 thay phần thân hàm bằng truy vấn Supabase, giữ nguyên tên hàm và kiểu trả về.
import { STORES, LISTINGS, DEMO_FOLLOWERS, DEMO_NOTIFICATIONS } from '../data/sample.js';
import { CATEGORIES, getCategory } from '../data/categories.js';
import { CONFIG, CURRENCIES, AREAS } from '../core/config.js';
import { fold } from '../core/format.js';
import { isOpen } from '../core/hours.js';
import { readStore, writeStore } from '../core/storage.js';
import { getUser, requireUser } from './session.js';

const own = (key, fallback) => { const u = getUser(); return u ? readStore(`${key}:${u.id}`, fallback) : fallback; };
function save(key, value) {
  if (!writeStore(`${key}:${requireUser().id}`, value)) throw new Error('Trình duyệt không cho lưu dữ liệu. Hãy kiểm tra bộ nhớ hoặc chế độ ẩn danh.');
}

const favorites = () => own('favorites', []);
const follows = () => own('follows', []);
const myListings = () => own('listings', []);

function decorateStore(store) {
  if (!store) return null;
  const followed = follows().includes(store.id);
  return { ...store, isOpen: isOpen(store.openingHours), isVerified: store.verificationStatus === 'verified',
    hasMap: store.latitude !== null && store.longitude !== null, isFollowed: followed, followerCount: store.followerCount + (followed ? 1 : 0) };
}

function decorate(listing) {
  const store = decorateStore(STORES.find((s) => s.id === listing.storeId));
  const favorited = favorites().includes(listing.id);
  return { ...listing, store, area: store?.area ?? listing.area, sellerName: store?.name ?? listing.sellerName,
    contacts: store?.contacts ?? listing.contacts ?? {}, isFavorited: favorited, favoriteCount: listing.favoriteCount + (favorited ? 1 : 0) };
}

const allListings = () => [...myListings(), ...LISTINGS].filter((l) => l.status === 'published').map(decorate);

export async function listCategories() {
  return CATEGORIES.filter((c) => c.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * @param {object} o category, q, area, available, open, map, featured, min, max, currency, attributes, sort, page, pageSize
 * @returns {Promise<{items: object[], total: number, hasMore: boolean}>} các trang 1..page gộp lại
 */
export async function searchListings(o = {}) {
  const words = fold(o.q).split(/\s+/).filter(Boolean);
  const min = o.min === undefined || o.min === '' ? null : Number(o.min);
  const max = o.max === undefined || o.max === '' ? null : Number(o.max);
  const found = allListings().filter((l) => {
    if (o.category && l.category !== o.category) return false;
    if (o.storeId && l.storeId !== o.storeId) return false;
    if (o.excludeId && l.id === o.excludeId) return false;
    if (o.area && l.area !== o.area) return false;
    if (o.featured && !l.featured) return false;
    // Danh mục không có khái niệm còn/hết (tin tức, rao vặt) thì không tính là "còn hàng".
    if (o.available && !(l.available && getCategory(l.category)?.availability)) return false;
    if (o.open && l.store?.isOpen !== true) return false;
    if (o.map && !l.store?.hasMap) return false;
    // Lọc giá chỉ so sánh trong cùng một loại tiền, không tự quy đổi.
    if (min !== null || max !== null) {
      if (l.price === null || l.currency !== (o.currency || 'MOP')) return false;
      if (min !== null && l.price < min) return false;
      if (max !== null && l.price > max) return false;
    }
    for (const [key, value] of Object.entries(o.attributes ?? {})) if (value && l.attributes[key] !== value) return false;
    if (words.length) {
      const text = fold(`${l.title} ${l.description} ${l.sellerName} ${getCategory(l.category)?.name}`);
      if (!words.every((w) => text.includes(w))) return false;
    }
    return true;
  });
  const byDate = (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
  // Tin không ghi giá luôn nằm cuối; các loại tiền khác nhau được xếp theo nhóm.
  const byPrice = (dir) => (a, b) => (a.price === null) - (b.price === null)
    || CURRENCIES.indexOf(a.currency) - CURRENCIES.indexOf(b.currency) || dir * (a.price - b.price) || byDate(a, b);
  found.sort({ gia_tang: byPrice(1), gia_giam: byPrice(-1), yeu_thich: (a, b) => b.favoriteCount - a.favoriteCount || byDate(a, b) }[o.sort] ?? byDate);
  const end = (Number(o.page) || 1) * (o.pageSize ?? CONFIG.pageSize);
  return { items: found.slice(0, end), total: found.length, hasMore: found.length > end };
}

export const getListing = async (id) => allListings().find((l) => l.id === id) ?? null;
export const getStore = async (id) => decorateStore(STORES.find((s) => s.id === id));

export async function toggleFavorite(listingId) {
  requireUser();
  const current = favorites();
  const next = current.includes(listingId) ? current.filter((id) => id !== listingId) : [listingId, ...current];
  save('favorites', next);
  return getListing(listingId);
}

export async function toggleFollow(storeId) {
  requireUser();
  const current = follows();
  save('follows', current.includes(storeId) ? current.filter((id) => id !== storeId) : [storeId, ...current]);
  return getStore(storeId);
}

export async function listFavorites() {
  requireUser();
  const all = allListings();
  return favorites().map((id) => all.find((l) => l.id === id)).filter(Boolean);
}
export async function listFollowedStores() {
  requireUser();
  return follows().map((id) => decorateStore(STORES.find((s) => s.id === id))).filter(Boolean);
}
export async function listMyListings() {
  requireUser();
  return myListings().map(decorate);
}

export async function getProfileStats() {
  requireUser();
  const mine = await listMyListings();
  return { listings: mine.length, likes: mine.reduce((n, l) => n + l.favoriteCount, 0), following: follows().length, followers: DEMO_FOLLOWERS.length };
}

/** Trả về {trường: thông báo lỗi}; rỗng nghĩa là hợp lệ. */
export function validateListing(input) {
  const errors = {};
  const category = getCategory(input.category);
  if (!category) return { category: 'Hãy chọn danh mục' };
  const title = input.title?.trim() ?? '';
  if (title.length < 5) errors.title = 'Tiêu đề cần ít nhất 5 ký tự';
  if (title.length > 120) errors.title = 'Tiêu đề tối đa 120 ký tự';
  if ((input.description?.trim().length ?? 0) < 10) errors.description = 'Mô tả cần ít nhất 10 ký tự';
  if (!AREAS.some((a) => a.id === input.area)) errors.area = 'Hãy chọn khu vực';
  if (category.hasPrice && input.price !== '' && !(Number(input.price) >= 0 && Number(input.price) < 1e12)) errors.price = 'Giá phải là số từ 0 trở lên';
  if (category.hasPrice && !CURRENCIES.includes(input.currency)) errors.currency = 'Loại tiền không được hỗ trợ';
  if (!/^\+?[\d\s-]{8,18}$/.test(input.phone?.trim() ?? '')) errors.phone = 'Nhập số điện thoại hợp lệ, ví dụ +853 6xxx xxxx';
  for (const f of category.fields) {
    const value = String(input.attributes?.[f.key] ?? '').trim();
    if (f.required && !value) errors[f.key] = `Hãy ${f.type === 'select' ? 'chọn' : 'nhập'} ${f.label.toLowerCase()}`;
    else if (value && f.type === 'select' && !f.options.includes(value)) errors[f.key] = 'Giá trị không hợp lệ';
    else if (value && f.type === 'number' && !(Number(value) > 0)) errors[f.key] = 'Nhập số lớn hơn 0';
  }
  return errors;
}

export async function createListing(input) {
  const user = requireUser();
  const errors = validateListing(input);
  if (Object.keys(errors).length) throw Object.assign(new Error('Thông tin chưa hợp lệ'), { errors });
  const category = getCategory(input.category);
  const attributes = {};
  for (const f of category.fields) {
    const value = String(input.attributes?.[f.key] ?? '').trim();
    if (value) attributes[f.key] = f.list ? value.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 6) : f.type === 'number' ? Number(value) : value;
  }
  const listing = {
    id: `local-${crypto.randomUUID()}`, storeId: null, ownerId: user.id, sellerName: user.displayName, category: category.slug,
    title: input.title.trim(), description: input.description.trim(), price: category.hasPrice && input.price !== '' ? Number(input.price) : null,
    currency: category.hasPrice ? input.currency : 'MOP', priceUnit: '', available: true, featured: false, images: [], publishedAt: new Date().toISOString(),
    favoriteCount: 0, status: 'published', area: input.area, contacts: { phone: input.phone.trim() }, attributes,
  };
  save('listings', [listing, ...myListings()]);
  return decorate(listing);
}

export async function deleteListing(id) {
  requireUser();
  save('listings', myListings().filter((l) => l.id !== id));
}

export async function listNotifications() {
  requireUser();
  const read = own('read', []);
  return DEMO_NOTIFICATIONS.map((n) => ({ ...n, isRead: read.includes(n.id) }));
}
export async function markNotificationsRead(ids) { save('read', [...new Set([...own('read', []), ...ids])]); }
export const countUnread = async () => (getUser() ? (await listNotifications()).filter((n) => !n.isRead).length : 0);
