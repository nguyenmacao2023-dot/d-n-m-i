// Chế độ xem thử của "Thực đơn nhiều thứ tiếng": MỘT danh sách món mẫu cố định thay cho việc AI đọc ảnh, và thực đơn lưu ngay trên máy này. Không gọi AI, không gửi ảnh đi đâu.
// Giao diện ghi rõ đây là mẫu (isSample). Danh sách mẫu không đọc từ ảnh người dùng chọn.
import { t } from '../../core/i18n.js';
import { readStore, writeStore } from '../../core/storage.js';
import { touch } from '../../core/fresh.js';

const d = (vi, zh, en, id, tl) => ({ vi, zh, en, id, tl });
/** Câu trả lời mẫu, đúng khuôn của hàm thuc-don. Có một món giá viết khó đọc và một món Sen chưa chắc, để thấy cách đánh dấu. */
export const SAMPLE_ANSWER = {
  doc_duoc: true, tien: 'MOP',
  dong: [
    { loai: 'nhom', ten: 'Món chính', gia: '', chac: true, dich: d('Món chính', '主食', 'Main dishes', 'Hidangan utama', 'Pangunahing ulam') },
    { loai: 'mon', ten: 'Phở bò tái', gia: '45', chac: true, dich: d('Phở bò tái', '生牛肉河粉', 'Rice noodle soup with rare beef', 'Sup mi beras dengan daging sapi setengah matang', 'Sopas na pansit-bigas na may malasadong baka') },
    { loai: 'mon', ten: 'Bún chả Hà Nội', gia: '55', chac: true, dich: d('Bún chả Hà Nội', '河内烤肉米线', 'Hanoi rice vermicelli with grilled pork', 'Bihun dengan daging babi panggang', 'Bihon na may inihaw na baboy') },
    { loai: 'mon', ten: 'Cơm gà', gia: '50', chac: true, dich: d('Cơm gà', '鸡肉饭', 'Chicken rice', 'Nasi ayam', 'Kanin na may manok') },
    { loai: 'mon', ten: 'Gỏi cuốn tôm', gia: '', chac: false, dich: d('Gỏi cuốn tôm', '鲜虾米纸卷', 'Fresh spring rolls with shrimp', 'Lumpia segar isi udang', 'Sariwang lumpia na may hipon') },
    { loai: 'nhom', ten: 'Đồ uống', gia: '', chac: true, dich: d('Đồ uống', '饮品', 'Drinks', 'Minuman', 'Inumin') },
    { loai: 'mon', ten: 'Cà phê sữa đá', gia: '22', chac: true, dich: d('Cà phê sữa đá', '越南冰奶咖啡', 'Vietnamese iced milk coffee', 'Es kopi susu Vietnam', 'Malamig na kapeng Vietnamese na may gatas') },
    { loai: 'mon', ten: 'Trà chanh', gia: '18', chac: false, dich: d('Trà chanh', '柠檬茶', 'Lemon tea', 'Teh lemon', 'Tsaang may kalamansi') },
  ],
  khong_ro: ['Giá món “Gỏi cuốn tôm” bị nhòe, Sen không đọc được.', 'Dòng “Trà chanh” viết tay, Sen chưa chắc giá 18 hay 16.'],
};

const tr = (x) => ({ vi: x.vi, 'zh-CN': x.zh, en: x.en, id: x.id, tl: x.tl });
/** Thực đơn có sẵn của quán mẫu "Phở Việt Nam", để mở trang công khai là thấy ngay (đúng ảnh mẫu đã duyệt). */
const SEEDED = { 'pho-viet-nam': { currency: 'MOP', checkedAt: '2026-12-28T04:00:00.000Z', items: SAMPLE_ANSWER.dong.filter((x) => x.loai === 'mon' && x.gia && x.chac).map((x) => ({ k: 'm', n: x.ten, p: Number(x.gia), t: tr(x.dich), ...(x.ten.startsWith('Bún chả') && { heo: true }) })) } };

const KEY = 'thuc-don';
const all = () => ({ ...SEEDED, ...readStore(KEY, {}) });
const put = (map) => { touch(); if (!writeStore(KEY, map)) throw new Error(t('error.storage')); };

export const get = async (storeId) => all()[storeId] ?? null;

const pause = (signal) => new Promise((done, stop) => { const timer = setTimeout(done, 700); signal?.addEventListener('abort', () => { clearTimeout(timer); stop(new DOMException('Đã dừng', 'AbortError')); }, { once: true }); });
export async function scan(_storeId, _photos, signal) {
  await pause(signal); // để thấy được trạng thái "Sen đang đọc"
  return { answer: SAMPLE_ANSWER, isSample: true };
}

export async function save(storeId, menu) { put({ ...readStore(KEY, {}), [storeId]: { ...menu, checkedAt: new Date().toISOString() } }); }
/** Xóa: ghi null đè lên, để quán mẫu có sẵn thực đơn cũng xóa được. */
export async function drop(storeId) { put({ ...readStore(KEY, {}), [storeId]: null }); }
