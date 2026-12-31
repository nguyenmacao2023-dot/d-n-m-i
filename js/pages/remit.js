// So chỗ gửi tiền (#/so-gui-tien): nhập tỷ giá và phí từng nơi, xem nơi nào người nhà nhận được nhiều nhất (tiền Việt, peso hay rupiah). Không giới thiệu nơi nào; số do người dùng nhập.
import { t } from '../core/i18n.js';
import { html, setInvalid } from '../core/html.js';
import { localPrice as readPrice, localText, readRate, amountError } from '../core/amount.js';
import { formatPrice as formatNumber } from '../core/format.js';
import { compareRemit } from '../core/pay.js';
import { readRemit, writeRemit } from '../core/mine.js';
import { FOREIGN, HOME, getRates, checkRates, onRates, rate, homeCode, saveHome, roundHome } from '../services/rates.js';
import { mountAmounts } from '../ui/amount-input.js';
import { icon } from '../ui/icons.js';
import { topBar, notice } from '../ui/components.js';

const MAX = 6;
const FAR = 0.1; // tỷ giá lệch quá 10% so với tham khảo thì nhiều khả năng gõ nhầm
const EMPTY = { name: '', rate: '', fee: '' };
const nameOf = (p, i) => p.name || t('remit.placeN', { n: i + 1 });
const money = (name, label, value, i) => html`<label class="field"><span>${label}</span><input name="${name}" type="text" inputmode="decimal" autocomplete="off" maxlength="20" value="${value}" aria-describedby="err-${name}-${i}"><em class="error" id="err-${name}-${i}"></em></label>`;
const placeRow = (p, i, n, currency, home) => html`<fieldset class="remit-place" data-place><legend>${t('remit.placeN', { n: i + 1 })}</legend>
  <div class="remit-name"><input name="name" maxlength="40" autocomplete="off" value="${p.name}" placeholder="${t('remit.nameExample')}" aria-label="${t('remit.nameN', { n: i + 1 })}"><button type="button" class="icon-btn" data-remove-place="${i}" aria-label="${t('remit.removeN', { n: i + 1 })}" ${n <= 2 ? 'disabled' : ''}>${icon('x')}</button></div>
  <div class="field-row two">${money('rate', t('remit.rate', { currency, home }), p.rate, i)}${money('fee', t('remit.fee', { currency }), p.fee, i)}</div></fieldset>`;
const clean = (saved) => {
  const text = (v) => (typeof v === 'string' ? v.slice(0, 40) : '');
  const raw = (Array.isArray(saved?.places) ? saved.places : []).slice(0, MAX).map((p) => ({ name: text(p?.name), rate: text(p?.rate), fee: text(p?.fee) }));
  const to = HOME.includes(saved?.to) ? saved.to : raw.some((p) => p.rate) ? 'VND' : homeCode(); // bảng lưu từ trước khi có peso, rupiah là tỷ giá tiền Việt
  const places = raw.map((p) => ({ ...p, rate: readRate(p.rate, to, true).text, fee: localText(p.fee) }));
  return { to, amount: localText(text(saved?.amount)), currency: FOREIGN.includes(saved?.currency) ? saved.currency : 'MOP', places: places.length >= 2 ? places : [EMPTY, EMPTY] };
};

let paint = () => {};
onRates(() => paint());

