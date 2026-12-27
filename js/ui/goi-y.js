// Khối gợi ý trên tin của người đang tìm: người khác gửi tin có sẵn, người tìm xem và chọn.
import { t, term } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isDemo, hasFeature } from '../core/config.js';
import { timeAgo } from '../core/format.js';
import { getCategory } from '../data/categories.js';
import { takesOffers, isSeeking, canOffer, fitOf, byFit } from '../data/goi-y.js';
import { getListing, listMyListings, listMyStores } from '../services/marketplace.js';
import { offerState, myOffers, sendOffer, declineOffer, withdrawOffer } from '../services/offers.js';
import { getUser, AuthRequiredError } from '../services/session.js';
import { openGate } from './auth.js';
import { openSheet, closeSheet, toast } from './overlay.js';
import { photo, priceText } from './components.js';
import { icon } from './icons.js';

const isOn = (l) => !isDemo && hasFeature('goiY') && takesOffers(l);
const isMine = (l) => l.ownerId === getUser()?.id;
const wording = (l) => (l.category === 'viec-lam' ? 'Job' : l.category === 'tim-tro' ? 'Room' : getCategory(l.category)?.need === 'service' ? 'Service' : 'Other');

const fits = (list) => list.length > 0 && html`<span class="offer-fits">${list.map((f) => html`<i class="${f.ok ? '' : 'is-ask'}">${f.ok && icon('check')}${f.text}</i>`)}</span>`;
const listingBody = (wanted, l, by) => html`<span class="offer-photo">${photo(l.images[0], '', { emoji: getCategory(l.category).icon })}</span><span class="offer-text"><b>${l.title}</b>${priceText(l)}${by && html`<small>${by}</small>`}${fits(fitOf(wanted, l))}</span>`;
const storeBody = (wanted, s, by) => html`<span class="offer-photo">${photo(s.logo || s.cover, '', { emoji: '🏪' })}</span><span class="offer-text"><b>${s.name}</b><span class="offer-kind">${t('offer.store')}${s.storeType && ` · ${term(s.storeType)}`}</span>${by && html`<small>${by}</small>`}${fits(fitOf(wanted, { area: s.area, attributes: {} }))}</span>`;

/** Chỗ đặt khối. Người ngoài thấy ngay nút; người tìm thì đợi danh sách. */
export function offerBox(l) {
  if (!isOn(l) || (!l.available && !isMine(l))) return '';
  return html`<section class="card offers" data-offers>${isMine(l) ? html`<h2>${t('offer.forYou')}</h2><p class="muted small">${t('offer.loading')}</p>` : askBox(l, { total: 0, mine: '' })}</section>`;
}
function askBox(l, { total, mine }) {
  if (mine) return html`<h2>${t('offer.sentTitle')}</h2><p class="muted small">${t(mine === 'new' ? 'offer.sentText' : 'offer.closedText')}</p>${mine === 'new' && html`<button type="button" class="btn btn-quiet btn-block" data-offer-undo>${t('offer.undo')}</button>`}`;
  return html`<h2>${t(`offer.ask${wording(l)}`)}</h2><p class="muted small">${t('offer.askText')}<span data-offer-count>${total > 0 && ` ${t('offer.count', { n: total })}`}</span></p>
    <button type="button" class="btn btn-primary btn-block" data-offer-open>${t(`offer.have${wording(l)}`)}</button>`;
}
function listBox(l, offers) {
  const close = l.available && html`<button type="button" class="btn btn-quiet btn-block" data-action="set-available" data-id="${l.id}" data-to="">${t('offer.found')}</button>`;
  if (!offers.length) return html`<h2>${t('offer.forYou')}</h2><p class="muted small">${t(l.available ? 'offer.none' : 'offer.noneClosed')}</p>`;
  return html`<h2>${t('offer.forYouN', { n: offers.length })}</h2><p class="muted small">${t('offer.onlyYou')}</p>
    <ul class="offer-list">${offers.map((o) => { const by = html`<a class="text-link" href="#/nguoi-dung/${o.userId}">${o.name || t('member')}</a> · ${timeAgo(o.createdAt)}`; return html`<li data-offer="${o.id}"><div class="offer-item">${o.listing ? listingBody(l, o.listing, by) : storeBody(l, o.store, by)}</div>
      ${o.message && html`<p class="offer-say">${o.message}</p>`}
      <div class="btn-row"><button type="button" class="btn btn-small btn-quiet" data-offer-no="${o.id}">${t('offer.no')}</button><a class="btn btn-small btn-primary" href="${o.listing ? `#/tin/${o.listing.id}?goi-y=${l.id}` : `#/cua-hang/${o.store.id}`}">${t(o.listing ? 'offer.see' : 'offer.seeStore')}</a></div></li>`; })}</ul>${close}`;
}

