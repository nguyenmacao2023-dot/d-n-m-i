// Thẻ "Tuần đầu của bạn" ở đầu trang Đời sống: tiến độ, việc kế tiếp, nút Ẩn. Xong hết hoặc đã ẩn thì không vẽ; vẫn vào lại được từ Tất cả chức năng.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { readWeek, weekProgress, showsWeekCard, hideWeekCard } from '../core/tuan-dau.js';

export function weekCard() {
  const state = readWeek();
  if (!showsWeekCard(state)) return '';
  const { n, total, next } = weekProgress(state);
  return html`<section class="week-card" data-week aria-label="${t('td.title')}"><a href="#/tuan-dau"><b>${t('td.title')} · ${t('td.count', { n, total })}</b>
    <span>${t('td.next', { name: t(`td.${next.id}.t`) })}${icon('chevron-right')}</span><progress max="${total}" value="${n}" aria-label="${t('td.count', { n, total })}"></progress></a>
    <button type="button" class="week-hide" data-week-hide>${t('td.hide')}</button></section>`;
}
/** Nút Ẩn: gỡ thẻ ngay tại chỗ, không vẽ lại cả trang. */
export function mountWeekCard(root) {
  root.querySelector('[data-week-hide]')?.addEventListener('click', (e) => { hideWeekCard(true); e.target.closest('[data-week]').remove(); });
}
