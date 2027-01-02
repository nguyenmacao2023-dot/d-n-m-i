// Xếp thứ tự dòng tin. Không đọc hay ghi dữ liệu.
import { fold } from '../core/format.js';

/** Dạng trình bày: câu hỏi, bài có ảnh hay chỉ có chữ. */
export const formatOf = (p) => (p.type === 'listing' ? 'listing' : p.topic === 'question' ? 'question' : p.media.length ? 'photo' : 'text');

/** Mọi chữ đang tìm đều là từ trọn vẹn trong nội dung (đã bỏ dấu), không chỉ là một phần của từ khác. */
export const hasWhole = (text, words) => { const all = new Set(text.split(/[^\p{L}\p{N}]+/u)); return words.every((w) => all.has(w)); };

/** Những chữ người tìm gõ có dấu, giữ nguyên dấu: "bún bo" cho ra ["bún"]. Chỉ dùng để xếp thứ tự, không để loại kết quả. */
export const marked = (q) => [...new Set(String(q ?? '').normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w && fold(w) !== w))].slice(0, 8);
/** 2: đúng cả dấu trong exact, 1: khớp trọn từ (không kể dấu), 0: còn lại. */
export const fitOf = (exact, text, q, words) => { const marks = marked(q); const own = String(exact ?? '').normalize('NFC').toLowerCase(); return marks.length && marks.every((w) => own.includes(w)) ? 2 : hasWhole(fold(text), words) ? 1 : 0; };

/** Tin tương tự: cùng kiểu trước (cùng loại phòng, cùng loại việc), rồi cùng khu vực, rồi giá gần nhau; bằng điểm thì tin mới hơn đứng trước.
    kind: khóa của trường chia kiểu trong danh mục (chips). variant: khóa phân biệt hai chiều (tuyển người hay tìm việc), usual: tin không ghi thì tính là giá trị này. Tin của cùng cửa hàng hoặc cùng người đăng bỏ qua, vì đã có mục riêng. */
export function alike(l, items, { kind = '', variant = '', usual = '', n = 4 } = {}) {
  const near = (x) => (l.price && x.price && l.currency === x.currency && l.attributes?.payPer === x.attributes?.payPer ? Math.min(l.price, x.price) / Math.max(l.price, x.price) : 0);
  const points = (x) => (kind && x.attributes?.[kind] === l.attributes?.[kind] ? 4 : 0) + (l.area && x.area === l.area ? 2 : 0) + 2 * near(x);
  return items.filter((x) => x.id !== l.id && x.ownerId !== l.ownerId && !(l.store && x.store?.id === l.store.id) && (!variant || (x.attributes?.[variant] || usual) === (l.attributes?.[variant] || usual)))
    .map((x) => [points(x), x]).sort((a, b) => b[0] - a[0] || Date.parse(b[1].publishedAt) - Date.parse(a[1].publishedAt)).slice(0, n).map(([, x]) => x);
}

// "Dành cho bạn": người đã theo dõi lên trước, rồi đến bài mới và nhiều tương tác; tin có ảnh được ưu tiên.
export const score = (p) => (p.listing?.images.length ? 2 : 0) + (p.author.isFollowed ? 6 : 0) + Math.log2(1 + Math.max(0, p.likeCount + 2 * p.commentCount)) - (Date.now() - Date.parse(p.createdAt)) / 3600000 / 6;

// Nhịp của dòng tin: hai bài cộng đồng khác dạng nhau rồi một tin rao vặt khác danh mục với tin trước. Hết bài cộng đồng thì tới các tin còn lại.
export function mix(community, market) {
  const posts = [...community];
  const listings = [...market];
  const out = [];
  let last = null;
  let lastCategory = null;
  while (posts.length) {
    for (let i = 0; i < 2 && posts.length; i++) {
      const other = posts.findIndex((p) => formatOf(p) !== last);
      const [p] = posts.splice(Math.max(0, other), 1);
      last = formatOf(p);
      out.push(p);
    }
    if (listings.length) {
      const other = listings.findIndex((p) => p.listing.category !== lastCategory);
      const [p] = listings.splice(Math.max(0, other), 1);
      lastCategory = p.listing.category;
      out.push(p);
    }
  }
  return [...out, ...listings];
}

/** So sánh tin: vị trí tin có giá thấp nhất (highest: lương cao nhất). -1 khi không so được: khác tiền, khác cách tính, có tin không ghi giá, hoặc hòa. Tin đã hết và tin cần tìm (skip) không được chọn. */
export function best(items, highest = false) {
  const live = items.filter((l) => !l.skip);
  if (live.length < 2 || live.some((l) => !(l.price > 0) || l.currency !== live[0].currency || l.unit !== live[0].unit)) return -1;
  const top = Math[highest ? 'max' : 'min'](...live.map((l) => l.price));
  return live.filter((l) => l.price === top).length === 1 ? items.findIndex((l) => !l.skip && l.price === top) : -1;
}

