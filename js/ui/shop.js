// Các phần của trang cửa hàng theo nghề.
import { photoButton } from './viewer.js';
import { t, term } from '../core/i18n.js';
import { areaName, isDemo, hasFeature } from '../core/config.js';
import { macaoToday, formatDateTime } from '../core/format.js';
import { availabilityOf } from '../data/categories.js';
import { housesOf } from '../services/houses.js';
import { html } from '../core/html.js';
import { tradeOf } from '../data/trades.js';
import { icon } from './icons.js';
import { photo, priceText } from './components.js';

export const shopAction = (s) => t(`shop.${tradeOf(s.storeType)}.action`);

export const shopToday = (s) => s.today && html`<section class="card shop-today" data-shop-today>${icon('sparkles')}<p><b>${t('shop.today')}</b><span>${s.today}</span></p></section>`;

const gates = (s) => html`<h2>${icon('clock')}${t('shop.unverified')}</h2>
  <ul class="shop-gates"><li class="is-ok">${icon('check')}${t('shop.has.page')}</li><li class="is-ok">${icon('check')}${t('shop.has.contact')}</li>
    <li>${icon('lock')}${t('shop.no.map')}</li><li>${icon('lock')}${t('shop.no.boost')}</li></ul>
  ${s.askedVisit ? html`<p class="notice">${t('shop.visitSent')}</p><button class="btn btn-quiet btn-block" data-action="cancel-visit" data-id="${s.id}">${t('shop.cancelVisit')}</button>` : html`<button class="btn btn-primary btn-block" data-action="ask-visit" data-id="${s.id}">${icon('phone')}${t('shop.askVisit')}</button>`}`;

/* Có chỗ trên bản đồ thì mới cho nổi: không thì phí mất lượt trong ngày. */
const needsHomeTick = (s) => s.storeType === 'Dịch vụ tại nhà' && !s.areaOnly;
const onMap = (s) => !needsHomeTick(s) && (s.hasMap || s.areaOnly);
/* Bản đồ chỉ hiện chỗ có ảnh (isShown trong services/noi.js); người làm tại nhà thì không đòi. Chế độ thử hiện hết nên không nhắc. */
const needsPhoto = (s) => !isDemo && !s.cover && !s.logo && !s.areaOnly && s.storeType !== 'Dịch vụ tại nhà';
const photoNote = (s) => needsPhoto(s) && html`<div data-need-photo><p class="notice notice-warn">${icon('alert')}<span><b>${t(s.isVerified ? 'shop.photo.hidden' : 'shop.photo.beforeVerify')}</b> ${t('shop.photo.how')}</span></p>
  <a class="btn btn-primary btn-block" href="#/cua-hang/${s.id}/sua?muc=anh-bia">${icon('camera')}${t('shop.photo.add')}</a></div>`;
/* Mỗi ngày (giờ Macao) một lượt, sáng 4 giờ, chủ tắt sớm được; database tính lượt. */
const boost = (s) => html`<div data-shop-boost><h2>${icon('map-pin')}${t('shop.boost.title')}</h2><p class="muted small">${t('shop.boost.text')}</p>
  ${s.boostUntil && html`<p class="notice">${t('shop.boost.until', { time: formatDateTime(s.boostUntil) })}</p>
    <button class="btn btn-quiet btn-block is-danger" type="button" data-action="unboost" data-id="${s.id}">${t('shop.boost.off')}</button><p class="muted small">${t('shop.boost.offNote')}</p>`}
  ${!onMap(s) ? html`<p class="notice notice-warn">${t(needsHomeTick(s) ? 'shop.boost.needHome' : 'shop.boost.needPin')} <a class="text-btn" href="#/cua-hang/${s.id}/sua">${needsHomeTick(s) ? t('store.edit') : t('shop.boost.pin')}</a></p>` : needsPhoto(s) ? html`<p class="muted small">${t('shop.boost.needPhoto')}</p>` : s.boostUntil ? '' : s.boostDay === macaoToday() ? html`<p class="muted small">${t('shop.boost.none')}</p>` : html`<button class="btn btn-primary btn-block" data-action="boost" data-id="${s.id}">${icon('sparkles')}${t('shop.boost.go')}</button>`}</div>`;

