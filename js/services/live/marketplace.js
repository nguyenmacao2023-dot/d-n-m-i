// Tin đăng, cửa hàng, yêu thích và thông báo từ Supabase. Kiểu trả về giống demo/marketplace.js.
import { t } from '../../core/i18n.js';
import { CATEGORIES, FREE_CATEGORIES, getCategory, matchOptions, fits, picks, SEEKING } from '../../data/categories.js';
import { AREAS, CONFIG, areasNamed, hasFeature, hasShops, paysByMonth, dropPayMonth } from '../../core/config.js';
import { shopFields, SHOP_COLUMNS } from './shop-rows.js';
import { fold, wordsOf, macaoToday } from '../../core/format.js';
import { readPrice } from '../../core/amount.js';
import { marked } from '../ranking.js';
import { expandQueryTerms, synonymAreaFor, synonymCatsFor } from '../../data/tu-dong-nghia.js';
import { isOpen, cleanSchedule } from '../../core/hours.js';
import { tradeOf } from '../../data/trades.js';
import { pageNumber } from '../../core/router.js';
import { visit, keepRows } from '../../core/fresh.js';
import { closePush } from '../push.js';
import * as api from '../supabase.js';
import { getUser, requireUser, onSessionChange } from '../session.js';
import { isDay, validateListing, listingFields, validateStore, storeFields, cleanAttributes, cleanPlace, cleanSeller, cleanSource, assertValid } from '../rules.js';
import { plainRef } from '../links.js';
import { sweepVideos } from '../video.js';
import { listingPhoto, storeWithPhotos, dropFiles, toDrop, personPhoto } from './files.js';

const ALL = 500; // mức chặn cho các danh sách không phân trang
export const isId = (id) => /^[\da-f]{8}-([\da-f]{4}-){3}[\da-f]{12}$/i.test(id ?? '');

/* Những gì người đang đăng nhập đã lưu hoặc theo dõi, đọc một lần rồi giữ trong lúc mở trang. */
let mine = {};
onSessionChange(() => { mine = {}; });
/** @returns {Promise<Set<string>>} */
export function mySet(table, column, owner = 'user_id') {
  const me = getUser();
  if (!me) return Promise.resolve(new Set());
  const load = () => api.select(table, [[owner, `eq.${me.id}`], ['select', column], ['order', 'created_at.desc'], ['limit', 5000]]).then((rows) => new Set(rows.map((r) => r[column])));
  mine[table] ??= load().catch((error) => { delete mine[table]; throw error; });
  return mine[table];
}
/** Tim và "đang theo dõi" chỉ là dấu phụ trên trang công khai: máy chủ đang lỗi thì trang vẫn hiện, không đánh dấu. */
export const orNone = (set) => set.catch((error) => { if (error.status >= 500) return new Set(); throw error; });
/** Máy chủ vừa tự đổi các bảng này (chặn thì bỏ theo dõi): lần sau đọc lại. */
export const forgetMine = (...tables) => tables.forEach((name) => { delete mine[name]; });
/** Bật hoặc tắt một liên kết (thích, theo dõi). on để trống thì đảo trạng thái. */
/** Tài khoản chung đứng tên mọi tin, bài và bình luận ẩn danh. Người thật chỉ database biết. */
export const ANON = '00000000-0000-4000-8000-00000000a0a0';
/** Mã những thứ ẩn danh của chính mình. Không đọc được thì coi như không có: trang vẫn mở. */
export async function myAnon() {
  if (!getUser() || !hasFeature('anDanh')) return new Set();
  try { return new Set((await api.rpc('my_anon')).map((r) => r.id)); } catch (error) { console.warn(error); return new Set(); }
}
/** Lọc "của mình": cột chủ là mình, hoặc là thứ ẩn danh mình đã đăng. */
export const ownedBy = (column, id, anon) => `(${column}.eq.${id}${anon.size ? `,id.in.(${[...anon].join(',')})` : ''})`;
export async function toggleLink(table, column, id, on, owner = 'user_id') {
  const me = requireUser();
  const set = await mySet(table, column, owner);
  const next = on ?? !set.has(id);
  if (next === set.has(id)) return;
  if (next) await api.insert(table, { [owner]: me.id, [column]: id }, { ignoreDuplicates: true });
  else await api.remove(table, [[owner, `eq.${me.id}`], [column, `eq.${id}`]], column);
  // Sửa trên danh sách hiện tại, không phải bản đọc trước khi gửi: hai lần bấm sát nhau không được xóa kết quả của nhau.
  if (getUser()?.id === me.id && mine[table]) mine[table] = mine[table].then((now) => { const rest = [...now].filter((x) => x !== id); return new Set(next ? [id, ...rest] : rest); });
}

