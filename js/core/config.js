// Cấu hình tập trung. Không đặt secret key hoặc service_role key ở đây:
// mọi thứ trong thư mục js/ đều công khai với người xem trang.
export const CONFIG = {
  appName: 'Chợ Tốt Macao',
  tagline: 'Kết nối cộng đồng Việt tại Macao',
  timeZone: 'Asia/Macau',
  pageSize: 6,
  dataSource: 'sample', // Giai đoạn 2 sẽ thêm 'supabase'
};

export const CURRENCIES = ['MOP', 'VND', 'HKD', 'CNY', 'USD'];

export const AREAS = [
  { id: 'peninsula', name: 'Bán đảo Macao', short: 'Bán đảo' },
  { id: 'taipa', name: 'Taipa' },
  { id: 'cotai', name: 'Cotai' },
  { id: 'coloane', name: 'Coloane' },
];
export const shortAreaName = (id) => { const a = AREAS.find((x) => x.id === id); return a?.short ?? a?.name ?? 'Macao'; };
export const areaName = (id) => AREAS.find((a) => a.id === id)?.name ?? 'Macao';
