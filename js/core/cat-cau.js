// Cắt câu trả lời thành từng đoạn ngắn để tạo tiếng lần lượt: đoạn đầu xong là đọc ngay, khỏi chờ cả bài.
const SHORT = 24; // ngắn hơn thì gộp với câu sau trong cùng dòng, kẻo nghe cụt lủn
const LONG = 200;
const FIRST = 60; // câu đầu dài hơn chừng này thì đọc trước vế đầu, người nghe khỏi đợi tạo tiếng cả câu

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
  if (out.length) out.splice(0, 1, ...opening(out[0].trim()));
  return out.flatMap(split).map((s) => s.trim()).filter((s) => /[\p{L}\d]/u.test(s));
}
function opening(text) {
  const at = text.length > FIRST ? text.slice(SHORT).search(/[,;:] /) + 1 : 0;
  return at && text.length - SHORT - at > 12 ? [text.slice(0, SHORT + at), text.slice(SHORT + at)] : [text];
}
/** Câu quá dài: cắt ở dấu phẩy gần nhất, không có thì ở khoảng trắng. */
function split(text) {
  if (text.length <= LONG) return [text];
  const head = text.slice(0, LONG);
  const at = Math.max(head.lastIndexOf(', ') + 1, head.lastIndexOf('; ') + 1) || head.lastIndexOf(' ') || LONG;
  return [text.slice(0, at), ...split(text.slice(at).trim())];
}
/** Chừng này mili giây thì chắc chắn đã đọc xong. Đo giọng Sen: 0,12 giây mỗi chữ cái, còn cộng lúc chờ tạo tiếng; tính thiếu thì micro mở lại khi Sen còn nói, Sen nghe chính mình. */
export const readingTime = (text) => 12000 + text.length * 200;
