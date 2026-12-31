// Lịch ca và sổ công (#/lich-ca): lịch tháng, chạm một ngày để ghi ca; tổng giờ của tháng; lương tạm tính theo lương và hệ số tăng ca người dùng tự nhập; so với số chủ trả.
// Mọi thứ chỉ nằm trên máy này (khóa 'lich-ca'). Phép tính ở core/ca.js, dùng lại phép quy đổi của trang Tính lương.
import { t, lang } from '../core/i18n.js';
import { html, setInvalid } from '../core/html.js';
import { readStore, writeStore } from '../core/storage.js';
import { localAmount as readAmount, localPrice as readPrice, localText, amountError } from '../core/amount.js';
import { formatPrice as formatNumber } from '../core/format.js';
import { todayInMacao, dayNumber, fromDay, isoOf, dayOf } from '../core/lunar.js';
import { SHIFTS, cleanDay, cleanBook, monthTotals, estimatePay } from '../core/ca.js';
import { cleanPayDay } from '../core/macao-cua-toi.js';
import { say, monthText, solarText } from '../ui/lunar-text.js';
import { mountAmounts } from '../ui/amount-input.js';
import { icon } from '../ui/icons.js';
import { onNewDay } from '../ui/qua-ngay.js';
import { openSheet, closeSheet, toast } from '../ui/overlay.js';
import { topBar } from '../ui/components.js';

const KEY = 'lich-ca';
const MAX_DAYS = 1200; // hơn ba năm; đầy thì bỏ ngày cũ nhất
const PERS = ['giờ', 'tháng'];
const money = (n) => formatNumber(Math.round(n * 10) / 10);
const hoursText = (n) => formatNumber(n);

/** Sổ trên máy: { days: { 'YYYY-MM-DD': { k, h, ot } }, set: { per, rate, times, shift, week, payDay }, paid: { 'YYYY-MM': chữ đã nhập } }. */
export function readBook() {
  const v = readStore(KEY, null) ?? {};
  const set = v.set && typeof v.set === 'object' ? v.set : {};
  const text = (x) => (typeof x === 'string' ? x.slice(0, 20) : '');
  return { days: cleanBook(v.days), set: { per: PERS.includes(set.per) ? set.per : 'giờ', rate: text(set.rate), times: text(set.times), shift: text(set.shift) || '8', week: text(set.week) || '6', payDay: text(set.payDay) }, paid: Object.fromEntries(Object.entries(v.paid && typeof v.paid === 'object' ? v.paid : {}).filter(([ym]) => /^\d{4}-\d{2}$/.test(ym)).map(([ym, x]) => [ym, text(x)])) };
}
function saveBook(book) {
  const keep = Object.keys(book.days).sort().slice(-MAX_DAYS);
  return writeStore(KEY, { ...book, days: Object.fromEntries(keep.map((iso) => [iso, book.days[iso]])) });
}
const ymOf = (day) => isoOf(day).slice(0, 7);
const firstOf = (ym) => dayOf(`${ym}-01`);
const stepMonth = (ym, by) => { const { y, m } = fromDay(firstOf(ym)); return ymOf(dayNumber(y, m + by, 1)); };

const tag = (d) => (d.k === 'gio' ? `${hoursText(d.h)}${t('ca.h')}` : t(`ca.short.${d.k}`));
function cell(day, book, today) {
  const iso = isoOf(day);
  const d = book.days[iso];
  const label = [solarText(day), d ? `${t(`ca.kind.${d.k}`)}${d.k !== 'nghi' ? `, ${t('ca.sayHours', { n: hoursText(d.h) })}` : ''}${d.ot ? `, ${t('ca.sayOt', { n: hoursText(d.ot) })}` : ''}` : t('ca.empty'), day === today && t('cal.today')].filter(Boolean).join('. ');
  return html`<button type="button" class="day ca-day ${d ? `is-${d.k}` : ''} ${day === today ? 'is-today' : ''}" data-day="${iso}"><span class="sr-only">${label}</span><b aria-hidden="true">${fromDay(day).d}</b>${d && html`<small aria-hidden="true">${tag(d)}</small>`}${d?.ot > 0 && html`<i aria-hidden="true">+${hoursText(d.ot)}</i>`}</button>`;
}
function monthView(ym, book) {
  const first = firstOf(ym);
  const { y, m } = fromDay(first);
  const count = firstOf(stepMonth(ym, 1)) - first;
  const lead = (fromDay(first).weekday + 6) % 7; // tuần bắt đầu từ thứ Hai, như trang Lịch
  const monday = dayNumber(2024, 1, 1);
  const today = todayInMacao();
  return html`<div class="cal-head"><button type="button" class="icon-btn" data-step="-1" aria-label="${t('cal.prev')}">${icon('chevron-left')}</button><h2 aria-live="polite">${monthText(y, m)}</h2><button type="button" class="icon-btn" data-step="1" aria-label="${t('cal.next')}">${icon('chevron-right')}</button></div>
    <div class="cal-week" aria-hidden="true">${Array.from({ length: 7 }, (_, i) => html`<span>${say(monday + i, { weekday: lang === 'en' ? 'short' : 'narrow' })}</span>`)}</div>
    <div class="cal-grid">${Array.from({ length: lead }, () => html`<span></span>`)}${Array.from({ length: count }, (_, i) => cell(first + i, book, today))}</div>
    <p class="cal-key ca-key">${['ngay', 'dem', 'nghi'].map((k) => html`<span><i class="is-${k}"></i>${t(`ca.kind.${k}`)}</span>`)}<span><i class="is-ot"></i>${t('ca.otKey')}</span></p>`;
}

