// Giao diện chỉ gọi các hàm ở đây. Dữ liệu thật lấy từ Supabase; chế độ xem thử dùng dữ liệu mẫu.
import { isDemo } from '../core/config.js';
const source = await import(isDemo ? './demo/marketplace.js' : './live/marketplace.js');
export const {
  listCategories, searchListings, getListing, getListingContacts, listStores, getStore, listMyStores, saveStore, deleteStore, toggleFavorite, toggleFollow,
  listListings, listFavorites, dropFavorites, listFollowedStores, listMyListings, getProfileStats, saveListing, setListingStatus, renewListing, setListingAvailable, deleteListing,
  countAdsByArea, listRooms, listNotifications, markNotificationsRead, countUnread,
} = source;
