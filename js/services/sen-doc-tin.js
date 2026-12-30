// Đổi tin đăng, nơi chốn, bài Cộng đồng thành vài dòng chữ cho AI của Sen đọc rồi mới trả lời, để Sen so sánh được chứ không đoán.
// Chỉ gửi điều ai cũng xem được trong ứng dụng. Không gửi tên người đăng; số điện thoại, số tài khoản trong bài được che.
import { hideNumbers } from '../core/che-so.js';
import { formatPrice, formatDate, fold } from '../core/format.js';
import { areaName } from '../core/config.js';
import { getCategory, isAsked, isFree, isWanted, unitOf, seekingLabel } from '../data/categories.js';
import { listFeed } from './social.js';

export const ROWS_MAX = 5; // số mục gửi kèm một câu hỏi
const LONG = 200;
/* Chữ người khác viết: một dòng, che số, và không có ngoặc vuông để không giả được số mục hay lời dặn mới. */
const clean = (text, max = LONG) => { const line = hideNumbers(text, '(số đã che)').replace(/[[\]]/g, ' ').replace(/\s+/g, ' ').trim(); return line.length > max ? `${line.slice(0, max).trimEnd()}…` : line; };
const said = (label, value) => value && `${label}: ${value}.`;

function fieldsOf(l) {
  return (getCategory(l.category)?.fields ?? []).filter((f) => !f.isUnit && isAsked(f, l.attributes)).map((f) => {
    const value = l.attributes?.[f.key];
    if (value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length) || value === f.fallback) return '';
    const text = Array.isArray(value) ? value.join(', ') : f.type === 'date' ? formatDate(value) : `${value}${f.unit ? ` ${f.unit}` : ''}`;
    return said(f.label, clean(text, 100));
  });
}
const priceOf = (l) => (!getCategory(l.category)?.hasPrice ? '' : isFree(l) ? 'Cho miễn phí.' : l.price ? said(isWanted(l) ? 'Giá muốn trả' : getCategory(l.category).priceLabel ?? 'Giá', `${formatPrice(l.price)} ${l.currency}${unitOf(l) ? ` / ${unitOf(l)}` : ''}`) : 'Không ghi giá.');
/** Tin đăng → { title, note, text }. */
export const readListing = (l) => ({
  title: clean(l.title, 90), note: `tin đăng mục ${getCategory(l.category)?.nameVi ?? getCategory(l.category)?.name ?? ''}, đăng ${formatDate(l.publishedAt)}`,
  text: [(seekingLabel(l) || isWanted(l)) && 'Người đăng tin này ĐANG CẦN, không phải đang có.', priceOf(l), said('Khu vực', l.area ? areaName(l.area) : 'không ghi'), ...fieldsOf(l),
    l.store && `Của cửa hàng ${clean(l.store.name, 60)}${l.store.isVerified ? ', đã xác minh' : ''}.`, said('Người đăng viết', clean(l.description))].filter(Boolean).join(' '),
});
/** Nơi trên bản đồ → { title, note, text }. `more`: { hours, phone, about } ứng dụng biết thêm; `far`: chữ khoảng cách tới chỗ người ta nhắc tên (không bao giờ là vị trí của họ). */
export const readPlace = (p, { more = {}, far = '' } = {}) => ({
  title: clean(p.name, 90), note: 'nơi trên bản đồ của ứng dụng',
  text: [said('Loại', clean(p.type, 80)), said('Khu vực', p.area && areaName(p.area)), said('Địa chỉ', p.isHome ? 'làm tại nhà, chỉ ghi khu' : clean(p.address, 120)), said('Cách chỗ đang hỏi', far),
    said('Giờ mở cửa', clean(p.hours || more.hours, 120)), typeof p.isOpen === 'boolean' && (p.isOpen ? 'Theo giờ đã ghi thì lúc này đang mở.' : 'Theo giờ đã ghi thì lúc này đóng cửa.'),
    said('Giá', clean(p.price, 80)), said('Hôm nay chủ quán ghi', clean(p.today, 120)), said('Bảng giá', clean((p.prices ?? []).slice(0, 8).map((x) => `${x.n} ${x.p ?? ''}`.trim()).join('; '), 240)), said('Giới thiệu', clean(p.about || more.about))].filter(Boolean).join(' '),
});
const readPost = (p) => ({
  title: clean(p.content.split(/(?<=[.!?…])\s|\n/)[0], 80), note: `bài một người viết ở mục Cộng đồng, ${formatDate(p.createdAt)}, ý riêng của họ`,
  text: [clean(p.content, 320), p.commentCount ? `Có ${p.commentCount} bình luận.` : 'Chưa ai bình luận.', p.answer?.content && said('Một người trả lời', clean(p.answer.content, 160))].filter(Boolean).join(' '),
});
/** Bài Cộng đồng có nhắc tới các chữ này, chỉ bài công khai: [{ href, title, sub, read }]. Không bài nào có đủ chữ thì thử bớt chữ. */
export async function postItems(words) {
  const tries = [...new Set([words.slice(0, 5), words.slice(0, 2), words.slice(-2)].filter((w) => w.length).map((w) => w.join(' ')))];
  // Hỏi cùng lúc cả mấy cách, lấy cách đủ chữ nhất có bài: hỏi lần lượt thì chậm, AI không kịp đọc.
  const found = await Promise.all(tries.map((q) => listFeed({ tab: 'community', cat: 'none', q, pageSize: 12 }).then(({ items }) => items.filter((p) => p.type !== 'listing' && p.visibility === 'public' && p.status === 'published' && p.content?.trim()), () => [])));
  const open = found.find((list) => list.length);
  if (open) return open.map((p) => { const read = readPost(p); return { href: `#/bai/${p.id}`, title: read.title, sub: formatDate(p.createdAt), read }; });
  return [];
}
/** Máy chủ tìm không phân biệt dấu ("bão" ra cả "bảo hiểm"): chữ người hỏi gõ có dấu thì bài phải có đúng chữ đó. */
const mentions = (content, q) => { const body = content.toLowerCase().normalize('NFC'); return q.split(' ').every((w) => (fold(w) === w ? fold(body) : body).includes(w)); };
/** Bài Báo Mèo đang đăng có nhắc tới các chữ này: [{ href, title, sub, read }]. Không bài nào có đủ chữ thì thử bớt chữ. */
export async function pressItems(words) {
  const [{ readPress }, { PRESS_ID }] = await Promise.all([import('../core/bao-meo.js'), import('../core/config.js')]);
  const tries = [...new Set([words.slice(0, 5), words.slice(0, 2), words.slice(-2)].filter((w) => w.length).map((w) => w.join(' ')))];
  const found = await Promise.all(tries.map((q) => listFeed({ tab: 'community', cat: 'only', q, pageSize: 8 }).then(({ items }) => items.filter((p) => p.status === 'published' && p.content?.trim() && mentions(p.content, q)), () => [])));
  return (found.find((list) => list.length) ?? []).map((p) => {
    const news = p.isCat ? p : { ...p, ...readPress({ author_id: PRESS_ID, content: p.content, topic: p.topic }) };
    const title = clean(news.title || p.content.split(/(?<=[.!?…])\s|\n/)[0], 90);
    return { href: `#/bai/${p.id}`, title, sub: formatDate(p.createdAt), read: { title, note: `bài Báo Mèo do mèo phóng viên AI viết từ nguồn tin, đăng ${formatDate(p.createdAt)}`, text: clean(news.content ?? p.content, 420) } };
  });
}
/** Mục nào có nhiều chữ của câu hỏi hơn thì đứng trước; bằng nhau thì giữ thứ tự cũ. */
export function bestFirst(items, words) {
  const want = [...new Set(words.map(fold))];
  const fit = new Map(items.map((x) => { const text = ` ${fold(`${x.read.title} ${x.read.text}`).replace(/[^a-z0-9]+/g, ' ')} `; return [x, want.filter((w) => text.includes(` ${w} `)).length]; }));
  return [...items].sort((a, b) => fit.get(b) - fit.get(a));
}
