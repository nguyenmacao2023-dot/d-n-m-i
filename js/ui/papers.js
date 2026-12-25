// Tên, số ngày còn lại và lời nhắc ở trang chủ của giấy tờ. Danh sách nằm ở core/mine.js, cách tính ở core/papers.js.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { macaoToday } from '../core/format.js';
import { readPapers } from '../core/mine.js';
import { paperKind, paperState, daysLeft } from '../core/papers.js';
import { icon } from './icons.js';

export const kindName = (id) => t(`paper.kind.${paperKind(id).id}`);
/** "Thẻ lao động (của vợ)" */
export const paperName = (p) => (p.name ? `${kindName(p.kind)} (${p.name})` : kindName(p.kind));
export const paperLeft = (p, today = macaoToday()) => { const n = daysLeft(p.date, today); return n < 0 ? t('paper.past', { n: -n }) : n === 0 ? t('paper.today') : t('paper.left', { n }); };
/** Chỉ nêu cái gấp nhất. Đã quá hạn hơn 30 ngày thì thôi nhắc ở trang chủ, trong trang Nhắc hạn vẫn còn. */
export function paperNotice() {
  const today = macaoToday();
  const [first, ...rest] = readPapers().filter((p) => paperState(p, today) !== 'ok' && daysLeft(p.date, today) >= -30);
  return first && html`<a class="notice notice-warn paper-due" href="#/giay-to">${icon('id-card')}<span><b>${paperName(first)}</b> ${paperLeft(first, today)}${rest.length > 0 && html`<small>${t('paper.more', { n: rest.length })}</small>`}</span>${icon('chevron-right')}</a>`;
}
