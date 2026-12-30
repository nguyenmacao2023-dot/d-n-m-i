// "Chụp là hiểu": kiểm ảnh gửi đi và kiểm câu trả lời của AI. Không đọc ghi gì, không có chữ hiển thị.
// Dùng chung cho web và hàm supabase/functions/doc-giay: máy chủ kiểm trước khi trả, web kiểm lại trước khi vẽ.

/** Ngôn ngữ trả lời. id (tiếng Indonesia) có sẵn ở đây để giao diện thêm ngôn ngữ là dùng được ngay. */
export const ANSWER_LANGS = { vi: 'tiếng Việt có dấu', 'zh-CN': 'tiếng Trung giản thể', en: 'tiếng Anh', id: 'tiếng Indonesia', tl: 'tiếng Filipino (Tagalog) đời thường' };
export const PAPER_KINDS = ['thu-co-quan', 'hop-dong-lao-dong', 'hop-dong-thue-nha', 'bang-luong', 'thuoc', 'thong-bao', 'khac'];
export const MAX_PHOTOS = 3;
/** Một ảnh sau khi thu nhỏ, tính theo số ký tự của data URL (khoảng 700 KB ảnh). */
export const MAX_PHOTO_CHARS = 950000;
const PHOTO = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
export const goodPhoto = (p) => typeof p === 'string' && p.length <= MAX_PHOTO_CHARS && PHOTO.test(p);

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const oneLine = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
/** Danh sách cơ quan hay bài pháp luật gửi kèm: [{ id, name }]. Mục sai dạng bị bỏ; trả về null nếu không phải mảng. */
export function cleanChoices(list, max) {
  if (!Array.isArray(list)) return null;
  const seen = new Set();
  const out = [];
  for (const x of list.slice(0, max)) {
    const id = typeof x?.id === 'string' && x.id.length <= 60 && ID.test(x.id) ? x.id : '';
    const name = oneLine(x?.name, 160);
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, name });
  }
  return out;
}

const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
/** Chữ AI viết: bỏ ký tự điều khiển, giữ xuống dòng, cắt độ dài. Thẻ HTML để nguyên là chữ, giao diện tự mã hóa khi vẽ. */
const words = (v, max) => v.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u2028\u2029]/g, ' ').replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
/** Mảng chữ: sai kiểu ở đâu cũng coi là hỏng (null); mục rỗng thì bỏ. */
function lines(v, maxItems, maxChars) {
  if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) return null;
  return v.map((x) => words(x, maxChars)).filter(Boolean).slice(0, maxItems);
}
/** Ngày có thật, dạng 2027-01-15, trong khoảng hợp lý. Viết kiểu khác thì coi như giấy không ghi ngày. */
export function realDay(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v)) return '';
  const at = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === v && v >= '2000-01-01' && v <= '2100-12-31' ? v : '';
}
/** Chỉ giữ mã có trong danh sách đã gửi kèm. */
function chosen(v, allowed, max) {
  if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) return null;
  return [...new Set(v)].filter((id) => allowed.includes(id)).slice(0, max);
}

/**
 * Kiểm câu trả lời của AI. raw: chữ JSON hoặc đối tượng. offices, laws: các mã được phép chọn.
 * Trả về null khi sai dạng; { doc_duoc: false, khong_ro } khi AI nói không đọc được; còn lại là bản đã làm sạch.
 */
export function readPaper(raw, { offices = [], laws = [] } = {}) {
  let o = raw;
  if (typeof raw === 'string') { try { o = JSON.parse(raw); } catch { return null; } }
  if (!isObject(o) || typeof o.doc_duoc !== 'boolean') return null;
  const khong_ro = lines(o.khong_ro, 6, 300);
  if (!khong_ro) return null;
  if (!o.doc_duoc) return { doc_duoc: false, khong_ro };
  if (typeof o.la_gi !== 'string' || !Array.isArray(o.han) || !o.han.every(isObject)) return null;
  const la_gi = words(o.la_gi, 700);
  const can_lam = lines(o.can_lam, 6, 400);
  const can_than = lines(o.can_than, 5, 400);
  const co_quan = chosen(o.co_quan, offices, 3);
  const bai_luat = chosen(o.bai_luat, laws, 3);
  if (!la_gi || !can_lam || !can_than || !co_quan || !bai_luat) return null;
  if (o.han.some((h) => typeof h.viec !== 'string' || typeof h.ngay !== 'string')) return null;
  const han = o.han.map((h) => ({ ngay: realDay(h.ngay), viec: words(h.viec, 300) })).filter((h) => h.viec).slice(0, 5);
  return { doc_duoc: true, loai: PAPER_KINDS.includes(o.loai) ? o.loai : 'khac', la_gi, can_lam, han, can_than, khong_ro, co_quan, bai_luat };
}

/** Loại giấy AI nhận ra -> loại trong trang Nhắc hạn giấy tờ (js/core/papers.js). */
export const reminderKind = (loai) => ({ 'hop-dong-lao-dong': 'hop-dong-lam', 'hop-dong-thue-nha': 'hop-dong-nha' }[loai] ?? 'khac');