/** Đọc các ô lương. Ô sai trả về trong errors. payDay: ngày nhận lương hằng tháng (1 đến 31), trang Macao của tôi dùng để đếm ngày tới kỳ lương. */
export function readSet(values) {
  const errors = {};
  const read = (key, reader, max, from = 0) => { const { value, error } = reader(values[key] ?? ''); if (error) errors[key] = amountError(error, '', true); else if (value !== null && max && (value < from || value > max)) errors[key] = t('pay.range', { from: formatNumber(from), n: max }); return errors[key] ? null : value; };
  if (String(values.payDay ?? '').trim() && !cleanPayDay(values.payDay)) errors.payDay = t('mm.payDayBad');
  return { per: PERS.includes(values.per) ? values.per : 'giờ', rate: read('rate', readPrice), times: read('times', readAmount, 10, 0.1), hours: read('shift', readAmount, 24, 0.1) ?? 8, days: read('week', readAmount, 7, 0.1) ?? 6, paid: read('paid', readPrice), errors };
}
function summary(sum) {
  return html`<dl class="pay-board ca-board"><div><dt>${t('ca.worked')}</dt><dd><b>${sum.worked}</b>${(sum.day > 0 || sum.night > 0) && html`<small>${t('ca.split', { day: sum.day, night: sum.night })}</small>`}</dd></div><div><dt>${t('ca.off')}</dt><dd><b>${sum.off}</b></dd></div>
    <div><dt>${t('ca.hours')}</dt><dd><b>${hoursText(sum.hours)}</b></dd></div><div><dt>${t('ca.ot')}</dt><dd><b>${hoursText(sum.ot)}</b></dd></div></dl>`;
}
function result(p, sum) {
  if (Object.keys(p.errors).length) return '';
  const pay = estimatePay({ per: p.per, rate: p.rate, times: p.times, hours: p.hours, days: p.days }, sum);
  if (!pay) return html`<p class="muted">${t('ca.start')}</p>`;
  const gap = p.paid === null ? null : Math.round((p.paid - pay.total) * 10) / 10;
  return html`<dl class="facts ca-facts"><div><dt>${t(p.per === 'tháng' ? 'ca.baseMonth' : 'ca.baseHours', { n: hoursText(sum.hours) })}</dt><dd>${money(pay.base)} MOP</dd></div>
      ${sum.ot > 0 && html`<div><dt>${t('ca.otPay', { n: hoursText(sum.ot) })}</dt><dd>${pay.otPay === null ? t('ca.otUnknown') : html`${money(pay.otPay)} MOP`}</dd></div>`}
      <div class="ca-total"><dt>${t('ca.total')}</dt><dd><b data-total>${money(pay.total)} MOP</b></dd></div></dl>
    ${pay.needsRate && html`<p class="notice notice-warn" data-need-times>${icon('alert')}<span>${t('ca.needTimes')} <a class="text-link" href="#/phap-luat/tang-ca">${t('ca.lawOt')}</a></span></p>`}
    ${gap !== null && html`<p class="notice ${gap < 0 ? 'notice-warn' : ''}" data-gap="${gap < 0 ? 'less' : gap > 0 ? 'more' : 'same'}">${icon(gap < 0 ? 'alert' : 'check')}<span>${gap === 0 ? t('ca.gapSame') : t(gap < 0 ? 'ca.gapLess' : 'ca.gapMore', { n: money(Math.abs(gap)) })}${gap < 0 && html` <a class="text-link" href="#/co-quan/lao-dong">${t('ca.askLabour')}</a>`}</span></p>`}`;
}

