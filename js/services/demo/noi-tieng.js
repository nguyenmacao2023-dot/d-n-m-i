// "Tiếng nói được ở đây" ở chế độ Xem thử: chỉ lưu trên máy này, không gửi đi đâu và không ai duyệt.
// SAMPLE là dữ liệu thử nghiệm gắn cho NƠI MẪU của js/data/map-demo.js (không nơi nào có thật), để người xem thử thấy bộ lọc theo tiếng chạy thế nào.
import { readStore, writeStore } from '../../core/storage.js';
import { t } from '../../core/i18n.js';

const KEY = 'tongues-demo';
const SAMPLE = { 'mau-quan-an-2': ['id', 'en'], 'mau-dich-vu-1': ['tl', 'en', 'zh'] };
const all = () => { const v = readStore(KEY, {}); return { ...SAMPLE, ...(v && typeof v === 'object' && !Array.isArray(v) ? v : {}) }; };
export async function list() { return { stores: [], places: Object.entries(all()).map(([id, tongues]) => ({ id, tongues })) }; }
export async function at(kind, id) { return all()[id] ?? []; }
export async function put(kind, id, tongues) {
  if (!writeStore(KEY, { ...readStore(KEY, {}), [id]: tongues })) throw new Error(t('error.storage'));
  return tongues;
}
