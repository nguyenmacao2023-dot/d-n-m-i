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

/** Người ta đang hỏi về dữ liệu nào? null: không phải câu hỏi dữ liệu. */
export function dataKind(text) {
  const said = fold(text).replace(/[^a-z0-9]+/g, ' ').trim();
  const typed = text.toLowerCase();
  // Đang hỏi cách làm, hay muốn đăng tin: không phải hỏi dữ liệu.
  if (/\b(lam sao|lam the nao|cach|cho thue|dang tin|dang bai)\b/.test(said) || /đăng|sửa|xóa/.test(typed)) return null;
  if (/\b(thoi tiet|troi (mua|nang|nong|lanh|the nao)|bao so|nhiet do|may do)\b/.test(said) || /mưa|nóng không|lạnh không/.test(typed)) return 'weather';
  if (/\b(le gi|le tet|ngay le|nghi le|co le|tet|am lich|ngay ram|mung may)\b/.test(said)) return 'holiday';
  if (/\b(quan an|nha hang|quan pho|quan com|quan bun|an gi|an o dau|cho an|an ngon|doi bung)\b/.test(said)) return 'food';
  if (/\b(phong tro|nha tro|co tro|tro gi|tim tro|o ghep|tim phong|thue phong|thue nha)\b/.test(said)) return 'room';
  if (/\b(viec lam|tim viec|co viec gi|tuyen nguoi nao)\b/.test(said)) return 'job';
  return null;
}
