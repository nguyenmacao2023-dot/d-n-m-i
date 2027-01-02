// Hằng số và phép kiểm tra dùng chung cho dữ liệu thật và chế độ xem thử. Database kiểm tra lại các quy tắc này.
import { t, lang } from '../core/i18n.js';
import { CURRENCIES, AREAS, hasFeature } from '../core/config.js';
import { readAmount, readPrice, amountError } from '../core/amount.js';
import { DAY_NAMES } from '../core/hours.js';
import { fold, macaoToday } from '../core/format.js';
import { getCategory, isAsked, isWanted } from '../data/categories.js';

export const TOPICS = { share: t('topic.share'), question: t('topic.question'), experience: t('topic.experience') };
export const VISIBILITY = { public: t('visibility.public'), followers: t('visibility.followers'), ...(hasFeature('banBe') && { friends: t('visibility.friends') }), private: t('visibility.private') };
export const REPORT_REASONS = { spam: t('reason.spam'), abuse: t('reason.abuse'), illegal: t('reason.illegal'), false_info: t('reason.false_info'), privacy: t('reason.privacy'), other: t('reason.other') };
export const LIMITS = { post: 2000, comment: 1000, report: 500, images: 4, listingImages: 6, name: 60, bio: 300, hometown: 40, jobField: 40, friendNote: 120, stores: 3, storeName: 80, storeAbout: 1000, merchantAbout: 500, reply: 300 };

/** Ngày dạng 2027-01-15 và có thật. */
export const isDay = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && new Date(`${v}T00:00:00Z`).getTime() > 0 && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v); // 2027-02-30 bị đổi thành 02/03 nên không khớp

/** Số điện thoại: có thể bắt đầu bằng +, có khoảng trắng hoặc gạch nối, và đủ 8–15 chữ số. */
export function isPhone(input) {
  const text = String(input ?? '').trim();
  const digits = text.replace(/\D/g, '').length;
  return /^\+?\d[\d -]*$/.test(text) && digits >= 8 && digits <= 15;
}

/** Trả về {trường: thông báo lỗi}; rỗng nghĩa là hợp lệ. isNew: tin đăng mới, phải đủ cả các trường thêm về sau. old: các trường riêng đang lưu, để sửa giá của tin đã quá hạn nộp vẫn được. */
export function validateListing(input, { isNew = false, old = {} } = {}) {
  const errors = {};
  const category = getCategory(input.category);
  if (!category) return { category: t('error.chooseCategory') };
  const title = input.title?.trim() ?? '';
  if ([...title].length < 5) errors.title = t('error.titleShort');
  if (title.length > 120) errors.title = t('error.titleLong');
  if ((input.description?.trim().length ?? 0) < 10) errors.description = t('error.descriptionShort');
  if (input.area && !AREAS.some((a) => a.id === input.area)) errors.area = t('error.chooseArea');
  const { error: placeError } = splitPlace(input.place?.name);
  if (placeError) errors.place = placeError;
  else if ((input.place?.name?.trim().length ?? 0) > PLACE_NAME) errors.place = t('form.placeLong', { n: PLACE_NAME });
  const { value: price, error: priceError } = readPrice(input.price);
  if (category.hasPrice && priceError) errors.price = amountError(priceError);
  if (category.hasPrice && !CURRENCIES.includes(input.currency)) errors.currency = t('error.currency');
  if (!isPhone(input.phone)) errors.phone = t('error.phone');
  if (input.source?.trim() && !cleanSource(input.source)) errors.source = t('source.bad');
  if ((input.images?.length ?? 0) > LIMITS.listingImages) errors.images = t('error.maxPhotos', { n: LIMITS.listingImages });
  for (const f of category.fields) {
    if (!isAsked(f, input.attributes) || (f.isUnit && !(price > 0))) continue;
    if (f.type === 'checks') { if ([].concat(input.attributes?.[f.key] ?? []).some((v) => !f.options.includes(v))) errors[f.key] = t('error.value'); continue; }
    const value = String(input.attributes?.[f.key] ?? '').trim();
    if ((f.required || (isNew && f.isNewOnly)) && !value) errors[f.key] = f.isUnit ? t('error.payPer') : t(f.type === 'select' ? 'error.choose' : 'error.enter', { field: lang === 'zh-CN' ? f.label : f.label.toLowerCase() });
    else if (value && f.type === 'select' && !f.options.includes(value)) errors[f.key] = t('error.value');
    else if (value && f.type === 'number' && !(readAmount(value).value > 0)) errors[f.key] = amountError(readAmount(value).error) || t('error.positive');
    else if (value && f.type === 'date' && !isDay(value)) errors[f.key] = t('error.value');
    else if (value && f.isDeadline && value < macaoToday() && value !== old?.[f.key]) errors[f.key] = t('error.pastDay');
  }
  return errors;
}

