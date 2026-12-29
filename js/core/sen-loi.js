// Chỉnh lời AI viết trước khi hiện: đổi phiên âm tiếng Quảng sang chữ Việt, nhận ra lời hứa suông.
import { nearVi } from './jyutping.js';

const SOUND = '(?:(?:gw|kw|ng|[bpmfdtnlgkhwzcsj])?(?:aa|a|eoi|eo|e|i|oe|o|yu|u)(?:ng|[iumnptk])?|m|ng)[1-6]';
const ONE = `(?<![\\p{L}\\d])${SOUND}(?![\\p{L}\\d])`;
// Trong ngoặc thì một chữ cũng đổi; ngoài ngoặc phải từ hai chữ liền nhau, kẻo "phòng a2" cũng bị đổi.
const RUNS = new RegExp(`(?<=\\()${ONE}(?:[ ,]+${ONE})*(?=\\))|${ONE}(?:[ ,]+${ONE})+`, 'gu');
/** "牙痛 (ngaa4 tung3)" → "牙痛 (ngà thung)". */
export const readSounds = (text) => text.replace(RUNS, nearVi);

const PROMISE = /(?<!\p{L})(?:(?:để|cho) Sen (?:coi|xem|tìm|kiếm|tra|dò|chỉ)|Sen (?:coi|xem|tìm|kiếm|tra|dò|chỉ) (?:giùm|giúp|dùm|thử|liền|chỗ|cho|đường|bạn|mấy))(?!\p{L})(.*)$/isu;
const ASKING = /\?|(?<!\p{L})(?:nào|đâu|gì|mấy)(?:,| thì)? (?:nói|kể|cho|nhắn) Sen|(?<!\p{L})(?:nói|kể|cho) Sen (?:nghe|biết)|(?<!\p{L})(?:muốn|cần) [^.?!]*thì Sen(?!\p{L})/iu;
/** AI nói "để Sen tìm cho" rồi hết câu, mà không hỏi lại gì: nếu nó cũng không ghi gì để tra thì ứng dụng phải tự tra theo lời người hỏi. */
export function emptyPromise(said) {
  const text = said.normalize('NFC');
  const left = text.match(PROMISE)?.[1];
  return left !== undefined && left.length < 70 && !ASKING.test(text);
}
