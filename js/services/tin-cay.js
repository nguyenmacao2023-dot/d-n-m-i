// Dịch vụ chấm điểm tin cậy tin đăng: kết hợp giá thị trường, kiểm tra rủi ro và chất lượng tin.
import { assessListingPrice } from './gia-thi-truong.js';
import { checkListingRisk } from './lua-dao.js';
import { scoreListingTrust } from '../core/tin-cay.js';

export { scoreListingTrust };

/** Đánh giá độ tin cậy toàn diện cho một tin đăng (tự lấy tham chiếu lương/giá và sổ tố cáo nếu có). */
export async function evaluateListingTrust(listing, { isDuplicate = false, authorCreatedAt = '', listings = null, now = Date.now() } = {}) {
  const { band, comparison } = await assessListingPrice(listing, { listings }).catch(() => ({ band: null, comparison: null }));
  const medianPay = listing?.category === 'viec-lam' && band?.enough ? band.mid : null;
  const risk = await checkListingRisk(listing, { medianPay, useMarket: false }).catch(() => null);
  const trust = scoreListingTrust(listing, { risk, priceComparison: comparison, isDuplicate, authorCreatedAt, now });
  return { ...trust, risk, priceComparison: comparison, band };
}