/** Bảng ghi một ngày: bốn lựa chọn, giờ thường và giờ tăng ca. */
function daySheet(iso, book, done) {
  const old = book.days[iso];
  const shift = readAmount(book.set.shift).value ?? 8;
  const num = (n) => (n ? hoursText(n) : '');
  const el = openSheet(solarText(dayOf(iso)), html`<form class="form ca-form" novalidate data-ca-day>
    <fieldset class="field checks"><legend>${t('ca.pick')}</legend>${SHIFTS.map((k) => html`<label class="check"><input type="radio" name="k" value="${k}" ${old?.k === k ? 'checked' : ''}><span>${t(`ca.kind.${k}`)}</span></label>`)}</fieldset>
    <div class="field-row two" data-hours><label class="field"><span>${t('ca.hoursIn')}</span><input name="h" type="text" inputmode="decimal" autocomplete="off" maxlength="6" value="${num(old?.h)}"></label>
      <label class="field"><span>${t('ca.otIn')}</span><input name="ot" type="text" inputmode="decimal" autocomplete="off" maxlength="6" value="${num(old?.ot)}"></label></div>
    <em class="error" role="alert" data-problem></em>
    <div class="btn-row">${old && html`<button type="button" class="btn btn-quiet" data-clear>${t('ca.clear')}</button>`}<button type="submit" class="btn btn-primary">${t('ca.save')}</button></div></form>`, 'is-ca');
  const form = el.querySelector('[data-ca-day]');
  const sync = (fill) => {
    const k = form.elements.k.value;
    form.querySelector('[data-hours]').hidden = k === 'nghi' || !k;
    if (fill && (k === 'ngay' || k === 'dem') && !form.elements.h.value.trim()) form.elements.h.value = num(shift); // ca ngày, ca đêm: điền sẵn số giờ một ca người dùng đã đặt, sửa được
  };
  sync(false);
  form.addEventListener('change', (e) => { if (e.target.name === 'k') { form.querySelector('[data-problem]').textContent = ''; sync(true); } });
  form.querySelector('[data-clear]')?.addEventListener('click', () => { closeSheet(); done(null); });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const k = form.elements.k.value;
    const problem = (text, input) => { form.querySelector('[data-problem]').textContent = text; input?.focus(); };
    if (!k) return problem(t('ca.needPick'));
    const [h, ot] = ['h', 'ot'].map((name) => readAmount(form.elements[name].value));
    const bad = k !== 'nghi' && [['h', h], ['ot', ot]].find(([, x]) => x.error || (x.value ?? 0) > 24);
    if (bad) return problem(t('ca.badHours'), form.elements[bad[0]]);
    if (k !== 'nghi' && !(h.value > 0) && !(ot.value > 0)) return problem(t('ca.needHours'), form.elements.h);
    closeSheet();
    return done(cleanDay({ k, h: h.value ?? 0, ot: ot.value ?? 0 }));
  });
}

