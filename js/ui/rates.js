// Thẻ tỷ giá: bốn loại tiền đổi sang VND, ô tính nhanh một chiều (ra tiền Việt, peso Philippines hay rupiah Indonesia) và thông tin nguồn.
import { t } from '../core/i18n.js';
import { html, setInvalid } from '../core/html.js';
import { readStore, writeStore } from '../core/storage.js';
import { formatDateTime, timeAgo, NUMBER_LOCALE } from '../core/format.js';
import { readAmount, writeAmount, amountError, MAX_AMOUNT } from '../core/amount.js';
import { FOREIGN, HOME, SOURCE, homeCode, saveHome, vndPer, rate, getRates, checkRates, refreshRates, retryAfterOnline, onRates } from '../services/rates.js';
import { icon } from './icons.js';
import { toast } from './overlay.js';

const SYMBOL = { MOP: 'P', HKD: 'HK$', CNY: '¥', USD: '$' };
const prefs = readStore('ratesView', {});
// amount: kết quả đọc ô người dùng gõ. Ô VND luôn được tính từ đây.
// Mọi số trên thẻ viết theo ngôn ngữ đang dùng, như giá trên tin: tiếng Việt 3.180,5 và 4.770.000; tiếng Trung, tiếng Anh 3,180.5 và 4,770,000.
// to: tiền nhận ở quê nhà (homeCode): theo lựa chọn đã nhớ, chưa chọn thì theo ngôn ngữ giao diện.
const view = { code: FOREIGN.includes(prefs.code) ? prefs.code : 'MOP', to: homeCode(), open: prefs.open === true, amount: readAmount('100', true) };
const remember = () => writeStore('ratesView', { ...readStore('ratesView', null), code: view.code, open: view.open });
const homeValue = (data, code) => new Intl.NumberFormat(NUMBER_LOCALE, { maximumFractionDigits: code === 'PHP' ? 2 : 0 }).format(rate(data, 'MOP', code));

const boardValue = (data, code) => new Intl.NumberFormat(NUMBER_LOCALE, vndPer(data, code) < 10000 ? { minimumFractionDigits: 1, maximumFractionDigits: 1 } : { maximumFractionDigits: 0 }).format(vndPer(data, code));

const quote = (code) => html`<button class="rate" data-rate="${code}" aria-pressed="false">
  <span class="rate-from"><i class="rate-mark is-${code}" aria-hidden="true">${SYMBOL[code]}</i>1 ${code}</span><strong data-value></strong><span class="rate-to">VND</span></button>`;

const amountField = (side) => html`<div class="convert-row" data-side="${side}">
  ${side === 'foreign' ? html`<select data-currency aria-label="${t('rates.currency')}">${FOREIGN.map((c) => html`<option>${c}</option>`)}</select>` : html`<select data-home aria-label="${t('rates.home')}">${HOME.map((c) => html`<option>${c}</option>`)}</select>`}
  <input type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" maxlength="40" data-amount="${side}" ${side === 'vnd' ? 'readonly' : ''} aria-describedby="rateRead rateHint"></div>`;

export const ratesCard = () => html`<section class="rates" data-rates aria-labelledby="ratesTitle">
  <div class="rates-head"><span class="head-icon is-green">${icon('chart-line')}</span><div><h2 id="ratesTitle">${t('rates.title')}</h2><p data-status role="status"></p></div>
    <button class="icon-btn" data-refresh aria-label="${t('rates.refresh')}">${icon('refresh-cw')}</button></div>
  <div class="rates-body" data-body>
    <div class="rates-board">${FOREIGN.map(quote)}</div>
    <p class="rates-home" data-home-line hidden></p>
    <p class="rates-note">${icon('info')}<span>${t('rates.notice')}</span></p>
    <div class="rates-foot"><button class="rates-toggle" data-toggle aria-controls="ratesMore"><span>${t('rates.convert')}</span>${icon('chevron-right')}</button>
      <a href="${SOURCE.url}" target="_blank" rel="noopener">${SOURCE.name}</a></div>
    <div id="ratesMore" class="rates-more" data-more>
      <div class="convert" data-convert>${amountField('foreign')}${amountField('vnd')}</div>
      <p class="rates-read" id="rateRead" data-read role="status"></p>
      <p class="rates-hint" id="rateHint">${t('rates.hint')}</p>
      <dl class="rates-facts"><div><dt>${t('rates.sourceTime')}</dt><dd data-source-time></dd></div><div><dt>${t('rates.checkedTime')}</dt><dd data-checked-time></dd></div><div><dt>${t('rates.nextTime')}</dt><dd data-next-time></dd></div></dl>
      <p class="rates-about">${t('rates.about')}</p>
    </div>
  </div>
  <div class="rates-none" data-none><b data-none-title></b><p data-none-text></p><button class="btn btn-small btn-outline" data-refresh>${icon('refresh-cw')}${t('action.retry')}</button></div>
</section>`;

let card = null;
let always = false; // trang tỷ giá riêng luôn mở phần chi tiết
const $ = (selector) => card.querySelector(selector);

