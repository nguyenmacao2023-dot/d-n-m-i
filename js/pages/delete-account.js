// Tự xóa tài khoản (#/xoa-tai-khoan).
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isDemo, PRIVACY_URL } from '../core/config.js';
import { clearDrafts } from '../core/draft.js';
import { clearMine } from '../core/mine.js';
import { readStore, writeStore } from '../core/storage.js';
import { navigate, refresh } from '../core/router.js';
import { getUser, deleteAccount, isDeviceAccount } from '../services/session.js';
import { myProviders, startOAuth } from '../services/supabase.js';
import { clearOutbox } from '../services/chat.js';
import { passwordInput, showErrors } from '../ui/auth.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/overlay.js';
import { topBar, guestState, emptyState } from '../ui/components.js';

const NAMES = { google: 'Google', facebook: 'Facebook' };
const UNSURE = 'delete-unsure'; // mã người đã gửi lệnh xóa mà không nhận được câu trả lời

/** Tài khoản không còn: không để lại nháp, ghi chú, tin chưa gửi của người đó trên máy. */
function wipe(userId) {
  clearDrafts();
  clearMine(userId);
  clearOutbox();
  writeStore(`profile:${userId}`, {});
  writeStore(UNSURE, null);
}

export async function deleteAccountPage() {
  const title = t('delete.title');
  const page = (content, mount) => ({ title, nav: 'profile', body: html`${topBar({ title, back: '#/tai-khoan/cai-dat' })}${content}`, mount });
  if (isDemo) return page(emptyState({ iconName: 'info', title: t('delete.demo'), text: t('delete.demoText') }));
  const user = getUser();
  const unsure = readStore(UNSURE, null);
  if (!user && unsure) wipe(unsure); // tải lại trang sau lần mất câu trả lời, phiên đã bị máy chủ bỏ
  if (!user) return page(html`${guestState(t('delete.guest'))}<p class="muted small auth-demo"><a class="text-link" href="${PRIVACY_URL}">${t('privacy.title')}</a></p>`);
  const device = isDeviceAccount(); // mật khẩu do máy giữ, không hỏi người dùng
  const askPassword = user.hasPassword && !device;
  return page(html`<form class="form card" novalidate data-delete>
    <p class="notice notice-warn">${icon('circle-alert')}<span>${t('delete.warn')}</span></p>
    <p>${t('delete.who')} <b class="break">${user.displayName}</b>${user.username && !device && ` (@${user.username})`}</p>
    <div><p><b>${t('delete.what')}</b></p><ul class="bullets">${[1, 2, 3, 4].map((n) => html`<li>${t(`delete.what${n}`)}</li>`)}</ul></div>
    <p class="muted">${t('delete.instead')} <a class="text-link" href="#/tai-khoan/bai-dang">${t('account.myPosts')}</a></p>
    ${askPassword ? html`<input autocomplete="username" value="${user.username ?? user.email}" hidden>${passwordInput('password', t('auth.currentPassword'), 'current-password')}` : !device && html`<p class="muted">${t('delete.social')}</p>`}
    <label class="consent"><input type="checkbox" name="sure"><span>${t('delete.sure')}</span></label>
    <em class="error" role="alert" data-problem></em><div data-again></div>
    <button class="btn btn-danger btn-block" disabled>${t('delete.yes')}</button></form>`, (root) => {
    const form = root.querySelector('[data-delete]');
    const button = form.querySelector('.btn-danger');
    const problem = form.querySelector('[data-problem]');
    let busy = false;
    form.elements.sure.addEventListener('change', () => { button.disabled = busy || !form.elements.sure.checked; });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (busy || !form.elements.sure.checked) return;
      // Tab khác đã đổi người mà trang này còn ghi tên người trước: vẽ lại, không xóa nhầm.
      if (getUser() && getUser().id !== user.id) { form.remove(); toast(t('account.switched'), 'error'); refresh(); return; }
      const password = form.elements.password?.value;
      problem.textContent = '';
      if (askPassword && !showErrors(form, password ? {} : { password: t('auth.error.passwordEmpty') })) return;
      busy = true;
      button.disabled = true;
      button.textContent = t('state.wait');
      try {
        await deleteAccount(password);
        wipe(user.id);
        form.remove();
        toast(t('delete.done'));
        navigate('#/');
      } catch (error) {
        // Đứt mạng hay máy chủ lỗi thì có thể tài khoản đã xóa rồi: nhớ lại, để lần sau thấy phiên không còn thì dọn máy.
        const lost = error.code === 'network' || error.status >= 500;
        if (!getUser()) {
          const gone = readStore(UNSURE, null) === user.id;
          if (gone) wipe(user.id);
          form.remove(); toast(gone ? t('delete.gone') : error.message, 'error'); refresh(); return;
        }
        if (lost) writeStore(UNSURE, user.id); else writeStore(UNSURE, null);
        if (error.code === 'password_wrong') showErrors(form, { password: error.message }); else problem.textContent = error.message;
        if (error.code === 'sign_in_again') await offerSignIn(form).catch((again) => { problem.textContent = again.message; });
        busy = false;
        button.disabled = false;
        button.textContent = t('delete.yes');
      }
    });
  });
}

// Đăng nhập lại bằng đúng nhà cung cấp của tài khoản này, rồi quay về trang này.
async function offerSignIn(form) {
  const box = form.querySelector('[data-again]');
  box.innerHTML = String(html`${(await myProviders()).filter((p) => NAMES[p]).map((p) => html`<button type="button" class="btn btn-quiet btn-block" data-provider="${p}">${t('auth.continueWith', { name: NAMES[p] })}</button>`)}`);
  box.querySelectorAll('[data-provider]').forEach((b) => b.addEventListener('click', () => startOAuth(b.dataset.provider, '#/xoa-tai-khoan')));
}