/** Bỏ tên nơi do liên kết điền (thường là số nhà), giữ phần người đăng tự gõ thêm. Tên đó đã bị sửa dở, tức còn chữ chung, thì bỏ hết: thà gõ lại còn hơn lộ địa chỉ. */
export function withoutLinkName(text, linkName) {
  if (!linkName) return text;
  if (text.includes(linkName)) return text.replaceAll(linkName, ' ').replace(/\s+/g, ' ').replace(/^[\s,.;–-]+|[\s,.;–-]+$/g, '');
  // Chữ Latinh so theo từ, số so cả số, chữ Hán so từng cặp chữ liền nhau.
  const parts = (s) => [...fold(s).matchAll(/(?=(\p{Script=Han}{2}))|(?<![\p{L}\d])([\p{Script=Latin}]{3,}|\d+)/gu)].map((m) => m[1] ?? m[2]).filter((w) => !/^(macau|macao|rua|avenida)$/.test(w));
  const link = new Set(parts(linkName));
  return parts(text).some((w) => link.has(w)) ? '' : text;
}

/** Chuyển nội dung form thành dữ liệu để lưu. Chỉ gọi sau khi validateListing không còn lỗi. */
/** Liên kết bài gốc: chỉ nhận trang Facebook, để tin không dẫn người xem sang trang lạ. Sai thì trả về chuỗi rỗng. */
export function cleanSource(text) {
  try {
    const u = new URL(String(text ?? '').trim());
    return u.protocol === 'https:' && !u.username && /^((www|m|web)\.)?(facebook\.com|fb\.com|fb\.watch|fb\.me)$/.test(u.hostname) && u.href.length <= 500 ? u.href : '';
  } catch { return ''; }
}
export const cleanSeller = (text) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
export function listingFields(input) {
  const category = getCategory(input.category);
  const attributes = {};
  const price = category.hasPrice ? readPrice(input.price).value : null;
  for (const f of category.fields) {
    if (!isAsked(f, input.attributes) || (f.isUnit && !(price > 0))) continue;
    if (f.type === 'checks') { const picked = [].concat(input.attributes?.[f.key] ?? []).filter((v) => f.options.includes(v)); if (picked.length) attributes[f.key] = picked; continue; }
    const value = String(input.attributes?.[f.key] ?? '').trim();
    if (f.preset && value === f.preset && value === f.fallback) continue; // giá trị ngầm không cần ghi: mở tin cũ rồi lưu lại thì dữ liệu không đổi
    if (value) attributes[f.key] = f.list ? value.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 6) : f.type === 'number' ? readAmount(value).value : value;
  }
  return { seller: cleanSeller(input.seller), proxy: Boolean(input.proxy) && Boolean(cleanSeller(input.seller)), source: cleanSource(input.source), category: category.slug, title: input.title.trim(), description: input.description.trim(), area: input.area || null, place: cleanPlace(input.place), phone: input.phone.trim(), attributes,
    price: price === 0 && (category.noFree || isWanted({ category: category.slug, attributes })) ? null : price, currency: category.hasPrice ? input.currency : 'MOP' };
}

/** Chỉ giữ giá trị đúng kiểu, vì dữ liệu có thể được ghi thẳng qua API: một ngày hay một số hỏng không được làm hỏng trang. */
const FITS = { date: (v) => typeof v === 'string' && !Number.isNaN(Date.parse(v)), number: Number.isFinite };
export const cleanAttributes = (slug, data) => Object.fromEntries((getCategory(slug)?.fields ?? []).map((f) => [f.key, data?.[f.key]])
  .filter(([key, v]) => { const f = getCategory(slug).fields.find((x) => x.key === key); return f.list || f.type === 'checks' ? Array.isArray(v) && v.every((x) => typeof x === 'string') : (FITS[f.type] ?? ((x) => typeof x === 'string'))(v); }));

