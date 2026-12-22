// Cấu hình tập trung. Không đặt secret key hoặc service_role key ở đây:
// mọi thứ trong thư mục js/ đều công khai với người xem trang.
import { t } from './i18n.js';
export const CONFIG = {
  appName: 'Chợ Tốt Macao',
  tagline: t('app.tagline'),
  timeZone: 'Asia/Macau',
  pageSize: 6,
  dataSource: 'sample', // Giai đoạn 2 sẽ thêm 'supabase'
};

export const CURRENCIES = ['MOP', 'VND', 'HKD', 'CNY', 'USD'];

export const AREAS = [
  { id: 'peninsula', name: t('area.peninsula'), short: t('area.peninsula.short') },
  { id: 'taipa', name: t('area.taipa') },
  { id: 'cotai', name: t('area.cotai') },
  { id: 'coloane', name: t('area.coloane') },
];
export const shortAreaName = (id) => { const a = AREAS.find((x) => x.id === id); return a?.short ?? a?.name ?? t('area.all'); };
export const areaName = (id) => AREAS.find((a) => a.id === id)?.name ?? t('area.all');
