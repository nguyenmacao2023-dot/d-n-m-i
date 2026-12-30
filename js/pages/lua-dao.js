// Kiểm tra lừa đảo (#/kiem-tra-lua-dao): tra một số điện thoại trước khi chuyển tiền, và báo số đã lừa mình.
// Cảnh báo chỉ hiện khi có từ 3 tài khoản khác nhau báo và đã được quản trị viên duyệt; công khai chỉ có con số và kiểu lừa (supabase/proposals/scam_reports.sql).
// Lời khuyên là chữ soạn sẵn, không dùng AI.
import { t } from '../core/i18n.js';
import { html, setInvalid } from '../core/html.js';
import { isDemo } from '../core/config.js';
import { normalizePhone, showPhone, SCAM_KINDS, SCAM_MIN } from '../core/so-may.js';
import { checkScam, reportScam, disputeScam, SCAM_LIMITS } from '../services/lua-dao.js';
import { getUser, AuthRequiredError } from '../services/session.js';
import { icon } from '../ui/icons.js';
import { pageHead } from '../ui/sketch.js';
import { bellButton } from '../ui/components.js';
import { openSheet, closeSheet, toast } from '../ui/overlay.js';
import { openGate } from '../ui/auth.js';

const tips = (kinds) => [...kinds.slice(0, 2).flatMap((k) => [t(`scam.tip.${k}.a`), t(`scam.tip.${k}.b`)]), t('scam.tip.chung.a'), ...(kinds.length ? [] : [t('scam.tip.chung.b'), t('scam.tip.chung.c')])];
const tipCard = (r) => html`<section class="card ld-tips"><h2>${t('scam.tips')}</h2><ul>${tips(r.kinds).map((x) => html`<li>${icon('check')}<span>${x}</span></li>`)}</ul>
  ${r.mine ? html`<p class="notice">${icon('info')}<span>${t('scam.mine')}</span></p>` : html`<button class="btn btn-primary btn-block" data-report>${t(r.warned ? 'scam.reportMore' : 'scam.report')}</button>`}</section>`;
const result = (phone, r) => html`${r.warned
  ? html`<section class="ld-warn" data-verdict="warn"><h2>${icon('alert')}<span>${t('scam.warn')}</span></h2><p class="ld-num">${showPhone(phone)}</p>
      <ul><li><span aria-hidden="true">🚩</span><span><b>${t('scam.count', { n: r.count })}</b> ${t('scam.inDays', { days: r.days })}</span></li>
        ${r.kinds.map((k) => html`<li><span aria-hidden="true">🚩</span><span>${t('scam.kindSeen')} <b>${t(`scam.kind.${k}`)}</b></span></li>`)}</ul></section>`
  : html`<section class="card ld-clean" data-verdict="none"><h2>${t('scam.none')}</h2><p class="ld-num">${showPhone(phone)}</p><p>${t('scam.noneNote', { n: SCAM_MIN })}</p></section>`}
  ${tipCard(r)}
  ${r.warned && html`<button class="text-btn ld-dispute" data-dispute>${t('scam.dispute')}</button>`}`;

