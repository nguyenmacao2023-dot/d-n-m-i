// Cấu hình tập trung. Không đặt secret key hoặc service_role key ở đây:
// mọi thứ trong thư mục js/ đều công khai với người xem trang.
import { t, lang } from './i18n.js';
import { readStore } from './storage.js';
export const CONFIG = {
  appName: 'Chợ Việt Macao',
  tagline: t('app.tagline'),
  timeZone: 'Asia/Macau',
  pageSize: 6,
};

// Khóa publishable được phép công khai: mọi quyền do RLS trong database quyết định.
export const PROJECTS = {
  live: ['https://oblkqkabncxrkmldsckv.supabase.co', 'sb_publishable_6872Y3Nku_u7YNSCLwxslQ_Gkx6E5Qq'],
  staging: ['https://orxwmpcytgmdqzpwbwqy.supabase.co', 'sb_publishable_edrxlf1Qpw42mrqNYZbtPQ_NrhvZzsp'],
};
// Chỉ các tên máy viết đúng nguyên văn ở đây mới được nối database. Địa chỉ khác, kể cả địa chỉ Vercel có mã ngẫu nhiên, nhánh khác và tên miền thêm sau này, không nối vào đâu cả.
// Thêm tên miền chính thức: thêm ở đây và ở đầu js/boot.js (lớp chặn thứ hai, do trình duyệt thi hành).
export const HOSTS = {
  'd-n-m-i-tau.vercel.app': 'live',
  'd-n-m-i-git-preview-ui-nguyenmacao.vercel.app': 'staging',
  localhost: 'staging', '127.0.0.1': 'staging', '[::1]': 'staging',
};
/** Trả về { name, url, key }. Tên máy lạ, thiếu cấu hình, hoặc bản thử trỏ nhầm sang dự án thật thì tất cả đều trống. */
export function databaseFor(host, projects = PROJECTS) {
  const name = Object.hasOwn(HOSTS, host ?? '') ? HOSTS[host] : '';
  const [url = '', key = ''] = (name && projects[name]) || [];
  const isReady = /^https:\/\/[a-z]{20}\.supabase\.co$/.test(url) && /^sb_publishable_\w/.test(key) && (name === 'live' || url !== PROJECTS.live[0]);
  return isReady ? { name, url, key } : { name: '', url: '', key: '' };
}
export const { name: ENVIRONMENT, url: SUPABASE_URL, key: SUPABASE_KEY } = databaseFor(globalThis.location?.hostname);

// Gọi thoại: máy chủ STUN chỉ cho mỗi máy biết địa chỉ mạng của chính nó, không chuyển tiếng nói. Cổng 443 dành cho mạng chặn cổng lạ.
// Máy chủ trung chuyển (TURN) cần mã dùng tạm nên do Edge Function "turn" cấp, không ghi ở đây; xem docs/GOI-THOAI.md.
export const ICE_SERVERS = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.cloudflare.com:443'] }];

// Trang tĩnh, đọc được cả khi không chạy JavaScript. Mỗi ngôn ngữ một mục trong trang.
export const PRIVACY_URL = `quyen-rieng-tu.html#${lang === 'zh-CN' ? 'zh' : lang}`;

// Chế độ xem thử: toàn bộ là dữ liệu mẫu, chỉ lưu trên máy, không bao giờ trộn với dữ liệu thật.
// Bản bấm thử giao diện (nhánh dem-macao): địa chỉ này không nối database nào, nên luôn chạy bằng dữ liệu mẫu.
export const PROTOTYPE_HOST = 'd-n-m-i-git-dem-macao-nguyenmacao.vercel.app';
export const isPrototype = globalThis.location?.hostname === PROTOTYPE_HOST;
export const isDemo = isPrototype || readStore('demo', false) === true;
// Nút vào xem thử chỉ có ở máy lập trình và bản Preview; người dùng thật không bị dẫn vào chợ mẫu.
export const canTryDemo = !isDemo && ENVIRONMENT === 'staging';

export const CURRENCIES = ['MOP', 'VND', 'HKD', 'CNY', 'USD'];

export const AREAS = [
  { id: 'peninsula', name: t('area.peninsula'), short: t('area.peninsula.short') },
  { id: 'taipa', name: t('area.taipa') },
  { id: 'cotai', name: t('area.cotai') },
  { id: 'coloane', name: t('area.coloane') },
];
/** Mã khu vực khớp một chữ đang tìm. Bỏ "Bán đảo Macao": chữ "bàn" hay "macao" sẽ khớp mọi tin ở đó. */
export const areasNamed = (word) => AREAS.filter((a) => a.id !== 'peninsula' && [a.id, a.name.toLowerCase()].includes(word)).map((a) => a.id);
export const shortAreaName = (id) => { const a = AREAS.find((x) => x.id === id); return a?.short ?? a?.name ?? t('area.all'); };
export const areaName = (id) => AREAS.find((a) => a.id === id)?.name ?? t('area.all');
