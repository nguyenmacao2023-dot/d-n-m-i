// Hằng số và phép kiểm tra dùng chung cho dữ liệu thật và chế độ xem thử. Database kiểm tra lại các quy tắc này.
import { t, lang } from '../core/i18n.js';
import { CURRENCIES, AREAS } from '../core/config.js';
import { readAmount, readPrice, amountError } from '../core/amount.js';
import { getCategory } from '../data/categories.js';

export const TOPICS = { share: t('topic.share'), question: t('topic.question'), experience: t('topic.experience') };
export const VISIBILITY = { public: t('visibility.public'), followers: t('visibility.followers'), private: t('visibility.private') };
export const REPORT_REASONS = { spam: t('reason.spam'), abuse: t('reason.abuse'), illegal: t('reason.illegal'), false_info: t('reason.false_info'), privacy: t('reason.privacy'), other: t('reason.other') };
export const LIMITS = { post: 2000, comment: 1000, report: 500, images: 4, listingImages: 6, name: 60, bio: 300 };

/** Số điện thoại: có thể bắt đầu bằng +, có khoảng trắng hoặc gạch nối, và đủ 8–15 chữ số. */
export function isPhone(input) {
  const text = String(input ?? '').trim();
  const digits = text.replace(/\D/g, '').length;
  return /^\+?\d[\d -]*$/.test(text) && digits >= 8 && digits <= 15;
}

/** Trả về {trường: thông báo lỗi}; rỗng nghĩa là hợp lệ. */
export function validateListing(input) {
  const errors = {};
  const category = getCategory(input.category);
  if (!category) return { category: t('error.chooseCategory') };
  const title = input.title?.trim() ?? '';
  if (title.length < 5) errors.title = t('error.titleShort');
  if (title.length > 120) errors.title = t('error.titleLong');
  if ((input.description?.trim().length ?? 0) < 10) errors.description = t('error.descriptionShort');
  if (!AREAS.some((a) => a.id === input.area)) errors.area = t('error.chooseArea');
  const { error: priceError } = readPrice(input.price);
  if (category.hasPrice && priceError) errors.price = amountError(priceError);
  if (category.hasPrice && !CURRENCIES.includes(input.currency)) errors.currency = t('error.currency');
  if (!isPhone(input.phone)) errors.phone = t('error.phone');
  if ((input.images?.length ?? 0) > LIMITS.listingImages) errors.images = t('error.maxPhotos', { n: LIMITS.listingImages });
  for (const f of category.fields) {
    const value = String(input.attributes?.[f.key] ?? '').trim();
    if (f.required && !value) errors[f.key] = t(f.type === 'select' ? 'error.choose' : 'error.enter', { field: lang === 'zh-CN' ? f.label : f.label.toLowerCase() });
    else if (value && f.type === 'select' && !f.options.includes(value)) errors[f.key] = t('error.value');
    else if (value && f.type === 'number' && !(readAmount(value).value > 0)) errors[f.key] = amountError(readAmount(value).error) || t('error.positive');
  }
  return errors;
}

/** Chuyển nội dung form thành dữ liệu để lưu. Chỉ gọi sau khi validateListing không còn lỗi. */
export function listingFields(input) {
  const category = getCategory(input.category);
  const attributes = {};
  for (const f of category.fields) {
    const value = String(input.attributes?.[f.key] ?? '').trim();
    if (value) attributes[f.key] = f.list ? value.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 6) : f.type === 'number' ? readAmount(value).value : value;
  }
  return { category: category.slug, title: input.title.trim(), description: input.description.trim(), area: input.area, phone: input.phone.trim(), attributes,
    price: category.hasPrice ? readPrice(input.price).value : null, currency: category.hasPrice ? input.currency : 'MOP' };
}

/** Chỉ giữ giá trị đúng kiểu, vì dữ liệu có thể được ghi thẳng qua API: một ngày hay một số hỏng không được làm hỏng trang. */
const FITS = { date: (v) => typeof v === 'string' && !Number.isNaN(Date.parse(v)), number: Number.isFinite };
export const cleanAttributes = (slug, data) => Object.fromEntries((getCategory(slug)?.fields ?? []).map((f) => [f.key, data?.[f.key]])
  .filter(([key, v]) => { const f = getCategory(slug).fields.find((x) => x.key === key); return f.list ? Array.isArray(v) && v.every((x) => typeof x === 'string') : (FITS[f.type] ?? ((x) => typeof x === 'string'))(v); }));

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
