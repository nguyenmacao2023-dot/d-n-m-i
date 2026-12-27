// Ai đang rao, rao cho ai. "Anh chị nào có nhu cầu tìm việc alo em" là lời của người TUYỂN, không phải người đi tìm việc.
// Dùng chung cho web (quick-rules.js) và các bot viết bài (viet-tin, viet-giup). Chỉ kết luận khi câu nói rõ, còn lại trả về ''.
import { SEEKING } from '../data/categories.js';

const L = '(?<![\\p{L}\\d])';
const R = '(?![\\p{L}\\d])';
// Lời gọi người khác: "anh chị nào", "bạn nào", "ai".
const CALL = `${L}(?:(?:anh chị em|anh chị|chị em|anh em|cô chú|mọi người|các bạn|anh|chị|bạn|em|cô|chú|mn|ace|ac|a/c|người|nhà) nào|ai)${R}[^.!?;\\n]{0,60}?`;
const NEED = `${L}(?:cần|muốn|có nhu cầu|có ý định|đang)${R}(?: (?:đi|được|cần|muốn))?`;
const rule = (tail) => new RegExp(`${CALL}(?:${tail})${R}`, 'iu');
const JOB = [rule(`${NEED} (?:tìm (?:việc|công việc)|kiếm việc|xin việc|việc|đi làm|làm(?! (?:gì|sao)))`), rule(`${NEED} (?:người|tìm người|tuyển|thuê người|nhân viên)|${L}có (?:việc|chỗ làm|công việc)|${L}tuyển`)];
const ROOM = [rule(`${NEED} (?:thuê|tìm (?:phòng|trọ|nhà|chỗ ở|giường)|phòng|trọ|giường|ở ghép|chỗ ở)`), rule(`${L}(?:có|dư|còn|trống) (?:phòng|giường|nhà|chỗ)|${L}cho thuê`)];
const GOODS = [rule(`${NEED} (?:mua|lấy|đặt|order)`), rule(`${L}(?:có|muốn|cần|đang) (?:bán|pass|thanh lý|nhượng|để lại)`)];
const RULES = { 'viec-lam': JOB, 'tim-tro': ROOM };

/** 'co': người đăng có việc, có phòng, có hàng. 'can': người đăng đang đi tìm. '': câu không nói rõ. */
export function direction(text, category) {
  const said = String(text ?? '').normalize('NFC').replace(/[ \t]+/g, ' ');
  const [own, want] = (RULES[category] ?? GOODS).map((re) => re.test(said));
  return own === want ? '' : own ? 'co' : 'can';
}

/** Bài viết ra là tin đi tìm hay không, theo ô loại tin và theo tiêu đề. */
const seeks = (post) => (post.attributes ?? []).some((a) => SEEKING.some(([key, values]) => key === a.key && values.includes(a.value)));
const TITLE = /^(?:(?:mình|em|tôi) )?(?:đang )?(?:tìm việc|xin việc|cần việc|cần thuê(?! người)|tìm phòng|tìm trọ|cần mua|muốn mua)(?!\p{L})/iu;
/** Bài viết ngược chiều với lời gốc thì trả về chiều đúng, không thì ''. claimed: chiều AI tự khai, dùng khi luật không chắc. */
export function flipped(post, source, claimed = '') {
  const kinds = { 'viec-lam': 1, 'tim-tro': 1 };
  const right = direction(source, post.category) || (kinds[post.category] && ['co', 'can'].includes(claimed) ? claimed : '');
  if (right === 'co') return seeks(post) || TITLE.test(post.title ?? '') ? right : '';
  if (right === 'can') return kinds[post.category] && !seeks(post) ? right : '';
  return '';
}

export const SIDE = {
  co: 'Người đăng là bên CÓ (đang tuyển người, cho thuê, bán), gọi những ai đang cần thì liên hệ. Không phải người đi tìm.',
  can: 'Người đăng là bên CẦN (đang tìm việc, tìm phòng, muốn mua), hỏi xem ai có. Không phải người tuyển hay người cho thuê.',
};
export const SIDE_NOTE = 'Sen chưa chắc người đăng đang cần hay đang có (tuyển người hay tìm việc, cho thuê hay cần thuê). Xem lại bài gốc.';
export const SIDE_ASK = { 'viec-lam': 'Chào bạn, bạn đang tuyển người hay đang tìm việc ạ? Mình hỏi để đăng cho đúng.', 'tim-tro': 'Chào bạn, bạn đang cho thuê hay đang cần thuê ạ? Mình hỏi để đăng cho đúng.' };
export const sideAsk = (category) => SIDE_ASK[category] ?? 'Chào bạn, bạn đang muốn bán hay muốn mua ạ? Mình hỏi để đăng cho đúng.';