/* Cửa hàng */
export const STORE_TYPES = ['Nhà hàng Việt Nam', 'Quán ăn', 'Quán cà phê', 'Cửa hàng tạp hóa', 'Dịch vụ tại nhà', 'Làm đẹp', 'Thời trang', 'Công nghệ', ...(hasFeature('quanHang') ? ['Nhà trọ', 'May vá', 'Sửa chữa'] : []), 'Khác'];
// Nút ghi tên kênh nào thì chỉ nhận liên kết của kênh đó; database kiểm tra lại.
export const STORE_LINKS = [
  { key: 'zalo', label: 'Zalo', hosts: ['zalo.me'], example: 'zalo.me/…' }, { key: 'messenger', label: 'Messenger', hosts: ['m.me', 'messenger.com'], example: 'm.me/…' },
  { key: 'facebook', label: 'Facebook', hosts: ['facebook.com', 'fb.com', 'fb.me'], example: 'facebook.com/…' }, { key: 'tiktok', label: 'TikTok', hosts: ['tiktok.com'], example: 'tiktok.com/@…' }, { key: 'website', label: 'Website', hosts: null, example: 'example.com' }];
/** Đường dẫn https đã chuẩn hóa, '' khi để trống, null khi không hợp lệ. Zalo nhận cả số điện thoại. */
export function readLink({ key, hosts }, input) {
  const text = String(input ?? '').trim();
  if (!text) return '';
  if (key === 'zalo' && isPhone(text)) return `https://zalo.me/${text.replace(/\D/g, '')}`;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text.replace(/^http:/i, 'https:') : `https://${text}`);
    const fits = hosts ? hosts.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`)) : /\.[a-z][a-z\d-]+$/i.test(url.hostname);
    return fits && !url.username && !url.password && !url.port && url.href.length <= 300 ? url.href : null;
  } catch { return null; }
}
/** Đọc tọa độ "22.19, 113.54" hoặc liên kết Google Maps đầy đủ. Trả về { pin: [vĩ độ, kinh độ] | null, error }. */
export function readPin(input) {
  let text = String(input ?? '').trim();
  if (!text) return { pin: null, error: '' };
  try { text = decodeURIComponent(text); } catch { /* giữ nguyên */ }
  const n = '(-?\\d{1,3}(?:\\.\\d+)?)';
  const found = [`!3d${n}!4d${n}`, `[?&](?:q|query|ll|destination)=${n},\\s*${n}`, `@${n},${n}`, `^${n}\\s*[,;\\s]\\s*${n}$`].map((r) => text.match(new RegExp(r))).find(Boolean);
  if (!found) return { pin: null, error: t('store.error.pin') };
  const pin = [Number(found[1]), Number(found[2])];
  const inMacau = pin[0] > 22.05 && pin[0] < 22.25 && pin[1] > 113.5 && pin[1] < 113.65;
  return inMacau ? { pin, error: '' } : { pin: null, error: t('store.error.pinFar') };
}

/* Địa điểm của tin: tên tự đặt, kèm ghim hoặc liên kết Google Maps. Lưu trong category_data.place. */
export const PLACE_NAME = 120;
/** Liên kết Google Maps, hoặc null. Liên kết rút gọn từ nút Chia sẻ trên điện thoại không đọc được tọa độ nên giữ nguyên để mở. */
export function mapLink(input) {
  try {
    const url = new URL(String(input ?? '').replace(/^http:/i, 'https:'));
    const domain = url.hostname.match(/^(?:(www|maps)\.)?google\.(com|pt|vn|cn|mo|hk|tw|com\.(?:vn|hk|tw|mo|sg|ph|my)|co\.(?:id|th|jp|kr|uk))$/);
    const isMaps = domain?.[1] === 'maps' || /^\/maps(\/|$)/.test(url.pathname);
    const fits = domain ? isMaps : url.hostname === 'maps.app.goo.gl' || (url.hostname === 'goo.gl' && url.pathname.startsWith('/maps/'));
    return url.protocol === 'https:' && fits && !url.username && !url.password && !url.port ? url.href : null;
  } catch { return null; }
}
/** Tách ô Địa điểm: chữ là tên, còn liên kết Google Maps hoặc tọa độ thành spot ({ lat, lng } hoặc { url }). */
export function splitPlace(input) {
  const text = String(input ?? '').trim();
  if (/^-?\d{1,3}\.\d+\s*[,;\s]\s*-?\d{1,3}\.\d+$/.test(text)) {
    const { pin, error } = readPin(text);
    return pin ? { name: '', spot: { lat: pin[0], lng: pin[1] }, error: '' } : { name: text, spot: null, error };
  }
  const [found] = text.match(/https?:\/\/\S+/i) ?? [];
  if (!found) return { name: text, spot: null, error: '' };
  const url = mapLink(found);
  if (!url) return { name: text, spot: null, error: t('form.placeBadLink') };
  let label = '';
  try { label = decodeURIComponent(new URL(url).pathname.match(/\/place\/([^/@]+)/)?.[1] ?? '').replaceAll('+', ' ').trim(); } catch { /* tên trong liên kết hỏng thì bỏ */ }
  const name = (text.replace(found, ' ').replace(/\s+/g, ' ').trim() || (/^[-\d.,\s]+$|°/.test(label) ? '' : label)).slice(0, PLACE_NAME);
  const { pin, error } = readPin(url);
  if (pin) return { name, spot: { lat: pin[0], lng: pin[1] }, error: '' };
  if (error === t('store.error.pinFar')) return { name: text, spot: null, error };
  return url.length <= 500 ? { name, spot: { url }, error: '' } : { name: text, spot: null, error: t('form.placeBadLink') };
}
/** Vị trí gần đúng: đưa về mắt lưới 0,003 độ, lệch tối đa khoảng 230 m. Lưới cố định nên đăng lại nhiều lần cũng không dò ra điểm thật. */
export const nearby = ({ lat, lng }) => ({ lat: Number((Math.round(lat / 0.003) * 0.003).toFixed(3)), lng: Number((Math.round(lng / 0.003) * 0.003).toFixed(3)), near: true });
/** Dữ liệu có thể được ghi thẳng qua API, nên đọc lên cũng kiểm tra lại. near: người đăng chỉ cho xem vị trí gần đúng; hàm này chạy cả trước khi gửi nên máy chủ không nhận điểm thật. */
export function cleanPlace(p) {
  const name = typeof p?.name === 'string' ? p.name.trim().slice(0, PLACE_NAME) : '';
  const pinned = Number.isFinite(p?.lat) && Number.isFinite(p?.lng) && !readPin(`${p.lat}, ${p.lng}`).error;
  // exact: chủ tin trọ đã bấm xác nhận cho xem chính xác. Tin cũ không có dấu này thì giữ nguyên như đã đăng.
  if (p?.near) return name || pinned ? { ...(name && { name }), ...(pinned && nearby(p)) } : null; // liên kết trỏ đúng nhà nên không giữ
  const url = !pinned && typeof p?.url === 'string' && p.url.length <= 500 ? mapLink(p.url) : null;
  return name || pinned || url ? { ...(name && { name }), ...(pinned && { lat: p.lat, lng: p.lng }), ...(url && { url }), ...(p.exact === true && (pinned || url) && { exact: true }) } : null;
}
/* Gần đúng thì mở bản đồ cả khu, không đặt ghim, để không ai tưởng nhà nằm đúng điểm đó. */
export const placeUrl = (p) => (p?.near && p.lat !== undefined ? `https://www.google.com/maps/@?api=1&map_action=map&center=${encodeURIComponent(`${p.lat},${p.lng}`)}&zoom=16` : p?.lat !== undefined ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.lat},${p.lng}`)}` : p?.url ?? null);
/** Đoán khu vực từ ghim để điền sẵn; người đăng vẫn đổi được. */
export const areaAt = ({ lat }) => (lat >= 22.178 ? 'peninsula' : lat >= 22.1515 ? 'taipa' : lat >= 22.131 ? 'cotai' : 'coloane');
const minutesOf = (time) => { const [h, m] = time.split(':').map(Number); return h * 60 + m; };
/** Chỉ số ngày đầu tiên có giờ chưa hợp lệ, hoặc -1. Hai ca không được chồng nhau; chỉ ca cuối được qua nửa đêm. */
export const wrongDay = (days) => days.findIndex((shifts) => shifts.some(([open, close], i) => {
  if (!/^\d\d:\d\d$/.test(open) || !/^\d\d:\d\d$/.test(close) || (open === close && open !== '00:00')) return true;
  const next = shifts[i + 1];
  return Boolean(next) && /^\d\d:\d\d$/.test(next[0]) && !(minutesOf(open) < minutesOf(close) && minutesOf(close) <= minutesOf(next[0]));
}));

