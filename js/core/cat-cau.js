// Cắt câu trả lời thành từng đoạn ngắn để tạo tiếng lần lượt: đoạn đầu xong là đọc ngay, khỏi chờ cả bài.
const SHORT = 24; // ngắn hơn thì gộp với câu sau trong cùng dòng, kẻo nghe cụt lủn
const LONG = 200;

export function cut(text) {
  const out = [];
  for (const line of text.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').split('\n')) {
    let held = '';
    // Dấu chấm sau số ("1. Phòng…", "3.200") không phải hết câu.
    for (const piece of line.split(/(?<=[^\d\s][.!?…]["”)]?)\s+/)) {
      held = held ? `${held} ${piece}` : piece;
      if (held.length >= SHORT) { out.push(held); held = ''; }
    }
    if (held) out.push(held);
  }
  return out.flatMap(split).map((s) => s.trim()).filter((s) => /[\p{L}\d]/u.test(s));
}
/** Câu quá dài: cắt ở dấu phẩy gần nhất, không có thì ở khoảng trắng. */
function split(text) {
  if (text.length <= LONG) return [text];
  const head = text.slice(0, LONG);
  const at = Math.max(head.lastIndexOf(', ') + 1, head.lastIndexOf('; ') + 1) || head.lastIndexOf(' ') || LONG;
  return [text.slice(0, at), ...split(text.slice(at).trim())];
}
