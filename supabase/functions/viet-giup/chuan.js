// Model gọi qua nơi bán lại không bị ép theo khuôn: đọc JSON trong câu trả lời và chỉ giữ đúng những trường, kiểu mà web dùng.
const AREAS = ['', 'peninsula', 'taipa', 'cotai', 'coloane'];
const MONEY = ['MOP', 'HKD', 'CNY', 'USD', 'VND'];
const text = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');
const list = (v) => (Array.isArray(v) ? v : []);

/** Bản viết đã làm sạch, hoặc null nếu không đọc được hay thiếu cả tiêu đề lẫn mô tả. */
export function readHelp(reply, slugs) {
  let ai;
  try { ai = JSON.parse(String(reply)); } catch { return null; }
  if (!ai || typeof ai !== 'object' || !text(ai.title) || !text(ai.description)) return null;
  return {
    category: slugs.includes(ai.category) ? ai.category : '', title: text(ai.title), description: text(ai.description),
    price: text(ai.price).replace(/\D/g, ''), currency: MONEY.includes(ai.currency) ? ai.currency : 'MOP', area: AREAS.includes(ai.area) ? ai.area : '',
    attributes: list(ai.attributes).filter((a) => a && typeof a === 'object').map((a) => ({ key: text(a.key), value: Array.isArray(a.value) ? a.value.map(text).join(', ') : text(a.value) })).filter((a) => a.key && a.value),
    warnings: list(ai.warnings).map(text).filter(Boolean).slice(0, 3),
  };
}
