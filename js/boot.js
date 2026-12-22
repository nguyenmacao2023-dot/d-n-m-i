// Nạp ngôn ngữ trước, rồi mới nạp ứng dụng: mọi module phía sau gọi t() được ngay từ lúc khởi tạo.
import { loadLanguage } from './core/i18n.js';

loadLanguage().then(() => import('./main.js'));
