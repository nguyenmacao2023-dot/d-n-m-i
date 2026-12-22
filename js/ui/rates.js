// Thẻ tỷ giá trên trang chủ: bảng 4 loại tiền, máy quy đổi hai chiều và thông tin nguồn.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { readStore, writeStore } from '../core/storage.js';
import { formatDateTime, timeAgo } from '../core/format.js';
import { readAmount, writeAmount, MAX_DIGITS } from '../core/amount.js';
import { FOREIGN, SOURCE, vndPer, toVnd, fromVnd, getRates, checkRates, refreshRates, retryAfterOnline, onRates } from '../services/rates.js';
import { icon } from './icons.js';
import { toast } from './overlay.js';

const UNIT_VND = 100000; // chiều VND → ngoại tệ hiện theo 100,000 VND để số dễ đọc
const prefs = readStore('ratesView', {});
// side: ô người dùng gõ sau cùng. Ô còn lại luôn được tính từ ô này.
const view = { code: FOREIGN.includes(prefs.code) ? prefs.code : 'MOP', reverse: prefs.reverse === true, open: prefs.open === true, side: 'foreign', value: 100 };
const remember = () => writeStore('ratesView', { code: view.code, reverse: view.reverse, open: view.open });

const boardValue = (data, code) => (view.reverse
  ? writeAmount(fromVnd(data, code, UNIT_VND), 2)
  : new Intl.NumberFormat('en-US', vndPer(data, code) < 10000 ? { minimumFractionDigits: 1, maximumFractionDigits: 1 } : { maximumFractionDigits: 0 }).format(vndPer(data, code)));

const quote = (code) => html`<button class="rate" data-rate="${code}" aria-pressed="false">
  <span class="rate-from" data-from></span><strong data-value></strong><span class="rate-to" data-to></span></button>`;

const amountField = (side) => html`<div class="convert-row" data-side="${side}">
  ${side === 'foreign' ? html`<select data-currency aria-label="${t('rates.currency')}">${FOREIGN.map((c) => html`<option>${c}</option>`)}</select>` : html`<b>VND</b>`}
  <input type="text" inputmode="${side === 'foreign' ? 'decimal' : 'numeric'}" autocomplete="off" enterkeyhint="done" data-amount="${side}" aria-describedby="rateError"></div>`;

export const ratesCard = () => html`<section class="rates" data-rates aria-labelledby="ratesTitle">
  <div class="rates-head"><div><h2 id="ratesTitle">${t('rates.title')}</h2><p data-status role="status"></p></div>
    <button class="icon-btn" data-refresh aria-label="${t('rates.refresh')}">${icon('refresh-cw')}</button></div>
  <div class="rates-body" data-body>
    <div class="rates-dir" role="group" aria-label="${t('rates.direction')}"><button data-dir="">${t('rates.toVnd')}</button><button data-dir="1">${t('rates.fromVnd')}</button></div>
    <div class="rates-board">${FOREIGN.map(quote)}</div>
    <div class="rates-foot"><button class="rates-toggle" data-toggle aria-controls="ratesMore"><span>${t('rates.convert')}</span>${icon('chevron-right')}</button>
      <a href="${SOURCE.url}" target="_blank" rel="noopener">${SOURCE.name}</a></div>
    <div id="ratesMore" class="rates-more" data-more>
      <div class="convert" data-convert>${amountField('foreign')}<button class="icon-btn convert-swap" data-swap aria-label="${t('rates.swap')}">${icon('arrow-up-down')}</button>${amountField('vnd')}</div>
      <p class="error" id="rateError" data-error role="alert"></p>
      <dl class="rates-facts"><div><dt>${t('rates.sourceTime')}</dt><dd data-source-time></dd></div><div><dt>${t('rates.checkedTime')}</dt><dd data-checked-time></dd></div><div><dt>${t('rates.nextTime')}</dt><dd data-next-time></dd></div></dl>
      <p class="rates-about">${t('rates.about')}</p>
    </div>
  </div>
  <div class="rates-none" data-none><b>${t('rates.none')}</b><p>${t('rates.noneText')}</p><button class="btn btn-small btn-outline" data-refresh>${icon('refresh-cw')}${t('action.retry')}</button></div>
</section>`;

