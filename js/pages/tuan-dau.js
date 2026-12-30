// Tuần đầu của bạn (#/tuan-dau): việc nên làm khi mới sang Macao, chia theo tuần. Mỗi việc có ô đánh dấu, lời dặn ngắn và lối sang trang đã có trong ứng dụng.
// Nội dung: js/data/tuan-dau.js và các khóa td.* trong js/i18n. Tiến độ chỉ nằm trên máy này (core/tuan-dau.js).
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { topBar } from '../ui/components.js';
import { toast } from '../ui/overlay.js';
import { WEEK_TASKS, WEEKS } from '../data/tuan-dau.js';
import { readWeek, markTask, weekProgress, hideWeekCard } from '../core/tuan-dau.js';

const task = (x, done) => html`<li class="td-task card ${done ? 'is-done' : ''}" data-task="${x.id}">
  <label class="td-check"><input type="checkbox" data-done="${x.id}" ${done ? 'checked' : ''}><span><b>${t(`td.${x.id}.t`)}</b></span></label>
  <p>${t(`td.${x.id}.d`)}</p>
  <div class="td-links">${x.links.map(([href, key]) => html`<a class="chip" href="${href}">${t(key)}${icon('chevron-right')}</a>`)}</div></li>`;
const head = (state) => { const { n, total } = weekProgress(state); return html`<b>${t('td.count', { n, total })}</b>${n === total && html`<span>${t('td.allDone')}</span>`}<progress max="${total}" value="${n}" aria-label="${t('td.count', { n, total })}"></progress>`; };
const cardSwitch = (state) => html`<button type="button" class="btn btn-quiet btn-block" data-card="${state.hidden ? 'show' : 'hide'}">${t(state.hidden ? 'td.showCard' : 'td.hideCard')}</button>`;

export async function weekPage() {
  const state = readWeek();
  return {
    title: t('td.title'), nav: 'living',
    body: html`${topBar({ title: t('td.title') })}
      <div class="td">
        <p class="td-intro">${t('td.intro')}</p>
        <div class="td-progress card" data-progress role="status">${head(state)}</div>
        ${WEEKS.map((w) => html`<section class="td-week"><h2>${t(`td.week${w}`)}</h2><ul>${WEEK_TASKS.filter((x) => x.week === w).map((x) => task(x, state.done.includes(x.id)))}</ul></section>`)}
        <p class="notice">${icon('info')}<span>${t('td.about')}</span></p>
        <div data-card-switch>${cardSwitch(state)}</div>
        <p class="muted small only-here">${icon('lock')} ${t('td.onlyHere')}</p></div>`,
    mount(root) {
      root.querySelector('.td').addEventListener('change', (e) => {
        const id = e.target.dataset?.done;
        if (!id) return;
        if (!markTask(id, e.target.checked)) { e.target.checked = !e.target.checked; toast(t('saved.failed'), 'error'); return; }
        e.target.closest('[data-task]').classList.toggle('is-done', e.target.checked);
        root.querySelector('[data-progress]').innerHTML = String(head(readWeek()));
      });
      root.querySelector('[data-card-switch]').addEventListener('click', (e) => {
        const b = e.target.closest('[data-card]');
        if (!b) return;
        hideWeekCard(b.dataset.card === 'hide');
        root.querySelector('[data-card-switch]').innerHTML = String(cardSwitch(readWeek()));
        toast(t(b.dataset.card === 'hide' ? 'td.cardHidden' : 'td.cardShown'));
      });
    },
  };
}
