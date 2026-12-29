// Chỉnh lời AI viết trước khi hiện: đổi phiên âm tiếng Quảng sang chữ Việt, nhận ra lời hứa suông.
import { nearVi } from './jyutping.js';

const SOUND = '(?:(?:gw|kw|ng|[bpmfdtnlgkhwzcsj])?(?:aa|a|eoi|eo|e|i|oe|o|yu|u)(?:ng|[iumnptk])?|m|ng)[1-6]';
const ONE = `(?<![\\p{L}\\d])${SOUND}(?![\\p{L}\\d])`;
// Trong ngoặc thì một chữ cũng đổi; ngoài ngoặc phải từ hai chữ liền nhau, kẻo "phòng a2" cũng bị đổi.
const RUNS = new RegExp(`(?<=\\()${ONE}(?:[ ,]+${ONE})*(?=\\))|${ONE}(?:[ ,]+${ONE})+`, 'gu');
/** "牙痛 (ngaa4 tung3)" → "牙痛 (ngà thung)". */
export const readSounds = (text) => text.replace(/\s*\[\d\]/g, '').replace(RUNS, nearVi); // [1] là số tài liệu gửi kèm, người đọc không cần thấy

const DENIAL = /^(?:dạ,? |tiếc quá,? )?sen (?:chưa|không|hổng|hông) (?:có|rõ|thấy|biết|dám|chắc|nắm|tìm)(?!\p{L})/iu;
/** Kết quả hiện ngay dưới lời AI: bỏ câu "Sen chưa có danh sách…" (và câu mời "Bạn muốn Sen tìm không?" theo sau) kẻo trái với kết quả. */
export function withoutDenial(reply) {
  const parts = reply.normalize('NFC').match(/[^.!?]+(?:[.!?]+|$)\s*/gu) ?? [];
  if (!parts.some((p) => DENIAL.test(p.trim()))) return reply;
  return parts.filter((p) => !DENIAL.test(p.trim()) && !/^bạn muốn sen .*\?\s*$/iu.test(p.trim())).join('').trim();
}
const PROMISE = /(?<!\p{L})(?:(?:để|cho) Sen (?:coi|xem|tìm|kiếm|tra|dò|chỉ)|Sen (?:coi|xem|tìm|kiếm|tra|dò|chỉ) (?:giùm|giúp|dùm|thử|liền|chỗ|cho|đường|bạn|mấy))(?!\p{L})(.*)$/isu;
const ASKING = /\?|(?<!\p{L})(?:nào|đâu|gì|mấy)(?:,| thì)? (?:nói|kể|cho|nhắn) Sen|(?<!\p{L})(?:nói|kể|cho) Sen (?:nghe|biết)|(?<!\p{L})(?:muốn|cần) [^.?!]*thì Sen(?!\p{L})/iu;
/** AI nói "để Sen tìm cho" rồi hết câu, mà không hỏi lại gì: nếu nó cũng không ghi gì để tra thì ứng dụng phải tự tra theo lời người hỏi. */
export function emptyPromise(said) {
  const text = said.normalize('NFC');
  const left = text.match(PROMISE)?.[1];
  return left !== undefined && left.length < 70 && !ASKING.test(text);
}
