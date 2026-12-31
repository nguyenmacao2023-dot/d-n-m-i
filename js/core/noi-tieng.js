// "Nơi nói tiếng của bạn" (#/noi-tieng-ban): luật gắn nhãn tiếng, lọc và xếp. Chỉ tính toán: không đọc ghi, không gọi mạng, không chứa chữ hiển thị, không AI.
// Nguyên tắc: KHÔNG gắn nhãn "nói tiếng X" cho nơi nào mà dữ liệu không nói vậy.
//   - Tiếng Việt, suy luận (why 'viet'): nơi thuộc nhóm Cộng đồng Việt của bản đồ người Việt mà nguồn là cửa hàng trên chợ, nơi bà con mách, hoặc nơi mẫu của chế độ Xem thử.
//     Cơ quan, bệnh viện có ích cho người Việt và quán "món Việt" trong danh mục chung KHÔNG tính: dữ liệu chỉ nói món ăn hay công dụng, không nói tiếng.
//   - Các tiếng khác (why 'said'): chỉ khi chủ cửa hàng hoặc người mách đã tick và quản trị viên đã duyệt (noi_tieng.sql, cờ noiTieng).
//   - Lãnh sự (js/data/lanh-su.js): nơi phục vụ công dân một nước; hiện ở tiếng của nước đó với nhãn "phục vụ công dân…", không phải nhãn "nói tiếng".

/** Năm tiếng của trang; 'zh' là tiếng Phổ thông (Quan thoại). */
export const TONGUES = ['vi', 'id', 'tl', 'en', 'zh'];
/** Trang mở ra lọc theo ngôn ngữ giao diện của người xem. */
export const tongueOf = (uiLang) => ({ vi: 'vi', id: 'id', tl: 'tl', en: 'en', 'zh-CN': 'zh' })[uiLang] ?? 'en';
/** Danh sách tiếng đã tick: chỉ giữ mã hợp lệ, không lặp, theo thứ tự của TONGUES. */
export const cleanTongues = (list) => TONGUES.filter((x) => (Array.isArray(list) ? list : []).includes(x));

const VIET_SOURCES = ['store', 'place', 'demo'];
/** Nơi được coi là nói tiếng Việt nhờ suy luận "do người Việt mở hoặc bà con mách". */
export const isVietInferred = (p) => VIET_SOURCES.includes(p.source) && (p.groups ?? []).includes('viet');
/**
 * Các tiếng nói được ở một nơi, kèm lý do. said: danh sách tiếng đã tick và đã duyệt của nơi đó (không có thì bỏ trống). hasSaid: cờ noiTieng.
 * @returns {{ tongue: string, why: 'said'|'viet' }[]} rỗng: dữ liệu không nói gì, nơi đó không được gắn nhãn tiếng nào.
 */
export function tonguesAt(p, said = [], hasSaid = false) {
  const ticked = hasSaid ? cleanTongues(said) : [];
  const out = ticked.map((tongue) => ({ tongue, why: 'said' }));
  if (isVietInferred(p) && !ticked.includes('vi')) out.unshift({ tongue: 'vi', why: 'viet' });
  return out;
}

/* Loại nơi của bản đồ người Việt → nhóm lọc của trang này. Loại không có ở đây vào nhóm "dịch vụ". */
const CAT_OF = { 'quan-an': 'an', 'do-san': 'an', 'nha-lam': 'an', 'banh-co': 'an', vietnamese: 'an', 'cho-viet': 'cua-hang', 'cua-hang': 'cua-hang', 'rau-thit': 'cua-hang', 'y-te': 'kham', 'tam-linh': 'tho-tu', 'chuyen-tien': 'gui', 'gui-do': 'gui', 'lanh-su': 'lanh-su' };
export const CATS = ['an', 'cua-hang', 'kham', 'tho-tu', 'gui', 'dich-vu', 'lanh-su'];
export const catOf = (p) => CAT_OF[p.kind] ?? 'dich-vu';

/** Lãnh sự phục vụ công dân nước nào thì hiện ở tiếng của nước đó. Mục 'cn' là lời giải thích "không có lãnh sự", không phải một nơi. */
const CONSUL_TONGUE = { ph: 'tl', id: 'id', cn: 'zh' };
export const consulTongue = (id) => CONSUL_TONGUE[id] ?? null;

/**
 * Danh sách của một tiếng. places: nơi của bản đồ; spoken: { [id]: tiếng đã tick }; consuls: sổ lãnh sự.
 * @returns {{ place: object, why: 'said'|'viet'|'consul', cat: string }[]}
 */
export function listFor(tongue, { places = [], spoken = {}, consuls = [], hasSaid = false } = {}) {
  const out = [];
  for (const p of places) {
    const hit = tonguesAt(p, spoken[p.id], hasSaid).find((x) => x.tongue === tongue);
    if (hit) out.push({ place: p, why: hit.why, cat: catOf(p) });
  }
  for (const c of consuls) if (consulTongue(c.id) === tongue && c.address) out.push({ place: { ...c, source: 'consul', kind: 'lanh-su', area: '', lat: null, lng: null }, why: 'consul', cat: 'lanh-su' });
  return out;
}
/** Các nhóm lọc đang có nơi, theo thứ tự của CATS. */
export const catsIn = (items) => CATS.filter((c) => items.some((x) => x.cat === c));

const AREA_ORDER = ['peninsula', 'taipa', 'cotai', 'coloane'];
const areaRank = (a) => { const i = AREA_ORDER.indexOf(a); return i < 0 ? AREA_ORDER.length : i; };
/**
 * Xếp: có vị trí của người xem thì gần trước (far: mét; nơi chưa ghim tọa độ không có far), rồi theo khu (Bán đảo, Taipa, Cotai, Coloane, nơi khác), rồi theo tên.
 * metres: hàm đo khoảng cách của services/bus.js. Lãnh sự luôn đứng cuối danh sách chung vì không ở trong khu nào.
 */
export function sortPlaces(items, here = null, metres = null) {
  const withFar = items.map((x) => ({ ...x, far: here && metres && x.place.lat != null && x.place.lng != null ? metres(here, x.place) : null }));
  return withFar.sort((a, b) => (a.why === 'consul') - (b.why === 'consul') || (a.far ?? Infinity) - (b.far ?? Infinity) || areaRank(a.place.area) - areaRank(b.place.area) || String(a.place.name).localeCompare(String(b.place.name), 'vi'));
}
