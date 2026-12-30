// "Thực đơn nhiều thứ tiếng": kiểm ảnh gửi đi, kiểm câu trả lời của AI và kiểm thực đơn trước khi lưu. Không đọc ghi gì, không có chữ hiển thị.
// Dùng chung cho web và hàm supabase/functions/thuc-don: máy chủ kiểm trước khi trả, web kiểm lại trước khi vẽ và trước khi lưu.
// Chữ AI trả về là dữ liệu KHÔNG tin cậy: bỏ thẻ HTML, ký tự điều khiển, cắt độ dài. Giao diện vẫn tự mã hóa khi vẽ (html``), đây là lớp thứ hai.
// Một dòng của thực đơn: { k: 'm' (món) | 'g' (tên nhóm món), n: tên gốc, p: giá (số) hoặc null, t: { vi, zh-CN, en, id, tl }, heo: true khi chủ quán đánh dấu có thịt heo }.
// Khuôn này phải khớp private.valid_thuc_don trong supabase/proposals/thuc_don.sql.

export const MENU_LANGS = ['vi', 'zh-CN', 'en', 'id', 'tl'];
/** Tên ngắn của từng thứ tiếng trên nút chọn; không dịch theo giao diện, để khách nào cũng nhận ra tiếng của mình. */
export const MENU_LANG_NAMES = { vi: 'Tiếng Việt', 'zh-CN': '中文', en: 'English', id: 'Indonesia', tl: 'Filipino' };
export const MENU_CURRENCIES = ['MOP', 'HKD', 'CNY', 'VND', 'USD'];
export const MAX_ROWS = 60;
export const MAX_NAME = 80;
export const MAX_PRICE = 99999999;
export const MAX_MENU_PHOTOS = 2;

const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const chars = (s) => Array.from(s); // đếm theo ký tự thật, như char_length của database

/** Một dòng chữ sạch: bỏ thẻ HTML, dấu < > còn sót, ký tự điều khiển; gộp khoảng trắng; cắt độ dài. Không phải chữ thì thành rỗng. */
export function tidy(v, max = MAX_NAME) {
  if (typeof v !== 'string') return '';
  const clean = v.replace(/<\/?[a-z!][^<>]*>/gi, ' ').replace(/[<>]/g, ' ').replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim();
  return chars(clean).slice(0, max).join('').trim();
}

const UNITS = /mop|hkd|cny|rmb|vnd|usd|patacas?|đồng|dong|元|圓|圆|蚊|块|塊|[$¥₫đ]/gi;
/**
 * Đọc một giá. Nhận số hoặc chữ ("45", "MOP 45.00", "1,200", "12.500đ", "45k"). Trả về số dương, tối đa hai chữ số lẻ, hoặc null khi không chắc
 * (khoảng giá "45-55", "thời giá", số âm, số quá lớn). Không đoán: thà để trống cho chủ quán điền còn hơn hiện sai giá.
 */
export function readAmount(v) {
  let n = null;
  if (typeof v === 'number') n = v;
  else if (typeof v === 'string') {
    const text = v.replace(UNITS, ' ').replace(/\s+/g, '').toLowerCase();
    const m = /^(\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,](\d{1,2}))?(k|nghìn|ngàn)?$/.exec(text);
    if (!m) return null;
    n = Number(`${m[1].replace(/[.,]/g, '')}.${m[2] ?? '0'}`) * (m[3] ? 1000 : 1);
  }
  if (typeof n !== 'number' || !Number.isFinite(n)) return null;
  n = Math.round(n * 100) / 100;
  return n > 0 && n <= MAX_PRICE ? n : null;
}

/** Năm bản dịch của một dòng; thiếu hay sai kiểu thì để rỗng (giao diện hiện tên gốc thay vào). AI dùng khóa "zh", ứng dụng dùng "zh-CN". */
function translations(v) {
  const from = isObject(v) ? v : {};
  return Object.fromEntries(MENU_LANGS.map((code) => [code, tidy(from[code] ?? (code === 'zh-CN' ? from.zh : undefined))]));
}
const sameText = (a, b) => a.toLowerCase().normalize('NFC') === b.toLowerCase().normalize('NFC');

