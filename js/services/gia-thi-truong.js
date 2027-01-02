// Dịch vụ mặt bằng giá phòng trọ và lương việc làm (có cache bộ nhớ 5 phút theo danh mục).
import { searchListings } from './marketplace.js';
import { hasPayReports, viewPay } from './luong-nghe.js';
import { JOBS } from '../core/luong-nghe.js';
import { payMonth } from '../core/pay.js';
import { summarizeRooms, summarizeJobs, compareToMarket } from '../core/gia-thi-truong.js';

const CACHE_MS = 5 * 60000;
const cache = new Map();

async function loadCategory(category) {
  const hit = cache.get(category);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.items;
  try {
    const res = await searchListings({ category, page: 1, pageSize: 120, silent: true });
    const items = Array.isArray(res?.items) ? res.items : [];
    cache.set(category, { at: Date.now(), items });
    return items;
  } catch {
    return hit?.items ?? [];
  }
}

/** Xóa cache mặt bằng giá trong bộ nhớ (chủ yếu dùng cho kiểm thử). */
export function clearMarketCache() { cache.clear(); }

/** Lấy mặt bằng giá phòng trọ theo khu vực / loại phòng. */
export async function getRoomMarket({ area = '', roomType = '', currency = 'MOP', listings = null } = {}) {
  const items = Array.isArray(listings) ? listings : await loadCategory('tim-tro');
  return summarizeRooms(items, { area, roomType, currency });
}

/** Lấy mặt bằng lương việc làm (tự ghép báo cáo lương ẩn danh nếu `job` thuộc JOBS và bật `luongNghe`). */
export async function getJobMarket({ area = '', jobType = '', keyword = '', job = '', currency = 'MOP', listings = null } = {}) {
  const items = Array.isArray(listings) ? listings : await loadCategory('viec-lam');
  let payReport = null;
  if (job && JOBS.includes(job) && hasPayReports()) {
    payReport = await viewPay(job, area || null).catch(() => null);
  }
  return summarizeJobs(items, { area, jobType, keyword, currency, payReport });
}

/** Đánh giá mức giá/lương của một tin đăng cụ thể so với mặt bằng chung. */
export async function assessListingPrice(listing, { listings = null } = {}) {
  if (!listing || !['tim-tro', 'viec-lam'].includes(listing.category)) {
    return { band: null, comparison: compareToMarket(null, null) };
  }
  const currency = listing.currency || 'MOP';
  if (listing.category === 'tim-tro') {
    const band = await getRoomMarket({ area: listing.area || '', roomType: listing.attributes?.roomType || '', currency, listings });
    return { band, comparison: compareToMarket(Number(listing.price), band) };
  }
  const band = await getJobMarket({ area: listing.area || '', jobType: listing.attributes?.jobType || '', currency, listings });
  const monthly = listing.price > 0 ? payMonth(Number(listing.price), listing.attributes?.payPer || listing.priceUnit) : null;
  return { band, comparison: compareToMarket(monthly, band) };
}
