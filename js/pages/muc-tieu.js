// Mục tiêu của tôi (#/muc-tieu): đặt MỘT mục tiêu (tên, số tiền đích, loại tiền), ghi từng lần gửi về, xem đã đi được bao xa.
// Chỉ là sổ ghi của riêng người dùng, nằm trên máy này (core/mine.js, khóa 'goal'). Web không giữ tiền, không chuyển tiền, không khuyên đầu tư;
// trang này cố ý không có tỷ giá, không so phí và không dẫn tới nơi chuyển tiền nào. Phép tính ở core/muc-tieu.js.
import { t } from '../core/i18n.js';
import { html, setInvalid, star } from '../core/html.js';
import { formatDate, macaoToday } from '../core/format.js';
import { localPrice as readPrice, amountError } from '../core/amount.js';
import { readGoal, writeGoal } from '../core/mine.js';
import { GOAL_CURRENCIES, NAME_LENGTH, FIRST_DAY, MAX_SENDS, goalError, saveGoal, sendError, addSend, dropSend, goalStats } from '../core/muc-tieu.js';
import { moneyParts, moneyText, moneyFull, goalBar, sentLine } from '../ui/muc-tieu.js';
import { mountAmounts } from '../ui/amount-input.js';
import { icon } from '../ui/icons.js';
import { onNewDay } from '../ui/qua-ngay.js';
import { gem } from '../ui/sketch.js';
import { toast, openSheet, closeSheet } from '../ui/overlay.js';
import { topBar } from '../ui/components.js';

const IDEAS = ['nha', 'hoc', 'no', 'danh'];
const SEN = (size) => html`<img src="assets/brand/sen-chao.svg" alt="" width="${size}" height="${size}">`;
const shortDay = (iso) => formatDate(iso).slice(0, 5); // 05/12; tiếng Trung viết 2026/12/05 nên dùng cả ngày
const dayText = (iso) => (/^\d\d\D\d\d\D/.test(formatDate(iso)) ? shortDay(iso) : formatDate(iso));

/** Biểu mẫu đặt hoặc sửa mục tiêu. Đã có lần gửi thì khóa loại tiền. */
const goalForm = (goal) => html`<form class="form mt-form" novalidate data-goal-form>
  <label class="field" data-field="name"><span>${t('mt.name')}${star(t('form.required'))}</span><input name="name" maxlength="${NAME_LENGTH}" autocomplete="off" value="${goal?.name ?? ''}" placeholder="${t('mt.namePh')}" aria-describedby="err-mt-name"><em class="error" id="err-mt-name"></em></label>
  <div class="mt-ideas" role="group" aria-label="${t('mt.pick')}">${IDEAS.map((id) => html`<button type="button" class="chip" data-idea>${t(`mt.s.${id}`)}</button>`)}</div>
  <div class="field-row"><label class="field" data-field="target"><span>${t('mt.target')}${star(t('form.required'))}</span><input name="target" type="text" inputmode="decimal" autocomplete="off" maxlength="20" value="${goal ? moneyFull(goal.target) : ''}" aria-describedby="err-mt-target"><em class="error" id="err-mt-target"></em></label>
    <label class="field"><span>${t('field.currency')}</span><select name="currency" ${goal?.sends.length ? 'disabled' : ''}>${GOAL_CURRENCIES.map((c) => html`<option ${c === (goal?.currency ?? 'VND') ? 'selected' : ''}>${c}</option>`)}</select></label></div>
  ${goal?.sends.length > 0 && html`<p class="muted small">${t('mt.curFixed')}</p>`}
  <button type="submit" class="btn btn-primary btn-block">${t(goal ? 'mt.saveEdit' : 'mt.create')}</button></form>`;

/** Gắn biểu mẫu mục tiêu: gợi ý điền tên, kiểm số tiền, lưu. done(goal) chạy sau khi đã ghi xuống máy. */
function mountGoalForm(form, done) {
  const error = (name, text = '') => { const el = form.querySelector(`#err-mt-${name}`); if (!el) return; el.textContent = text; setInvalid(form.elements[name], Boolean(text)); };
  mountAmounts(form, (el) => (el.name === 'target' ? readPrice : null));
  form.addEventListener('click', (e) => { const b = e.target.closest('[data-idea]'); if (b) { form.elements.name.value = b.textContent; error('name'); form.elements.target.focus(); } });
  form.addEventListener('input', (e) => { if (e.target.name) error(e.target.name); });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const target = readPrice(form.elements.target.value);
    const name = form.elements.name.value;
    const bad = target.error ? 'target' : goalError({ name, target: target.value });
    error('name', bad === 'name' ? t('mt.needName') : '');
    error('target', bad === 'target' ? (amountError(target.error, '', true) || t('mt.needTarget')) : '');
    if (bad) { form.elements[bad].focus(); return; }
    const goal = saveGoal(readGoal(), { name, target: target.value, currency: form.elements.currency.value });
    if (!goal || !writeGoal(goal)) { toast(t('saved.failed'), 'error'); return; }
    done(goal);
  });
}

