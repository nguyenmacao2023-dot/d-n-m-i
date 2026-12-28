// Bảng "Viết hộ mình": người đăng chỉ chọn vài ô, kể thêm vài chữ hoặc chỉ có ảnh; AI viết thành tin, xem trước, xin viết khác đi, rồi mới dùng.
import { t, term } from '../core/i18n.js';
import { html } from '../core/html.js';
import { AREAS, CURRENCIES } from '../core/config.js';
import { CATEGORIES, getCategory, isAsked } from '../data/categories.js';
import { helpWrite } from '../services/quick.js';
import { AuthRequiredError } from '../services/session.js';
import { openSheet, closeSheet, toast } from './overlay.js';
import { icon } from './icons.js';

const COMMON = ['tim-tro', 'viec-lam', 'thanh-ly', 'am-thuc', 'lam-dep', 'gui-do'];
/** Những điều người xem hay hỏi nhất, theo thứ tự. Danh mục khác thì hỏi các ô bắt buộc. */
const ASKS = {
  'tim-tro': ['roomKind', 'roomType', 'price', 'area', 'deposit', 'utilities', 'moveIn', 'wantFrom', 'amenities'],
  'viec-lam': ['jobKind', 'position', 'jobType', 'price', 'workHours', 'board', 'area'],
  'thanh-ly': ['condition', 'price', 'reason', 'area'],
  'am-thuc': ['dishType', 'price', 'area'],
};
const EXTRA = ['price', 'area'];
const askKeys = (c) => ASKS[c?.slug] ?? [...(c?.fields.filter((f) => f.required).map((f) => f.key) ?? []), ...EXTRA];
const has = (v) => (Array.isArray(v) ? v.length > 0 : Boolean(String(v ?? '').trim()));

/** Ảnh gửi cho AI chỉ cần đủ nhìn: thu nhỏ để gửi nhanh. Ảnh đã nằm trên máy chủ thì bỏ qua. */
export async function smallPhoto(src, side = 900) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const k = Math.min(1, side / Math.max(img.width, img.height));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}

/** start: { category, text, answers: { price, currency, area, …ô của danh mục } }. images: ảnh đang có trong form.
    onUse nhận { ai, values, warnings, phone, answered }: answered là những ô người đăng tự trả lời ở đây, được ưu tiên hơn chữ AI đoán. */
