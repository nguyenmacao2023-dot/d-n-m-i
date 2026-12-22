import { html } from '../core/html.js';
import { AREAS, CURRENCIES } from '../core/config.js';
import { navigate } from '../core/router.js';
import { getCategory } from '../data/categories.js';
import { getUser } from '../services/session.js';
import { listCategories, createListing, validateListing } from '../services/marketplace.js';
import { toast } from '../ui/overlay.js';
import { topBar, guestState, notice } from '../ui/components.js';

const field = (name, label, control, { required = false, hint = '' } = {}) => html`<label class="field" data-field="${name}"><span>${label}${required && html` <i aria-hidden="true">*</i>`}</span>${control}${hint && html`<small>${hint}</small>`}<em class="error" id="err-${name}"></em></label>`;

function control(f) {
  const common = html`name="${f.key}" aria-describedby="err-${f.key}"`;
  if (f.type === 'select') return html`<select ${common}><option value="">Chọn</option>${f.options.map((o) => html`<option>${o}</option>`)}</select>`;
  if (f.type === 'textarea') return html`<textarea ${common} rows="3" maxlength="1000"></textarea>`;
  return html`<input ${common} type="${f.type}" ${f.type === 'number' ? html`inputmode="decimal" min="0" step="any"` : html`maxlength="160"`} placeholder="${f.placeholder ?? ''}">`;
}

function categoryFields(c) {
  if (!c) return '';
  return html`${c.notice && notice(c.notice)}
    ${c.hasPrice && html`<div class="field-row">${field('price', c.priceLabel, html`<input name="price" type="number" inputmode="decimal" min="0" step="any" aria-describedby="err-price">`, { hint: 'Để trống nếu muốn người xem liên hệ hỏi giá' })}
      ${field('currency', 'Loại tiền', html`<select name="currency">${CURRENCIES.map((x) => html`<option>${x}</option>`)}</select>`)}</div>`}
    ${c.fields.map((f) => field(f.key, f.unit ? `${f.label} (${f.unit})` : f.label, control(f), f))}`;
}

export async function postPage(_, query) {
  const bar = topBar({ title: 'Đăng tin' });
  if (!getUser()) return { title: 'Đăng tin', nav: 'post', body: html`${bar}${guestState('Đăng nhập để đăng tin cho cộng đồng.')}` };
  const selected = getCategory(query.category);
  return {
    title: 'Đăng tin', nav: 'post',
    body: html`${bar}<form class="form card" novalidate data-post>
      ${field('category', 'Danh mục', html`<select name="category" aria-describedby="err-category"><option value="">Chọn danh mục</option>${(await listCategories()).map((c) => html`<option value="${c.slug}" ${c === selected ? 'selected' : ''}>${c.name}</option>`)}</select>`, { required: true })}
      ${field('title', 'Tiêu đề', html`<input name="title" maxlength="120" aria-describedby="err-title">`, { required: true })}
      <div data-extra>${categoryFields(selected)}</div>
      ${field('description', 'Mô tả', html`<textarea name="description" rows="5" maxlength="3000" aria-describedby="err-description"></textarea>`, { required: true })}
      ${field('area', 'Khu vực', html`<select name="area" aria-describedby="err-area"><option value="">Chọn khu vực</option>${AREAS.map((a) => html`<option value="${a.id}">${a.name}</option>`)}</select>`, { required: true })}
      ${field('phone', 'Số điện thoại liên hệ', html`<input name="phone" type="tel" autocomplete="tel" maxlength="20" aria-describedby="err-phone">`, { required: true, hint: 'Số này sẽ hiện công khai trong tin' })}
      ${notice('Bản xem trước: tin chỉ lưu trên máy này và chưa thêm được ảnh.')}
      <button class="btn btn-primary btn-block">Đăng tin</button></form>`,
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
      form.elements.category.addEventListener('change', (e) => { form.querySelector('[data-extra]').innerHTML = String(categoryFields(getCategory(e.target.value))); show({}); });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = read();
        const errors = validateListing(input);
        show(errors);
        if (Object.keys(errors).length) { const first = form.querySelector('[aria-invalid]'); first?.focus({ preventScroll: true }); first?.closest('.field').scrollIntoView({ block: 'center' }); toast('Hãy kiểm tra các ô được đánh dấu', 'error'); return; }
        const button = form.querySelector('.btn-primary');
        button.disabled = true;
        button.textContent = 'Đang lưu...';
        try {
          const listing = await createListing(input);
          toast('Đã đăng tin');
          navigate(`#/tin/${listing.id}`);
        } catch (error) {
          toast(error.message, 'error');
          button.disabled = false;
          button.textContent = 'Đăng tin';
        }
      });
    },
  };
}
