// Cấu hình tập trung. Không đặt secret key hoặc service_role key ở đây:
// mọi thứ trong thư mục js/ đều công khai với người xem trang.
import { t, lang } from './i18n.js';
import { readStore } from './storage.js';
export const CONFIG = {
  appName: 'Chợ Tốt Macao',
  tagline: t('app.tagline'),
  timeZone: 'Asia/Macau',
  pageSize: 6,
};

// Khóa publishable được phép công khai: mọi quyền do RLS trong database quyết định.
// Máy lập trình và bản Preview theo nhánh dùng dự án thử nghiệm CHỢ MACAO STAGING. Mọi địa chỉ khác, kể cả tên miền thêm sau này, dùng dự án thật CHỢ MACAO.
export const isStagingHost = (host = '') => /^(localhost|127\.0\.0\.1|\[::1\])$|-git-(?!main-)[a-z0-9-]+\.vercel\.app$/.test(host);
export const isStaging = isStagingHost(globalThis.location?.hostname);
export const PROJECTS = {
  live: ['https://oblkqkabncxrkmldsckv.supabase.co', 'sb_publishable_6872Y3Nku_u7YNSCLwxslQ_Gkx6E5Qq'],
  staging: ['https://orxwmpcytgmdqzpwbwqy.supabase.co', 'sb_publishable_edrxlf1Qpw42mrqNYZbtPQ_NrhvZzsp'],
};
export const [SUPABASE_URL, SUPABASE_KEY] = isStaging ? PROJECTS.staging : PROJECTS.live;

// Gọi thoại: máy chủ STUN chỉ cho mỗi máy biết địa chỉ mạng của chính nó, không chuyển tiếng nói. Một số mạng còn cần máy chủ trung chuyển (TURN), hiện chưa có; xem docs/GOI-THOAI.md.
export const ICE_SERVERS = [{ urls: 'stun:stun.cloudflare.com:3478' }];

// Trang tĩnh, đọc được cả khi không chạy JavaScript. Mỗi ngôn ngữ một mục trong trang.
export const PRIVACY_URL = `quyen-rieng-tu.html#${lang === 'zh-CN' ? 'zh' : lang}`;

// Chế độ xem thử: toàn bộ là dữ liệu mẫu, chỉ lưu trên máy, không bao giờ trộn với dữ liệu thật.
export const isDemo = readStore('demo', false) === true;
// Nút vào xem thử chỉ có ở máy lập trình và bản Preview; người dùng thật không bị dẫn vào chợ mẫu.
export const canTryDemo = !isDemo && /^(localhost|127\.|\[::1\])|-git-.*\.vercel\.app$/.test(globalThis.location?.hostname ?? '');

export const CURRENCIES = ['MOP', 'VND', 'HKD', 'CNY', 'USD'];

export const AREAS = [
  { id: 'peninsula', name: t('area.peninsula'), short: t('area.peninsula.short') },
  { id: 'taipa', name: t('area.taipa') },
  { id: 'cotai', name: t('area.cotai') },
  { id: 'coloane', name: t('area.coloane') },
];
export const shortAreaName = (id) => { const a = AREAS.find((x) => x.id === id); return a?.short ?? a?.name ?? t('area.all'); };
export const areaName = (id) => AREAS.find((a) => a.id === id)?.name ?? t('area.all');