let card = null;
const $ = (selector) => card.querySelector(selector);

function statusText({ data, status }) {
  const time = data && formatDateTime(data.updatedAt);
  return { loading: t('rates.loading'), updating: t('rates.updating'), none: '', ok: data && t('rates.updated', { ago: timeAgo(new Date(data.updatedAt).toISOString()).toLowerCase() }),
    failed: t('rates.stale', { time }), offline: t('rates.offline', { time }), late: t('rates.late', { time }) }[status];
}

// Chỉ nhấn nhẹ một lần khi con số thật sự đổi do có tỷ giá mới.
function setValue(el, text, animate) {
  if (el.textContent === text) return;
  const changed = animate && el.textContent !== '';
  el.textContent = text;
  if (changed) { el.classList.remove('rate-changed'); void el.offsetWidth; el.classList.add('rate-changed'); }
}
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };

function paintConverter(data, keep) {
  const foreign = view.side === 'foreign' ? view.value : view.value === null ? null : fromVnd(data, view.code, view.value);
  const vnd = view.side === 'vnd' ? view.value : view.value === null ? null : toVnd(data, view.code, view.value);
  if (keep !== 'foreign') $('[data-amount=foreign]').value = writeAmount(foreign, 2);
  if (keep !== 'vnd') $('[data-amount=vnd]').value = writeAmount(vnd, 0);
}

function paint({ animate = false } = {}) {
  if (!card?.isConnected) return;
  const state = getRates();
  const { data, status } = state;
  card.dataset.state = status;
  setText($('[data-status]'), statusText(state));
  card.querySelectorAll('[data-refresh]').forEach((b) => { b.disabled = status === 'loading' || status === 'updating'; });
  $('[data-none]').hidden = status !== 'none';
  $('[data-body]').hidden = status === 'none';
  $('[data-body]').inert = !data;
  card.querySelectorAll('[data-dir]').forEach((b) => b.setAttribute('aria-pressed', String(Boolean(b.dataset.dir) === view.reverse)));
  card.querySelectorAll('[data-rate]').forEach((el) => {
    const code = el.dataset.rate;
    const from = view.reverse ? '100,000 VND' : `1 ${code}`;
    const to = view.reverse ? code : 'VND';
    const value = data ? boardValue(data, code) : '';
    el.setAttribute('aria-pressed', String(code === view.code));
    if (data) el.setAttribute('aria-label', `${from} = ${value} ${to}. ${t('rates.pick', { code })}`);
    // Dòng MOP ghi đủ hai đơn vị; ba ô nhỏ chỉ ghi loại tiền cho gọn.
    setText(el.querySelector('[data-from]'), view.reverse && code !== 'MOP' ? code : from);
    setText(el.querySelector('[data-to]'), to);
    setValue(el.querySelector('[data-value]'), value, animate);
  });
  $('[data-toggle]').setAttribute('aria-expanded', String(view.open));
  $('[data-more]').hidden = !view.open;
  $('[data-convert]').classList.toggle('reverse', view.reverse);
  $('[data-currency]').value = view.code;
  $('[data-amount=foreign]').setAttribute('aria-label', t('rates.amount', { code: view.code }));
  $('[data-amount=vnd]').setAttribute('aria-label', t('rates.amount', { code: 'VND' }));
  if (!data) return;
  setText($('[data-source-time]'), formatDateTime(data.updatedAt));
  setText($('[data-checked-time]'), formatDateTime(data.checkedAt));
  setText($('[data-next-time]'), formatDateTime(data.nextAt));
  const typing = document.activeElement?.dataset?.amount;
  paintConverter(data, typing === view.side ? typing : null);
}

