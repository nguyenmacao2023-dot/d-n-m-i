// Kiểm tra lừa đảo ở chế độ Xem thử: vài số mẫu RÕ RÀNG LÀ GIẢ (toàn số 0), lời báo chỉ lưu trên máy này và không gửi đi đâu.
import { t } from '../../core/i18n.js';
import { readStore, writeStore } from '../../core/storage.js';

/** Số mẫu. Số thứ ba có hai người báo: dưới ngưỡng nên không hiện cảnh báo, đúng như database thật. */
export const DEMO_SCAMS = {
  '+85360000000': { count: 4, kinds: ['coc', 'chuyen-khoan'] },
  '+84900000000': { count: 3, kinds: ['phi-viec'] },
  '+85360000001': { count: 2, kinds: ['hang'] },
};
const KEY = 'scamDemo';
const mine = () => readStore(KEY, []);
export async function check(phone) {
  const found = DEMO_SCAMS[phone];
  return { count: found?.count ?? 0, kinds: found?.kinds ?? [], days: 90, mine: mine().includes(phone) };
}
export async function report({ phone }) {
  if (mine().includes(phone)) throw new Error(t('scam.err.twice'));
  writeStore(KEY, [...mine(), phone].slice(-50));
}
export async function dispute() { /* Xem thử: không gửi đi đâu */ }
export const adminList = async () => null;
export const review = async () => {};
export const resolve = async () => {};