export function mountOffers(root, l) {
  const box = root.querySelector('[data-offers]');
  if (!box) return;
  const draw = (body) => { if (box.isConnected) box.innerHTML = String(body); };
  const fail = (error) => { if (error instanceof AuthRequiredError) openGate(t('offer.gate')); else toast(error.message, 'error'); };
  let offers = [];
  const load = async () => {
    try {
      if (isMine(l)) { offers = await myOffers(l.id); draw(listBox(l, offers)); } else if (getUser()) draw(askBox(l, await offerState(l.id)));
    } catch (error) {
      console.warn(error);
      if (isMine(l)) draw(html`<h2>${t('offer.forYou')}</h2><p class="muted small">${error.message}</p><button type="button" class="btn btn-quiet btn-block" data-offer-again>${t('offer.retry')}</button>`);
    }
  };
  load();
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if ('offerOpen' in b.dataset) { if (getUser()) openPicker(l, load); else openGate(t('offer.gate')); return; }
    if ('offerAgain' in b.dataset) { load(); return; }
    if (!('offerUndo' in b.dataset) && !b.dataset.offerNo) return;
    b.disabled = true;
    try {
      if (b.dataset.offerNo) { await declineOffer(b.dataset.offerNo); offers = offers.filter((o) => o.id !== b.dataset.offerNo); draw(listBox(l, offers)); toast(t('offer.noDone')); } else { await withdrawOffer(l.id); await load(); toast(t('offer.undone')); }
    } catch (error) { b.disabled = false; fail(error); }
  });
}

/** Bảng chọn: chỉ tin và cửa hàng của mình còn gửi được, hợp nhất đứng đầu. */
async function openPicker(wanted, onSent) {
  const sheet = openSheet(t('offer.pickTitle'), html`<div data-picker><p class="muted">${t('offer.loading')}</p></div>`);
  const root = sheet.querySelector('[data-picker]');
  let mine; let stores;
  try { [mine, stores] = await Promise.all([listMyListings(), listMyStores()]); } catch (error) { root.innerHTML = String(html`<p class="notice notice-warn">${error.message}</p>`); return; }
  if (!root.isConnected) return;
  const items = byFit(wanted, mine.filter((l) => canOffer(wanted, l))).slice(0, 30);
  // Người tìm trọ không cần quán phở: chỉ đưa cửa hàng đang có phòng cho thuê.
  stores = stores.filter((s) => !s.isHidden && (wanted.category !== 'tim-tro' || items.some((l) => l.storeId === s.id)));
  const post = wanted.category === 'rao-vat' ? '#/dang-tin' : `#/dang-tin?category=${wanted.category}`;
  if (!items.length && !stores.length) { root.innerHTML = String(html`<p class="sheet-text">${t('offer.nothing')}</p><a class="btn btn-primary btn-block" href="${post}" data-action="close-sheet">${t('offer.postFirst')}</a>`); return; }
  const choice = (value, body, on) => html`<label class="offer-item offer-choice"><input type="radio" name="what" value="${value}" ${on ? 'checked' : ''}>${body}</label>`;
  root.innerHTML = String(html`<form class="form offers" novalidate><p class="muted small">${t('offer.pickText')}</p>
    <div class="offer-list" role="radiogroup" aria-label="${t('offer.pickTitle')}">${items.map((l, i) => choice(`l:${l.id}`, listingBody(wanted, l, ''), i === 0))}${stores.map((s, i) => choice(`s:${s.id}`, storeBody(wanted, s, ''), !items.length && i === 0))}</div>
    <label class="field"><span>${t('offer.say')}</span><textarea name="message" rows="2" maxlength="200" placeholder="${t('offer.sayHint')}"></textarea></label>
    <em class="error" role="alert"></em><button class="btn btn-primary btn-block" type="submit">${t('offer.send')}</button></form>`);
  const form = root.firstElementChild;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = form.querySelector('[type=submit]');
    if (button.disabled) return;
    const [kind, id] = form.elements.what.value.split(':');
    button.disabled = true;
    try {
      await sendOffer(wanted.id, { [kind === 'l' ? 'listingId' : 'storeId']: id, message: form.elements.message.value.trim() });
      if (form.isConnected) closeSheet();
      toast(t('offer.sent'));
      onSent();
    } catch (error) {
      if (error.code === 'CB009') onSent();
      if (form.isConnected) { button.disabled = false; form.querySelector('[role=alert]').textContent = error.message; } else toast(error.message, 'error');
    }
  });
}

/** Mở tin từ một gợi ý: nhắc lại vì sao tin này hợp. Chỉ hiện với chính người đang tìm. */
export async function mountOfferStrip(box, l, wantedId) {
  if (!box || !wantedId || !getUser() || isDemo || !hasFeature('goiY')) return;
  const wanted = await getListing(wantedId).catch(() => null);
  if (!wanted || !isMine(wanted) || !isSeeking(wanted) || !box.isConnected) return;
  box.innerHTML = String(html`<section class="card offers offer-strip"><b>${t('offer.stripTitle')}</b>${fits(fitOf(wanted, l))}<a class="text-link" href="#/tin/${wanted.id}">${t('offer.back')}</a></section>`);
}