const tile = (num, label) => html`<div><dd>${num}</dd><dt>${label}</dt></div>`;
function goalView(goal, today) {
  const s = goalStats(goal, today);
  const avg = moneyParts(s.average);
  const { total, count, last } = s.thisMonth;
  return html`${s.isDone
    ? html`<section class="card mt-hero mt-done" data-done>${SEN(96)}<h2>${t('mt.doneTitle')}</h2><p>${t('mt.doneText', { amount: moneyText(goal.target), currency: goal.currency, name: goal.name })}</p>${sentLine(goal, s)}${goalBar(s)}</section>`
    : html`<section class="card mt-hero" data-hero><h2>${gem('m-star', 'y')}<span data-goal-name>${goal.name}</span></h2>${sentLine(goal, s)}${goalBar(s)}
        <p class="mt-pace" data-pace>${s.monthsLeft ? t('mt.pace', { n: s.monthsLeft }) : t('mt.paceWait')}</p></section>`}
    <dl class="mt-tiles">${tile(s.months, t('mt.tile.months'))}${tile(s.months ? avg.num : '–', t('mt.tile.avg', { unit: [avg.unit, goal.currency].filter(Boolean).join(' ') }))}${tile(`${s.percent}%`, t('mt.tile.percent'))}</dl>
    <section class="card mt-month"><h2>${t('mt.month')}</h2>
      <p data-month-line>${icon(count ? 'check' : 'info')}<span>${!count ? t('mt.monthNone') : count === 1 ? t('mt.monthOne', { amount: moneyText(total), currency: goal.currency, date: dayText(last) }) : t('mt.monthMany', { amount: moneyText(total), currency: goal.currency, n: count })}</span></p>
      ${s.hint && html`<p data-hint>${icon('lightbulb')}<span>${t('mt.hint', { amount: moneyText(s.hint.extra), currency: goal.currency, n: s.hint.sooner })}</span></p>`}
      ${!s.isDone && s.left > 0 && html`<p class="mt-left" data-left>${icon('flag')}<span>${t('mt.left', { amount: moneyText(s.left), currency: goal.currency })}</span></p>`}
      <button type="button" class="btn btn-primary btn-block" data-add>${t('mt.add')}</button></section>
    ${goal.sends.length > 0 && html`<details class="card mt-history" data-history><summary>${t('mt.history', { n: goal.sends.length })}${icon('chevron-down')}</summary>
      <ul>${[...goal.sends].reverse().map((x) => html`<li><span>${formatDate(x.date)}</span><b>${moneyFull(x.amount)} ${goal.currency}</b><button type="button" class="icon-btn" data-drop-send="${x.id}" aria-label="${t('mt.dropSend', { date: formatDate(x.date) })}">${icon('trash-2')}</button></li>`)}</ul></details>`}
    <div class="btn-row mt-tools"><button type="button" class="btn btn-quiet" data-edit>${icon('pencil')}${t('mt.edit')}</button><button type="button" class="btn btn-quiet" data-drop>${icon('trash-2')}${t('mt.drop')}</button></div>`;
}
const emptyView = () => html`<section class="qk is-sen ch-intro mt-intro">${SEN(64)}<div><h2>${t('mt.lead')}</h2><p>${t('mt.leadText')}</p></div></section>
  <div class="card mt-new">${goalForm(null)}</div>`;