/** Chấm điểm chất lượng tin đăng (0..100) để ưu tiên tin rõ ràng và hạ tin thiếu thông tin/spam chữ in hoa. */
export function qualityScore(listing, now = Date.now()) {
  if (!listing || typeof listing !== 'object') return { score: 0, signals: [] };
  let pts = 0;
  const signals = [];
  if (Array.isArray(listing.images) && listing.images.length > 0) { pts += 20; signals.push('has_images'); }
  if (String(listing.description ?? '').trim().length >= 30) { pts += 15; signals.push('clear_desc'); }
  const hasPrice = (listing.price !== null && listing.price !== undefined && (listing.price > 0 || (listing.price === 0 && !['viec-lam', 'tim-tro'].includes(listing.category)))) || listing.attributes?.adType === 'Cho tặng';
  if (hasPrice) { pts += 15; signals.push('has_price'); }
  if (listing.area) { pts += 10; signals.push('has_area'); }
  if (listing.store?.isVerified) { pts += 20; signals.push('verified_store'); }
  if (listing.attributes && Object.values(listing.attributes).some((v) => (Array.isArray(v) ? v.length > 0 : Boolean(v)))) { pts += 10; signals.push('has_attrs'); }
  const pubMs = Date.parse(listing.publishedAt ?? listing.createdAt ?? '');
  if (Number.isFinite(pubMs) && (now - pubMs) <= 7 * 86400000) { pts += 10; signals.push('fresh'); }

  const title = String(listing.title ?? '').trim();
  const letters = title.replace(/[^\p{L}]/gu, '');
  if (letters.length >= 10 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) { pts -= 15; signals.push('all_caps'); }
  if (/(?:!{4,}|\?{4,}|(.)\1{5,})/u.test(`${title} ${listing.description ?? ''}`)) { pts -= 10; signals.push('spam_punct'); }
  return { score: Math.max(0, Math.min(100, pts)), signals };
}

const wordTokens = (l) => new Set(fold(`${l?.title ?? ''} ${l?.description ?? ''}`).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2));
const jaccard = (a, b) => {
  if (!a.size || !b.size) return 0;
  let both = 0;
  for (const w of a) if (b.has(w)) both += 1;
  return both / (a.size + b.size - both);
};

/** Phát hiện tin đăng lặp của cùng một người trong khoảng windowHours (giữ tin gốc tốt/sớm nhất, trả về Set mã tin nên hạ hạng). */
export function detectDuplicates(listings, { windowHours = 48, threshold = 0.8 } = {}) {
  const demote = new Set();
  const byOwner = new Map();
  for (const l of Array.isArray(listings) ? listings : []) {
    if (!l?.id || !l.ownerId) continue;
    if (!byOwner.has(l.ownerId)) byOwner.set(l.ownerId, []);
    byOwner.get(l.ownerId).push(l);
  }
  const winMs = windowHours * 3600000;
  for (const group of byOwner.values()) {
    if (group.length < 2) continue;
    const sorted = [...group].sort((a, b) => (Date.parse(a.publishedAt ?? a.createdAt ?? 0) - Date.parse(b.publishedAt ?? b.createdAt ?? 0)));
    const kept = [];
    for (const item of sorted) {
      const toks = wordTokens(item);
      const tMs = Date.parse(item.publishedAt ?? item.createdAt ?? 0);
      const dup = kept.find((k) => {
        if (Number.isFinite(tMs) && Number.isFinite(k.ms) && Math.abs(tMs - k.ms) > winMs) return false;
        return jaccard(toks, k.toks) >= threshold;
      });
      if (dup) demote.add(item.id);
      else kept.push({ id: item.id, toks, ms: tMs });
    }
  }
  return demote;
}

/** Xếp hạng dòng tin kết hợp tương tác, chất lượng tin, khu vực ưu tiên, chống spam/lặp và đa dạng tác giả/danh mục. */
export function rankFeed(posts, { now = Date.now(), preferredArea = '', demoteIds = new Set(), riskPenalty = null, maxGap = 2.5 } = {}) {
  const scored = (Array.isArray(posts) ? posts : []).map((p) => {
    let pts = score(p);
    const l = p?.listing;
    if (l) {
      pts += (qualityScore(l, now).score - 50) / 15;
      if (preferredArea && l.area === preferredArea) pts += 2;
      if (demoteIds.has(l.id)) pts -= 10;
    }
    if (p?.id && demoteIds.has(p.id)) pts -= 10;
    if (typeof riskPenalty === 'function') pts -= Math.max(0, Number(riskPenalty(p)) || 0);
    return { p, pts: Number.isFinite(pts) ? pts : 0 };
  }).sort((a, b) => b.pts - a.pts);

  // Đa dạng hóa nhẹ: không để cùng tác giả hoặc cùng danh mục tin chiếm quá 2 vị trí liên tiếp khi có lựa chọn khác cách tối đa maxGap điểm.
  const out = [];
  const pool = [...scored];
  const authorKey = (p) => p?.author?.id ?? p?.listing?.ownerId ?? '';
  const catKey = (p) => p?.listing?.category ?? '';
  while (pool.length) {
    const prev1 = out.at(-1);
    const prev2 = out.at(-2);
    const blockedAuthor = prev1 && prev2 && authorKey(prev1) && authorKey(prev1) === authorKey(prev2) ? authorKey(prev1) : '';
    const blockedCat = prev1 && prev2 && catKey(prev1) && catKey(prev1) === catKey(prev2) ? catKey(prev1) : '';
    let idx = 0;
    if (blockedAuthor || blockedCat) {
      const topPts = pool[0].pts;
      const alt = pool.findIndex((c) => (topPts - c.pts) <= maxGap && (!blockedAuthor || authorKey(c.p) !== blockedAuthor) && (!blockedCat || catKey(c.p) !== blockedCat));
      if (alt >= 0) idx = alt;
    }
    out.push(pool.splice(idx, 1)[0].p);
  }
  return out;
}
