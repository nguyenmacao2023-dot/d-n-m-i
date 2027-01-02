// Chế độ xem thử: dữ liệu mẫu và localStorage. Cùng tên hàm và kiểu trả về với live/marketplace.js.
import { term } from '../../core/i18n.js';
import { pageNumber } from '../../core/router.js';
import { STORES, LISTINGS, DEMO_FOLLOWERS, DEMO_NOTIFICATIONS } from '../../data/sample.js';
import { CATEGORIES, getCategory, isFree, isOverdue, fits, picks, matchOptions, seekingLabel } from '../../data/categories.js';
import { CONFIG, CURRENCIES, areasNamed, paysByMonth } from '../../core/config.js';
import { payMonth } from '../../core/pay.js';
import { fold } from '../../core/format.js';
import { expandQueryTerms, synonymAreaFor, synonymCatsFor } from '../../data/tu-dong-nghia.js';
import { readPrice } from '../../core/amount.js';
import { isOpen } from '../../core/hours.js';
import { own, save } from './local.js';
import { getUser, requireUser } from '../session.js';
import { isDay, validateListing, listingFields, validateStore, storeFields, assertValid } from '../rules.js';

const favorites = () => own('favorites', []);
const follows = () => own('follows', []);
const LISTING_DAYS = 60 * 864e5; // giống database: tin cá nhân hiện 60 ngày
const myListings = () => own('listings', []).map((l) => (l.status === 'published' && l.expiresAt && Date.parse(l.expiresAt) <= Date.now() ? { ...l, status: 'archived' } : l));
const myStores = () => own('stores', []);
const allStores = () => [...myStores(), ...STORES];

function decorateStore(store) {
  if (!store) return null;
  const followed = follows().includes(store.id);
  return { ...store, isOpen: isOpen(store.openingHours), isVerified: store.verificationStatus === 'verified',
    hasMap: store.latitude !== null && store.longitude !== null, isFollowed: followed, followerCount: store.followerCount + (followed ? 1 : 0) };
}