/* Chuyển dòng trong bảng thành dạng giao diện dùng */
const STORE = 'id,owner_id,name,store_type,description,logo_url,cover_url,area,address,latitude,longitude,opening_hours,is_verified,follower_count,phone,whatsapp,zalo_url,messenger_url,facebook_url,tiktok_url,website_url,is_hidden' + (hasShops ? `,${SHOP_COLUMNS}` : '');
const LISTING = `id,owner_id,store_id,category_id,title,description,price,currency,price_unit,area,is_available,is_featured,is_hidden,favorite_count,status,published_at,expires_at,created_at,category_data,`
  + `listing_images(storage_path,sort_order),owner:public_authors!listings_owner_profile_fkey(id,display_name,avatar_url,is_public),stores(${STORE}),post:posts(comment_count)`;
const kept = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));

function toStore(r, followed) {
  const openingHours = cleanSchedule(r.opening_hours);
  return { id: r.id, ownerId: r.owner_id, name: r.name, storeType: r.store_type ?? '', description: r.description ?? '', logo: r.logo_url && listingPhoto(r.logo_url), cover: r.cover_url && listingPhoto(r.cover_url), isHidden: r.is_hidden, area: r.area, address: r.address ?? '',
    latitude: r.latitude, longitude: r.longitude, hasMap: r.latitude !== null, openingHours, isOpen: hasShops && tradeOf(r.store_type) === 'rent' ? null : isOpen(openingHours), // nhà trọ không "đóng cửa"
    isVerified: r.is_verified, isFollowed: followed.has(r.id), followerCount: r.follower_count,
    contacts: kept({ phone: r.phone, whatsapp: r.whatsapp, zalo: r.zalo_url, messenger: r.messenger_url, facebook: r.facebook_url, tiktok: r.tiktok_url, website: r.website_url }), ...(hasShops && shopFields(r)) };
}
async function toListings(rows) {
  const [favorites, followed, anon] = await Promise.all([orNone(mySet('favorites', 'listing_id')), orNone(mySet('store_follows', 'store_id')), rows.some((r) => r.owner_id === ANON) ? orNone(myAnon()) : new Set()]);
  return rows.map((r) => {
    const store = r.stores ? toStore(r.stores, followed) : null;
    const isAnon = r.owner_id === ANON;
    // Tin ẩn danh của chính mình thì coi như của mình: sửa, xóa, gia hạn được.
    return { id: r.id, isAnon, ownerId: isAnon && anon.has(r.id) ? getUser().id : r.owner_id, storeId: r.store_id, category: r.category_id, title: r.title, description: r.description ?? '', price: r.price, currency: r.currency, priceUnit: r.price_unit ?? '',
      area: r.area ?? store?.area, available: r.is_available, featured: r.is_featured, isHidden: r.is_hidden, status: r.status, favoriteCount: r.favorite_count, isFavorited: favorites.has(r.id),
      publishedAt: r.published_at ?? r.created_at, expiresAt: r.expires_at, attributes: cleanAttributes(r.category_id, r.category_data), place: cleanPlace(r.category_data?.place), seller: cleanSeller(r.category_data?.seller), source: cleanSource(r.category_data?.source), images: r.listing_images.sort((a, b) => a.sort_order - b.sort_order).map((i) => listingPhoto(i.storage_path)),
      store, sellerName: isAnon ? t('anon.name') : (!store && r.category_data?.proxy && cleanSeller(r.category_data.seller)) || (store?.name ?? r.owner?.display_name ?? t('member')), proxyBy: !store && r.category_data?.proxy && cleanSeller(r.category_data.seller) ? r.owner?.display_name ?? t('member') : '', sellerIsPublic: !isAnon && !r.category_data?.proxy && Boolean(r.owner?.is_public), sellerAvatar: store || r.category_data?.proxy ? null : personPhoto(r.owner?.avatar_url), contacts: {}, commentCount: r.post?.comment_count ?? 0 };
  });
}

