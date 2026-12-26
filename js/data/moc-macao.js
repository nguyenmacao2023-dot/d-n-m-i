// Mốc người Việt hay nhắc trong tin rao, để gắn vị trí mà không phải đoán tọa độ. Thêm mốc: tên hiện ra, các cách gọi (viết không dấu), khu vực, [vĩ độ, kinh độ].
import { ZONES } from './khu-vuc.js';

const LANDMARKS = [
  ['Chợ Đỏ (Hồng Cai Sỉ)', ['cho do', 'hong cai si', 'hong gai si', '紅街市'], 'peninsula', [22.2059, 113.5452]],
  ['Vòng xoay Ba Ngọn Đèn', ['ba den', '3 den', 'ba ngon den', '3 ngon den', '三盞燈'], 'peninsula', [22.202874, 113.545933]],
];
/** Mốc cụ thể đứng trước khu rộng. */
export const PLACE_MARKS = [...LANDMARKS, ...ZONES.filter((z) => z.id !== 'khu-a').map((z) => [z.vi, [z.vi, z.pt.split(' / ')[0], z.zh], z.area, z.at])];
