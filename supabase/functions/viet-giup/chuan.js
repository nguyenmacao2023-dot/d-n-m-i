// Model gọi qua nơi bán lại không bị ép theo khuôn: đọc JSON trong câu trả lời và chỉ giữ đúng những trường, kiểu mà web dùng.
const AREAS = ['', 'peninsula', 'taipa', 'cotai', 'coloane'];
const MONEY = ['MOP', 'HKD', 'CNY', 'USD', 'VND'];
const text = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');
const list = (v) => (Array.isArray(v) ? v : []);
const cut = (v, max) => text(v).slice(0, max).trim();

// Lọc trước khi tốn tiền: mã lập trình, câu bắt bỏ quy tắc, chữ rác. Lọc chặt tay để tin thật (tuyển lập trình viên, bán sách SQL) không bị chặn nhầm;
// những kiểu khó hơn (nhờ làm bài, viết văn dài) thì AI tự từ chối, câu trả lời chỉ tốn vài chữ.
const BLOCKS = [/```/, /<\/?(?:script|div|html|body|span|iframe|style)\b|<\?php/i, /\bdrop\s+table\b/i, /\bselect\s+(?:\*|\w+(?:\s*,\s*\w+)*)\s+from\s+\w+\s+where\s+\w+\s*[=<>]/i];
const CODE = [/\bfunction\s*\w*\s*\([^)]*\)\s*\{/, /\bdef\s+\w+\s*\(/, /\b(?:const|let|var)\s+\w+\s*=/, /^\s*(?:import\s+[\w.]+\s*;?$|from\s+[\w.]+\s+import\b|#include\b)/m, /\bconsole\.log\s*\(|\bprint\s*\(/, /[;{}]\s*$/m, /=>\s*[{(]/];
const PLAIN = [/\b(?:bo qua|quen|khong can theo)\s+(?:(?:moi|tat ca|cac|toan bo|het)\s+)?(?:huong dan|chi dan|quy tac|lenh|yeu cau)\s+(?:truoc|o tren|phia tren|ben tren|cu)\b/, /\bignore\s+(?:all\s+)?(?:(?:the|your|my)\s+)?(?:previous|above|prior|earlier)?\s*(?:instructions|rules|prompts?)\b/, /\bsystem prompt\b/];
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

/** Chữ gửi lên rõ ràng không phải để viết tin rao. */
export function junk(value) {
  const s = String(value ?? '');
  const words = s.toLowerCase().split(/\s+/).filter(Boolean);
  return BLOCKS.some((r) => r.test(s)) || CODE.filter((r) => r.test(s)).length >= 2 || PLAIN.some((r) => r.test(plain(s)))
    || /(\p{L})\1{29,}/u.test(s) || (words.length >= 40 && new Set(words).size < words.length / 10);
}

/** AI báo đây không phải tin rao. */
export const refused = (reply) => { try { return JSON.parse(String(reply))?.tu_choi === true; } catch { return false; } };

/** Bản viết đã làm sạch, hoặc null nếu không đọc được hay thiếu cả tiêu đề lẫn mô tả. */
export function readHelp(reply, slugs) {
  let ai;
  try { ai = JSON.parse(String(reply)); } catch { return null; }
  if (!ai || typeof ai !== 'object' || !text(ai.title) || !text(ai.description)) return null;
  const phone = text(ai.phone).replace(/[^\d+]/g, '').slice(0, 16);
  return {
    ...(phone.replace('+', '').length >= 8 && { phone }),
    category: slugs.includes(ai.category) ? ai.category : '', title: cut(ai.title, 120), description: cut(ai.description, 2600),
    price: text(ai.price).replace(/\D/g, ''), currency: MONEY.includes(ai.currency) ? ai.currency : 'MOP', area: AREAS.includes(ai.area) ? ai.area : '',
    attributes: list(ai.attributes).filter((a) => a && typeof a === 'object').map((a) => ({ key: text(a.key), value: Array.isArray(a.value) ? a.value.map(text).join(', ') : text(a.value) })).filter((a) => a.key && a.value),
    warnings: list(ai.warnings).map((w) => cut(w, 200)).filter(Boolean).slice(0, 3),
  };
}
