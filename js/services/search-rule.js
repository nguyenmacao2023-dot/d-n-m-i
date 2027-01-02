// Soạn điều kiện của một tìm kiếm thành dữ liệu gọn, để database tự so với tin mới (supabase/proposals/saved_searches.sql, hàm private.fits_search).
// Bộ lọc hiểu giống searchListings trong live/marketplace.js. Từ khóa thì chặt hơn: phải khớp trọn từ. Danh sách có "phòng" khi tìm "phở" thì chỉ nằm cuối trang, còn ở đây là điện thoại reo.
import { CATEGORIES, FREE_CATEGORIES, getCategory, matchOptions, fits, picks } from '../data/categories.js';
import { areasNamed, paysByMonth } from '../core/config.js';
import { term } from '../core/i18n.js';
import { fold, wordsOf } from '../core/format.js';
import { readPrice } from '../core/amount.js';
import { isDay } from './rules.js';
import { synonymAreaFor, synonymCatsFor } from '../data/tu-dong-nghia.js';

const some = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)));
/** Chữ Hán viết liền, không có ranh giới từ, nên chỉ cần có mặt. */
const has = (text, w) => (/^[a-z0-9]+$/.test(w) ? fold(text).split(/[^\p{L}\p{N}]+/u).includes(w) : fold(text).includes(w));

function wordRule(w, words) {
  const data = matchOptions(w, words).map(([k, values]) => [k, values.filter((v) => [v, term(v)].some((name) => has(name, w)))]).filter(([, values]) => values.length);
  const cats = [...new Set([...CATEGORIES.filter((c) => has(`${c.name} ${c.nameVi}`, w)).map((c) => c.slug), ...synonymCatsFor(w)])];
  const areas = [...new Set([...areasNamed(w), ...synonymAreaFor(w)])];
  return some({ w, cats, areas, data: data.length ? Object.fromEntries(data) : null });
}

/** o như tham số của searchListings (toSearch trong pages/browse.js). "Đang mở cửa" đổi theo giờ nên chỉ giữ ý "tin của cửa hàng". null: tìm kiếm không bao giờ ra tin nào. */
export function ruleOf(o) {
  const words = wordsOf(o.q ?? '');
  if (o.q?.trim() && !words.length) return null;
  const groups = [o.category && [o.category], o.available && CATEGORIES.filter((c) => c.availability).map((c) => c.slug), o.free && FREE_CATEGORIES].filter(Boolean);
  const cats = groups.length ? groups.reduce((a, b) => a.filter((c) => b.includes(c))) : null;
  if (cats && !cats.length) return null;
  const [min, max] = [readPrice(o.min).value, readPrice(o.max).value];
  const fields = (getCategory(o.category)?.fields ?? []).flatMap((f) => {
    const value = o.attributes?.[f.key];
    if (!value) return [];
    if (f.type === 'date') return isDay(value) ? [{ k: f.key, until: value }] : [];
    if (f.type === 'checks') return [{ k: f.key, has: picks(value) }];
    return [f.fallback === value ? { k: f.key, in: [value], orNone: true } : { k: f.key, in: fits(f, value) }];
  });
  return some({
    cats, area: o.area, ...((min !== null || max !== null) && { currency: o.currency || 'MOP', payMonth: paysByMonth(o.category) && !o.attributes?.payPer ? true : null }), min, max, // payMonth: khoảng lương so theo tháng, như danh sách
    free: o.free ? true : null, available: o.available ? true : null, store: o.open || o.map ? true : null, map: o.map ? true : null,
    fields, words: words.map((w) => wordRule(w, words)),
  });
}
