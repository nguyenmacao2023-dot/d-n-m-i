// Bảng đăng nhập, đăng ký và quên mật khẩu. Gọi openLogin() từ bất kỳ đâu.
import { t } from '../core/i18n.js';
import { canTryDemo, isDemo, PRIVACY_URL } from '../core/config.js';
import { html, setInvalid } from '../core/html.js';
import { refresh } from '../core/router.js';
import { icon, googleIcon } from './icons.js';
import { openSheet, closeSheet, toast } from './overlay.js';
import { signIn, signUp, recover, quickSignIn, getUser } from '../services/session.js';
import { sendReset, oauthProviders, startOAuth } from '../services/supabase.js';
import { MIN_PASSWORD, usernameError, passwordErrors } from '../services/rules.js';

const field = (name, label, attrs, hint = '') => html`<label class="field" data-field="${name}"><span>${label}</span><input name="${name}" ${attrs}>${hint && html`<small>${hint}</small>`}<em class="error"></em></label>`;
export const passwordInput = (name, label, autocomplete, hint = '') => field(name, label, html`type="password" autocomplete="${autocomplete}" maxlength="72"`, hint);
export const newPassword = (label = t('auth.password')) => html`${passwordInput('password', label, 'new-password', t('auth.passwordHint', { n: MIN_PASSWORD }))}${passwordInput('confirm', t('auth.confirm'), 'new-password')}`;
const username = (value, label = t('auth.username'), hint = '') => field('username', label, html`type="text" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="200" value="${value}"`, hint);

/** Hiện lỗi dưới từng ô. Trả về true nếu không có lỗi. */
export function showErrors(form, errors) {
  form.querySelectorAll('[data-field]').forEach((el) => {
    const message = errors[el.dataset.field] ?? '';
    el.querySelector('.error').textContent = message;
    setInvalid(el.querySelector('input, textarea'), Boolean(message));
  });
  form.querySelector('[aria-invalid]')?.focus();
  return !Object.keys(errors).length;
}

/** Mã khôi phục chỉ hiện một lần. next chạy khi người dùng báo đã lưu. */
export function showRecoveryCode(code, next = () => {}) {
  const el = openSheet(t('recovery.title'), html`<p class="sheet-text">${t('recovery.save')}</p>
    <p class="recovery-code" translate="no">${code}</p>
    <p class="notice notice-warn">${icon('circle-alert')}<span>${t('recovery.warn')}</span></p>
    <div class="btn-row"><button class="btn btn-quiet" data-action="copy" data-text="${code}">${icon('copy')}${t('action.copy')}</button><button class="btn btn-primary" data-saved>${t('recovery.saved')}</button></div>`);
  el.querySelector('[data-saved]').addEventListener('click', closeSheet);
  el.addEventListener('close', () => next(), { once: true }); // đóng bằng cách nào cũng làm tiếp việc đang dở
}