export async function listCategories() { return CATEGORIES.filter((c) => c.isActive); }
// Tìm kiếm cần danh sách cửa hàng ở mỗi lần gõ, nên giữ lại trong một lượt xem, tối đa một phút.
// Không giữ qua trang khác: cửa hàng mở, sửa hay bị ẩn ở máy khác thì ở đây không có tín hiệu nào báo.
let storeRows = null;
onSessionChange(() => { storeRows = null; }); // chủ và quản trị viên thấy cả cửa hàng đang ẩn
function loadStores(isFresh = false) {
  const old = storeRows?.until > Date.now() ? storeRows : null;
  if (!isFresh && old?.visit === visit()) return old.rows;
  const entry = { visit: visit(), until: Date.now() + 60000 };
  entry.rows = api.select('stores', [['select', STORE], ['order', 'follower_count.desc'], ['limit', ALL]]).catch((error) => {
    if (storeRows !== entry) throw error;
    storeRows = old;
    if (old?.until > Date.now()) return old.rows; // mất mạng: dùng tạm bản chưa quá một phút, lượt xem sau tải lại
    throw error;
  });
  storeRows = entry;
  return entry.rows;
}
/** Chỉ cần vài cửa hàng thì hỏi đúng chừng đó: cả danh sách nặng hơn trăm KB, và chỉ có 500 cửa hàng đầu. */
const someStores = (...params) => api.select('stores', [['select', STORE], ...params, ['order', 'follower_count.desc']]);
/** isFresh: hỏi lại máy chủ ngay, dùng khi một trang mở lâu cần biết cửa hàng nào vừa bị ẩn. limit: chỉ mấy cửa hàng nhiều người theo dõi nhất. ownerId: cửa hàng của một người. */
export async function listStores({ isFresh = false, limit = 0, ownerId = '', isBoosted = false } = {}) {
  if (ownerId && !isId(ownerId)) return [];
  const [rows, followed] = await Promise.all([ownerId ? someStores(['owner_id', `eq.${ownerId}`]) : isBoosted ? someStores(['boost_until', `gt.${new Date().toISOString()}`], ['is_hidden', 'eq.false'], ['limit', 30]) : limit ? someStores(['limit', limit]) : loadStores(isFresh), orNone(mySet('store_follows', 'store_id'))]);
  return rows.map((r) => toStore(r, followed));
}
export async function getStore(id) {
  if (!isId(id)) return null;
  const [rows, followed] = await Promise.all([api.select('stores', [['select', STORE], ['id', `eq.${id}`]]), orNone(mySet('store_follows', 'store_id'))]);
  return rows[0] ? toStore(rows[0], followed) : null;
}

/* Cửa hàng của mình */
export async function listMyStores() {
  const me = requireUser();
  const [rows, followed] = await Promise.all([api.select('stores', [['select', STORE], ['owner_id', `eq.${me.id}`], ['order', 'created_at']]), mySet('store_follows', 'store_id')]);
  return rows.map((r) => toStore(r, followed));
}
const storePaths = async (id) => { const [r] = await api.select('stores', [['select', 'logo_url,cover_url'], ['id', `eq.${id}`]]); return [r?.logo_url, r?.cover_url].filter(Boolean); };
const galleryPaths = async (id) => (hasShops ? (await api.select('stores', [['select', 'gallery'], ['id', `eq.${id}`]]))[0]?.gallery ?? [] : []);
/** input.draftId: mã do form giữ, để gửi lại sau khi mất mạng không tạo hai cửa hàng. */
export async function saveStore(input, id = null) {
  requireUser();
  assertValid(validateStore(input));
  const { contacts: c, ...f } = storeFields(input);
  const target = id ?? input.draftId ?? crypto.randomUUID();
  const before = id ? await storePaths(id) : [];
  const images = [input.logo, input.cover].filter(Boolean);
  await storeWithPhotos('listing-images', images, async (paths) => {
    const pathOf = (src) => (src ? paths[images.indexOf(src)] : null);
    await api.rpc('save_store', { p_id: target, p_data: { ...(hasShops && { area_only: f.areaOnly }), name: f.name, store_type: f.storeType, description: f.description, area: f.area, address: f.address, latitude: f.latitude, longitude: f.longitude, opening_hours: f.openingHours ?? {},
      logo_url: pathOf(input.logo), cover_url: pathOf(input.cover), phone: c.phone, whatsapp: c.whatsapp, zalo_url: c.zalo, messenger_url: c.messenger, facebook_url: c.facebook, tiktok_url: c.tiktok, website_url: c.website } });
    await dropFiles('listing-images', before.filter((p) => !paths.includes(p)));
  });
  storeRows = null;
  return target;
}
/** Tin của cửa hàng không bị xóa: database chuyển chúng về tên cá nhân. */
export async function deleteStore(id) {
  requireUser();
  const paths = [...await storePaths(id), ...await galleryPaths(id)];
  if (!await api.remove('stores', [['id', `eq.${id}`]])) throw new Error(t('error.ownStoreOnly'));
  storeRows = null;
  await dropFiles('listing-images', paths);
}