/** Hỏi đăng nhập rồi làm tiếp; ở Xem thử thì dùng tài khoản mẫu. */
const needUser = (after) => { if (getUser()) return true; openGate(t('scam.gate'), after); return false; };
/** Biểu mẫu trong bảng trượt: gửi, báo lỗi ngay tại chỗ, phiên hết hạn thì mời đăng nhập rồi mở lại. */
function wire(el, send, done, reopen) {
  el.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = e.target.querySelector('.btn-primary');
    const error = e.target.querySelector('.error');
    if (button.disabled) return;
    const data = Object.fromEntries(new FormData(e.target));
    const text = String(data.details ?? data.note ?? '').trim();
    if (data.details !== undefined && !data.kind) { error.textContent = t('scam.err.kind'); return; }
    if (text.length < SCAM_LIMITS.details[0]) { error.textContent = t('scam.err.short', { n: SCAM_LIMITS.details[0] }); return; }
    button.disabled = true;
    try { await send(data); closeSheet(); done(); } catch (err) {
      if (err instanceof AuthRequiredError) openGate(t('scam.gate'), () => reopen(data));
      else if (!e.target.isConnected) toast(err.message, 'error');
      else { error.textContent = err.message; button.disabled = false; }
    }
  });
}
function openReport(phone, done, typed = {}) {
  if (!needUser(() => openReport(phone, done, typed))) return;
  const el = openSheet(t('scam.reportTitle'), html`<form class="form" data-scam-report novalidate><p class="ld-num">${showPhone(phone)}</p>
    <fieldset class="radios"><legend>${t('scam.kindAsk')}</legend>${SCAM_KINDS.map((k) => html`<label><input type="radio" name="kind" value="${k}" ${k === typed.kind ? 'checked' : ''}><span>${t(`scam.kind.${k}`)}</span></label>`)}</fieldset>
    <label class="field"><span>${t('scam.details')}</span><textarea name="details" rows="4" maxlength="${SCAM_LIMITS.details[1]}">${typed.details ?? ''}</textarea><small>${t('scam.detailsHint')}</small></label>
    <p class="notice notice-warn">${icon('alert')}<span>${t(isDemo ? 'scam.reportNoteDemo' : 'scam.reportNote', { n: SCAM_MIN })}</span></p>
    <em class="error" role="alert"></em><button class="btn btn-primary btn-block">${t('scam.send')}</button></form>`);
  wire(el, ({ kind, details }) => reportScam({ phone, kind, details }), () => { toast(t(isDemo ? 'scam.sentDemo' : 'scam.sent')); done(); }, (data) => openReport(phone, done, data));
}
function openDispute(phone, typed = {}) {
  if (!needUser(() => openDispute(phone, typed))) return;
  const el = openSheet(t('scam.dispute'), html`<form class="form" data-scam-dispute novalidate><p class="ld-num">${showPhone(phone)}</p>
    <label class="field"><span>${t('scam.disputeAsk')}</span><textarea name="note" rows="4" maxlength="${SCAM_LIMITS.note[1]}">${typed.note ?? ''}</textarea><small>${t('scam.disputeHint')}</small></label>
    <em class="error" role="alert"></em><button class="btn btn-primary btn-block">${t('scam.disputeSend')}</button></form>`);
  wire(el, ({ note }) => disputeScam({ phone, note }), () => toast(t(isDemo ? 'scam.sentDemo' : 'scam.disputeSent')), (data) => openDispute(phone, data));
}

export async function scamPage(_, query = {}) {
  const given = typeof query.so === 'string' ? query.so.slice(0, 24) : '';
  return {
    title: t('scam.title'), nav: 'living',
    body: html`<div class="ld">${pageHead(t('scam.title'), bellButton())}
      <div class="ld-hero"><img src="assets/brand/sen-chao.svg" alt="" width="84" height="84"><h2>${t('scam.lead')}</h2></div>
      <form class="form ld-form" data-check novalidate>
        <label class="field"><span>${t('scam.phone')}</span><input name="phone" type="tel" inputmode="tel" autocomplete="off" maxlength="24" placeholder="+853 6000 0000" value="${given}"><small>${t('scam.phoneHint')}</small><em class="error" role="alert"></em></label>
        <button class="btn btn-primary btn-block">${icon('search')}${t('scam.check')}</button></form>
      <div class="ld-result" data-result aria-live="polite"></div>
      <p class="muted small">${t(isDemo ? 'scam.aboutDemo' : 'scam.about', { n: SCAM_MIN })}</p></div>`,
    mount(root, signal) {
      const form = root.querySelector('[data-check]');
      const box = root.querySelector('[data-result]');
      const error = form.querySelector('.error');
      const button = form.querySelector('.btn');
      let shown = '';
      let turn = 0;
      async function check() {
        const phone = normalizePhone(form.elements.phone.value);
        error.textContent = phone ? '' : t('scam.err.phone');
        setInvalid(form.elements.phone, !phone);
        if (!phone) { box.innerHTML = ''; shown = ''; return; }
        const mine = ++turn;
        button.disabled = true;
        box.innerHTML = ''; // đang tra lại: kết quả cũ không được nằm đó như thể vừa tra xong
        try {
          const r = await checkScam(phone);
          if (mine !== turn || signal.aborted) return;
          shown = phone;
          form.elements.phone.value = showPhone(phone);
          box.innerHTML = String(result(phone, r));
        } catch (err) { if (mine === turn) { box.innerHTML = ''; shown = ''; error.textContent = err.message; } } finally { if (mine === turn) button.disabled = false; }
      }
      form.addEventListener('submit', (e) => { e.preventDefault(); if (!button.disabled) check(); }, { signal });
      form.elements.phone.addEventListener('input', () => { if (shown && normalizePhone(form.elements.phone.value) !== shown) { box.innerHTML = ''; shown = ''; } }, { signal }); // kết quả cũ không được nằm dưới một số khác
      box.addEventListener('click', (e) => {
        if (!shown) return;
        if (e.target.closest('[data-report]')) openReport(shown, () => { if (box.isConnected && shown) check(); });
        else if (e.target.closest('[data-dispute]')) openDispute(shown);
      }, { signal });
      if (given && normalizePhone(given)) check();
    },
  };
}