export function openWriter({ start, images, onUse }) {
  let slug = start.category;
  const answers = { currency: 'MOP', ...start.answers };
  let typed = start.text;
  let done = null; // bản AI vừa viết
  let busy = false;
  const photos = images.filter((src) => src.startsWith('data:')).slice(0, 3);
  const box = openSheet(t('help.title'), html`<div data-writer></div>`, 'is-writer');
  const root = box.querySelector('[data-writer]');

  const chip = (key, value, label, on) => html`<button type="button" class="chip" data-set="${key}" data-value="${value}" aria-pressed="${on ? 'true' : 'false'}">${label}</button>`;
  const group = (label, inner) => html`<div class="field" role="group" aria-label="${label}"><span>${label}</span>${inner}</div>`;
  function control(key, c) {
    if (key === 'price') {
      if (c && !c.hasPrice) return '';
      const unit = c?.fields.find((f) => f.isUnit);
      return html`${group(c?.priceLabel ?? term('Giá'), html`<div class="writer-price"><input data-put="price" inputmode="decimal" maxlength="16" value="${answers.price ?? ''}" aria-label="${c?.priceLabel ?? term('Giá')}"><select data-put="currency" aria-label="${t('field.currency')}">${CURRENCIES.map((x) => html`<option ${x === answers.currency ? 'selected' : ''}>${x}</option>`)}</select></div>
        ${unit && html`<div class="writer-chips">${unit.options.map((o) => chip(unit.key, o, term(o), (answers[unit.key] ?? unit.preset) === o))}</div>`}`)}`;
    }
    if (key === 'area') return group(t('field.area'), html`<div class="writer-chips">${AREAS.map((a) => chip('area', a.id, a.name, answers.area === a.id))}</div>`);
    const f = c?.fields.find((x) => x.key === key);
    if (!f || !isAsked(f, answers)) return '';
    if (f.type === 'select' || f.type === 'checks') return group(f.label, html`<div class="writer-chips">${f.options.map((o) => chip(f.key, o, term(o), f.type === 'checks' ? answers[f.key]?.includes(o) : answers[f.key] === o))}</div>`);
    return html`<label class="field"><span>${f.label}</span><input data-put="${f.key}" type="${f.type === 'date' ? 'date' : 'text'}" maxlength="200" value="${answers[f.key] ?? ''}" placeholder="${f.placeholder ?? ''}"></label>`;
  }
  const hint = () => t(['tim-tro', 'viec-lam', 'thanh-ly', 'am-thuc'].includes(slug) ? `help.tell.${slug}` : 'help.tell.other');
  function paintAsk() {
    const c = getCategory(slug);
    for (const f of c?.fields ?? []) if (!f.isUnit && f.preset && answers[f.key] === undefined) answers[f.key] = f.preset;
    root.innerHTML = String(html`<p class="muted">${t('help.intro')}</p>
      ${group(t('help.what'), html`<div class="writer-chips">${COMMON.map((s) => html`<button type="button" class="chip" data-kind="${s}" aria-pressed="${s === slug ? 'true' : 'false'}">${getCategory(s).name}</button>`)}</div>
        <select data-kind-more aria-label="${t('category.label')}"><option value="">${t('help.other')}</option>${CATEGORIES.filter((x) => !COMMON.includes(x.slug)).map((x) => html`<option value="${x.slug}" ${x.slug === slug ? 'selected' : ''}>${x.name}</option>`)}</select>`)}
      ${c && askKeys(c).map((key) => control(key, c))}
      <label class="field"><span>${t('help.tell')}</span><textarea data-typed rows="4" maxlength="3000" placeholder="${hint()}">${typed}</textarea></label>
      <p class="notice"><span>${photos.length ? t('help.withPhotos', { n: photos.length }) : t('help.noPhotos')}</span></p>
      <em class="error" role="alert"></em><button type="button" class="btn btn-primary btn-block" data-write>${t('help.write')}</button><p class="muted small">${t('help.privacy')}</p>`);
  }
  const labelOf = (key, c) => (key === 'price' ? c.priceLabel : key === 'area' ? t('field.area') : c.fields.find((f) => f.key === key)?.label);
  /** Điều người xem hay hỏi mà cả người đăng lẫn AI đều chưa điền được. */
  function missing() {
    const c = getCategory(done.values.category);
    if (!c) return [];
    const known = { ...done.values.attributes, ...answers };
    return askKeys(c).filter((key) => (key === 'price' ? c.hasPrice && !has(answers.price) && !has(done.values.price) : key === 'area' ? !has(answers.area) && !has(done.values.area) : (() => { const f = c.fields.find((x) => x.key === key); return f && isAsked(f, known) && !f.fallback && !has(known[key]); })())).map((key) => labelOf(key, c)).slice(0, 4);
  }
  function paintResult() {
    const lacks = missing();
    root.innerHTML = String(html`<div class="writer-result" role="status"><b class="muted small">${t('help.preview')}</b><h3>${done.values.title}</h3><p>${done.values.description}</p></div>
      ${done.warnings.length > 0 && html`<div class="notice notice-warn"><div>${done.warnings.map((w) => html`<p>• ${w}</p>`)}</div></div>`}
      ${lacks.length > 0 && html`<div class="notice"><div><b>${t('help.lacks')}</b><p>${lacks.join(' · ')}</p></div></div>`}
      <button type="button" class="btn btn-primary btn-block" data-use>${t('help.use')}</button>
      <button type="button" class="btn btn-quiet btn-block" data-back>${icon('pencil')}${t('help.more')}</button>
      ${group(t('help.again'), html`<div class="writer-chips">${['short', 'full', 'warm'].map((s) => html`<button type="button" class="chip" data-style="${s}">${t(`help.style.${s}`)}</button>`)}</div>`)}
      <em class="error" role="alert"></em>`);
    box.scrollTop = 0;
  }
  const facts = () => {
    const c = getCategory(slug);
    const out = [];
    for (const f of c?.fields ?? []) if (!f.isUnit && isAsked(f, answers) && has(answers[f.key])) out.push({ label: f.label, value: [answers[f.key]].flat().join(', ') });
    const unit = c?.fields.find((f) => f.isUnit);
    const per = unit && (answers[unit.key] ?? unit.preset);
    if (has(answers.price)) out.push({ label: c?.priceLabel ?? 'Giá', value: `${answers.price} ${answers.currency}${per ? `/${per}` : ''}` });
    if (has(answers.area)) out.push({ label: 'Khu vực', value: AREAS.find((a) => a.id === answers.area)?.name ?? '' });
    return out;
  };
  async function write(style = '') {
    if (busy) return;
    const known = facts();
    const error = root.querySelector('[role=alert]');
    if (typed.trim().length < 5 && !photos.length && !known.some((f) => !getCategory(slug)?.fields.some((x) => x.preset && x.label === f.label && x.preset === f.value))) { error.textContent = t('help.empty'); return; }
    busy = true;
    error.textContent = '';
    root.setAttribute('aria-busy', 'true');
    const buttons = [...root.querySelectorAll('button, input, select, textarea')];
    buttons.forEach((b) => { b.disabled = true; });
    const main = root.querySelector('[data-write], [data-use]');
    const was = main.textContent;
    main.textContent = t('help.working');
    try {
      const seen = (await Promise.all(photos.map((src) => smallPhoto(src).catch(() => null)))).filter(Boolean);
      const next = await helpWrite({ typed, category: slug, facts: known, photos: seen, style, previous: style && done ? { title: done.values.title, description: done.values.description } : null });
      if (!root.isConnected || !box.open) return;
      done = { ...next, answered: { ...answers }, category: slug };
      if (!done.ai) { closeSheet(); onUse(done); return; } // AI chưa dùng được: điền giúp vài ô, nói rõ ở form
      paintResult();
    } catch (failure) {
      if (!root.isConnected) return;
      buttons.forEach((b) => { b.disabled = false; });
      main.textContent = was;
      if (failure instanceof AuthRequiredError) toast(t('help.login'), 'error');
      error.textContent = failure instanceof AuthRequiredError ? t('help.login') : failure.message;
    } finally { busy = false; root.removeAttribute('aria-busy'); }
  }
  const setKind = (next) => { slug = next; paintAsk(); };
  root.addEventListener('input', (e) => {
    if (e.target.matches('[data-typed]')) typed = e.target.value;
    else if (e.target.dataset.put) answers[e.target.dataset.put] = e.target.value;
  });
  root.addEventListener('change', (e) => { if (e.target.matches('[data-kind-more]')) setKind(e.target.value); });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || busy) return;
    if ('kind' in b.dataset) { setKind(b.dataset.kind === slug ? '' : b.dataset.kind); root.querySelector(`[data-kind="${b.dataset.kind}"]`).focus({ preventScroll: true }); return; }
    if (b.dataset.set) {
      const { set: key, value } = b.dataset;
      const f = getCategory(slug)?.fields.find((x) => x.key === key);
      if (f?.type === 'checks') { const list = answers[key] ?? []; answers[key] = list.includes(value) ? list.filter((x) => x !== value) : [...list, value]; } else answers[key] = answers[key] === value ? '' : value;
      paintAsk();
      root.querySelector(`[data-set="${key}"][data-value="${CSS.escape(value)}"]`)?.focus({ preventScroll: true });
      return;
    }
    if ('write' in b.dataset) write();
    if ('style' in b.dataset) write(b.dataset.style);
    if ('back' in b.dataset) { slug = done.values.category || slug; paintAsk(); }
    if ('use' in b.dataset) { closeSheet(); onUse(done); }
  });
  paintAsk();
}
