// Sen đọc giúp: sự kiện sắp tới ở Macao và bài mới của Báo Mèo.
import { t } from '../core/i18n.js';
import { formatDate } from '../core/format.js';
import { statusOf, current, macaoDay } from '../core/event-time.js';
import { readPress } from '../core/bao-meo.js';
import { PRESS_ID } from '../core/config.js';
import { getEvents, checkEvents } from './events.js';
import { listFeed } from './social.js';

const ORDER = ['now', 'today', 'tomorrow', 'soon'];
/** Đang diễn ra, hôm nay, ngày mai rồi mới tới sau này. Mục chưa rõ lịch, đã hủy, đã qua thì bỏ. */
export async function eventItems(now = Date.now()) {
  if (!getEvents().items) await checkEvents().catch(() => {});
  const { titleOf } = await import('../pages/events.js');
  const today = macaoDay(now);
  return (getEvents().items ?? []).map((e) => ({ e, state: statusOf(e, now) })).filter((x) => ORDER.includes(x.state))
    .sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || current(a.e, today)[0].localeCompare(current(b.e, today)[0]))
    .slice(0, 12).map(({ e }) => {
      const [from, to] = current(e, today);
      return { href: `#/su-kien/${encodeURIComponent(e.key)}`, title: titleOf(e), sub: [from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`, e.free && t('evt.free')].filter(Boolean).join(', ') };
    });
}
const press = (p) => (p.isCat ? p : { ...p, ...readPress({ author_id: PRESS_ID, content: p.content, topic: p.topic }) });
/** Bài mới của mèo Phóng viên; bài cũ không có tựa thì lấy câu đầu. */
export async function newsItems(n = 9) {
  const { items } = await listFeed({ tab: 'community', cat: 'only', pageSize: n });
  return items.map(press).map((p) => ({ href: `#/bai/${p.id}`, title: p.title || p.content.split(/(?<=[.!?…])\s|\n/)[0].slice(0, 80), text: p.content, link: p.link, sub: formatDate(p.createdAt) }));
}
