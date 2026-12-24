// Xin làm thương gia (#/xin-lam-thuong-gia): gửi đơn, xem trạng thái, rút đơn.
import { t } from '../core/i18n.js';
import { html, star } from '../core/html.js';
import { timeAgo } from '../core/format.js';
import { refresh } from '../core/router.js';
import { getUser, loadProfile, canOpenStore, AuthRequiredError } from '../services/session.js';
import { getMyRequest, sendRequest } from '../services/merchant.js';
import { validateMerchant, LIMITS } from '../services/rules.js';
import { openLogin, showErrors } from '../ui/auth.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/overlay.js';
import { topBar, guestState, emptyState, notice } from '../ui/components.js';

const field = (name, label, control, hint) => html`<label class="field" data-field="${name}"><span>${label}${star(t('form.required'))}</span>${control}<small>${hint}</small><em class="error" id="err-${name}"></em></label>`;

const waiting = (r) => html`<section class="card admin-card"><p class="muted small">${t('merchant.sentAt', { time: timeAgo(r.createdAt) })}</p><h2>${t('merchant.waiting')}</h2><p>${t('merchant.waitingText')}</p>
  <blockquote><b>${r.shopName}</b><br>${r.about}</blockquote>
  <div class="btn-row"><button class="btn btn-small btn-quiet" data-action="ask-withdraw">${t('merchant.withdraw')}</button></div></section>`;

const requestForm = (r) => html`<form class="form card" novalidate data-merchant>
  ${r?.status === 'rejected' ? html`<p class="notice">${icon('info')}<span><b>${t('merchant.rejected')}</b> ${r.reply || t('merchant.noReason')}<br>${t('merchant.tryAgain')}</span></p>` : html`<p class="sheet-text">${t('merchant.intro')}</p>`}
  ${field('shopName', t('store.name'), html`<input name="shopName" maxlength="${LIMITS.storeName}" value="${r?.shopName ?? ''}" aria-describedby="err-shopName">`, t('merchant.shopHint'))}
  ${field('about', t('merchant.about'), html`<textarea name="about" rows="5" maxlength="${LIMITS.merchantAbout}" aria-describedby="err-about">${r?.about ?? ''}</textarea>`, t('merchant.aboutHint'))}
  ${notice(t('merchant.private'))}
  <em class="error" role="alert" data-problem></em>
  <button class="btn btn-primary btn-block">${t('merchant.send')}</button></form>`;

export async function merchantPage() {
  const title = t('merchant.title');
  const page = (content, mount) => ({ title, nav: 'profile', body: html`${topBar({ title, back: '#/tai-khoan' })}${content}`, mount });
  if (!getUser()) return page(guestState(t('merchant.guest')));
  if (!canOpenStore()) await loadProfile(); // vai trò nhớ trên máy có thể cũ
  if (canOpenStore()) return page(emptyState({ iconName: 'store', title: t('merchant.already'), text: t('merchant.alreadyText'), action: html`<a class="btn btn-primary" href="#/tai-khoan/cua-hang">${t('store.mine')}</a>` }));
  const mine = await getMyRequest();
  if (mine?.status === 'pending') return page(waiting(mine));
  return page(requestForm(mine), (root) => root.querySelector('[data-merchant]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const button = form.querySelector('.btn-primary');
    if (button.disabled) return;
    const input = Object.fromEntries(new FormData(form));
    const problem = form.querySelector('[data-problem]');
    problem.textContent = '';
    if (!showErrors(form, validateMerchant(input))) return;
    button.disabled = true;
    try {
      const sent = await sendRequest(input);
      form.remove(); // form còn trên trang thì trang không tự vẽ lại
      toast(t(sent ? 'merchant.sent' : 'merchant.changed'));
      refresh();
    } catch (error) { problem.textContent = error.message; button.disabled = false; if (error instanceof AuthRequiredError && form.isConnected) openLogin(); }
  }));
}
