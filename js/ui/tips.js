// "Bà con mách nhau" ở trang của một nơi: lời mách ngắn, chủ chợ duyệt rồi mới hiện.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { hasFeature, isDemo } from '../core/config.js';
import { timeAgo } from '../core/format.js';
import { getUser, AuthRequiredError } from '../services/session.js';
import { listTips, addTip, dropTip } from '../services/places.js';
import { openLogin } from './auth.js';
import { openSheet, closeSheet, toast } from './overlay.js';
import { icon } from './icons.js';

export async function mountTips(box, { id, name }) {
  if (!box || isDemo || !hasFeature('banDoViet')) return;
  const tips = await listTips(id).catch((error) => { console.warn(error); return null; });
  if (!tips || !box.isConnected) return;
  box.innerHTML = String(html`<section class="card tips"><h3>${t('tip.title')}</h3>${tips.length ? html`<ul>${tips.map((x) => html`<li><p>${x.body}</p><small>${x.displayName} · ${timeAgo(x.createdAt)}${(x.isMine || getUser()?.role === 'admin') && html` · <button class="text-btn" data-drop="${x.id}">${t('action.delete')}</button>`}</small></li>`)}</ul>` : html`<p class="muted">${t('tip.none')}</p>`}
    <button class="btn btn-quiet btn-block" data-add>${icon('plus')}${t('tip.add')}</button></section>`);
  box.querySelector('[data-add]').addEventListener('click', () => {
    if (!getUser()) { openLogin(); return; }
    const draftId = crypto.randomUUID();
    const form = openSheet(t('tip.add'), html`<form class="form" data-tip><label class="field"><span>${t('tip.about', { name })}</span><textarea name="body" rows="3" maxlength="200" placeholder="${t('tip.hint')}"></textarea><small>${t('tip.note')}</small></label><em class="error" role="alert"></em><button class="btn btn-primary btn-block">${t('sug.send')}</button></form>`).querySelector('[data-tip]');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const b = form.querySelector('.btn');
      if (b.disabled) return;
      b.disabled = true;
      try { await addTip({ id: draftId, placeId: id, placeName: name, body: form.elements.body.value }); closeSheet(); toast(t('sug.sent')); } catch (error) { form.querySelector('.error').textContent = error.message; b.disabled = false; if (error instanceof AuthRequiredError) openLogin(); }
    });
  });
  box.querySelectorAll('[data-drop]').forEach((b) => b.addEventListener('click', async () => { b.disabled = true; try { await dropTip(b.dataset.drop); b.closest('li').remove(); } catch (error) { toast(error.message, 'error'); b.disabled = false; } }));
}