const stats = (n, s) => n && html`<div data-shop-stats><h2>${t('shop.stats.title')}</h2>
  <dl class="stat-row">${['views', 'contacts', 'directions'].map((k) => html`<div><dt>${t(`shop.stats.${k}`)}</dt><dd><b>${n[k]}</b></dd></div>`)}</dl><p class="muted small">${t('shop.stats.note')}</p>
  ${hasFeature('baoCaoQuan') && html`<a class="btn btn-quiet btn-block bq-stats-link" href="#/quan-cua-toi/tuan?quan=${s.id}">${icon('sparkles')}${t('bq.link')}</a>`}</div>`;

/** Chỉ chủ cửa hàng thấy. */
export const shopOwner = (s, week) => html`<section class="card shop-owner" data-shop-owner>${photoNote(s)}<a class="btn btn-quiet btn-block" href="#/cua-hang/${s.id}/trang">${icon('pencil')}${t('shop.edit')}</a>
  ${s.isVerified ? boost(s) : gates(s)}${stats(week, s)}</section>`;

export const shopPrices = (s) => s.prices.length > 0 && html`<section class="block" data-shop-prices><div class="block-head"><h2>${t(`shop.${tradeOf(s.storeType)}.prices`)}</h2></div>
  <ul class="card price-list">${s.prices.map((x) => html`<li><span>${x.n}</span><b>${x.p}</b></li>`)}</ul></section>`;

export const shopPhotos = (s) => s.gallery.length > 0 && html`<section class="block" data-shop-photos><div class="block-head"><h2>${t(`shop.${tradeOf(s.storeType)}.photos`)}</h2></div>
  <div class="shop-photos" data-photos>${s.gallery.map((src, i) => photoButton(photo(src, t('post.photoN', { n: i + 1 })), t('post.photoN', { n: i + 1 })))}</div></section>`;

export const roomRow = (l, mine) => {
  const status = term(availabilityOf(l)[l.available ? 0 : 1]);
  const mark = l.available ? 'is-free' : '';
  return html`<li class="room-row" data-room="${l.id}"><a href="#/tin/${l.id}"><b>${l.title}</b>${priceText(l)}<small>${l.attributes.roomType && term(l.attributes.roomType)}</small></a>
    ${mine && l.status === 'published' ? html`<button type="button" class="room-state ${mark}" data-action="set-available" data-id="${l.id}" data-to="${l.available ? '' : '1'}" aria-label="${t('listing.markAs', { status: term(availabilityOf(l)[l.available ? 1 : 0]) })}: ${l.title}">${status}</button>`
      : html`<span class="room-state ${mark}">${status}</span>`}</li>`;
};

/** Phòng của chủ trọ, gom theo từng nhà. */
export function shopRooms(s, listings, mine) {
  const houses = housesOf(listings);
  // Khách vẫn thấy mục phòng khi chủ chưa đăng gì, để không tưởng trang bị thiếu.
  return html`<section class="block" data-shop-rooms><div class="block-head"><h2>${t('shop.rent.rooms')}</h2></div>
    ${houses.length > 0 ? html`<p class="muted small">${t('shop.rent.summary', { h: houses.length, n: houses.reduce((n, h) => n + h.free, 0) })}</p>` : !mine && html`<p class="muted">${t('shop.rent.empty')}</p>`}
    ${houses.map((h, i) => html`<div class="card house" data-house><h3>${t('shop.rent.house', { n: i + 1 })} · ${h.name || areaName(h.area)}</h3><ul>${h.rooms.map((l) => roomRow(l, mine))}</ul></div>`)}
    ${houses.some((h) => h.at) && html`<a class="btn btn-quiet btn-block" href="#/cua-hang/${s.id}/nha">${icon('map-pin')}${t('shop.rent.onMap')}</a>`}
    ${mine && html`<a class="btn btn-quiet btn-block" href="#/dang-tin?category=tim-tro&store=${s.id}">${icon('plus')}${t('shop.rent.add')}</a>`}</section>`;
}