export function validateStore(input) {
  const errors = {};
  const name = input.name?.trim() ?? '';
  if ([...name].length < 2 || name.length > LIMITS.storeName) errors.name = t('store.error.name');
  if (!input.storeType) errors.storeType = t('store.error.type');
  if (!AREAS.some((a) => a.id === input.area)) errors.area = t('error.chooseArea');
  if (!input.areaOnly && !input.address?.trim()) errors.address = t('store.error.address');
  const { error } = readPin(input.areaOnly ? '' : input.pin);
  if (error) errors.pin = error;
  const day = wrongDay(input.days);
  if (day >= 0) errors.hours = t('store.error.hours', { day: DAY_NAMES[day] });
  if (!isPhone(input.phone)) errors.phone = t('error.phone');
  if (input.whatsapp?.trim() && !isPhone(input.whatsapp)) errors.whatsapp = t('error.phone');
  for (const link of STORE_LINKS) if (readLink(link, input[link.key]) === null) errors[link.key] = t('store.error.link', { name: link.label });
  return errors;
}
/** Chuyển nội dung form thành dữ liệu để lưu. Chỉ gọi sau khi validateStore không còn lỗi. */
export function storeFields(input) {
  const areaOnly = Boolean(input.areaOnly); // làm tại nhà: địa chỉ và ghim không rời máy
  const { pin } = readPin(areaOnly ? '' : input.pin);
  return { name: input.name.trim(), storeType: input.storeType, description: input.description?.trim() ?? '', area: input.area, areaOnly, address: areaOnly ? '' : input.address.trim(), latitude: pin?.[0] ?? null, longitude: pin?.[1] ?? null,
    // Không ghi ngày nào nghĩa là chưa khai báo giờ, không phải nghỉ cả tuần.
    openingHours: input.days.some((d) => d.length) ? input.days.map((d) => d.map(([open, close]) => (open === '00:00' && close === '00:00' ? ['00:00', '24:00'] : [open, close]))) : null,
    contacts: Object.fromEntries([['phone', input.phone.trim()], ['whatsapp', input.whatsapp?.trim() ?? ''], ...STORE_LINKS.map((l) => [l.key, readLink(l, input[l.key])])].filter(([, v]) => v)) };
}

