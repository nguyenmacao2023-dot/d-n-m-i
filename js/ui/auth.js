// Bảng đăng nhập, đăng ký và quên mật khẩu. Gọi openLogin() từ bất kỳ đâu.
import { t } from '../core/i18n.js';
import { isDemo } from '../core/config.js';
import { html } from '../core/html.js';
import { refresh } from '../core/router.js';
import { icon } from './icons.js';
import { openSheet, closeSheet, toast } from './overlay.js';
import { signIn, signUp } from '../services/session.js';
import { sendReset, resendConfirm } from '../services/supabase.js';
import { LIMITS } from '../services/rules.js';

export const MIN_PASSWORD = 8;
const input = (name, label, attrs, hint = '') => html`<label class="field"><span>${label}</span><input name="${name}" required ${attrs}>${hint && html`<small>${hint}</small>`}</label>`;
const email = (value) => input('email', t('auth.email'), html`type="email" autocomplete="email" inputmode="email" maxlength="200" value="${value}"`);
export const newPassword = () => input('password', t('auth.password'), html`type="password" autocomplete="new-password" minlength="${MIN_PASSWORD}" maxlength="72"`, t('auth.passwordHint', { n: MIN_PASSWORD }));

const MODES = {
  in: { title: t('login.title'), submit: t('login.title'),
    body: (v) => html`${email(v.email)}${input('password', t('auth.password'), html`type="password" autocomplete="current-password" maxlength="72"`)}`,
    links: [['up', t('auth.toSignUp')], ['forgot', t('auth.forgot')]] },
  up: { title: t('auth.signUp'), submit: t('auth.signUp'),
    body: (v) => html`${input('displayName', t('auth.name'), html`autocomplete="name" maxlength="${LIMITS.name}" value="${v.displayName ?? ''}"`, t('auth.nameHint'))}${email(v.email)}${newPassword()}`,
    links: [['in', t('auth.toSignIn')]] },
  forgot: { title: t('auth.forgot'), submit: t('auth.sendLink'), body: (v) => email(v.email), links: [['in', t('auth.toSignIn')]] },
};

/** after: việc người dùng đang làm dở trước khi bị mời đăng nhập, chạy tiếp sau khi vào được. */
export function openLogin(message = t('login.default'), after = null) {
  if (isDemo) {
    openSheet(t('login.title'), html`<p class="sheet-text">${message}</p><p class="notice">${icon('info')}<span>${t('login.demoNote')}</span></p>
      <button class="btn btn-primary btn-block" data-action="login-demo">${t('login.useDemo')}</button>`);
    return;
  }
  const values = { email: '' };
  const done = async (text) => { closeSheet(); toast(text); await refresh(); await after?.(); };

  function checkEmail(kind) {
    const el = openSheet(t('auth.checkEmail'), html`<p class="sheet-text">${t(kind === 'signup' ? 'auth.sentConfirm' : 'auth.sentReset', { email: values.email })}</p>
      <p class="notice">${icon('info')}<span>${t('auth.spam')}</span></p>
      <div class="btn-row"><button class="btn btn-quiet" data-resend>${t('auth.resend')}</button><button class="btn btn-primary" data-back>${t('login.title')}</button></div>`);
    el.querySelector('[data-back]').addEventListener('click', () => show('in'));
    el.querySelector('[data-resend]').addEventListener('click', async (e) => {
      e.target.disabled = true;
      try { await (kind === 'signup' ? resendConfirm : sendReset)(values.email); toast(t('auth.resent')); } catch (error) { toast(error.message, 'error'); }
      e.target.disabled = false;
    });
  }

  function show(mode) {
    const m = MODES[mode];
    const el = openSheet(m.title, html`${mode === 'in' && html`<p class="sheet-text">${message}</p>`}
      <form class="form" data-auth="${mode}">${m.body(values)}<em class="error" role="alert"></em>
        <button class="btn btn-primary btn-block">${m.submit}</button></form>
      <div class="auth-links">${m.links.map(([to, label]) => html`<button class="text-btn" data-mode="${to}">${label}</button>`)}</div>
      ${mode !== 'forgot' && html`<p class="muted small auth-demo">${t('demo.invite')} <button class="text-btn" data-action="enter-demo">${t('demo.enter')}</button></p>`}`);
    const form = el.querySelector('form');
    const keep = () => { for (const k of ['email', 'displayName']) if (form.elements[k]) values[k] = form.elements[k].value.trim(); };
    el.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { keep(); show(b.dataset.mode); }));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      keep();
      const button = form.querySelector('.btn-primary');
      const error = form.querySelector('.error');
      if (button.disabled) return;
      error.textContent = '';
      button.disabled = true;
      button.textContent = t('state.wait');
      try {
        const password = form.elements.password?.value;
        if (mode === 'forgot') { await sendReset(values.email); checkEmail('reset'); return; }
        if (mode === 'up') { if (await signUp({ ...values, password })) await done(t('auth.welcome')); else checkEmail('signup'); return; }
        await signIn({ email: values.email, password });
        await done(t('auth.signedIn'));
      } catch (problem) {
        if (problem.code === 'email_not_confirmed') { checkEmail('signup'); toast(problem.message, 'error'); return; }
        error.textContent = problem.message;
        button.disabled = false;
        button.textContent = m.submit;
      }
    });
  }
  show('in');
}
