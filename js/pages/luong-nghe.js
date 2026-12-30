// Lương thật của nghề mình (#/luong-nghe): bà con báo ẩn danh lương tháng của mình; trang chỉ hiện KHOẢNG lương của một nghề khi đủ 5 người báo.
// Không hiện tên ai, không có tên chủ hay tên công ty ở bất kỳ đâu: biểu mẫu chỉ có danh sách chọn, câu có-không và ô số, không có ô chữ tự do.
// Số gộp do máy chủ tính (supabase/proposals/luong_nghe.sql); trình duyệt không bao giờ nhận từng bản báo của người khác.
import { t } from '../core/i18n.js';
import { html, setInvalid } from '../core/html.js';
import { isDemo, AREAS, areaName } from '../core/config.js';
import { formatPrice as formatNumber } from '../core/format.js'; // số viết theo ngôn ngữ đang dùng: tiếng Việt 8.800, tiếng Anh 8,800
import { JOBS, JOB_AREAS, NATIONS, PAY_RULES, barOf, versusMid, readReport } from '../core/luong-nghe.js';
import { viewPay, myPay, savePay, dropPay } from '../services/luong-nghe.js';
import { getUser, AuthRequiredError } from '../services/session.js';
import { icon } from '../ui/icons.js';
import { pageHead } from '../ui/sketch.js';
import { bellButton } from '../ui/components.js';
import { openSheet, closeSheet, toast } from '../ui/overlay.js';
import { openGate } from '../ui/auth.js';

const FEW = 20; // dưới 20 người báo thì nhắc là con số còn dễ lệch
const jobName = (job) => t(`lg.job.${job}`);
const placeName = (area) => (area ? areaName(area) : t('area.macao'));
const span = (low, high) => (low === high ? formatNumber(low) : `${formatNumber(low)} – ${formatNumber(high)}`);
const options = (list, value, label) => list.map((v) => html`<option value="${v}" ${v === value ? 'selected' : ''}>${label(v)}</option>`);

function bar(r) {
  const b = barOf(r);
  return html`<div class="lg-bar" aria-hidden="true"><i style="left:${b.from}%;width:${Math.max(4, b.to - b.from)}%"></i>${b.mark !== null && html`<b style="left:${b.mark}%"></b>`}</div>`;
}
function result(r, asked) {
  if (!r.enough) return html`<section class="card lg-card lg-wait" data-state="few"><h2>${jobName(r.job)} · ${placeName(null)}</h2>
    <p class="lg-need">${icon('users')}<span><b>${t('lg.few')}</b> ${t('lg.need', { n: r.need })}</span></p><p>${t('lg.fewNote', { n: PAY_RULES.min })}</p></section>`;
  return html`<section class="card lg-card" data-state="enough"><h2>${jobName(r.job)} · ${placeName(r.area)}</h2>
      ${r.fallback && html`<p class="notice" data-fallback>${icon('info')}<span>${t('lg.fallback', { area: areaName(asked), n: PAY_RULES.min })}</span></p>`}
      <p class="lg-count">${t('lg.count', { n: r.count })}</p>
      <p class="lg-range"><b>${span(r.low, r.high)}</b> MOP</p>
      <p class="lg-sub">${t('lg.most')}</p>
      ${bar(r)}
      <p class="lg-mid">${t('lg.mid', { n: formatNumber(r.mid) })}</p>
      ${r.mine !== null && html`<p class="lg-me" data-me><i aria-hidden="true">▲</i> ${t(`lg.me.${versusMid(r.mine, r.mid)}`, { n: formatNumber(r.mine) })}</p>`}
      ${r.count < FEW && html`<p class="lg-thin">${t('lg.thin', { n: r.count })}</p>`}</section>
    <section class="card lg-extra" data-perks><h2>${t('lg.perks')}</h2><p>${t('lg.meals')} <b>${r.meals}%</b> · ${t('lg.housing')} <b>${r.housing}%</b> · ${t('lg.overtime')} <b>${r.overtime}%</b></p></section>
    <section class="card lg-extra" data-fee><h2>${t('lg.fee')}</h2>${r.fee ? html`<p>${t('lg.feeMost')} <b>${span(r.fee.low, r.fee.high)}</b> MOP</p><p class="lg-thin">${t('lg.feeCount', { n: r.fee.count })}</p>` : html`<p class="lg-thin">${t('lg.feeFew', { n: PAY_RULES.min })}</p>`}</section>`;
}
const mineList = (rows) => rows.length > 0 && html`<h2>${t('lg.mine')}</h2><ul>${rows.map((r) => html`<li data-own="${r.job}"><div><b>${jobName(r.job)} · ${areaName(r.area)}</b><span>${t('lg.payOf', { n: formatNumber(r.pay) })}</span>
  ${r.counted === false && html`<small>${t('lg.notYet', { h: PAY_RULES.newHours })}</small>`}</div>
  <button class="btn btn-quiet" data-edit="${r.job}">${t('lg.edit')}</button><button class="btn btn-quiet lg-del" data-drop="${r.job}" aria-label="${t('lg.dropOf', { job: jobName(r.job) })}">${icon('trash-2')}</button></li>`)}</ul>`;

