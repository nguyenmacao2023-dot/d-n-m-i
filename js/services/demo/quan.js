// Báo cáo tuần và nhận quán ở chế độ Xem thử. Số liệu là SỐ MẪU của một quán mẫu; yêu cầu nhận quán chỉ lưu trên máy này, không gửi đi đâu và không ai duyệt.
import { t } from '../../core/i18n.js';
import { macaoToday } from '../../core/format.js';
import { dayBefore } from '../../core/bao-cao-quan.js';
import { STORES } from '../../data/sample.js';
import { own, save } from './local.js';
import { listMyStores, getStore } from './marketplace.js';

/** Quán mẫu để người xem thử thấy một báo cáo có số: quán đầu tiên của dữ liệu mẫu. */
const SAMPLE = STORES[0].id;
export async function myShops() {
  const stores = await listMyStores();
  return { stores, sample: stores.length ? null : await getStore(SAMPLE) };
}
/* 14 ngày số mẫu, cố định để ảnh chụp và bài thử không đổi theo ngày: tuần này 132 lượt xem, 18 bấm gọi, 7 hỏi đường. Quán tự mở trong Xem thử thì chưa có ai xem. */
const VIEWS = [9, 11, 8, 12, 10, 13, 14, 14, 17, 16, 19, 21, 22, 23];
const CALLS = [1, 1, 0, 2, 1, 2, 2, 2, 3, 2, 3, 3, 2, 3];
const WAYS = [0, 1, 0, 1, 0, 1, 1, 1, 1, 0, 1, 2, 1, 1];
export async function statRows(storeId) {
  if (storeId !== SAMPLE) return [];
  const today = macaoToday();
  return VIEWS.map((views, i) => ({ day: dayBefore(today, 13 - i), views, contacts: CALLS[i], directions: WAYS[i], langs: { vi: Math.round(views * 0.58), id: Math.round(views * 0.24), 'zh-CN': Math.round(views * 0.18) } }));
}

const KEY = 'claimDemo';
const mine = () => own(KEY, []);
export async function state(placeId) { return { claimed: false, storeId: null, mine: mine().includes(placeId) ? { status: 'pending', reply: '' } : null }; }
export async function claim({ placeId, phone }) {
  if (!phone) throw new Error(t('claim.err.phone'));
  if (mine().includes(placeId)) throw new Error(t('claim.err.twice'));
  save(KEY, [...mine(), placeId].slice(-20));
}
export async function drop(placeId) { save(KEY, mine().filter((id) => id !== placeId)); }
export const adminList = async () => null;
export const review = async () => true;