/** Bỏ tên nhóm không có món nào bên dưới, và tên nhóm lặp lại liền nhau. */
function dropEmptyGroups(rows) {
  return rows.filter((r, i) => r.k !== 'g' || rows[i + 1]?.k === 'm');
}

/**
 * Kiểm câu trả lời của AI. raw: chữ JSON hoặc đối tượng { doc_duoc, tien, dong: [{ loai, ten, gia, dich, chac }], khong_ro }.
 * Trả về null khi sai dạng; { doc_duoc: false, khong_ro } khi không đọc được món nào; còn lại là { doc_duoc: true, currency, rows, khong_ro }.
 * Mỗi dòng có thêm unsure: AI tự nhận chưa chắc, giá viết lạ không đọc được, thiếu bản dịch, hoặc tên bị cắt. Chủ quán phải xem các dòng đó.
 */
export function readMenu(raw) {
  let o = raw;
  if (typeof raw === 'string') { try { o = JSON.parse(raw); } catch { return null; } }
  if (!isObject(o) || typeof o.doc_duoc !== 'boolean' || !Array.isArray(o.khong_ro) || o.khong_ro.some((x) => typeof x !== 'string')) return null;
  const khong_ro = o.khong_ro.map((x) => tidy(x, 200)).filter(Boolean).slice(0, 6);
  if (!o.doc_duoc) return { doc_duoc: false, khong_ro };
  if (!Array.isArray(o.dong) || !o.dong.every(isObject)) return null;
  const seen = new Set();
  const rows = [];
  for (const d of o.dong) {
    if (rows.length >= MAX_ROWS) break;
    const n = tidy(d.ten);
    if (!n) continue;
    const t = translations(d.dich);
    if (d.loai === 'nhom') {
      if (rows.at(-1)?.k === 'g') rows.pop(); // hai tên nhóm liền nhau: nhóm trước không có món
      rows.push({ k: 'g', n, p: null, t, heo: false, unsure: d.chac === false });
      continue;
    }
    const written = typeof d.gia === 'number' ? String(d.gia) : tidy(d.gia, 40);
    const p = readAmount(typeof d.gia === 'number' ? d.gia : written);
    const key = `${n.toLowerCase().normalize('NFC')}|${p ?? ''}`;
    if (seen.has(key)) continue; // cùng tên cùng giá: AI đọc một dòng hai lần
    seen.add(key);
    const cut = typeof d.ten === 'string' && chars(d.ten.trim()).length > MAX_NAME * 1.5;
    rows.push({ k: 'm', n, p, t, heo: false, unsure: d.chac !== true || (Boolean(written) && p === null) || MENU_LANGS.some((code) => !t[code]) || cut });
  }
  const kept = dropEmptyGroups(rows);
  if (!kept.some((r) => r.k === 'm')) return { doc_duoc: false, khong_ro };
  return { doc_duoc: true, currency: MENU_CURRENCIES.includes(o.tien) ? o.tien : 'MOP', rows: kept, khong_ro };
}

/**
 * Kiểm thực đơn chủ quán sắp lưu. input: { currency, rows: [{ k, n, p (số hoặc chữ vừa gõ), t, heo }] }.
 * Trả về { menu: { currency, items } } hoặc { error: 'empty' | 'too_many' | 'no_name' | 'bad_price', at: số thứ tự dòng sai }.
 * Dòng trống hẳn (không tên, không giá, không bản dịch) thì bỏ qua, không coi là lỗi.
 */
