// Từ tin đăng nhanh và bản bot viết thành tin đăng: dùng chung cho form duyệt và nút "Đăng luôn" ở danh sách chờ.
import { t } from '../core/i18n.js';
import { hasFeature } from '../core/config.js';
import { getCategory } from '../data/categories.js';
import { LIMITS, nearby, cleanPlace, areaAt } from './rules.js';
import { approvedText } from './quick-rules.js';
import * as api from './supabase.js';
import { cropShots, dropTwins, findCrops, snapCrops, labelPhotos, polishPhotos, findPlace, illustration, handOver, deleteQuick } from './quick.js';

/** Điền sẵn chữ, vị trí và ảnh cho một tin chờ. */
export async function prepareQuick(quick, ai) {
  // Chưa có AI thì tự dò ảnh trong ảnh màn hình; người gửi đã chọn ảnh riêng thì không thêm, tránh trùng.
  // AI quên chỉ ảnh mà cả lần gửi chỉ có một bài (alone) thì cũng tự dò.
  // Bài không phải tin rao (câu hỏi, hỏi mua) thì không tự cắt: dễ cắt nhầm mặt người, ảnh đại diện.
  const rejected = ai.verdict === 'reject' || ai.risk?.level === 'high';
  const own = !ai.crops.length && (ai.basic || ai.alone || (quick.draft && !Array.isArray(quick.draft.crops))) && !quick.images.length && !['not_listing', ...(ai.alone || ai.risk?.level === 'high' ? ['reject'] : [])].includes(ai.verdict) && !rejected;
  // Người gửi đã xem và chỉnh bản đăng (cả ảnh Sen cắt sẵn) thì giữ đúng ảnh của họ, không cắt thêm.
  const seen = Boolean(approvedText(quick.body));
  const crops = seen ? [] : own ? await findCrops(quick.shots ?? []).catch((error) => { console.warn(error); return []; }) : await snapCrops(quick.shots ?? [], ai.crops, ai.alone).catch(() => ai.crops);
  const pieces = await cropShots(quick.shots ?? [], crops).catch((error) => { console.warn(error); return []; });
  const listed = (ai.items ?? []).map((i) => (crops.some((c) => c.grid) ? { ...i, photo: 0 } : i));
  const once = await dropTwins(pieces, listed).catch(() => ({ images: pieces, items: listed }));
  // Ảnh máy cắt thì nhờ AI nhìn lại một lượt; ảnh người gửi tự chọn thì giữ nguyên.
  const { images: cut, items } = ai.basic ? once : await polishPhotos(quick.id, once.images, once.items, ai.values.title).catch(() => once);
  const chosen = quick.images.length ? quick.images : cut;
  const images = [...await labelPhotos(chosen, quick.images.length ? ai.items ?? [] : items, ai.values.currency).catch(() => chosen), ...(quick.images.length ? cut : [])].slice(0, LIMITS.listingImages);
  const values = { ...ai.values, draftId: quick.id, phone: quick.phone || (ai.phone ?? ''), seller: quick.seller || ai.seller || t('quick.guestSeller'), proxy: true, source: quick.source ?? '' };
  // Bài nhắc mốc quen (Chợ Đỏ, Ba Đèn, tên khu) thì ghim sẵn ở mức gần đúng; người duyệt đổi hoặc bỏ được.
  // Người gửi tự gắn vị trí thì theo họ, không đoán từ chữ.
  const pinned = cleanPlace(quick.place);
  const place = pinned ?? findPlace(`${values.title}\n${values.description}\n${quick.body ?? ''}`);
  if (pinned) Object.assign(values, { area: areaAt(pinned), place: pinned });
  else if (place) Object.assign(values, { area: values.area || place.area, place: { name: place.name, ...nearby(place) } });
  // Không có ảnh thì vẽ ảnh tượng trưng theo loại tin.
  const category = getCategory(values.category);
  if (!images.length && category && ['ready', 'ask'].includes(ai.verdict) && !rejected) {
    const wanted = category.variant && values.attributes?.[category.variant.key] === category.variant.value;
    images.push(illustration({ symbol: category.icon, heading: wanted && category.slug === 'tim-tro' ? 'Cần tìm phòng' : category.name,
      lines: [values.price && `${Number(values.price).toLocaleString('vi-VN')} ${values.currency}`, place?.name] }));
  }
  return { values, images };
}

/** Đúng hình dạng form gửi đi, cho nút "Đăng luôn". Ô bot không điền thì lấy giá trị mặc định của form. */
export function publishInput({ values, images }) {
  const attributes = Object.fromEntries((getCategory(values.category)?.fields ?? []).map((f) => [f.key, values.attributes?.[f.key] ?? (f.type === 'checks' ? [] : f.preset ?? '')]));
  return { ...values, anonymous: false, storeId: '', linkName: '', area: values.area ?? '', place: cleanPlace(values.place) ?? { name: '' }, price: values.price ?? '', attributes, images };
}

const LEARNT = ['category', 'title', 'description', 'price', 'area'];
// Bài học chỉ giữ chữ của tin, không giữ số điện thoại.
const lesson = (v) => Object.fromEntries(LEARNT.map((key) => [key, String(v?.[key] ?? '').replace(/\r/g, '').replace(/\+?\d(?:[ .-]?\d){7,}/g, '').trim().slice(0, 1500)]));

/** Chữ của các tin mới đăng, để so trùng. Lỗi thì coi như không có, trang duyệt vẫn mở. */
export const recentListings = () => api.select('listings', [['select', 'id,title,description'], ['status', 'eq.published'], ['is_hidden', 'eq.false'], ['order', 'published_at.desc'], ['limit', '200']]).catch(() => []);

/** Ghi lại bot viết gì và đã đăng gì, để lần sau bot viết theo. Chưa cài bảng này thì thôi, không chặn việc đăng. */
export const learn = (bot, final) => (hasFeature('vietTin') ? api.rpc('add_quick_lesson', { p_bot: lesson(bot), p_final: lesson(final) }).catch((error) => console.warn(error)) : Promise.resolve());
export const lessonStats = () => (hasFeature('vietTin') ? api.rpc('quick_lesson_stats', {}).catch(() => null) : Promise.resolve(null));

/** Việc phải làm sau khi tin đã đăng: trả tin cho người gửi, xóa tin chờ. Trả về danh sách lỗi (tin vẫn đã đăng). */
export async function afterPublish(id, quick, handover) {
  const errors = [];
  if (handover) await handOver(id, quick.id).then((done) => { if (!done) throw new Error(t('quick.handoverFailed')); }).catch((error) => errors.push(error.message));
  await deleteQuick(quick.id).catch((error) => errors.push(error.message));
  return errors;
}
