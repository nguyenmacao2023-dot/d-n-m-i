// Gợi ý gửi cho người đang tìm (supabase/proposals/listing_offers.sql). Danh sách chỉ người tìm đọc được.
import { rpc } from './supabase.js';
import { listListings, getStore } from './marketplace.js';
import { getUser, requireUser } from './session.js';
import { matchScore, matchListings } from '../data/goi-y.js';

/** { total, mine }: mine là '' khi mình chưa gợi ý, 'new' khi đang chờ, 'closed' khi người tìm đã bỏ qua. */
export async function offerState(wantedId) {
  const [row] = getUser() ? await rpc('offer_state', { p_wanted: wantedId }) : [];
  return { total: row?.total ?? 0, mine: row?.mine ?? '' };
}
/** Gợi ý cho tin tìm của mình, kèm tin hoặc cửa hàng. Tin vừa bị gỡ thì bỏ qua dòng đó. Truyền thêm `wanted` để chấm điểm khớp 2 chiều và xếp hợp nhất lên trước. */
export async function myOffers(wantedId, wanted = null) {
  requireUser();
  const rows = await rpc('my_offers', { p_wanted: wantedId });
  const [listings, stores] = await Promise.all([listListings(rows.map((r) => r.listing_id).filter(Boolean)), Promise.all(rows.filter((r) => r.store_id).map((r) => getStore(r.store_id)))]);
  const out = rows.map((r) => {
    const listing = listings.find((l) => l.id === r.listing_id) ?? null;
    const store = stores.find((s) => s?.id === r.store_id) ?? null;
    const match = wanted && listing ? matchScore(wanted, listing) : null;
    return { id: r.id, userId: r.user_id, name: r.user_name ?? '', message: r.message, createdAt: r.created_at, listing, store, ...(wanted && { match }) };
  }).filter((o) => o.listing || o.store);
  return wanted ? out.sort((a, b) => (b.match?.score ?? -1) - (a.match?.score ?? -1)) : out;
}
/** Gợi ý các tin đối ứng (Cần ↔ Có) xếp theo điểm khớp 2 chiều. */
export const suggestedOffers = (wanted, candidates, opts = {}) => matchListings(wanted, candidates, opts);
export async function sendOffer(wantedId, { listingId = null, storeId = null, message = '' }) { requireUser(); await rpc('offer_listing', { p_wanted: wantedId, p_listing: listingId, p_store: storeId, p_message: message }); }
export async function declineOffer(id) { requireUser(); await rpc('decline_offer', { p_id: id }); }
export async function withdrawOffer(wantedId) { requireUser(); await rpc('withdraw_offer', { p_wanted: wantedId }); }