function statusText({ data, status }) {
  const time = data && formatDateTime(data.updatedAt);
  return { loading: t('rates.loading'), updating: t('rates.updating'), none: '', unverified: '', suspect: t('rates.suspect', { time }), ok: data && t('rates.updated', { ago: timeAgo(new Date(data.updatedAt).toISOString()).toLowerCase() }),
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

/** keep: không viết lại ô người dùng đang gõ, để con trỏ và cách viết của họ giữ nguyên. */
function paintConverter(data, keep) {
  const { value, text, plain } = view.amount;
  const to = rate(data, view.code, view.to) ? view.to : 'VND'; // bản tỷ giá cũ chưa có peso, rupiah
  const vnd = value === null ? null : value * rate(data, view.code, to);
  const error = view.amount.error || (vnd > MAX_AMOUNT ? 'tooLarge' : '');
  // Có lỗi thì để trống ô kết quả: số cũ nằm cạnh số nhập sai sẽ bị đọc nhầm là kết quả.
  const result = error || value === null ? '' : writeAmount(vnd, to === 'PHP' ? 2 : 0, true);
  const source = $('[data-amount=foreign]');
  const target = $('[data-amount=vnd]');
  if (!keep) source.value = text;
  target.value = result;
  setInvalid(source, Boolean(error));
  for (const el of [source, target]) el.dataset.size = el.value.length > 14 ? 's' : el.value.length > 11 ? 'm' : '';
  const read = $('[data-read]');
  read.classList.toggle('error', Boolean(error));
  setText(read, error ? amountError(error, to, true) : value === null ? t('rates.empty') : t('rates.reading', { amount: `${plain} ${view.code}` }));
}

function paint({ animate = false } = {}) {
  if (!card?.isConnected) return;
  const state = getRates();
  const { data, status } = state;
  card.dataset.state = status;
  setText($('[data-status]'), statusText(state));
  card.querySelectorAll('[data-refresh]').forEach((b) => { b.disabled = status === 'loading' || status === 'updating'; });
  const empty = status === 'none' || status === 'unverified';
  $('[data-none]').hidden = !empty;
  $('[data-body]').hidden = empty;
  setText($('[data-none-title]'), t(status === 'unverified' ? 'rates.needsCheck' : 'rates.none'));
  setText($('[data-none-text]'), t(status === 'unverified' ? 'rates.unverifiedText' : 'rates.noneText'));
  $('[data-body]').inert = !data;
  card.querySelectorAll('[data-rate]').forEach((el) => {
    const code = el.dataset.rate;
    const value = data ? boardValue(data, code) : '';
    el.setAttribute('aria-pressed', String(code === view.code));
    if (data) el.setAttribute('aria-label', `1 ${code} = ${value} VND. ${t('rates.pick', { code })}`);
    setValue(el.querySelector('[data-value]'), value, animate);
  });
  $('[data-toggle]').setAttribute('aria-expanded', String(view.open));
  $('[data-toggle]').hidden = always;
  $('[data-more]').hidden = !view.open && !always;
  $('[data-currency]').value = view.code;
  $('[data-amount=foreign]').setAttribute('aria-label', t('rates.amount', { code: view.code }));
  $('[data-amount=vnd]').setAttribute('aria-label', t('rates.amount', { code: view.to }));
  if (!data) return;
  const home = $('[data-home]');
  for (const o of home.options) o.disabled = !rate(data, 'MOP', o.value);
  home.value = rate(data, 'MOP', view.to) ? view.to : 'VND';
  const extra = ['PHP', 'IDR'].filter((c) => rate(data, 'MOP', c));
  $('[data-home-line]').hidden = !extra.length;
  setText($('[data-home-line]'), extra.length ? `${t('rates.homeLine')} ${extra.map((c) => `1 MOP = ${homeValue(data, c)} ${c}`).join(' · ')}` : '');
  setText($('[data-source-time]'), formatDateTime(data.updatedAt));
  setText($('[data-checked-time]'), formatDateTime(data.checkedAt));
  setText($('[data-next-time]'), formatDateTime(data.nextAt));
  paintConverter(data, document.activeElement === $('[data-amount=foreign]'));
}

function onAmount(input) {
  view.amount = readAmount(input.value, true);
  paintConverter(getRates().data, true);
}

async function onRefresh() {
  const { key, params, error } = await refreshRates();
  toast(t(key, params), error ? 'error' : 'ok');
}

/** full: trang tỷ giá riêng, phần chi tiết luôn mở. */
export function mountRates(root, full = false) {
  always = full;
  view.to = homeCode(); // có thể vừa đổi ở Tính lương hay So chỗ gửi tiền
  card = root.querySelector('[data-rates]');
  card.addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (!el || el.disabled) return;
    if (el.hasAttribute('data-refresh')) { onRefresh(); return; }
    if (el.dataset.rate) { view.code = el.dataset.rate; view.open = true; }
    else if (el.hasAttribute('data-toggle')) view.open = !view.open;
    else return;
    remember();
    paint();
  });
  card.addEventListener('input', (e) => { if (e.target.dataset.amount === 'foreign' && !e.isComposing) onAmount(e.target); });
  card.addEventListener('compositionend', (e) => { if (e.target.dataset.amount === 'foreign') onAmount(e.target); });
  card.addEventListener('change', (e) => {
    if (e.target.matches('[data-currency]')) { view.code = e.target.value; remember(); paint(); }
    if (e.target.matches('[data-home]')) { view.to = e.target.value; saveHome(view.to); paint(); }
    // Rời ô: viết lại số hợp lệ theo ngôn ngữ đang dùng (1.500,50 hoặc 1,500.50). Số sai giữ nguyên để người dùng tự sửa.
    if (e.target.dataset.amount === 'foreign') paintConverter(getRates().data, false);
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