function onAmount(input, event) {
  const side = input.dataset.amount;
  const decimals = side === 'vnd' ? 0 : 2;
  let raw = input.value;
  let caret = input.selectionStart ?? raw.length;
  // Bàn phím tiếng Việt gõ dấu phẩy cho phần lẻ: đổi thành dấu chấm. Dấu phẩy có sẵn trong ô chỉ là dấu ngăn hàng nghìn.
  if (decimals && event.data) {
    const typed = event.data.normalize('NFKC');
    const separator = typed === ',' || typed === '.' || typed === '。';
    const rest = raw.slice(0, caret - 1) + raw.slice(caret);
    if (separator && rest.includes('.')) raw = rest.replace(/,/g, ''); // đã có phần lẻ, bỏ dấu gõ thừa
    else if (separator) raw = `${raw.slice(0, caret - 1).replace(/,/g, '')}.${raw.slice(caret).replace(/,/g, '')}`;
    else raw = raw.replace(/,/g, '');
    caret = caret - (input.value.slice(0, caret).match(/,/g)?.length ?? 0) + (typed === ',' ? 1 : 0);
  } else if (decimals && event.inputType?.startsWith('delete')) {
    caret -= raw.slice(0, caret).match(/,/g)?.length ?? 0;
    raw = raw.replace(/,/g, '');
  }
  const { text, value, error } = readAmount(raw, decimals);
  // Giữ con trỏ sau đúng ký tự số người dùng vừa gõ, dù dấu ngăn hàng nghìn đổi chỗ.
  const kept = raw.slice(0, caret).replace(decimals ? /[^\d.]/g : /\D/g, '').length;
  input.value = text;
  let at = 0;
  for (let seen = 0; at < text.length && seen < kept; at++) if (text[at] !== ',') seen++;
  input.setSelectionRange(at, at);
  view.side = side;
  view.value = value;
  $('[data-error]').textContent = error ? t(`rates.${error}`, { n: MAX_DIGITS }) : '';
  input.toggleAttribute('aria-invalid', Boolean(error));
  paintConverter(getRates().data, side);
}

async function onRefresh() {
  const { key, params, error } = await refreshRates();
  toast(t(key, params), error ? 'error' : 'ok');
}

export function mountRates(root) {
  card = root.querySelector('[data-rates]');
  card.addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (!el || el.disabled) return;
    if (el.hasAttribute('data-refresh')) { onRefresh(); return; }
    if (el.dataset.rate) { view.code = el.dataset.rate; view.open = true; }
    else if (el.dataset.dir !== undefined) view.reverse = Boolean(el.dataset.dir);
    else if (el.hasAttribute('data-swap')) view.reverse = !view.reverse;
    else if (el.hasAttribute('data-toggle')) view.open = !view.open;
    else return;
    remember();
    paint();
  });
  card.addEventListener('input', (e) => { if (e.target.dataset.amount && !e.isComposing) onAmount(e.target, e); });
  card.addEventListener('compositionend', (e) => { if (e.target.dataset.amount) onAmount(e.target, e); });
  card.addEventListener('change', (e) => {
    if (e.target.matches('[data-currency]')) { view.code = e.target.value; remember(); paint(); }
  });
  card.addEventListener('focusin', (e) => { if (e.target.dataset.amount) e.target.select(); });
  checkRates();
  paint();
}

// Mỗi phút: làm mới dòng "cập nhật ... trước" và hỏi xem đã tới giờ tải lại chưa. Không gọi mạng nếu nguồn chưa tới giờ có số mới.
const tick = () => { if (card?.isConnected && !document.hidden) { checkRates(); paint(); } };
onRates(() => paint({ animate: true }));
setInterval(tick, 60000);
document.addEventListener('visibilitychange', tick);
window.addEventListener('online', () => { if (card?.isConnected) { retryAfterOnline(); paint(); } });
window.addEventListener('offline', () => paint());
