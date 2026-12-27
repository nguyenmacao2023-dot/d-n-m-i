// Gợi ý tin có sẵn cho người đang tìm: tin nào nhận gợi ý, tin nào gửi được, và hợp tới đâu. Máy chủ kiểm lại (supabase/proposals/listing_offers.sql).
import { t, term } from '../core/i18n.js';
import { shortAreaName } from '../core/config.js';
import { formatPrice } from '../core/format.js';
import { getCategory, seekingLabel, isFree, unitOf } from './categories.js';

export const isSeeking = (l) => Boolean(seekingLabel(l));
// Một món hàng có thể nằm ở nhiều mục: người cần mua điện thoại thì máy ở Thanh lý cũng đúng thứ họ tìm.
const GOODS = ['cho-viet', 'am-thuc', 'thanh-ly', 'cong-nghe', 'thuoc-my-pham'];
const sameKind = (a, b) => a === b || (GOODS.includes(a) && GOODS.includes(b));
/** Tin ẩn danh hoặc đăng hộ thì người tìm không có mặt để nhận. */
export const takesOffers = (l) => isSeeking(l) && l.status === 'published' && !l.isHidden && !l.isAnon && !l.proxyBy;
export const canOffer = (wanted, l) => l.status === 'published' && !l.isHidden && !l.isAnon && l.available && !isSeeking(l) && l.category !== 'tin-tuc-luat'
  && (wanted.category === 'rao-vat' || sameKind(l.category, wanted.category));

/** Các điểm hợp và chưa hợp: [{ ok, text }]. Chỉ nói điều cả hai tin đều ghi; thiếu giá thì nhắc hỏi lại. */
export function fitOf(wanted, l) {
  const out = [];
  const add = (ok, key, vars) => out.push({ ok, text: t(key, vars) });
  if (wanted.area && l.area) add(wanted.area === l.area, wanted.area === l.area ? 'offer.sameArea' : 'offer.otherArea', { area: shortAreaName(l.area) });
  const hasPrice = getCategory(l.category)?.hasPrice;
  if (isFree(l)) add(true, 'free.label');
  else if (hasPrice && wanted.price > 0) {
    if (!l.price) add(false, 'offer.askPrice');
    else if (l.currency === wanted.currency && unitOf(l) === unitOf(wanted)) {
      const job = wanted.category === 'viec-lam'; // người tìm việc muốn lương cao hơn, người tìm đồ muốn giá thấp hơn
      const gap = job ? wanted.price - l.price : l.price - wanted.price;
      add(gap <= 0, gap <= 0 ? (job ? 'offer.payOk' : 'offer.priceOk') : job ? 'offer.payLess' : 'offer.priceMore', { gap: `${formatPrice(Math.abs(gap))} ${l.currency}` });
    }
  }
  const key = wanted.category === l.category && wanted.category !== 'rao-vat' && getCategory(l.category).fields.find((f) => f.chips)?.key; // loại phòng, loại việc, nhóm hàng
  if (key && wanted.attributes[key] && l.attributes[key]) out.push({ ok: wanted.attributes[key] === l.attributes[key], text: term(l.attributes[key]) });
  if (wanted.attributes.wantFrom && l.attributes.moveIn) add(l.attributes.moveIn <= wanted.attributes.wantFrom, l.attributes.moveIn <= wanted.attributes.wantFrom ? 'offer.dateOk' : 'offer.dateLate');
  return out;
}
/** Hợp nhiều nhất đứng đầu; bằng nhau thì giữ thứ tự cũ (tin mới trước). */
export const byFit = (wanted, items) => items.map((l) => ({ l, score: fitOf(wanted, l).reduce((n, f) => n + (f.ok ? 1 : -1), 0) })).sort((a, b) => b.score - a.score).map((x) => x.l);
