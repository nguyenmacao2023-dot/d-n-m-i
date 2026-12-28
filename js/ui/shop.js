// Các phần của trang cửa hàng theo nghề.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { tradeOf } from '../data/trades.js';
import { icon } from './icons.js';
import { photo } from './components.js';

export const shopAction = (s) => t(`shop.${tradeOf(s.storeType)}.action`);

export const shopToday = (s) => s.today && html`<section class="card shop-today" data-shop-today>${icon('sparkles')}<p><b>${t('shop.today')}</b><span>${s.today}</span></p></section>`;

const gates = (s) => html`<h2>${icon('clock')}${t('shop.unverified')}</h2>
  <ul class="shop-gates"><li class="is-ok">${icon('check')}${t('shop.has.page')}</li><li class="is-ok">${icon('check')}${t('shop.has.contact')}</li>
    <li>${icon('lock')}${t('shop.no.map')}</li><li>${icon('lock')}${t('shop.no.boost')}</li></ul>
  ${s.askedVisit ? html`<p class="notice">${t('shop.visitSent')}</p>` : html`<button class="btn btn-primary btn-block" data-action="ask-visit" data-id="${s.id}">${icon('phone')}${t('shop.askVisit')}</button>`}`;

/** Chỉ chủ cửa hàng thấy. */
export const shopOwner = (s) => html`<section class="card shop-owner" data-shop-owner>${!s.isVerified && gates(s)}
  <a class="btn btn-quiet btn-block" href="#/cua-hang/${s.id}/trang">${icon('pencil')}${t('shop.edit')}</a></section>`;

export const shopPrices = (s) => s.prices.length > 0 && html`<section class="block" data-shop-prices><div class="block-head"><h2>${t(`shop.${tradeOf(s.storeType)}.prices`)}</h2></div>
  <ul class="card price-list">${s.prices.map((x) => html`<li><span>${x.n}</span><b>${x.p}</b></li>`)}</ul></section>`;

export const shopPhotos = (s) => s.gallery.length > 0 && html`<section class="block" data-shop-photos><div class="block-head"><h2>${t(`shop.${tradeOf(s.storeType)}.photos`)}</h2></div>
  <div class="shop-photos">${s.gallery.map((src) => photo(src, ''))}</div></section>`;