/* Tài khoản. Máy chủ kiểm tra lại y như vậy; ở đây chỉ để báo lỗi sớm. */
export const MIN_PASSWORD = 8;
export const usernameError = (value) => (!value ? t('auth.error.nameEmpty') : /^[a-z][a-z0-9_]{2,19}$/i.test(value) ? '' : t('auth.error.nameForm'));
export function passwordErrors({ username = '', password, confirm }) {
  const errors = {};
  if ([...password].length < MIN_PASSWORD) errors.password = t('auth.error.short', { n: MIN_PASSWORD });
  else if (new TextEncoder().encode(password).length > 72) errors.password = t('auth.error.long');
  else if (username && password.toLowerCase() === username.toLowerCase()) errors.password = t('auth.error.weak');
  if (confirm !== password) errors.confirm = t(confirm ? 'auth.error.mismatch' : 'auth.error.confirmEmpty');
  return errors;
}

export function validatePost({ content = '', media = [], topic, visibility }) {
  const errors = {};
  const text = content.trim();
  if (!text && !media.length) errors.content = t('error.emptyPost');
  if (text.length > LIMITS.post) errors.content = t('error.maxChars', { n: LIMITS.post });
  if (media.length > LIMITS.images) errors.media = t('error.maxPhotos', { n: LIMITS.images });
  if (!TOPICS[topic]) errors.topic = t('error.chooseTopic');
  if (!VISIBILITY[visibility]) errors.visibility = t('error.chooseVisibility');
  return errors;
}
/** Ném lỗi kèm {errors} khi kết quả kiểm tra có lỗi. */
export function assertValid(errors) {
  if (Object.keys(errors).length) throw Object.assign(new Error(Object.values(errors)[0]), { errors });
}

/* Đơn xin làm thương gia */
export function validateMerchant({ shopName, about }) {
  const errors = {};
  if ([...(shopName?.trim() ?? '')].length < 2) errors.shopName = t('store.error.name');
  if ((about?.trim() ?? '').length < 10) errors.about = t('merchant.error.about');
  return errors;
}

/* Góc ảnh đẹp & trải nghiệm */
/** Điểm quan tâm: mỗi lượt thích 1, mỗi bình luận 2. Quy tắc này được ghi ngay trên trang. */
export const interest = (p) => p.likeCount + 2 * p.commentCount;
/** Đủ dữ liệu mới gọi là "Đang thịnh hành": ít nhất 5 bài trong 7 ngày qua, mỗi bài từ 5 điểm. */
export const isTrending = (posts, now = Date.now()) => posts.filter((p) => now - Date.parse(p.createdAt) <= 7 * 86400000 && interest(p) >= 5).length >= 5;

/** Nháp tin đã có gì đáng giữ chưa. Chỉ chọn loại tin rồi bỏ đi thì coi như nháp trống. */
export const hasListingText = (d) => Boolean(d && (d.title || d.description || d.price || d.phone || cleanPlace(d.place)));