const SORT = { gia_tang: 'price_group.asc,price.asc,published_at.desc,id', gia_giam: 'price_group.asc,price.desc,published_at.desc,id', yeu_thich: 'favorite_count.desc,published_at.desc,id' };
// Việc làm khi database đã có cột pay_month (paysByMonth): xếp theo lương quy về một tháng. Trong một loại tiền, tin không ghi lương vẫn nằm cuối nhờ price_group.
const MONTH_SORT = { gia_tang: 'price_group.asc,pay_month.asc,published_at.desc,id', gia_giam: 'price_group.asc,pay_month.desc,published_at.desc,id' };
const inList = (values) => `in.(${values.join(',')})`;

/** Khớp sát hơn lên trước: gõ có dấu thì chữ đúng dấu trước ("bún" trước "bùn"), rồi khớp trọn từ ("phở" trước "phòng"), rồi phần còn lại.
    Hỏi từng nhóm vì PostgREST không xếp theo độ khớp được; các nhóm không trùng nhau nên tổng số và thứ tự khi tải thêm vẫn như một lượt.
    column: cột giữ nguyên dấu, phải là cột không bao giờ trống. */
export async function selectWholeFirst(table, params, words, order, limit, { q = '', column = 'title' } = {}) {
  const ask = (more, n) => api.selectCounted(table, [...params, ...more, ['order', order], ['limit', n]]);
  if (!words.length) return ask([], limit);
  const marks = marked(q);
  const tiers = [...(marks.length ? [marks.map((w) => [column, 'ilike', `*${w}*`])] : []), words.map((w) => ['search_text', 'match', `\\m${w}\\M`])];
  const not = (tier) => ['not.and', `(${tier.map(([name, op, value]) => `${name}.${op}.${JSON.stringify(value)}`).join(',')})`];
  const out = { rows: [], total: 0 };
  for (let i = 0; i <= tiers.length; i += 1) {
    const { rows, total } = await ask([...(tiers[i] ?? []).map(([name, op, value]) => [name, `${op}.${value}`]), ...tiers.slice(0, i).map(not)], Math.max(limit - out.rows.length, 1)); // đủ chỗ rồi vẫn hỏi, để biết tổng số
    out.rows.push(...rows);
    out.total += total;
  }
  return { rows: out.rows.slice(0, limit), total: out.total };
}