const yesNo = (name, label, value) => html`<fieldset class="lg-yn" data-field="${name}"><legend>${label}</legend>
  <label><input type="radio" name="${name}" value="co" ${value === true ? 'checked' : ''}><span>${t('lg.yes')}</span></label><label><input type="radio" name="${name}" value="khong" ${value === false ? 'checked' : ''}><span>${t('lg.no')}</span></label></fieldset>`;
const amount = (name, label, value, hint) => html`<label class="field" data-field="${name}"><span>${label}</span><input name="${name}" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" maxlength="7" value="${value ?? ''}"><small>${hint}</small></label>`;

/** Bảng báo lương. Mọi ô là danh sách chọn, câu có-không hoặc ô chỉ nhận chữ số. */
function openReport(start, done) {
  if (!getUser()) { openGate(t('lg.gate'), () => openReport(start, done)); return; }
  const el = openSheet(t(start.pay ? 'lg.editTitle' : 'lg.report'), html`<form class="form lg-form" data-pay-report novalidate>
    <p class="notice">${icon('lock')}<span>${t('lg.formNote')}</span></p>
    <label class="field" data-field="job"><span>${t('lg.pickJob')}</span><select name="job">${options(JOBS, start.job, jobName)}</select></label>
    <label class="field" data-field="area"><span>${t('lg.workArea')}</span><select name="area"><option value="">${t('lg.choose')}</option>${options(JOB_AREAS, start.area, areaName)}</select></label>
    ${amount('pay', t('lg.pay'), start.pay, t('lg.payHint', { from: formatNumber(PAY_RULES.pay[0]), to: formatNumber(PAY_RULES.pay[1]) }))}
    ${yesNo('meals', t('lg.askMeals'), start.meals)}${yesNo('housing', t('lg.askHousing'), start.housing)}${yesNo('overtime', t('lg.askOvertime'), start.overtime)}
    ${amount('fee', t('lg.askFee'), start.fee, t('lg.feeHint'))}
    <label class="field" data-field="nation"><span>${t('lg.nation')}</span><select name="nation"><option value="">${t('lg.skip')}</option>${options(NATIONS, start.nation, (n) => t(`lg.nation.${n}`))}</select><small>${t('lg.nationHint')}</small></label>
    ${isDemo && html`<p class="notice notice-warn">${icon('alert')}<span>${t('lg.demoNote')}</span></p>`}
    <em class="error" role="alert"></em><button class="btn btn-primary btn-block">${t('lg.send')}</button></form>`);
  const form = el.querySelector('form');
  const error = form.querySelector('.error');
  // Ô số chỉ giữ chữ số: không ai gõ được tên người hay tên công ty vào đây.
  form.addEventListener('input', (e) => { if (e.target.matches('[inputmode=numeric]') && /\D/.test(e.target.value)) e.target.value = e.target.value.replace(/\D/g, ''); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = form.querySelector('.btn-primary');
    if (button.disabled) return;
    const values = Object.fromEntries(new FormData(form));
    const { data, errors } = readReport(values);
    for (const field of form.querySelectorAll('[data-field]')) { const bad = Boolean(errors[field.dataset.field]); field.classList.toggle('is-bad', bad); setInvalid(field.querySelector('input, select'), bad); }
    const first = Object.keys(errors)[0];
    if (first) {
      error.textContent = first === 'pay' ? t('lg.err.pay', { from: formatNumber(PAY_RULES.pay[0]), to: formatNumber(PAY_RULES.pay[1]) }) : first === 'fee' ? t('lg.err.fee', { to: formatNumber(PAY_RULES.fee[1]) }) : t('lg.err.need');
      form.querySelector('.is-bad')?.scrollIntoView({ block: 'center' });
      return;
    }
    error.textContent = '';
    button.disabled = true;
    try { await savePay(values); closeSheet(); toast(t(isDemo ? 'lg.sentDemo' : 'lg.sent')); done(data); } catch (err) {
      if (err instanceof AuthRequiredError) openGate(t('lg.gate'), () => openReport({ ...start, ...data }, done));
      else if (!form.isConnected) toast(err.message, 'error');
      else { error.textContent = err.message; button.disabled = false; }
    }
  });
}
function openDrop(row, done) {
  const el = openSheet(t('lg.dropTitle'), html`<div class="form"><p>${t('lg.dropAsk', { job: jobName(row.job) })}</p><em class="error" role="alert"></em>
    <button class="btn btn-primary btn-block" data-yes>${t('lg.dropYes')}</button><button class="btn btn-quiet btn-block" data-action="close-sheet">${t('gate.later')}</button></div>`);
  el.querySelector('[data-yes]').addEventListener('click', async (e) => {
    e.target.disabled = true;
    try { await dropPay(row.job); closeSheet(); toast(t('lg.dropped')); done(); } catch (err) { if (e.target.isConnected) { el.querySelector('.error').textContent = err.message; e.target.disabled = false; } else toast(err.message, 'error'); }
  });
}

