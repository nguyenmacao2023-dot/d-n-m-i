// Câu hỏi soạn sẵn khi nhắn người đăng tin lần đầu. Trả về khóa chữ trong js/i18n; bấm vào thì câu chỉ nằm trong ô nhập, người dùng tự gửi.
import { getCategory, isFree, isWanted } from './categories.js';

const SERVICE = ['sua-chuyen-nha', 'gui-do', 've-may-bay', 'lam-dep', 'gui-tien', 'suc-khoe', 'giay-to-dich-vu'];

export function questionsFor(l) {
  if (l.category === 'tim-tro') return isWanted(l) ? ['ask.wantStill', 'ask.wantHave'] : ['ask.roomFree', 'ask.roomSee', 'ask.roomCost'];
  if (l.category === 'viec-lam') return isWanted(l) ? ['ask.seekStill', 'ask.seekWhen'] : ['ask.jobOpen', 'ask.jobHours', 'ask.jobPermit'];
  if (isWanted(l)) return ['ask.needStill', SERVICE.includes(l.category) ? 'ask.needDo' : 'ask.needHave'];
  if (SERVICE.includes(l.category)) return ['ask.serviceOpen', 'ask.serviceCost'];
  if (!getCategory(l.category)?.availability) return ['ask.still'];
  return ['ask.goodsLeft', ...(isFree(l) || !l.price ? [] : ['ask.goodsLess']), 'ask.goodsWhere'];
}
