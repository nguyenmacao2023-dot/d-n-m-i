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