/** Tham số và kết quả như bản xem thử; việc lọc và sắp xếp do database làm. */
export async function searchListings(o = {}) {
  const params = [['select', LISTING], ['status', 'eq.published'], ['is_hidden', 'eq.false']]; // eq chứ không phải is: chỉ mục của database chỉ dùng được với eq
  const add = (key, value) => params.push([key, value]);
  if (o.category) add('category_id', `eq.${o.category}`);
  if (o.storeId) add('store_id', `eq.${o.storeId}`);
  if (o.ownerId) { add('owner_id', `eq.${o.ownerId}`); add('store_id', 'is.null'); }
  if (o.excludeId) add('id', `neq.${o.excludeId}`);
  if (o.since) add('published_at', `gt.${o.since}`);
  if (o.area) add('area', `eq.${o.area}`);
  if (o.featured) add('is_featured', 'is.true');
  // Danh mục không có khái niệm còn/hết (tin tức, rao vặt) thì không tính là "còn hàng".
  if (o.available) { add('is_available', 'is.true'); add('or', `(category_data->>deadline.is.null,category_data->>deadline.gte.${macaoToday()})`); add('category_id', inList(CATEGORIES.filter((c) => c.availability).map((c) => c.slug))); }
  const min = readPrice(o.min).value;
  const max = readPrice(o.max).value;
  // Lọc giá chỉ so sánh trong cùng một loại tiền, không tự quy đổi.
  if (min !== null || max !== null) add('currency', `eq.${o.currency || 'MOP'}`);
  // Việc làm: chưa chọn "Lương tính theo" thì khoảng lương so với lương quy về một tháng; chọn rồi thì mọi tin cùng đơn vị, so thẳng số người đăng ghi.
  const byMonth = paysByMonth(o.category);
  const priced = byMonth && !o.attributes?.payPer ? 'pay_month' : 'price';
  if (min !== null) add(priced, `gte.${min}`);
  if (max !== null) add(priced, `lte.${max}`);
  if (o.free) { add('category_id', inList(FREE_CATEGORIES)); add('or', '(price.eq.0,and(price.is.null,category_data->>adType.eq."Cho tặng"))'); }
  if (o.can) add('or', `(${SEEKING.map(([key, values]) => `category_data->>${key}.${inList(values.map((v) => JSON.stringify(v)))}`).join(',')})`);
  for (const f of getCategory(o.category)?.fields ?? []) {
    const value = o.attributes?.[f.key];
    if (!value) continue;
    const column = `category_data->>${f.key}`;
    if (f.type === 'date') { if (isDay(value)) add(column, `lte.${value}`); } // vào ở được từ ngày đó trở về trước
    else if (f.type === 'checks') add(`category_data->${f.key}`, `cs.${JSON.stringify(picks(value))}`);
    else if (f.fallback === value) add('or', `(${column}.is.null,${column}.eq.${JSON.stringify(value)})`);
    else { const values = fits(f, value); add(column, values.length > 1 ? inList(values.map((v) => JSON.stringify(v))) : `eq.${value}`); }
  }
  const words = wordsOf(o.q);
  if (o.q?.trim() && !words.length) return { items: [], total: 0, hasMore: false };
  const stores = o.open || o.map || words.length ? await listStores() : [];
  if (o.open || o.map) add('store_id', inList(stores.filter((s) => (!o.open || s.isOpen) && (!o.map || s.hasMap)).map((s) => s.id)));
  for (const w of words) {
    const categories = [...new Set([...CATEGORIES.filter((c) => fold(`${c.name} ${c.nameVi}`).includes(w)).map((c) => c.slug), ...synonymCatsFor(w)])];
    const sellers = stores.filter((s) => fold(s.name).includes(w)).map((s) => s.id);
    const areas = [...new Set([...areasNamed(w), ...synonymAreaFor(w)])];
    const syns = expandQueryTerms(w, { max: 4 }).filter((s) => s !== w && /^[\p{L}\p{N}]+$/u.test(s));
    const options = matchOptions(w, words).map(([key, values]) => `,category_data->>${key}.${inList(values.map((v) => JSON.stringify(v)))}`).join('');
    add('or', `(search_text.ilike.*${w}*${syns.map((s) => `,search_text.ilike.*${s}*`).join('')}${categories.length ? `,category_id.${inList(categories)}` : ''}${sellers.length ? `,store_id.${inList(sellers)}` : ''}${options}${areas.length ? `,area.${inList(areas)}` : ''})`);
  }
  const end = Math.min(pageNumber(o.page) * (o.pageSize ?? CONFIG.pageSize), ALL);
  const { rows, total } = await selectWholeFirst('listings', params, SORT[o.sort] ? [] : words, (byMonth && MONTH_SORT[o.sort]) || SORT[o.sort] || 'published_at.desc,id', end, { q: o.q }).catch((error) => {
    if (!byMonth || error.code !== '42703') throw error; // 42703: database chưa có cột pay_month
    dropPayMonth();
    return { again: true };
  });
  if (!rows) return searchListings(o);
  const items = await toListings(rows);
  keepRows(items, getUser()?.id ?? ''); // bấm vào một tin trong danh sách thì có ngay để vẽ
  return { items, total, hasMore: total > rows.length && end < ALL };
}

