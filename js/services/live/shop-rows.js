// Các cột của merchant_pages.sql trên bảng stores, đổi sang dạng giao diện dùng.
import { listingPhoto } from './files.js';

export const SHOP_COLUMNS = 'area_only,today_note,today_at,price_list,gallery,verify_asked_at,boost_until,boost_day';
const FRESH = 24 * 3600000; // dòng "hôm nay" chỉ đúng trong một ngày

export const shopFields = (r) => ({
  areaOnly: r.area_only,
  todayNote: r.today_note ?? '',
  today: r.today_note && Date.now() - Date.parse(r.today_at) < FRESH ? r.today_note : '',
  prices: (Array.isArray(r.price_list) ? r.price_list : []).filter((x) => typeof x?.n === 'string'),
  gallery: (r.gallery ?? []).map(listingPhoto),
  askedVisit: Boolean(r.verify_asked_at),
  boostDay: r.boost_day ?? '',
  boostUntil: Date.parse(r.boost_until) > Date.now() ? r.boost_until : '',
});