export async function payReportPage(_, query = {}) {
  const start = { job: JOBS.includes(query.nghe) ? query.nghe : JOBS[0], area: JOB_AREAS.includes(query.khu) ? query.khu : '' };
  return {
    title: t('lg.title'), nav: 'living',
    body: html`<div class="lg">${pageHead(t('lg.title'), bellButton())}
      <div class="lg-hero"><img src="assets/brand/sen-chao.svg" alt="" width="76" height="76"><div><h2>${t('lg.lead')}</h2><p>${t('lg.leadNote', { n: PAY_RULES.min })}</p></div></div>
      <form class="form lg-pick" data-pick novalidate>
        <label class="field"><span>${t('lg.pickJob')}</span><select name="job">${options(JOBS, start.job, jobName)}</select></label>
        <label class="field"><span>${t('field.area')}</span><select name="area"><option value="">${t('area.macao')}</option>${options(AREAS.map((a) => a.id), start.area, areaName)}</select></label></form>
      <div class="lg-result" data-result aria-live="polite"></div>
      <button class="btn btn-primary btn-block lg-cta" data-report>${icon('pencil')}<span data-report-text>${t('lg.report')}</span></button>
      <section class="lg-mine" data-mine></section>
      <p class="notice" data-about>${icon('info')}<span>${t(isDemo ? 'lg.aboutDemo' : 'lg.about', { n: PAY_RULES.min })}</span></p>
      <nav class="card menu-list"><a href="#/tinh-luong">${icon('calculator')}<span>${t('pay.title')}</span>${icon('chevron-right')}</a><a href="#/phap-luat/luong-toi-thieu">${icon('scale')}<span>${t('pay.law')}</span>${icon('chevron-right')}</a></nav></div>`,
    mount(root, signal) {
      const pick = root.querySelector('[data-pick]');
      const box = root.querySelector('[data-result]');
      const mineBox = root.querySelector('[data-mine]');
      const cta = root.querySelector('[data-report-text]');
      let own = [];
      let loadedFor = getUser()?.id ?? null; // bản của ai đang nằm trong `own`
      let turn = 0;
      const chosen = () => ({ job: pick.elements.job.value, area: pick.elements.area.value });
      const ownOf = (job) => own.find((r) => r.job === job);
      async function show() {
        const { job, area } = chosen();
        const mine = ++turn;
        cta.textContent = t(ownOf(job) ? 'lg.editMine' : 'lg.report');
        try {
          const r = await viewPay(job, area);
          if (mine !== turn || signal.aborted) return;
          box.innerHTML = String(result(r, area));
        } catch (err) { if (mine === turn && !signal.aborted) box.innerHTML = String(html`<p class="notice notice-warn" data-state="error">${icon('alert')}<span>${err.message}</span></p>`); }
      }
      async function loadMine() {
        loadedFor = getUser()?.id ?? null;
        try { own = await myPay(); } catch { own = []; }
        if (signal.aborted) return;
        mineBox.innerHTML = String(mineList(own) || '');
        cta.textContent = t(ownOf(chosen().job) ? 'lg.editMine' : 'lg.report');
      }
      const refresh = () => Promise.all([loadMine(), show()]);
      /** Báo xong thì chuyển sang đúng nghề vừa báo, để thấy ngay vị trí lương của mình. */
      const afterSave = (data) => { pick.elements.job.value = data.job; refresh(); };
      pick.addEventListener('change', show, { signal });
      pick.addEventListener('submit', (e) => e.preventDefault(), { signal });
      /** Khách thì mời đăng nhập trước; vào được rồi mới xem họ đã có bản cho nghề này chưa, để biểu mẫu điền sẵn bản cũ thay vì ghi đè lên nó. */
      const report = async () => {
        if (!getUser()) { openGate(t('lg.gate'), report); return; }
        if (loadedFor !== getUser().id) await refresh();
        const { job, area } = chosen();
        openReport(ownOf(job) ?? { job, area }, afterSave);
      };
      root.querySelector('[data-report]').addEventListener('click', report, { signal });
      mineBox.addEventListener('click', (e) => {
        const edit = e.target.closest('[data-edit]');
        const drop = e.target.closest('[data-drop]');
        if (edit) openReport(ownOf(edit.dataset.edit), afterSave);
        else if (drop) openDrop(ownOf(drop.dataset.drop), refresh);
      }, { signal });
      refresh();
    },
  };
}