export async function shiftsPage(_, query = {}) {
  const book = readBook();
  const start = ymOf(todayInMacao());
  const field = (name, label, value, hint = '') => html`<label class="field" data-field="${name}"><span>${label}</span><input name="${name}" type="text" inputmode="decimal" autocomplete="off" maxlength="20" value="${value}" aria-describedby="err-${name}">${hint && html`<small>${hint}</small>`}<em class="error" id="err-${name}"></em></label>`;
  return {
    title: t('ca.title'), nav: 'living',
    body: html`${topBar({ title: t('ca.title') })}
      <p class="ca-intro">${t('ca.intro')}</p>
      <section class="cal card ca-cal" data-month aria-label="${t('ca.title')}"></section>
      <section class="card tool-result" data-sum role="status" aria-label="${t('ca.sum')}"></section>
      <form class="form card tool-form ca-pay" novalidate data-set><h2>${t('ca.payTitle')}</h2>
        <div class="field-row two"><label class="field" data-field="per"><span>${t('ca.per')}</span><select name="per">${PERS.map((p) => html`<option value="${p}" ${p === book.set.per ? 'selected' : ''}>${t(`ca.per.${p === 'giờ' ? 'hour' : 'month'}`)}</option>`)}</select></label>${field('rate', t('ca.rate'), localText(book.set.rate))}</div>
        ${field('times', t('ca.times'), localText(book.set.times), t('ca.timesHint'))}
        <div class="field-row two">${field('shift', t('ca.shift'), localText(book.set.shift))}<div data-week-box>${field('week', t('pay.days'), localText(book.set.week))}</div></div>
        <p class="muted" data-month-note>${t('ca.monthNote')}</p>
        ${field('paid', t('ca.paid'), '', t('ca.paidHint'))}
        ${field('payDay', t('mm.payDay'), book.set.payDay, t('mm.payDayHint'))}</form>
      <section class="card tool-result" data-result role="status" aria-label="${t('ca.total')}"></section>
      <p class="muted small">${t('ca.about')}</p>
      <nav class="card menu-list"><a href="#/tinh-luong">${icon('calculator')}<span>${t('ca.toPay')}</span>${icon('chevron-right')}</a><a href="#/phap-luat/tang-ca">${icon('scale')}<span>${t('ca.lawOt')}</span>${icon('chevron-right')}</a><a href="#/phap-luat/tra-luong-tru-luong">${icon('scale')}<span>${t('ca.lawPay')}</span>${icon('chevron-right')}</a></nav>
      <p class="muted small only-here">${icon('lock')} ${t('ca.onlyHere')}</p>`,
    mount(root, signal) {
      let ym = start;
      const form = root.querySelector('[data-set]');
      const cal = root.querySelector('[data-month]');
      const paintPay = () => {
        const p = readSet(Object.fromEntries(new FormData(form)));
        for (const input of form.querySelectorAll('input')) { const error = p.errors[input.name] ?? ''; form.querySelector(`#err-${input.name}`).textContent = error; setInvalid(input, Boolean(error)); }
        const byMonth = p.per === 'tháng';
        form.querySelector('[data-week-box]').hidden = !byMonth;
        form.querySelector('[data-month-note]').hidden = !byMonth;
        const sum = monthTotals(book.days, ym);
        root.querySelector('[data-sum]').innerHTML = String(html`<h2>${t('ca.sum')}</h2>${summary(sum)}`);
        root.querySelector('[data-result]').innerHTML = String(result(p, sum));
      };
      const paint = () => { cal.innerHTML = String(monthView(ym, book)); form.elements.paid.value = localText(book.paid[ym]); paintPay(); };
      const keep = () => {
        const v = Object.fromEntries(new FormData(form));
        Object.assign(book.set, { per: PERS.includes(v.per) ? v.per : 'giờ', rate: v.rate.trim(), times: v.times.trim(), shift: v.shift.trim(), week: v.week.trim(), payDay: v.payDay.trim() });
        if (v.paid.trim()) book.paid[ym] = v.paid.trim(); else delete book.paid[ym];
        return saveBook(book);
      };
      cal.addEventListener('click', (e) => {
        const step = e.target.closest('[data-step]');
        if (step) { ym = stepMonth(ym, Number(step.dataset.step)); paint(); cal.querySelector(`[data-step="${step.dataset.step}"]`).focus(); return; }
        const iso = e.target.closest('[data-day]')?.dataset.day;
        if (!iso) return;
        daySheet(iso, book, (d) => {
          if (d) book.days[iso] = d; else delete book.days[iso];
          if (!saveBook(book)) toast(t('saved.failed'), 'error'); else toast(t(d ? 'ca.saved' : 'ca.cleared'));
          paint();
          cal.querySelector(`[data-day="${iso}"]`)?.focus({ preventScroll: true });
        });
      });
      mountAmounts(form, (el) => (['rate', 'paid'].includes(el.name) ? readPrice : el.matches('input') && el.name !== 'payDay' ? readAmount : null));
      let warned = false;
      const changed = () => { if (!keep() && !warned) { warned = true; toast(t('saved.failed'), 'error'); } paintPay(); };
      form.addEventListener('input', (e) => { if (!e.isComposing) changed(); });
      form.addEventListener('compositionend', changed);
      form.addEventListener('submit', (e) => { e.preventDefault(); document.activeElement?.blur(); });
      paint();
      onNewDay(cal, signal, () => { cal.innerHTML = String(monthView(ym, book)); }); // ô "hôm nay" sang ngày mới, giữ tháng đang xem
      // Từ trang Macao của tôi bấm "Đặt ngày lương": đưa thẳng tới ô đó.
      if (query.dat === 'ngay-luong') setTimeout(() => { if (!form.isConnected) return; form.elements.payDay.scrollIntoView({ block: 'center' }); form.elements.payDay.focus({ preventScroll: true }); }, 60); // sau khi khung trang đặt xong vị trí cuộn và tiêu điểm
    },
  };
}
