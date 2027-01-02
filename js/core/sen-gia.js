// Nhận diện câu hỏi mặt bằng giá phòng trọ và lương việc làm cho Sen.
// Viết hẹp: không cướp câu hỏi lương tối thiểu theo luật, câu hỏi cách làm hay tìm tin thường.
import { fold } from './format.js';
import { AREA_ALIASES } from '../data/tu-dong-nghia.js';

const HOW = /\b(lam sao|lam the nao|cach|o dau|cho nao|toi thieu|thap nhat|theo luat|luat)\b/;
const BENCH = /\b(mat bang|trung binh|tam bao nhieu|khoang bao nhieu|gia chung|gia pho bien|thuong bao nhieu|binh quan|luong chung|gia thue.*bao nhieu|thue.*tam bao nhieu)\b/;
const ROOM_WORD = /\b(phong|tro|o ghep|giuong|can ho|nha tro|thue phong)\b/;
const JOB_WORD = /\b(luong|phu bep|dau bep|phuc vu|don phong|giup viec|bao ve|xay dung|ban hang|lam dep|nail|viec lam)\b/;

const ROOM_TYPES = [
  ['Phòng riêng', /\bphong rieng\b/],
  ['Ở ghép', /\b(o ghep|share phong|ghep phong)\b/],
  ['Căn hộ', /\bcan ho\b/],
  ['Giường đơn', /\bgiuong( don)?\b/],
];

const JOB_MAP = [
  ['bep', 'phu bep', /\b(phu bep|dau bep|bep)\b/],
  ['phuc-vu', 'phuc vu', /\b(phuc vu|boi ban|waiter)\b/],
  ['don-phong', 'don phong', /\b(don phong|buong phong)\b/],
  ['giup-viec', 'giup viec', /\b(giup viec|tap vu)\b/],
  ['bao-ve', 'bao ve', /\bbao ve\b/],
  ['xay-dung', 'xay dung', /\b(xay dung|tho ho|cong trinh)\b/],
  ['ban-hang', 'ban hang', /\bban hang\b/],
  ['lam-dep', 'lam dep', /\b(lam dep|nail|lam mong|spa)\b/],
];

const areaIn = (said, raw) => {
  for (const [id, aliases] of Object.entries(AREA_ALIASES)) {
    if (aliases.some((a) => {
      const k = fold(a).replace(/[^a-z0-9]+/g, ' ').trim();
      return k ? (new RegExp(`\\b${k}\\b`).test(said) || (/[\p{Script=Han}]/u.test(a) && raw.includes(a))) : false;
    })) return id;
  }
  return '';
};

/**
 * Trả về { kind: 'room'|'job', area, roomType?, job?, keyword? } hoặc null.
 */
export function marketAsked(text) {
  const raw = String(text ?? '').toLowerCase();
  const said = fold(text).replace(/[^a-z0-9]+/g, ' ').trim();
  if (!said || said.split(' ').length > 18 || HOW.test(said) || !BENCH.test(said)) return null;
  const area = areaIn(said, raw);
  if (ROOM_WORD.test(said)) {
    const roomType = ROOM_TYPES.find(([, re]) => re.test(said))?.[0] ?? '';
    return { kind: 'room', area, roomType };
  }
  if (JOB_WORD.test(said)) {
    const hit = JOB_MAP.find(([, , re]) => re.test(said));
    return { kind: 'job', area, job: hit?.[0] ?? '', keyword: hit?.[1] ?? '' };
  }
  return null;
}