function decorate(listing) {
  const store = decorateStore(allStores().find((s) => s.id === listing.storeId));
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
  const min = readPrice(o.min).value;
  const max = readPrice(o.max).value;
  // Việc làm: lương quy về một tháng, như cột pay_month của database thật (xem live/marketplace.js).
  const byMonth = paysByMonth(o.category);
  const amount = (l) => (byMonth ? payMonth(l.price, l.attributes.payPer) : l.price);
  const priced = byMonth && !o.attributes?.payPer ? amount : (l) => l.price;
  const found = allListings().filter((l) => {
    if (o.category && l.category !== o.category) return false;
    if (o.storeId && l.storeId !== o.storeId) return false;
    if (o.ownerId && (l.store || l.ownerId !== o.ownerId)) return false;
    if (o.excludeId && l.id === o.excludeId) return false;
    if (o.since && Date.parse(l.publishedAt) <= Date.parse(o.since)) return false;
    if (o.area && l.area !== o.area) return false;
    if (o.featured && !l.featured) return false;
    // Danh mục không có khái niệm còn/hết (tin tức, rao vặt) thì không tính là "còn hàng".
    if (o.available && !(l.available && getCategory(l.category)?.availability && !isOverdue(l))) return false;
    if (o.open && l.store?.isOpen !== true) return false;
    if (o.map && !l.store?.hasMap) return false;
    // Lọc giá chỉ so sánh trong cùng một loại tiền, không tự quy đổi.
    if (min !== null || max !== null) {
      if (l.price === null || l.currency !== (o.currency || 'MOP')) return false;
      if (min !== null && priced(l) < min) return false;
      if (max !== null && priced(l) > max) return false;
    }
    if (o.free && !isFree(l)) return false;
    if (o.can && !seekingLabel(l)) return false;
    for (const f of getCategory(o.category)?.fields ?? []) {
      const [value, own] = [o.attributes?.[f.key], l.attributes[f.key]];
      if (!value) continue;
      if (f.type === 'date' ? isDay(value) && !(own <= value) : f.type === 'checks' ? !picks(value).every((v) => own?.includes(v)) : !fits(f, value).includes(own ?? f.fallback)) return false;
    }
    if (words.length) {
      const text = fold(`${l.title} ${l.description} ${l.sellerName} ${getCategory(l.category)?.name} ${getCategory(l.category)?.nameVi}`);
      if (!words.every((w) => {
        const syns = expandQueryTerms(w, { max: 4 });
        return syns.some((s) => text.includes(s))
          || areasNamed(w).includes(l.area)
          || synonymAreaFor(w).includes(l.area)
          || synonymCatsFor(w).includes(l.category)
          || matchOptions(w, words).some(([key, values]) => values.includes(l.attributes[key]));
      })) return false;
    }
    return true;
  });
  const byDate = (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
  // Tin không ghi giá luôn nằm cuối; các loại tiền khác nhau được xếp theo nhóm.
  const byPrice = (dir) => (a, b) => (a.price === null) - (b.price === null)
    || CURRENCIES.indexOf(a.currency) - CURRENCIES.indexOf(b.currency) || dir * (amount(a) - amount(b)) || byDate(a, b);
  found.sort({ gia_tang: byPrice(1), gia_giam: byPrice(-1), yeu_thich: (a, b) => b.favoriteCount - a.favoriteCount || byDate(a, b) }[o.sort] ?? byDate);
  const end = pageNumber(o.page) * (o.pageSize ?? CONFIG.pageSize);
  return { items: found.slice(0, end), total: found.length, hasMore: found.length > end };
}

// Chủ tin vẫn mở được tin đã ẩn hoặc đã bán của mình.
export const getListing = async (id) => { const l = [...myListings(), ...LISTINGS.filter((x) => x.status === 'published')].find((x) => x.id === id); return l && (l.status === 'published' || l.ownerId === getUser()?.id) ? decorate(l) : null; };
export const listStores = async ({ limit = 0, ownerId = '' } = {}) => allStores().filter((s) => !ownerId || s.ownerId === ownerId).slice(0, limit || undefined).map(decorateStore);
export const getStore = async (id) => decorateStore(allStores().find((s) => s.id === id));

export async function listMyStores() { requireUser(); return myStores().map(decorateStore); }
export async function saveStore(input, id = null) {
  const user = requireUser();
  assertValid(validateStore(input));
  const old = myStores().find((s) => s.id === id);
  const store = { id: `local-${crypto.randomUUID()}`, ownerId: user.id, verificationStatus: 'none', followerCount: 0, ...old, ...storeFields(input), logo: input.logo, cover: input.cover };
  save('stores', old ? myStores().map((s) => (s.id === id ? store : s)) : [...myStores(), store]);
  return store.id;
}
export async function deleteStore(id) {
  requireUser();
  save('listings', myListings().map((l) => (l.storeId === id ? { ...l, storeId: null } : l)));
  save('stores', myStores().filter((s) => s.id !== id));
}

/** on: true hoặc false để đặt hẳn trạng thái, bỏ trống để đảo. */
export async function toggleFavorite(listingId, on) {
  requireUser();
  const current = favorites();
  if (on === current.includes(listingId)) return getListing(listingId);
  const next = current.includes(listingId) ? current.filter((id) => id !== listingId) : [listingId, ...current];
  save('favorites', next);
  return getListing(listingId);
}

export async function toggleFollow(storeId, on) {
  requireUser();
  const current = follows();
  if (on === current.includes(storeId)) return getStore(storeId);
  save('follows', current.includes(storeId) ? current.filter((id) => id !== storeId) : [storeId, ...current]);
  return getStore(storeId);
}

export async function listListings(ids) { const all = allListings(); return ids.map((id) => all.find((l) => l.id === id)).filter(Boolean); }
export async function listFavorites(page = 1) {
  requireUser();
  const all = allListings();
  const found = favorites().map((id) => all.find((l) => l.id === id)).filter(Boolean);
  const items = found.slice(0, pageNumber(page) * 30);
  return { items, gone: favorites().filter((id) => !found.some((l) => l.id === id)), hasMore: found.length > items.length };
}
export async function dropFavorites(ids) { requireUser(); save('favorites', favorites().filter((id) => !ids.includes(id))); }
export async function listFollowedStores() {
  requireUser();
  return follows().map((id) => decorateStore(allStores().find((s) => s.id === id))).filter(Boolean);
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

export async function saveListing(input, id = null) {
  const user = requireUser();
  const old = id && myListings().find((l) => l.id === id);
  assertValid(validateListing(input, { isNew: !id, old: old?.attributes }));
  const { phone, ...fields } = listingFields(input);
  const listing = {
    id: `local-${crypto.randomUUID()}`, storeId: null, ownerId: user.id, sellerName: user.displayName, priceUnit: '', available: true, featured: false,
    publishedAt: new Date().toISOString(), favoriteCount: 0, status: 'published', ...old, ...fields, storeId: input.storeId || null, images: input.images ?? [], contacts: { phone },
  };
  listing.expiresAt = listing.storeId || listing.category === 'tin-tuc-luat' ? null : old?.expiresAt ?? new Date(Date.now() + LISTING_DAYS).toISOString();
  save('listings', old ? myListings().map((l) => (l.id === id ? listing : l)) : [listing, ...myListings()]);
  return listing.id;
}
const patch = (id, change) => save('listings', myListings().map((l) => (l.id === id ? { ...l, ...change } : l)));
export async function setListingStatus(id, status) { requireUser(); patch(id, { status }); }
export async function renewListing(id) {
  requireUser();
  const l = myListings().find((x) => x.id === id);
  patch(id, { status: 'published', expiresAt: new Date(Date.now() + LISTING_DAYS).toISOString(), ...(l?.status === 'archived' && { publishedAt: new Date().toISOString() }) });
}
export async function setListingAvailable(id, available) { requireUser(); patch(id, { available }); }
export const getListingContacts = async (id) => (await getListing(id))?.contacts ?? {};

export async function deleteListing(id) {
  requireUser();
  save('listings', myListings().filter((l) => l.id !== id));
}

export async function listNotifications() {
  requireUser();
  const read = own('read', []);
  return DEMO_NOTIFICATIONS.map((n) => ({ ...n, isRead: read.includes(n.id) }));
}
export async function markNotificationsRead(ids = null) { save('read', [...new Set([...own('read', []), ...ids ?? (await listNotifications()).map((n) => n.id)])]); }
export const countUnread = async () => (getUser() ? (await listNotifications()).filter((n) => !n.isRead).length : 0);

export const listRooms = async () => allListings().filter((l) => l.category === 'tim-tro').map((l) => ({ id: l.id, title: l.title, price: Number(l.price) || 0, area: l.area, at: null }));
export async function countAdsByArea(slugs) {
  const out = Object.fromEntries(slugs.map((slug) => [slug, {}]));
  allListings().filter((l) => out[l.category]).forEach((l) => { const a = l.area ?? ''; out[l.category][a] = (out[l.category][a] ?? 0) + 1; });
  return out;
}