const MODES = {
  in: { title: t('login.title'), submit: t('login.title'),
    body: (v) => html`${username(v.username)}${passwordInput('password', t('auth.password'), 'current-password')}`,
    check: (d) => ({ ...(!d.username && { username: t('auth.error.nameEmpty') }), ...(!d.password && { password: t('auth.error.passwordEmpty') }) }),
    links: [['up', t('auth.toSignUp')], ['forgot', t('auth.forgot')]] },
  up: { title: t('auth.signUp'), submit: t('auth.signUp'),
    body: (v) => html`${username(v.username, t('auth.username'), t('auth.usernameHint'))}${newPassword()}`,
    check: (d) => ({ ...(usernameError(d.username) && { username: usernameError(d.username) }), ...passwordErrors(d) }),
    links: [['in', t('auth.toSignIn')]] },
  forgot: { title: t('auth.forgot'), submit: t('auth.savePassword'),
    body: (v) => html`<p class="sheet-text">${t('recovery.use')}</p>${username(v.username)}${field('code', t('recovery.title'), html`autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40" placeholder="XXXXX-XXXXX-XXXXX-XXXXX"`)}${newPassword(t('auth.newPassword'))}`,
    check: (d) => ({ ...(!d.username && { username: t('auth.error.nameEmpty') }), ...(!d.code && { code: t('auth.error.codeEmpty') }), ...passwordErrors(d) }),
    links: [['in', t('auth.toSignIn')], ['email', t('auth.useEmail')]] },
  // Chỉ dành cho tài khoản mở bằng email thật từ trước.
  email: { title: t('auth.forgot'), submit: t('auth.sendLink'),
    body: () => html`<p class="sheet-text">${t('auth.useEmailText')}</p>${field('email', t('auth.email'), html`type="email" autocomplete="email" maxlength="200"`)}`,
    check: (d) => (/^\S+@\S+\.\S+$/.test(d.email) ? {} : { email: t('auth.error.email') }),
    links: [['in', t('auth.toSignIn')]] },
};
/** Một chạm là vào. after: việc người dùng đang làm dở. */
export async function quickLogin(button, after = null) {
  if (button.disabled) return;
  const label = button.innerHTML;
  button.disabled = true;
  button.textContent = t('state.wait');
  try {
    const returning = await quickSignIn();
    closeSheet();
    toast(t(returning ? 'fast.back' : 'fast.welcome', { name: getUser().displayName }));
    await refresh();
    await after?.();
  } catch (error) {
    toast(error.message, 'error');
    button.disabled = false;
    button.innerHTML = label;
  }
}
const quickBlock = () => html`<button class="btn btn-primary btn-block" data-quick>${icon('log-in')}${t('fast.button')}</button><p class="muted small quick-note">${t('fast.note')}</p>`;
const wireQuick = (el, after) => el.querySelector('[data-quick]')?.addEventListener('click', (e) => quickLogin(e.currentTarget, after));

/** Khách bấm việc cần tài khoản: hỏi nhẹ nhàng, đóng lại thì vẫn ở nguyên trang đang xem.
    after: việc làm tiếp khi đã vào. back: trang cần tới nếu đăng nhập bằng Google/Facebook. */
export function openGate(message, after = null, back = undefined) {
  if (isDemo) { openLogin(message, after); return; }
  const el = openSheet(t('gate.title'), html`<div class="gate"><span class="gate-icon">${icon('user-plus')}</span><p>${message}</p></div>
    ${quickBlock()}
    <button class="btn btn-quiet btn-block" data-gate="in">${t('fast.haveAccount')}</button>
    <button class="text-btn gate-later" data-action="close-sheet">${t('gate.later')}</button>
    <p class="muted small auth-demo">${t('privacy.atSignUp')} <a class="text-link" href="${PRIVACY_URL}" target="_blank" rel="noopener">${t('privacy.title')}</a></p>`);
  wireQuick(el, after);
  el.querySelectorAll('[data-gate]').forEach((b) => b.addEventListener('click', () => openLogin(message, after, { mode: b.dataset.gate, back })));
}

const FIELD_OF = { username_taken: 'username', username_invalid: 'username', password_short: 'password', password_long: 'password', password_weak: 'password', recovery_wrong: 'code' };
const SOCIAL = { google: 'Google', facebook: 'Facebook' };
// Facebook ra mắt cùng app Chợ Việt Macao: trên web, người dùng phải gõ lại mật khẩu Facebook vì trang web không tự mở được app Facebook. Mở lại thì xóa khỏi đây.
const WITH_APP = new Set(['facebook']);
// Trình duyệt nằm trong ứng dụng khác (WeChat, Zalo, Facebook...). Google không cho đăng nhập ở đây, nên nhắc mở bằng trình duyệt thật.
const inAppBrowser = /MicroMessenger|Zalo|FBAN|FBAV|Instagram|\bLine\//i.test(navigator.userAgent);