export function cleanMenu(input) {
  const list = Array.isArray(input?.rows) ? input.rows : [];
  const items = [];
  for (const [at, r] of list.entries()) {
    if (!isObject(r)) continue;
    const group = r.k === 'g';
    const n = tidy(r.n);
    const t = translations(r.t);
    const typed = typeof r.p === 'number' ? r.p : typeof r.p === 'string' ? r.p.trim() : '';
    if (!n && typed === '' && MENU_LANGS.every((code) => !t[code])) continue;
    if (!n) return { error: 'no_name', at };
    const p = group || typed === '' ? null : readAmount(typed);
    if (!group && typed !== '' && p === null) return { error: 'bad_price', at };
    items.push({ k: group ? 'g' : 'm', n, p, t, ...(!group && r.heo === true && { heo: true }) });
  }
  if (!items.some((x) => x.k === 'm')) return { error: 'empty', at: 0 };
  if (items.length > MAX_ROWS) return { error: 'too_many', at: MAX_ROWS };
  return { menu: { currency: MENU_CURRENCIES.includes(input?.currency) ? input.currency : 'MOP', items } };
}

/** Thực đơn đọc từ database hay từ máy (chế độ xem thử): chỉ giữ dòng đúng khuôn. Không có món nào thì coi như chưa có thực đơn. */
export function readStored(v) {
  if (!isObject(v) || !Array.isArray(v.items)) return null;
  const items = v.items.filter(isObject).slice(0, MAX_ROWS).map((r) => {
    const group = r.k === 'g';
    const p = !group && typeof r.p === 'number' ? readAmount(r.p) : null;
    return { k: group ? 'g' : 'm', n: tidy(r.n), p, t: translations(r.t), ...(!group && r.heo === true && { heo: true }) };
  }).filter((r) => r.n);
  if (!items.some((x) => x.k === 'm')) return null;
  return { currency: MENU_CURRENCIES.includes(v.currency) ? v.currency : 'MOP', items, checkedAt: typeof v.checkedAt === 'string' ? v.checkedAt : '' };
}

/** Tên một dòng bằng thứ tiếng người xem chọn; chưa có bản dịch thì là tên gốc. */
export const nameIn = (row, code) => row.t?.[code] || row.n;
/** Bản dịch có khác tên gốc không (khác thì mới đáng hiện hai dòng). */
export const isTranslated = (row, code) => Boolean(row.t?.[code]) && !sameText(row.t[code], row.n);
/** Giá để hiện: 45, 12.5, 12,500. Không có giá thì chuỗi rỗng. */
export const priceLabel = (p) => (typeof p === 'number' ? p.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '');
export const dishCount = (menu) => menu.items.filter((x) => x.k === 'm').length;

const PHOTO = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
/** Một ảnh sau khi thu nhỏ (khoảng 700 KB), như Chụp là hiểu. */
export const MAX_MENU_PHOTO_CHARS = 950000;
export const goodMenuPhoto = (p) => typeof p === 'string' && p.length <= MAX_MENU_PHOTO_CHARS && PHOTO.test(p);

/**
 * Câu trả lời của hàm thuc-don (đã qua readMenu ở máy chủ) về tới máy: kiểm lại một lần nữa trước khi vẽ.
 * Đổi về khuôn của AI rồi cho đi qua đúng readMenu, để chỉ có một bộ quy tắc. Sai khuôn thì trả null.
 */
export function readScanned(v) {
  if (!isObject(v) || typeof v.doc_duoc !== 'boolean') return null;
  if (!v.doc_duoc) return readMenu({ doc_duoc: false, khong_ro: v.khong_ro });
  if (!Array.isArray(v.rows) || !v.rows.every(isObject)) return null;
  return readMenu({ doc_duoc: true, tien: v.currency, khong_ro: v.khong_ro,
    dong: v.rows.map((r) => ({ loai: r.k === 'g' ? 'nhom' : 'mon', ten: r.n, gia: r.p ?? '', chac: r.unsure === false, dich: isObject(r.t) ? { ...r.t, zh: r.t['zh-CN'] } : null })) });
}