/** Phòng trọ đang đăng cho Bản đồ người Việt. Chỉ dùng chỗ mà chính tin đó đã công khai, và chỉ để biết phòng thuộc khu nào. */
export async function listRooms() {
  // hasShops: thêm chủ trọ của phòng, và phòng đã gạt "đã thuê" thì không còn trên bản đồ.
  const rows = await api.select('listings', [['select', `id,title,price,area,place:category_data->place,kind:category_data->>roomKind,per:category_data->>payPer${hasShops ? ',store_id' : ''}`], ['status', 'eq.published'], ['is_hidden', 'eq.false'], ...(hasShops ? [['is_available', 'eq.true']] : []), ['category_id', 'eq.tim-tro'], ['order', 'created_at.desc'], ['limit', 500]]);
  return rows.filter((r) => r.kind !== 'Cần thuê').map((r) => ({ id: r.id, storeId: r.store_id ?? null, title: r.title, price: !r.per || r.per === 'tháng' ? Number(r.price) || 0 : 0, area: r.area, at: typeof r.place?.lat === 'number' && typeof r.place.lng === 'number' ? { lat: r.place.lat, lng: r.place.lng } : null }));
}

/** Số tin đang đăng theo khu vực, cho bản đồ. Chỉ hỏi danh mục và khu vực: không đọc tên tin, địa điểm hay tọa độ. @returns {{[slug]: {[area]: number}}} '' là tin chưa ghi khu vực. */
export async function countAdsByArea(slugs) {
  const out = Object.fromEntries(slugs.map((slug) => [slug, {}]));
  const { rows, total } = await api.selectCounted('listings', [['select', 'category_id,area'], ['status', 'eq.published'], ['is_hidden', 'eq.false'], ['category_id', inList(slugs)], ['limit', 1000]]);
  if (total <= rows.length) { rows.forEach((r) => { const at = out[r.category_id]; at[r.area ?? ''] = (at[r.area ?? ''] ?? 0) + 1; }); return out; }
  const keys = slugs.flatMap((slug) => [...AREAS.map((a) => a.id), ''].map((area) => [slug, area])); // quá 1000 tin: để database đếm từng khu vực
  const found = await Promise.all(keys.map(([slug, area]) => api.count('listings', [['select', 'id'], ['status', 'eq.published'], ['is_hidden', 'eq.false'], ['category_id', `eq.${slug}`], ['area', area ? `eq.${area}` : 'is.null']])));
  keys.forEach(([slug, area], i) => { out[slug][area] = found[i]; });
  return out;
}

/** Các tin theo mã, đúng thứ tự đã cho. Tin đã ẩn, đã bán hoặc đã xóa thì bỏ qua. */
export const listListings = (ids) => listingsById(ids.filter(isId).slice(0, 90));
async function listingsById(ids) {
  if (!ids.length) return [];
  const items = await toListings(await api.select('listings', [['select', LISTING], ['id', inList(ids)], ['status', 'eq.published'], ['is_hidden', 'eq.false']]));
  return ids.map((id) => items.find((l) => l.id === id)).filter(Boolean);
}
// Chủ tin vẫn mở được tin đã ẩn hoặc đã bán của mình; người khác thì RLS không trả về.
export async function getListing(id) {
  return isId(id) ? (await toListings(await api.select('listings', [['select', LISTING], ['id', `eq.${id}`]])))[0] ?? null : null;
}
export async function getListingContacts(id) {
  requireUser();
  const [row] = await api.rpc('listing_contact', { p_listing: id }); // từng tin một và có giới hạn mỗi giờ, để không ai gom được số của mọi người
  return kept(row ?? {});
}

