import { t, term } from '../core/i18n.js';
import { html } from '../core/html.js';
import { AREAS, CURRENCIES } from '../core/config.js';
import { readPrice, amountError } from '../core/amount.js';
import { formatNumber } from '../core/format.js';
import { navigate } from '../core/router.js';
import { getCategory } from '../data/categories.js';
import { getUser } from '../services/session.js';
import { listCategories, createListing, validateListing } from '../services/marketplace.js';
import { toast } from '../ui/overlay.js';
import { topBar, guestState, notice } from '../ui/components.js';

const field = (name, label, control, { required = false, hint = '' } = {}) => html`<label class="field" data-field="${name}"><span>${label}${required && html` <i aria-hidden="true">*</i>`}</span>${control}${hint && html`<small>${hint}</small>`}<em class="error" id="err-${name}"></em></label>`;

function control(f) {
  const common = html`name="${f.key}" aria-describedby="err-${f.key}"`;
  if (f.type === 'select') return html`<select ${common}><option value="">${t('form.choose')}</option>${f.options.map((o) => html`<option value="${o}">${term(o)}</option>`)}</select>`;
  if (f.type === 'textarea') return html`<textarea ${common} rows="3" maxlength="1000"></textarea>`;
  return html`<input ${common} type="${f.type}" ${f.type === 'number' ? html`inputmode="decimal" min="0" step="any"` : html`maxlength="160"`} placeholder="${f.placeholder ?? ''}">`;
}

function categoryFields(c) {
  if (!c) return '';
  return html`${c.notice && notice(c.notice)}
    ${c.hasPrice && html`<div class="field-row">${field('price', c.priceLabel, html`<input name="price" type="text" inputmode="decimal" autocomplete="off" maxlength="40" aria-describedby="err-price price-read">`)}
      ${field('currency', t('field.currency'), html`<select name="currency">${CURRENCIES.map((x) => html`<option>${x}</option>`)}</select>`)}
      <small id="price-read" role="status">${t('form.priceHint')}\n${t('rates.hint')}</small></div>`}
    ${c.fields.map((f) => field(f.key, f.unit ? `${f.label} (${f.unit})` : f.label, control(f), f))}`;
}

export async function postPage(_, query) {
  const bar = topBar({ title: t('nav.post') });
  if (!getUser()) return { title: t('nav.post'), nav: 'post', body: html`${bar}${guestState(t('listing.guest'))}` };
  const selected = getCategory(query.category);
  return {
    title: t('nav.post'), nav: 'post',
    body: html`${bar}<form class="form card" novalidate data-post>
      ${field('category', t('category.label'), html`<select name="category" aria-describedby="err-category"><option value="">${t('form.chooseCategory')}</option>${(await listCategories()).map((c) => html`<option value="${c.slug}" ${c === selected ? 'selected' : ''}>${c.name}</option>`)}</select>`, { required: true })}
      ${field('title', t('form.title'), html`<input name="title" maxlength="120" aria-describedby="err-title">`, { required: true })}
      <div data-extra>${categoryFields(selected)}</div>
      ${field('description', t('form.description'), html`<textarea name="description" rows="5" maxlength="3000" aria-describedby="err-description"></textarea>`, { required: true })}
      ${field('area', t('field.area'), html`<select name="area" aria-describedby="err-area"><option value="">${t('area.choose')}</option>${AREAS.map((a) => html`<option value="${a.id}">${a.name}</option>`)}</select>`, { required: true })}
      ${field('phone', t('form.phone'), html`<input name="phone" type="tel" autocomplete="tel" maxlength="20" aria-describedby="err-phone">`, { required: true, hint: t('form.phoneHint') })}
      ${notice(t('form.preview'))}
      <button class="btn btn-primary btn-block">${t('nav.post')}</button></form>`,
    mount(root) {
      const form = root.querySelector('[data-post]');
      const read = () => {
        const v = Object.fromEntries(new FormData(form));
        const attributes = Object.fromEntries((getCategory(v.category)?.fields ?? []).map((f) => [f.key, v[f.key]]));
        return { ...v, price: v.price ?? '', attributes };
      };
      const show = (errors) => form.querySelectorAll('[data-field]').forEach((el) => {
        const message = errors[el.dataset.field] ?? '';
        el.querySelector('.error').textContent = message;
        el.querySelector('input,select,textarea').toggleAttribute('aria-invalid', Boolean(message));
      });
      // Nhắc lại đúng giá sẽ hiện trên tin để người đăng thấy ngay nếu số bị hiểu khác ý mình.
      const paintPrice = () => {
        const { price: input, currency } = form.elements;
        const { value, error } = readPrice(input.value);
        input.closest('.field').querySelector('.error').textContent = amountError(error);
        input.toggleAttribute('aria-invalid', Boolean(error));
        form.querySelector('#price-read').textContent = value !== null ? t('form.priceReading', { price: `${formatNumber(value)} ${currency.value}` }) : `${error ? '' : `${t('form.priceHint')}\n`}${t('rates.hint')}`;
      };
      form.addEventListener('input', (e) => { if (['price', 'currency'].includes(e.target.name) && !e.isComposing) paintPrice(); });
      form.addEventListener('compositionend', (e) => { if (e.target.name === 'price') paintPrice(); });
      form.addEventListener('change', (e) => { if (e.target.name === 'price') { const { text, error } = readPrice(e.target.value); if (!error) e.target.value = text; } });
      form.elements.category.addEventListener('change', (e) => { form.querySelector('[data-extra]').innerHTML = String(categoryFields(getCategory(e.target.value))); show({}); });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = read();
        const errors = validateListing(input);
        show(errors);
        if (Object.keys(errors).length) { const first = form.querySelector('[aria-invalid]'); first?.focus({ preventScroll: true }); first?.closest('.field').scrollIntoView({ block: 'center' }); toast(t('form.checkFields'), 'error'); return; }
        const button = form.querySelector('.btn-primary');
        button.disabled = true;
        button.textContent = t('form.saving');
        try {
          const listing = await createListing(input);
          toast(t('listing.published'));
          navigate(`#/tin/${listing.id}`);
        } catch (error) {
          toast(error.message, 'error');
          button.disabled = false;
          button.textContent = t('nav.post');
        }
      });
    },
  };
}
