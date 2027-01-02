// Kiểm tra lừa đảo: cửa vào của dữ liệu. Giao diện chỉ gọi qua đây; tự chọn live/ (database, supabase/proposals/scam_reports.sql) hoặc demo/ (Xem thử, số mẫu).
import { isDemo, hasFeature } from '../core/config.js';
import { scamVerdict } from '../core/so-may.js';
import { assessListingRisk, extractContacts } from '../core/rui-ro.js';
import { requireUser } from './session.js';

export { assessListingRisk, extractContacts };

/** Có trang Kiểm tra lừa đảo hay không. Web chính chưa chạy scam_reports.sql thì ẩn mọi lối vào. */
export const canCheckScam = () => hasFeature('luaDao');
export const SCAM_LIMITS = { details: [10, 500], note: [10, 500] };
const source = () => import(isDemo ? './demo/lua-dao.js' : './live/lua-dao.js');

/** Tra một số đã chuẩn hóa. { warned, count, kinds, days, mine }; dưới ngưỡng thì count là 0 và không có kiểu lừa nào. */
export const checkScam = async (phone) => scamVerdict(await (await source()).check(phone));
/** Đánh giá rủi ro một tin đăng, có đối chiếu các số điện thoại trong tin với kho tố cáo đã duyệt. */
export async function checkListingRisk(listing, opts = {}) {
  const contactText = [listing?.contacts?.phone, listing?.contacts?.whatsapp, listing?.description].filter(Boolean).join(' ');
  const { phones } = extractContacts(contactText);
  const warnedPhones = new Set(opts.warnedPhones ?? []);
  if (canCheckScam() && phones.length) {
    await Promise.all(phones.slice(0, 5).map(async (p) => {
      try {
        const verdict = await checkScam(p);
        if (verdict?.warned) warnedPhones.add(p);
      } catch { /* bỏ qua lỗi mạng khi chỉ kiểm phụ */ }
    }));
  }
  let medianPay = opts.medianPay ?? null;
  if (listing?.category === 'viec-lam' && medianPay == null && opts.useMarket !== false) {
    try {
      const { getJobMarket } = await import('./gia-thi-truong.js');
      const band = await getJobMarket({ area: listing.area || '', jobType: listing.attributes?.jobType || '', currency: listing.currency || 'MOP' });
      if (band?.enough) medianPay = band.mid;
    } catch { /* bỏ qua lỗi mạng khi chỉ lấy tham chiếu */ }
  }
  return assessListingRisk(listing, { ...opts, warnedPhones, medianPay });
}
/** Báo một số: phải đăng nhập. Lời báo vào hàng chờ, quản trị viên duyệt mới được tính. */
export async function reportScam({ phone, kind, details }) { requireUser(); return (await source()).report({ phone, kind, details: details.trim() }); }
/** "Số này là của tôi, báo sai": gửi về quản trị viên. */
export async function disputeScam({ phone, note }) { requireUser(); return (await source()).dispute({ phone, note: note.trim() }); }
/** Quản trị viên: { reports, disputes }; null khi máy chủ chưa có phần này hoặc đang Xem thử. */
export const listScams = async () => (isDemo || !canCheckScam() ? null : (await source()).adminList());
export const reviewScam = async (id, approve) => (await source()).review(id, approve);
export const resolveScam = async (id, remove) => (await source()).resolve(id, remove);
