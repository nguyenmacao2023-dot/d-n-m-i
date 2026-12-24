// Xếp thứ tự dòng tin. Không đọc hay ghi dữ liệu.
/** Dạng trình bày: câu hỏi, bài có ảnh hay chỉ có chữ. */
export const formatOf = (p) => (p.type === 'listing' ? 'listing' : p.topic === 'question' ? 'question' : p.media.length ? 'photo' : 'text');

/** Mọi chữ đang tìm đều là từ trọn vẹn trong nội dung (đã bỏ dấu), không chỉ là một phần của từ khác. */
export const hasWhole = (text, words) => { const all = new Set(text.split(/[^\p{L}\p{N}]+/u)); return words.every((w) => all.has(w)); };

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
