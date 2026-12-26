// Câu hỏi quen thì Sen đáp ngay trên máy, khỏi chờ AI. Chỉ nhận câu ngắn khớp đúng một việc; còn lại để AI trả lời.
import { fold } from './format.js';

// So trên chữ đã bỏ dấu.
const RULES = {
  bus: /\bxe (buyt|bus)\b/,
  map: /\b(xem|mo) ban do\b/,
  rent: /\b(tim|kiem|muon thue|can thue) (phong|nha)\b/,
  job: /\b(tim|xin|kiem) viec\b/,
  post: /\b(dang tin|muon ban|cho thue|tuyen nguoi)\b/,
  money: /\bty gia\b/,
  phrase: /\btieng quang\b/,
  lang: /\bdoi (ngon ngu|tieng)\b/,
  pass: /\bquen mat khau\b/,
};
// Đang gặp trục trặc hay muốn làm ngược lại thì phải để AI đọc kỹ.
const HARD = /\b(khong|chua|loi|xoa|sua|go|huy|lua|bao cao|mat tin|bien mat|het|da|nguoi ta)\b/;

export function quickTopic(text) {
  const said = fold(text).replace(/[^a-z0-9]+/g, ' ').trim();
  if (said.split(' ').length > 12 || HARD.test(said)) return null;
  const found = Object.keys(RULES).filter((id) => RULES[id].test(said));
  return found.length === 1 ? found[0] : null;
}
