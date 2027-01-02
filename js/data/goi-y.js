// Gợi ý tin có sẵn cho người đang tìm: tin nào nhận gợi ý, tin nào gửi được, và hợp tới đâu. Máy chủ kiểm lại (supabase/proposals/listing_offers.sql).
import { t, term } from '../core/i18n.js';
import { shortAreaName } from '../core/config.js';
import { formatPrice, fold } from '../core/format.js';
import { payMonth } from '../core/pay.js';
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

const tokenSet = (l) => new Set(fold(`${l?.title ?? ''} ${l?.description ?? ''}`).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2));
const overlapRatio = (a, b) => {
  const listA = Array.isArray(a) ? a : [];
  const listB = Array.isArray(b) ? b : [];
  if (!listA.length || !listB.length) return 0;
  const setB = new Set(listB);
  const hit = listA.filter((x) => setB.has(x)).length;
  return hit / listA.length;
};
const freshnessPts = (l, now) => {
  const ms = Date.parse(l?.publishedAt ?? l?.createdAt ?? '');
  if (!Number.isFinite(ms)) return 5;
  const days = Math.max(0, (now - ms) / 86400000);
  return days <= 3 ? 10 : days <= 7 ? 7 : days <= 21 ? 4 : 1;
};

/** Chấm điểm khớp 2 chiều giữa một tin Cần (tìm việc/tìm trọ/cần mua) và một tin Có (tuyển/cho thuê/bán). */
export function matchScore(a, b, now = Date.now()) {
  if (!a || !b || a.id && a.id === b.id) return { score: 0, percent: 0, tier: 'low', reasons: [] };
  const aSeek = isSeeking(a);
  const bSeek = isSeeking(b);
  if (aSeek === bSeek) return { score: 0, percent: 0, tier: 'low', reasons: [] };
  const [wanted, supply] = aSeek ? [a, b] : [b, a];
  if (!canOffer(wanted, supply)) return { score: 0, percent: 0, tier: 'low', reasons: [] };

  const cat = wanted.category;
  const wAttr = wanted.attributes ?? {};
  const sAttr = supply.attributes ?? {};
  let pts = 0;

  if (wanted.area && supply.area && wanted.area === supply.area) pts += 25;
  else if (!wanted.area || !supply.area) pts += 8;

  if (cat === 'viec-lam' && supply.category === 'viec-lam') {
    const wPay = wanted.price > 0 ? payMonth(wanted.price, unitOf(wanted) || wAttr.payPer) : null;
    const sPay = supply.price > 0 ? payMonth(supply.price, unitOf(supply) || sAttr.payPer) : null;
    if (wPay && sPay && wanted.currency === supply.currency) {
      if (sPay >= wPay) pts += 30;
      else if (sPay >= wPay * 0.85) pts += 18;
    } else if (!wPay || !sPay) pts += 10;

    if (wAttr.jobType && sAttr.jobType && wAttr.jobType === sAttr.jobType) pts += 20;
    else if (!wAttr.jobType || !sAttr.jobType) pts += 8;

    let perkPts = 0;
    if (wAttr.board && sAttr.board && wAttr.board === sAttr.board) perkPts += 5;
    if (wAttr.visa && sAttr.visa && wAttr.visa === sAttr.visa) perkPts += 5;
    if (Array.isArray(wAttr.languages) && Array.isArray(sAttr.languages) && wAttr.languages.length) {
      perkPts += Math.round(5 * overlapRatio(wAttr.languages, sAttr.languages));
    }
    pts += perkPts || (!wAttr.board && !wAttr.visa && !wAttr.languages?.length ? 6 : 0);
    pts += freshnessPts(supply, now);
  } else if (cat === 'tim-tro' && supply.category === 'tim-tro') {
    if (wanted.price > 0 && supply.price > 0 && wanted.currency === supply.currency && unitOf(wanted) === unitOf(supply)) {
      if (supply.price <= wanted.price) pts += 30;
      else if (supply.price <= wanted.price * 1.15) pts += 18;
    } else if (!wanted.price || !supply.price) pts += 10;

    if (wAttr.roomType && sAttr.roomType && wAttr.roomType === sAttr.roomType) pts += 20;
    else if (!wAttr.roomType || !sAttr.roomType) pts += 8;

    if (wAttr.wantFrom && sAttr.moveIn) pts += sAttr.moveIn <= wAttr.wantFrom ? 10 : 0;
    else pts += 5;

    if (Array.isArray(wAttr.amenities) && wAttr.amenities.length) {
      pts += Math.round(15 * overlapRatio(wAttr.amenities, sAttr.amenities));
    } else pts += 7;
  } else {
    if (isFree(supply)) pts += 35;
    else if (wanted.price > 0 && supply.price > 0 && wanted.currency === supply.currency) {
      if (supply.price <= wanted.price) pts += 35;
      else if (supply.price <= wanted.price * 1.15) pts += 20;
    } else if (!wanted.price) pts += 15;

    const chipKey = wanted.category === supply.category && wanted.category !== 'rao-vat' && getCategory(wanted.category)?.fields.find((f) => f.chips)?.key;
    if (chipKey && wAttr[chipKey] && sAttr[chipKey] && wAttr[chipKey] === sAttr[chipKey]) pts += 25;
    else if (!chipKey || !wAttr[chipKey]) pts += 10;

    const setA = tokenSet(wanted);
    const setB = tokenSet(supply);
    if (setA.size && setB.size) {
      const common = [...setA].filter((w) => setB.has(w)).length;
      pts += Math.min(15, Math.round((common / Math.min(setA.size, setB.size)) * 15));
    }
  }

  const score = Math.max(0, Math.min(100, Math.round(pts)));
  return {
    score,
    percent: score,
    tier: score >= 75 ? 'high' : score >= 45 ? 'medium' : 'low',
    reasons: fitOf(wanted, supply),
  };
}

/** Tìm và xếp hạng các tin đối ứng (Cần ↔ Có) cho một tin nguồn. */
export function matchListings(source, candidates, { limit = 10, minScore = 20, now = Date.now() } = {}) {
  return (Array.isArray(candidates) ? candidates : [])
    .filter((c) => c && c.id !== source?.id)
    .map((listing) => ({ listing, ...matchScore(source, listing, now) }))
    .filter((x) => x.score >= minScore)
    .sort((a, b) => b.score - a.score || (Date.parse(b.listing.publishedAt ?? 0) - Date.parse(a.listing.publishedAt ?? 0)))
    .slice(0, Math.max(0, limit));
}