export async function goalPage() {
  return {
    title: t('mt.title'), nav: 'living',
    body: html`${topBar({ title: t('mt.title'), back: '#/song-o-macao' })}
      <div class="mt"><div data-goal></div>
        <p class="notice">${icon('info')}<span>${t('mt.about')}</span></p>
        <p class="muted small only-here">${icon('lock')} ${t('mt.onlyHere')}</p></div>`,
    mount(root, signal) {
      const box = root.querySelector('[data-goal]');
      let historyOpen = false;
      const paint = () => {
        const goal = readGoal();
        box.innerHTML = String(goal ? goalView(goal, macaoToday()) : emptyView());
        const history = box.querySelector('[data-history]');
        if (history) { history.open = historyOpen; history.addEventListener('toggle', () => { historyOpen = history.open; }); }
        const form = box.querySelector('[data-goal-form]');
        if (form) mountGoalForm(form, () => { paint(); toast(t('mt.saved')); });
      };
      const addSheet = (goal) => {
        const today = macaoToday();
        const el = openSheet(t('mt.add'), html`<form class="form mt-form" novalidate data-send-form>
          <label class="field" data-field="date"><span>${t('mt.date')}${star(t('form.required'))}</span><input type="date" name="date" value="${today}" min="${FIRST_DAY}" max="${today}" aria-describedby="err-mt-date"><em class="error" id="err-mt-date"></em></label>
          <label class="field" data-field="amount"><span>${t('mt.amount', { currency: goal.currency })}${star(t('form.required'))}</span><input name="amount" type="text" inputmode="decimal" autocomplete="off" maxlength="20" aria-describedby="err-mt-amount"><em class="error" id="err-mt-amount"></em></label>
          <p class="muted small">${t('mt.sendNote')}</p>
          <button type="submit" class="btn btn-primary btn-block">${t('mt.saveSend')}</button></form>`, 'is-mt');
        const form = el.querySelector('[data-send-form]');
        const error = (name, text = '') => { const el = form.querySelector(`#err-mt-${name}`); if (!el) return; el.textContent = text; setInvalid(form.elements[name], Boolean(text)); };
        mountAmounts(form, (x) => (x.name === 'amount' ? readPrice : null));
        form.addEventListener('input', (e) => { if (e.target.name) error(e.target.name); });
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const now = readGoal();
          if (!now) { closeSheet(); paint(); return; } // đã xóa ở tab khác
          const amount = readPrice(form.elements.amount.value);
          const date = form.elements.date.value;
          const bad = amount.error === 'tooLarge' ? 'tooLarge' : sendError(now, { date, amount: amount.error ? null : amount.value }, macaoToday());
          error('date', bad === 'date' ? t('mt.badDate') : bad === 'future' ? t('mt.futureDate') : '');
          error('amount', bad === 'amount' || bad === 'tooLarge' ? (amountError(amount.error, '', true) || amountError(bad === 'tooLarge' ? 'tooLarge' : '', '', true) || t('mt.needAmount')) : '');
          if (bad === 'full') { toast(t('mt.full', { n: MAX_SENDS }), 'error'); return; }
          if (bad) { form.elements[['date', 'future'].includes(bad) ? 'date' : 'amount'].focus(); return; }
          const wasDone = goalStats(now, macaoToday()).isDone;
          const next = addSend(now, { id: crypto.randomUUID(), date, amount: amount.value });
          if (!next || !writeGoal(next)) { toast(t('saved.failed'), 'error'); return; }
          closeSheet();
          paint();
          const isDone = goalStats(next, macaoToday()).isDone;
          toast(t(isDone && !wasDone ? 'mt.doneTitle' : 'mt.sendSaved'));
          if (isDone && !wasDone) root.querySelector('[data-done]')?.scrollIntoView({ block: 'start' });
        });
        form.elements.amount.focus();
      };
      box.addEventListener('click', (e) => {
        const b = e.target.closest('[data-add], [data-edit], [data-drop], [data-drop-send]');
        const goal = readGoal();
        if (!b) return;
        if (!goal) { paint(); return; } // đã xóa ở tab khác
        if (b.matches('[data-add]')) addSheet(goal);
        if (b.matches('[data-edit]')) {
          const el = openSheet(t('mt.edit'), goalForm(goal), 'is-mt');
          mountGoalForm(el.querySelector('[data-goal-form]'), () => { closeSheet(); paint(); toast(t('mt.saved')); });
        }
        if (b.matches('[data-drop]')) {
          const el = openSheet(t('mt.dropQ'), html`<p class="sheet-text">${t('mt.dropText', { name: goal.name, n: goal.sends.length })}</p><div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">${t('action.keep')}</button><button class="btn btn-danger" data-drop-yes>${t('mt.dropYes')}</button></div>`);
          el.querySelector('[data-drop-yes]').addEventListener('click', () => { if (!writeGoal(null)) { toast(t('saved.failed'), 'error'); return; } historyOpen = false; closeSheet(); paint(); toast(t('mt.dropped')); });
        }
        if (b.dataset.dropSend) {
          const x = goal.sends.find((s) => s.id === b.dataset.dropSend);
          if (!x) { paint(); return; }
          const el = openSheet(t('mt.dropSendQ'), html`<p class="sheet-text">${t('mt.dropSendText', { date: formatDate(x.date), amount: moneyFull(x.amount), currency: goal.currency })}</p><div class="btn-row"><button class="btn btn-quiet" data-action="close-sheet">${t('action.keep')}</button><button class="btn btn-danger" data-drop-yes>${t('mt.dropYes')}</button></div>`);
          el.querySelector('[data-drop-yes]').addEventListener('click', () => { const now = readGoal(); if (now && !writeGoal(dropSend(now, x.id))) { toast(t('saved.failed'), 'error'); return; } closeSheet(); paint(); toast(t('mt.sendDropped')); });
        }
      });
      paint();
      onNewDay(box, signal, () => { if (readGoal()) paint(); }); // đang gõ mục tiêu đầu tiên thì để yên biểu mẫu
    },
  };
}
