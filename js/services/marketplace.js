// Giao diện chỉ gọi các hàm ở đây. Dữ liệu thật lấy từ Supabase; chế độ xem thử dùng dữ liệu mẫu.
import { isDemo } from '../core/config.js';
import { recordInterest } from '../core/so-thich.js';

const source = await import(isDemo ? './demo/marketplace.js' : './live/marketplace.js');

export async function searchListings(o = {}) {
  const res = await source.searchListings(o);
  if (!o?.silent && !o?.since && (!o?.pageSize || o.pageSize < 100) && (o?.area || o?.category || o?.q)) {
    try { recordInterest({ area: o.area, category: o.category, query: o.q }); } catch { /* bỏ qua lỗi bộ nhớ */ }
  }
  return res;
}

export async function getListing(id) {
  const item = await source.getListing(id);
  if (item && (item.area || item.category)) {
    try { recordInterest({ area: item.area, category: item.category }); } catch { /* bỏ qua lỗi bộ nhớ */ }
  }
  return item;
}

export const {
  listCategories, getListingContacts, listStores, getStore, listMyStores, saveStore, deleteStore, toggleFavorite, toggleFollow,
  listListings, listFavorites, dropFavorites, listFollowedStores, listMyListings, getProfileStats, saveListing, setListingStatus, renewListing, setListingAvailable, deleteListing,
  countAdsByArea, listRooms, listNotifications, markNotificationsRead, countUnread,
} = source;