/** after: việc người dùng đang làm dở trước khi bị mời đăng nhập, chạy tiếp sau khi vào được. */
export function openLogin(message = t('login.default'), after = null, { mode: firstMode = 'in', back } = {}) {
  if (isDemo) {
    openSheet(t('login.title'), html`<p class="sheet-text">${message}</p><p class="notice">${icon('info')}<span>${t('login.demoNote')}</span></p>
      <button class="btn btn-primary btn-block" data-action="login-demo">${t('login.useDemo')}</button>`);
    return;
  }
  let typed = '';
  const enter = async (text, { signedIn = true, recoveryCode = null } = {}) => {
    const next = async () => { if (signedIn) await after?.(); else show('in'); };
    if (!recoveryCode) closeSheet();
    toast(text);
    if (signedIn) await refresh();
    if (recoveryCode) showRecoveryCode(recoveryCode, next); else await next();
  };
  const SUBMIT = {
    in: async (d) => { await signIn(d); await enter(t('auth.signedIn')); },
    up: async (d) => { await enter(t('auth.welcome'), await signUp(d)); },
    forgot: async (d) => { await enter(t('auth.passwordSaved'), await recover(d)); },
    email: async (d) => { await sendReset(d.email); openSheet(t('auth.checkEmail'), html`<p class="sheet-text">${t('auth.sentReset', { email: d.email })}</p><p class="notice">${icon('info')}<span>${t('auth.spam')}</span></p><button class="btn btn-primary btn-block" data-action="close-sheet">${t('action.close')}</button>`); },
  };

  function show(mode) {
    const m = MODES[mode];
    const social = mode === 'in' || mode === 'up';
    const el = openSheet(m.title, html`${mode === 'in' && html`<p class="sheet-text">${message}</p>`}
      ${social && html`${quickBlock()}<p class="auth-or"><span>${t('auth.or')}</span></p>
        ${inAppBrowser && html`<p class="notice notice-warn">${icon('circle-alert')}<span>${t('auth.oauth.inApp')}</span></p>`}
        ${Object.entries(SOCIAL).map(([id, name]) => html`<button class="btn btn-quiet btn-block auth-social" data-oauth="${id}">${id === 'google' ? googleIcon : icon('facebook')}<span>${WITH_APP.has(id) ? name : t('auth.continueWith', { name })}</span>${WITH_APP.has(id) ? html`<small>${t('auth.oauth.withApp')}</small>` : html`<small data-off hidden>${t('auth.oauth.soon')}</small>`}</button>`)}
        <p class="auth-or"><span>${t('auth.or')}</span></p>`}
      <form class="form" data-auth="${mode}" novalidate>${m.body({ username: typed })}<em class="error" role="alert"></em>
        <button class="btn btn-primary btn-block">${m.submit}</button></form>
      <div class="auth-links">${m.links.map(([to, label]) => html`<button class="text-btn" data-mode="${to}">${label}</button>`)}</div>
      ${social && html`<p class="muted small auth-demo">${t('privacy.atSignUp')} <a class="text-link" href="${PRIVACY_URL}" target="_blank" rel="noopener">${t('privacy.title')}</a></p>`}
      ${social && canTryDemo && html`<p class="muted small auth-demo">${t('demo.invite')} <button class="text-btn" data-action="enter-demo">${t('demo.enter')}</button></p>`}`);
    wireQuick(el, after);
    const form = el.querySelector('form');
    el.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { typed = form.elements.username?.value.trim() ?? typed; show(b.dataset.mode); }));
    // Nút của nhà cung cấp chưa bật thật vẫn hiện, nhưng ghi rõ là chưa dùng được.
    const buttons = el.querySelectorAll('[data-oauth]');
    if (social) oauthProviders().then((on) => el.querySelectorAll('[data-off]').forEach((x) => { x.hidden = on[x.closest('button').dataset.oauth]; })).catch(() => {});
    buttons.forEach((b) => b.addEventListener('click', async () => {
      const name = SOCIAL[b.dataset.oauth];
      if (WITH_APP.has(b.dataset.oauth)) { toast(t('auth.oauth.withAppText', { name })); return; }
      try { if ((await oauthProviders())[b.dataset.oauth]) await startOAuth(b.dataset.oauth, back); else toast(t('auth.oauth.off', { name }), 'error'); } catch (error) { toast(error.message, 'error'); }
    }));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const button = form.querySelector('.btn-primary');
      const box = form.querySelector('.error[role=alert]');
      if (button.disabled) return;
      box.textContent = '';
      const data = Object.fromEntries(new FormData(form));
      for (const k of ['username', 'code', 'email']) if (k in data) data[k] = data[k].trim();
      typed = data.username ?? typed;
      if (!showErrors(form, m.check(data))) return;
      button.disabled = true;
      button.textContent = t('state.wait');
      try { await SUBMIT[mode](data); } catch (problem) {
        const at = FIELD_OF[problem.code];
        if (at && form.elements[at]) showErrors(form, { [at]: problem.message }); else box.textContent = problem.message;
        button.disabled = false;
        button.textContent = m.submit;
      }
    });
  }
  show(firstMode);
}