export async function toggleFavorite(id, on) { await toggleLink('favorites', 'listing_id', id, on); return getListing(id); }
export async function toggleFollow(id, on) { await toggleLink('store_follows', 'store_id', id, on); storeRows = null; return getStore(id); }
/** gone: tin đã lưu nhưng hiện không ai xem được (đã bán, hết hạn hoặc bị ẩn). Tin bị xóa hẳn thì database tự bỏ khỏi danh sách. */
export async function listFavorites(page = 1) {
  const me = requireUser();
  // Một lượt hỏi biết ngay tin nào còn xem được trong toàn bộ danh sách, không chỉ trong phần đã tải.
  const rows = await api.select('favorites', [['select', 'listing_id,listing:listings(id)'], ['user_id', `eq.${me.id}`], ['listing.status', 'eq.published'], ['listing.is_hidden', 'eq.false'], ['order', 'created_at.desc'], ['limit', 5000]]);
  const all = rows.filter((r) => r.listing).map((r) => r.listing_id);
  const ids = all.slice(0, pageNumber(page) * 30);
  const parts = await Promise.all(Array.from({ length: Math.ceil(ids.length / 90) }, (_, i) => listingsById(ids.slice(i * 90, i * 90 + 90)))); // địa chỉ quá dài thì máy chủ từ chối
  return { items: parts.flat(), gone: rows.filter((r) => !r.listing).map((r) => r.listing_id), hasMore: all.length > ids.length };
}
export async function dropFavorites(ids) {
  const me = requireUser();
  for (let i = 0; i < ids.length; i += 90) await api.remove('favorites', [['user_id', `eq.${me.id}`], ['listing_id', inList(ids.slice(i, i + 90))]], 'listing_id');
  if (getUser()?.id === me.id) mine.favorites &&= mine.favorites.then((now) => new Set([...now].filter((id) => !ids.includes(id))));
}
export async function listFollowedStores() {
  requireUser();
  const followed = await mySet('store_follows', 'store_id');
  const ids = [...followed];
  const parts = await Promise.all(Array.from({ length: Math.ceil(ids.length / 90) }, (_, i) => someStores(['id', inList(ids.slice(i * 90, i * 90 + 90))])));
  return parts.flat().map((r) => toStore(r, followed));
}
export async function listMyListings() {
  const me = requireUser();
  return toListings(await api.select('listings', [['select', LISTING], ['or', ownedBy('owner_id', me.id, await myAnon())], ['order', 'created_at.desc'], ['limit', ALL]]));
}
export async function getProfileStats() {
  const me = requireUser();
  const [rows, stores, [profile]] = await Promise.all([
    api.select('listings', [['select', 'favorite_count'], ['owner_id', `eq.${me.id}`], ['limit', ALL]]), mySet('store_follows', 'store_id'), api.select('profiles', [['select', 'follower_count'], ['id', `eq.${me.id}`]])]);
  return { listings: rows.length, likes: rows.reduce((n, r) => n + r.favorite_count, 0), following: stores.size, followers: profile?.follower_count ?? 0 };
}

/* Quản lý tin của mình */
const pathsOf = async (id) => (await api.select('listing_images', [['select', 'storage_path'], ['listing_id', `eq.${id}`]])).map((r) => r.storage_path);
/** input.draftId: mã do form giữ, để gửi lại sau khi mất mạng không tạo tin trùng. */
export async function saveListing(input, id = null) {
  const me = requireUser();
  // Sửa tin đã xóa ở máy khác: hàm của database sẽ tạo lại tin, nên phải hỏi trước.
  const [old] = id ? await api.select('listings', [['select', 'owner_id,category_data,listing_images(storage_path)'], ['id', `eq.${id}`], ['or', ownedBy('owner_id', me.id, await myAnon())]]) : [];
  requireUser(); // phiên hết hạn giữa lúc đọc thì tin tạm ẩn hay đã bán không còn thấy được: mời đăng nhập lại, đừng báo đã xóa
  if (id && !old) throw new Error(t('error.listingGone'));
  assertValid(validateListing(input, { isNew: !id, old: old?.category_data }));
  const { category, attributes, place, seller, proxy, source, ...fields } = listingFields(input);
  const target = id ?? input.draftId ?? crypto.randomUUID();
  const before = old?.listing_images.map((r) => r.storage_path) ?? [];
  // Tin ẩn danh: ảnh nằm ở thư mục chung, không mang tên người bán, liên kết hay cửa hàng.
  const anon = id ? old.owner_id === ANON : Boolean(input.anonymous);
  const data = { ...attributes, ...(place && { place }), ...(!anon && seller && { seller }), ...(!anon && proxy && { proxy }), ...(!anon && source && { source }) };
  await storeWithPhotos('listing-images', input.images ?? [], async (paths) => {
    await api.rpc(anon ? 'save_anon_listing' : 'save_listing', { p_id: target, p_data: { ...fields, store_id: anon ? null : input.storeId || null, category_id: category, category_data: data }, p_images: paths });
    await dropFiles('listing-images', before.filter((p) => !paths.includes(p)));
  }, anon ? ANON : null);
  return target;
}
async function change(id, values) { requireUser(); if (!await api.update('listings', [['id', `eq.${id}`]], values)) throw new Error(t('error.ownListingOnly')); }
export const setListingStatus = (id, status) => change(id, { status });
/** Hiện thêm 60 ngày kể từ hôm nay. Tin đã hết hạn thì hiện trở lại. */
export async function renewListing(id) { requireUser(); await api.rpc('renew_listing', { p_id: id }); }
export const setListingAvailable = (id, available) => change(id, { is_available: available });
export async function deleteListing(id) {
  requireUser();
  const drop = toDrop(id, await pathsOf(id));
  requireUser(); // phiên hết hạn giữa lúc đọc thì mời đăng nhập lại
  // Không xóa được dòng nào mà tin cũng không còn: lần trước đã xóa xong, chỉ mất câu trả lời.
  if (!await api.remove('listings', [['id', `eq.${id}`]]) && await getListing(id)) throw new Error(t('error.ownListingOnly'));
  await drop('listing-images');
  if (hasFeature('video')) sweepVideos(); // video của tin vừa mất theo: dọn luôn, không đợi người khác tải lên
}

