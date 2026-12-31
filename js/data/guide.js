// Những việc trợ lý Sen biết chỉ. Thêm việc mới: thêm một dòng ở đây và các khóa guide.<mã>.* trong cả ba tệp js/i18n.
// steps: số bước. href: trang mở bằng nút (bỏ trống thì không có nút, 'login' là ô đăng nhập). feature: chỉ hiện khi tính năng đang bật (js/core/config.js).
import { t } from '../core/i18n.js';
import { hasFeature } from '../core/config.js';

export const TOPICS = [
  { id: 'post', steps: 6, href: '#/dang-tin' },
  { id: 'quick', steps: 4, href: '#/dang-nhanh', feature: 'dangNhanh' },
  { id: 'rent', steps: 3, href: '#/danh-muc/tim-tro' },
  { id: 'job', steps: 3, href: '#/danh-muc/viec-lam' },
  { id: 'chat', steps: 3, href: '#/kham-pha?tab=mua-ban' },
  { id: 'bus', steps: 2, href: '#/xe-buyt' },
  { id: 'map', steps: 2, href: '#/ban-do' },
  { id: 'money', steps: 2, href: '#/ty-gia' },
  { id: 'papers', steps: 2, href: '#/giay-to' },
  { id: 'phrase', steps: 2, href: '#/cau-noi' },
  { id: 'night', steps: 2, href: '#/macao-ve-dem' },
  { id: 'lang', steps: 2, href: '#/tai-khoan' },
  { id: 'install', steps: 3, href: '' },
  { id: 'pass', steps: 3, href: 'login' },
];
// Tên nút trong các bước lấy thẳng từ chữ giao diện, nên giao diện đổi chữ thì Sen đổi theo.
export const LABELS = {
  market: 'nav.market', postNow: 'sc.go', selfFill: 'compose.self', write: 'compose.write', shots: 'compose.shots', living: 'nav.livingShort', me: 'nav.me', post: 'nav.postShort', submit: 'nav.post', category: 'category.label',
  quickSend: 'quick.send', jobs: 'tile.jobs', rooms: 'tile.rooms', fast: 'fast.button', chat: 'listing.message', contact: 'contact.title',
  bus: 'live.bus', map: 'live.map', rates: 'live.rates', remit: 'live.remit', expiry: 'live.expiry', phrases: 'live.phrases',
  night: 'nv.title', language: 'settings.language', login: 'login.title', forgot: 'auth.forgot',
};
/** Các bước soạn sẵn của một việc, dạng câu trả lời của Sen: { content, topic }. Không có việc đó hay chưa mở thì null. */
export function topicSteps(id) {
  const topic = TOPICS.find((x) => x.id === id && (!x.feature || hasFeature(x.feature)));
  if (!topic) return null;
  const names = Object.fromEntries(Object.entries(LABELS).map(([name, key]) => [name, t(key)]));
  return { content: [t('sen.quickIntro'), ...Array.from({ length: topic.steps }, (_, i) => `${i + 1}. ${t(`guide.${id}.${i + 1}`, names)}`)].join('\n'), topic: id };
}