export async function remitPage() {
  const start = clean(readRemit());
  return {
    title: t('remit.title'), nav: 'home',
    body: html`${topBar({ title: t('remit.short') })}
      <form class="form card tool-form" novalidate data-remit>
        <div class="field-row"><label class="field" data-field="amount"><span>${t('remit.amount')}</span><input name="amount" type="text" inputmode="decimal" autocomplete="off" maxlength="20" value="${start.amount}" aria-describedby="err-amount"><em class="error" id="err-amount"></em></label>
          <label class="field"><span>${t('field.currency')}</span><select name="currency">${FOREIGN.map((c) => html`<option ${c === start.currency ? 'selected' : ''}>${c}</option>`)}</select></label></div>
        <label class="field" data-field="home"><span>${t('rates.home')}</span><select name="home">${HOME.map((c) => html`<option ${c === start.to ? 'selected' : ''}>${c}</option>`)}</select></label>
        <p class="muted small">${t('remit.how')}</p>
        <div data-places></div>
        <button type="button" class="btn btn-small btn-quiet" data-add-place>${icon('plus')}${t('remit.add')}</button></form>
      <section class="card tool-result" data-result role="status" aria-label="${t('remit.result')}"></section>
      ${notice(t('remit.safe'))}
      <p class="muted small only-here">${icon('lock')} ${t('remit.onlyHere')}</p>`,
    mount(root) {
      const form = root.querySelector('[data-remit]');
      const box = root.querySelector('[data-places]');
      const read = () => ({ amount: form.elements.amount.value, currency: form.elements.currency.value, to: form.elements.home.value, places: [...box.querySelectorAll('[data-place]')].map((el) => Object.fromEntries(['name', 'rate', 'fee'].map((k) => [k, el.querySelector(`[name=${k}]`).value.trim()]))) });
      const draw = ({ places, currency, to }) => { box.innerHTML = String(html`${places.map((p, i) => placeRow(p, i, places.length, currency, to))}`); form.querySelector('[data-add-place]').hidden = places.length >= MAX; };
      const check = (input, id, text) => { form.querySelector(`#${id}`).textContent = text; setInvalid(input, Boolean(text)); };
      paint = () => {
        if (!form.isConnected) return;
        const v = read();
        const { data } = getRates();
        const amount = readPrice(v.amount);
        check(form.elements.amount, 'err-amount', amountError(amount.error, '', true));
        const home = v.to;
        const usual = rate(data, v.currency, home) ?? 0;
        const rows = v.places.map((p, i) => {
          const el = box.children[i];
          const told = readRate(p.rate, home, true);
          const fee = readPrice(p.fee);
          const isFar = Boolean(usual && told.value > 0 && Math.abs(told.value / usual - 1) > FAR);
          check(el.querySelector('[name=rate]'), `err-rate-${i}`, amountError(told.error, '', true) || (isFar ? t('remit.far', { rate: formatNumber(home === 'PHP' ? Math.round(usual * 100) / 100 : Math.round(usual)) }) : ''));
          check(el.querySelector('[name=fee]'), `err-fee-${i}`, amountError(fee.error, '', true) || (amount.value && fee.value >= amount.value ? t('remit.feeBig') : ''));
          return { name: nameOf(p, i), rate: told.value ?? 0, fee: fee.value ?? 0, isBad: Boolean(told.error || fee.error) };
        });
        const out = root.querySelector('[data-result]');
        const list = amount.value > 0 ? compareRemit(amount.value, rows.filter((r) => !r.isBad), home === 'PHP' ? 2 : 0) : [];
        const base = usual && amount.value > 0 && html`<p class="muted small">${t('remit.usual', { sum: formatNumber(roundHome(usual * amount.value, home)), home })}</p>`;
        out.innerHTML = String(list.length ? html`<ol class="split-out remit-out">${list.map((r, i) => html`<li ${i === 0 ? 'data-best' : ''}><span><b>${r.name}</b>${list.length > 1 && html`<small>${i ? t('remit.less', { sum: formatNumber(Math.round((list[0].got - r.got) * 100) / 100), home }) : t('remit.best')}</small>`}</span><strong>${formatNumber(r.got)} ${home}</strong></li>`)}</ol>${base}` : html`<p class="muted">${t('remit.start')}</p>${base}`);
      };
      let timer;
      const changed = () => { paint(); clearTimeout(timer); timer = setTimeout(() => { if (form.isConnected) writeRemit(read()); }, 300); };
      form.addEventListener('click', (e) => {
        const add = e.target.closest('[data-add-place]');
        const remove = e.target.closest('[data-remove-place]');
        if (!add && !remove) return;
        const v = read();
        const { places } = v;
        if (add) places.push(EMPTY); else places.splice(Number(remove.dataset.removePlace), 1);
        draw(v);
        changed();
        (add ? box.lastElementChild.querySelector('[name=name]') : form.querySelector('[data-add-place]')).focus();
      });
      form.elements.currency.addEventListener('change', () => { const v = read(); draw({ ...v, places: v.places.map((p) => ({ ...p, rate: '', fee: '' })) }); changed(); }); // tỷ giá và phí của loại tiền cũ không còn đúng
      form.elements.home.addEventListener('change', () => { const v = read(); saveHome(v.to); draw({ ...v, places: v.places.map((p) => ({ ...p, rate: '' })) }); changed(); }); // phí vẫn đúng, tỷ giá thì không
      mountAmounts(form, (el) => (el.name === 'rate' ? (text) => readRate(text, form.elements.home.value, true) : ['amount', 'fee'].includes(el.name) ? readPrice : null));
      form.addEventListener('input', (e) => { if (!e.isComposing) changed(); });
      form.addEventListener('compositionend', changed);
      form.addEventListener('submit', (e) => { e.preventDefault(); document.activeElement?.blur(); });
      checkRates();
      draw(start);
      paint();
    },
  };
}