/* Thông báo do database tạo khi có người thích, bình luận, trả lời, theo dõi, hoặc khi có đơn xin làm thương gia. */
const LISTING_NOTICES = ['listing_expiring', 'listing_expired', 'listing_new', 'listing_match', 'listing_offer']; // mở thẳng tin
const FIXED_LINKS = { store_verified: '#/tai-khoan/cua-hang', merchant_request: '#/quan-tri?tab=don-xin', merchant_approved: '#/tai-khoan/cua-hang', merchant_rejected: '#/xin-lam-thuong-gia', friend_request: '#/ban-be?muc=loi-moi' };
const shorten = (text) => (text.length > 80 ? `${text.slice(0, 80)}…` : text);
export async function listNotifications() {
  requireUser();
  const rows = await api.select('notifications', [['order', 'created_at.desc'], ['limit', 50],
    ['select', 'id,type,read_at,created_at,actor_id,actor:public_authors!notifications_actor_id_fkey(display_name),post:posts(id,content,listing_id,listings(title,stores(name))),comment:post_comments(content)']]);
  return rows.map((r) => ({ id: r.id, type: r.type === 'reply' ? 'comment' : r.type, title: t(`notif.${r.type}`, { name: (r.type === 'listing_new' && r.post?.listings?.stores?.name) || (r.actor?.display_name ?? t('member')) }), createdAt: r.created_at, isRead: Boolean(r.read_at),
    body: FIXED_LINKS[r.type] ? t(`notif.${r.type}Body`) : r.type === 'friend_accepted' ? t('notif.friend_acceptedBody') : r.type === 'follow' ? t('notif.followPerson') : r.comment?.content ? `“${shorten(plainRef(r.comment.content, '📎'))}”` : shorten(r.post?.listings?.title ?? r.post?.content ?? ''),
    link: FIXED_LINKS[r.type] ?? (LISTING_NOTICES.includes(r.type) && r.post?.listing_id ? `#/tin/${r.post.listing_id}` : ['follow', 'friend_accepted'].includes(r.type) ? `#/nguoi-dung/${r.actor_id}` : r.post ? `#/bai/${r.post.listing_id ? `tin-${r.post.listing_id}` : r.post.id}` : '#/thong-bao') }));
}
let unread = null; // đếm lại tối đa mỗi nửa phút, vì thanh điều hướng vẽ lại ở mọi trang
let turn = 0; // số đếm bắt đầu trước lúc đánh dấu đã đọc thì đã cũ
const forget = () => { unread = null; turn += 1; };
onSessionChange(forget);
/** Bỏ trống ids: đánh dấu tất cả, kể cả thông báo cũ không còn nằm trong danh sách đang hiện. */
export async function markNotificationsRead(ids = null) {
  closePush(ids?.length === 1 ? `notif-${ids[0]}` : 'notif-');
  await api.update('notifications', [['id', ids && inList(ids)], ['recipient_id', `eq.${requireUser().id}`], ['read_at', 'is.null']], { read_at: new Date().toISOString() });
  forget();
}
export async function countUnread() {
  if (!getUser()) return 0;
  if (unread?.at > Date.now() - 30000) return unread.n;
  const mineTurn = turn;
  const n = await api.count('notifications', [['select', 'id'], ['read_at', 'is.null']]).catch(() => unread?.n ?? 0);
  if (mineTurn !== turn) return countUnread(); // vừa đánh dấu đã đọc hoặc đổi người: số vừa nhận đã cũ
  unread = { at: Date.now(), n };
  return n;
}
