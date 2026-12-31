// Tính lương (#/tinh-luong): đổi lương giờ, ngày, tuần, tháng, ra tiền quê nhà (tiền Việt, peso, rupiah) và so với lương tối thiểu. Tin việc làm mở trang này với lương điền sẵn.
import { t, term } from '../core/i18n.js';
import { html, setInvalid } from '../core/html.js';
import { localAmount as readAmount, localPrice as readPrice, amountError } from '../core/amount.js';
import { formatPrice as formatNumber } from '../core/format.js';
import { hasFeature } from '../core/config.js';
import { convertPay, belowMinimum, MIN_WAGE, PERS } from '../core/pay.js';
import { FOREIGN, HOME, getRates, checkRates, onRates, rate, homeCode, saveHome, roundHome } from '../services/rates.js';
import { mountAmounts } from '../ui/amount-input.js';
import { icon } from '../ui/icons.js';
import { topBar } from '../ui/components.js';

const DSAL = '28717810';
const money = (n) => formatNumber(Math.round(n * 10) / 10);
const number = (name, label, value, hint = '') => html`<label class="field" data-field="${name}"><span>${label}</span><input name="${name}" type="text" inputmode="decimal" autocomplete="off" maxlength="20" value="${value}" aria-describedby="err-${name}">${hint && html`<small>${hint}</small>`}<em class="error" id="err-${name}"></em></label>`;
const select = (name, label, options, value) => html`<label class="field" data-field="${name}"><span>${label}</span><select name="${name}">${options.map(([v, text]) => html`<option value="${v}" ${v === value ? 'selected' : ''}>${text}</option>`)}</select></label>`;

/** Đọc cả form. Ô sai trả về trong errors, theo khóa của ô. */
export function readPay(values) {
  const errors = {};
  const read = (key, limit, from = 0.1) => {
    const { value, error } = (key === 'amount' ? readPrice : readAmount)(values[key]);
    if (error) errors[key] = amountError(error, '', true);
    else if (limit && value !== null && (value < from || value > limit)) errors[key] = t('pay.range', { from: formatNumber(from), n: formatNumber(limit) });
    return value;
  };
  const amount = read('amount');
  const hours = read('hours', 24);
  const days = read('days', 7);
  const extra = read('extra', 400, 0) ?? 0;
  const times = read('times', 10) ?? 1;
  if (hours === null) errors.hours ??= t('pay.needHours');
  if (days === null) errors.days ??= t('pay.needDays');
  return { amount, hours, days, extra, times, per: PERS.includes(values.per) ? values.per : 'tháng', currency: FOREIGN.includes(values.currency) ? values.currency : 'MOP', home: HOME.includes(values.home) ? values.home : homeCode(), errors };
}

function result(p) {
  if (!p.amount || Object.keys(p.errors).length) return html`<p class="muted">${t('pay.start')}</p>`;
  const pay = convertPay(p);
  const { data } = getRates();
  const each = rate(data, p.currency, p.home); // bản tỷ giá cũ có thể thiếu peso, rupiah
  const atHome = (n) => each && html`<small>≈ ${formatNumber(roundHome(n * each, p.home))} ${p.home}</small>`;
  const missing = p.currency === 'MOP' ? belowMinimum(p.amount, p.per) : 0;
  const bonus = pay['giờ'] * p.extra * p.times;
  return html`<dl class="pay-board">${PERS.map((per) => html`<div class="${per === p.per ? 'is-given' : ''}"><dt>${t('pay.per', { unit: term(per) })}</dt><dd><b>${per === p.per ? formatNumber(pay[per]) : money(pay[per])}</b> ${p.currency}${atHome(pay[per])}</dd></div>`)}</dl>
    ${p.extra > 0 && html`<dl class="facts pay-extra"><div><dt>${t('pay.extraSum', { n: formatNumber(p.extra), times: formatNumber(p.times) })}</dt><dd>${money(bonus)} ${p.currency}</dd></div><div><dt>${t('pay.monthTotal')}</dt><dd><b>${money(pay['tháng'] + bonus)} ${p.currency}</b>${atHome(pay['tháng'] + bonus)}</dd></div></dl>`}
    ${p.currency !== 'MOP' ? '' : missing > 0 ? html`<p class="notice notice-warn" data-verdict="low">${icon('alert')}<span>${t('pay.low', { min: formatNumber(MIN_WAGE[p.per]), unit: term(p.per), gap: formatNumber(missing) })} <a href="tel:+853${DSAL}">DSAL 2871 7810</a></span></p>`
      : html`<p class="notice" data-verdict="ok">${icon('check')}<span>${t('pay.ok', { min: formatNumber(MIN_WAGE[p.per]), unit: term(p.per) })}</span></p>`}
    ${!each && html`<p class="muted small">${t('pay.noRates', { home: p.home })}</p>`}`;
}

let paint = () => {};
onRates(() => paint());

export async function payPage(_, query = {}) {
  const start = { amount: readPrice(query.luong).value ? readPrice(query.luong).text : '', per: PERS.includes(query.theo) ? query.theo : 'tháng', currency: FOREIGN.includes(query.tien) ? query.tien : 'MOP' };
  return {
    title: t('pay.title'), nav: 'home',
    body: html`${topBar({ title: t('pay.title') })}
      <form class="form card tool-form" novalidate data-pay>
        <div class="field-row">${number('amount', t('pay.amount'), start.amount)}${select('currency', t('field.currency'), FOREIGN.map((c) => [c, c]), start.currency)}${select('per', t('pay.by'), PERS.map((p) => [p, term(p)]), start.per)}</div>
        <div class="field-row two">${number('hours', t('pay.hours'), 8)}${number('days', t('pay.days'), 6)}</div>
        <div class="field-row two">${number('extra', t('pay.extra'), 0)}${number('times', t('pay.times'), 1, t('pay.timesHint'))}</div>
        ${select('home', t('rates.home'), HOME.map((c) => [c, c]), homeCode())}</form>
      <section class="card tool-result" data-result role="status" aria-label="${t('pay.result')}"></section>
      <p class="muted small">${t('pay.about')}</p>
      <nav class="card menu-list"><a href="#/phap-luat/luong-toi-thieu">${icon('scale')}<span>${t('pay.law')}</span>${icon('chevron-right')}</a>${hasFeature('luongNghe') && html`<a href="#/luong-nghe" data-pay-reports>${icon('users')}<span>${t('lg.link')}</span>${icon('chevron-right')}</a>`}<a href="#/danh-muc/viec-lam">${icon('briefcase-business')}<span>${t('pay.jobs')}</span>${icon('chevron-right')}</a></nav>`,
    mount(root) {
      const form = root.querySelector('[data-pay]');
      const box = root.querySelector('[data-result]');
      paint = () => {
        if (!form.isConnected) return;
        const p = readPay(Object.fromEntries(new FormData(form)));
        for (const input of form.querySelectorAll('input')) { const error = p.errors[input.name] ?? ''; form.querySelector(`#err-${input.name}`).textContent = error; setInvalid(input, Boolean(error)); }
        box.innerHTML = String(result(p));
      };
      mountAmounts(form, (el) => (el.name === 'amount' ? readPrice : el.matches('input') ? readAmount : null));
      form.addEventListener('input', (e) => { if (!e.isComposing) paint(); });
      form.elements.home.addEventListener('change', (e) => saveHome(e.target.value));
      form.addEventListener('compositionend', () => paint());
      form.addEventListener('submit', (e) => { e.preventDefault(); document.activeElement?.blur(); });
      checkRates();
      paint();
    },
  };
}
