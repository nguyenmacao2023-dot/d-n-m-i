// Sửa trang cửa hàng: hôm nay có gì, bảng giá, ảnh.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { hasShops } from '../core/config.js';
import { goBack } from '../core/router.js';
import { tradeOf } from '../data/trades.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/overlay.js';
import { photoPicker, mountPhotos } from '../ui/photos.js';
import { topBar, notFound, guestState } from '../ui/components.js';
import { getStore } from '../services/marketplace.js';
import { getUser } from '../services/session.js';
import { saveShopPage } from '../services/shops.js';

const MAX_ROWS = 40;
const priceRow = (x) => html`<div class="field price-edit" data-row><input name="n" maxlength="60" value="${x.n}" placeholder="${t('shop.row.name')}" aria-label="${t('shop.row.name')}">
  <input name="p" maxlength="20" value="${x.p}" placeholder="${t('shop.row.price')}" aria-label="${t('shop.row.price')}">
  <button type="button" class="icon-btn" data-drop-row aria-label="${t('shop.row.drop')}">${icon('x')}</button></div>`;

export async function shopEditPage({ id }) {
  const title = t('shop.edit');
  const page = (content, mount) => ({ title, nav: 'profile', body: html`${topBar({ title, back: `#/cua-hang/${id}` })}${content}`, mount });
  const user = getUser();
  if (!user) return page(guestState(t('store.guest')));
  const s = hasShops ? await getStore(id) : null;
  if (s?.ownerId !== user.id) return page(notFound(t('store.cannotEdit'), t('error.ownStoreOnly')));
  const trade = tradeOf(s.storeType);
  const photos = t(`shop.${trade}.photos`);
  return page(html`<form class="form card" novalidate data-shop-form>
      <label class="field"><span>${t('shop.todayLabel')}</span><input name="today" maxlength="120" value="${s.today}" placeholder="${t(`shop.${trade}.hint`)}"><small>${t('shop.todayHint')}</small></label>
      <fieldset class="form-group"><legend>${t(`shop.${trade}.prices`)}</legend><div data-rows>${(s.prices.length ? s.prices : [{ n: '', p: '' }]).map(priceRow)}</div>
        <button type="button" class="btn btn-small btn-quiet" data-add-row>${icon('plus')}${t('shop.addRow')}</button></fieldset>
      <div class="field store-photo of-gallery" data-field="gallery" role="group" aria-label="${photos}"><span>${photos}</span>${photoPicker(t('store.pickPhoto'))}<small>${t('shop.photosHint')}</small></div>
      <button class="btn btn-primary btn-block" type="submit">${t('post.saveChanges')}</button></form>`,
  (root) => {
    const form = root.querySelector('[data-shop-form]');
    const button = form.querySelector('[type=submit]');
    const rows = form.querySelector('[data-rows]');
    const media = mountPhotos(form.querySelector('[data-field=gallery]'), s.gallery, { max: 6, maxSide: 1280, button });
    const fit = () => { form.querySelector('[data-add-row]').hidden = rows.children.length >= MAX_ROWS; };
    form.addEventListener('click', (e) => {
      const drop = e.target.closest('[data-drop-row]');
      if (drop) drop.closest('[data-row]').remove();
      else if (e.target.closest('[data-add-row]')) { rows.insertAdjacentHTML('beforeend', String(priceRow({ n: '', p: '' }))); rows.lastElementChild.querySelector('input').focus(); }
      else return;
      fit();
    });
    fit();
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (button.disabled) return;
      const list = [...rows.children].map((r) => ({ n: r.querySelector('[name=n]').value.trim(), p: r.querySelector('[name=p]').value.trim(), field: r.querySelector('[name=n]') }));
      const nameless = list.find((x) => x.p && !x.n);
      if (nameless) { nameless.field.focus(); toast(t('shop.row.needName'), 'error'); return; }
      button.disabled = true;
      try {
        await saveShopPage(s, { today: form.elements.today.value, prices: list.filter((x) => x.n).map(({ n, p }) => ({ n, p })), photos: media });
        toast(t('shop.saved'));
        if (form.isConnected) goBack(`#/cua-hang/${s.id}`);
      } catch (error) { toast(error.message, 'error'); button.disabled = false; }
    });
  });
}
