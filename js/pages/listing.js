import { t, term } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { areaName } from '../core/config.js';
import { formatDate, formatNumber, timeAgo } from '../core/format.js';
import { todayHours } from '../core/hours.js';
import { getCategory, availabilityOf, isAsked, isFree, isWanted, unitOf } from '../data/categories.js';
import { buildHash } from '../core/router.js';
import { getListing, searchListings } from '../services/marketplace.js';
import { placeUrl } from '../services/rules.js';
import { alike } from '../services/ranking.js';
import { rememberSeen } from '../core/mine.js';
import { getUser } from '../services/session.js';
import { noteBox } from '../ui/mine.js';
import { getPost } from '../services/social.js';
import { galleryNav, mountGallery, photoButton } from '../ui/viewer.js';
import { moveInText, topBar, photo, priceText, statusLine, openState, favoriteButton, followButton, storeAvatar, storeName, listingRow, categoryNotes, notFound, ownerStatus, laterBox, fillLater } from '../ui/components.js';

function gallery(l, icon_) {
  const n = l.images.length;
  return html`<div class="gallery">
    <div class="gallery-track" data-photos tabindex="0" role="group" aria-label="${t('listing.photos')}">${n ? l.images.map((src, i) => { const name = t('listing.photoN', { title: l.title, n: i + 1 }); return photoButton(html`${photo(src, name, { emoji: icon_, eager: i === 0 })}${icon('maximize')}`, name, 'gallery-item'); }) : html`<div class="gallery-item">${photo(null, '', { emoji: icon_ })}</div>`}</div>
    <div class="gallery-top"><button class="icon-btn" data-action="back" data-fallback="#/danh-muc/${l.category}" aria-label="${t('action.back')}">${icon('chevron-left')}</button>
      <button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button></div>
    ${galleryNav(n)}
  </div>`;
}

const fieldValue = (f, v) => (f.type === 'date' ? formatDate(v) : f.type === 'number' ? `${formatNumber(v)}${f.unit ? ` ${f.unit}` : ''}` : f.type === 'select' ? term(v) : f.type === 'checks' ? v.map(term).join(', ') : v);
export const rowValue = (f, a) => { const note = f.note && a[f.note]; return html`${f.key === 'moveIn' ? moveInText(a.moveIn) : fieldValue(f, a[f.key])}${note && html`<small>${note}</small>`}`; };

export function facts(l, category) {
  const rows = category.fields.filter((f) => !f.list && !f.isUnit && isAsked(f, l.attributes) && !(f.isNote && l.attributes[category.fields.find((x) => x.note === f.key).key]) && l.attributes[f.key] !== undefined && l.attributes[f.key] !== '');
  return html`<dl class="facts">${rows.map((f) => html`<div><dt>${f.label}</dt><dd>${rowValue(f, l.attributes)}</dd></div>`)}
    ${l.place && html`<div class="fact-place"><dt>${t('form.place')}</dt><dd>${l.place.name}${l.place.near && html`<small>${t('listing.near')}</small>`}${placeUrl(l.place) && html`<a class="text-btn" href="${placeUrl(l.place)}" target="_blank" rel="noopener noreferrer nofollow">${icon('map-pin')}${t(l.place.near ? 'listing.openArea' : 'listing.openMap')}</a>`}</dd></div>`}
    ${(l.area || !l.place) && html`<div><dt>${t('field.area')}</dt><dd>${areaName(l.area)}</dd></div>`}<div><dt>${t('listing.posted')}</dt><dd>${timeAgo(l.publishedAt)}</dd></div></dl>`;
}

/** Lối sang công cụ hợp với tin: lương thì quy đổi, tiền phòng thì chia. Chỉ hiện khi tin ghi rõ giá và tính theo gì. */
function toolLink(l) {
  const per = l.price > 0 && unitOf(l);
  if (!per) return '';
  if (l.category === 'viec-lam' && l.currency !== 'VND') return html`<a class="text-btn tool-link" href="${buildHash('/tinh-luong', { luong: l.price, theo: per, tien: l.currency })}">${icon('calculator')}${t('listing.toPay')}</a>`;
  if (l.category === 'tim-tro' && !isWanted(l) && l.currency === 'MOP' && per === 'tháng') return html`<a class="text-btn tool-link" href="${buildHash('/chia-tien', { nha: l.price })}">${icon('coins')}${t('listing.toSplit')}</a>`;
  return '';
}

export function storeCard(s) {
  return html`<section class="card store-card" aria-label="${t('store.info')}">
    <div class="store-head">${storeAvatar(s)}<div><a href="#/cua-hang/${s.id}">${storeName(s)}</a><p>${s.storeType && `${term(s.storeType)} · `}${t('store.followers', { n: s.followerCount })}</p></div>${s.ownerId === getUser()?.id ? html`<a class="btn btn-small btn-quiet" href="#/cua-hang/${s.id}/sua">${icon('pencil')}${t('store.editShort')}</a>` : followButton(s)}</div>
    <p class="store-hours">${icon('clock')}${openState(s)}<span>${t('store.todayHours', { hours: todayHours(s.openingHours) })}</span></p>
    ${s.description && html`<p class="store-desc">${s.description}</p>`}
    <button class="store-place" data-action="location" data-id="${s.id}">${icon('map-pin')}<span>${s.address || t('store.location')}</span>${icon('chevron-right')}</button>
  </section>`;
}

export async function listingPage({ id }) {
  const l = await getListing(id);
  if (!l) return { title: t('listing.notFound'), nav: 'explore', body: html`${topBar({ title: t('listing.detail') })}${notFound()}` };
  const category = getCategory(l.category);
  const s = l.store;
  const mine = l.ownerId === getUser()?.id;
  const { commentCount } = l.commentCount === undefined ? await getPost(`tin-${l.id}`) : l;
  const person = l.sellerIsPublic || mine;
  const isGift = isFree(l) && l.available; // đã tặng rồi thì chỉ còn nút chat thường
  const tags = category.fields.filter((f) => f.list).flatMap((f) => l.attributes[f.key] ?? []);
  return {
    title: l.title, nav: null,
    body: html`<article class="detail">
      ${gallery(l, category.icon)}
      <div class="detail-main">
        <div class="detail-title"><h1>${l.title}</h1>${favoriteButton(l, { count: true })}</div>
        <div class="detail-price">${priceText(l)}</div>
        ${toolLink(l)}
        ${statusLine(l)}
        ${mine && ownerStatus(l)}
        ${mine && l.status === 'published' && !l.isHidden && html`<section class="card spread"><h2>${t('ad.title')}</h2><p>${t('ad.text')}</p><div class="btn-row"><button class="btn btn-small btn-quiet" data-action="advert" data-id="${l.id}">${icon('copy')}${t('ad.copy')}</button><a class="btn btn-small btn-quiet" href="#/to-roi/tin/${l.id}">${icon('qr-code')}${t('flyer.title')}</a></div></section>`}
        ${s?.isOpen === false && html`<p class="notice notice-warn">${icon('clock')}<span>${availabilityOf(l) && l.available ? `${t('listing.closedNote', { status: availabilityOf(l)[0] })} ` : ''}${t('listing.hoursToday', { hours: todayHours(s.openingHours) })}</span></p>`}
        <p class="detail-desc">${l.description}</p>
        ${l.seller && html`<p>${t('source.seller')}: <b>${l.seller}</b></p>`}
        ${l.source && html`<p><a class="btn btn-quiet" href="${l.source}" target="_blank" rel="noopener noreferrer nofollow ugc">${t('source.open')}</a></p>`}
        ${tags.length > 0 && html`<ul class="tags">${tags.map((t) => html`<li>${t}</li>`)}</ul>`}
        ${facts(l, category)}
        ${!mine && html`<div class="for-me">${noteBox(l.id)}<a class="text-btn" href="${buildHash('/so-sanh', { chon: l.id })}">${icon('arrow-left-right')}${t('compare.with')}</a></div>`}
        ${categoryNotes(category)}
        ${s ? storeCard(s) : html`<section class="card store-card"><div class="store-head"><span class="store-avatar">${l.sellerAvatar ? photo(l.sellerAvatar, '') : icon('user')}</span><div>${person ? html`<a href="#/nguoi-dung/${l.ownerId}"><b>${l.sellerName}</b></a>` : html`<b>${l.sellerName}</b>`}<p>${t('listing.poster')}</p></div></div></section>`}
        ${(s || person) && laterBox('more')}
        ${laterBox('similar')}
        <nav class="card menu-list" aria-label="${t('listing.qaReport')}">
          <a href="#/bai/tin-${l.id}?viet=1">${icon('message-circle')}<span>${commentCount ? t('listing.viewComments', { n: commentCount }) : t('listing.ask')}</span>${icon('chevron-right')}</a>
          ${!mine && html`<button data-action="report" data-type="listing" data-id="${l.id}">${icon('flag')}<span>${t('report.listing')}</span>${icon('chevron-right')}</button>`}</nav>
        <p class="muted small">${t('listing.disclaimer')}</p>
      </div>
      <div class="action-bar">
        ${s && html`<button class="btn btn-quiet" data-action="location" data-id="${s.id}">${icon('map-pin')}${t('store.location')}</button>`}
        ${mine && html`<a class="btn btn-quiet" href="#/tin/${l.id}/sua">${icon('pencil')}${t('listing.edit')}</a><button class="btn btn-primary" data-action="manage-listing" data-id="${l.id}">${icon('settings')}${t('listing.manageShort')}</button>`}
        ${!mine && html`<a class="btn btn-quiet" href="${s ? `#/cua-hang/${s.id}/lien-he` : `#/tin/${l.id}/lien-he`}">${icon('phone')}${t('contact.title')}</a><button class="btn btn-primary btn-chat" data-action="chat" data-listing="${l.id}" ${isGift ? html`data-text="${t('free.wantText', { title: l.title })}"` : ''}>${icon(isGift ? 'gift' : 'message-circle')}${t(isGift ? 'free.want' : category.noFree ? 'chat.startPoster' : 'chat.start')}</button>`}
      </div>
    </article>`,
    mount(root) {
      const moreBox = root.querySelector('[data-later=more]');
      // Tin khác của cửa hàng hoặc người đăng nằm dưới nên tải sau, trang không phải chờ.
      if (s || person) searchListings({ ...(s ? { storeId: s.id } : { ownerId: l.ownerId }), excludeId: l.id, pageSize: 4 }).then((more) => fillLater(moreBox, more.items.length > 0 && html`<section class="block"><div class="block-head"><h2>${t(s ? 'listing.moreFromStore' : 'listing.moreFromSeller')}</h2><a href="${s ? `#/cua-hang/${s.id}` : `#/nguoi-dung/${l.ownerId}?tab=tin`}">${t('list.viewAll')}${icon('chevron-right')}</a></div><div class="row-list">${more.items.map(listingRow)}</div></section>`), () => {});
      const similarBox = root.querySelector('[data-later=similar]');
      const kind = category.fields.find((f) => f.chips)?.key;
      const variant = category.fields.find((f) => f.key === category.variant?.key);
      searchListings({ category: l.category, available: Boolean(category.availability), excludeId: l.id, pageSize: 24 })
        .then(({ items }) => alike(l, items, { kind, variant: variant?.key, usual: variant?.fallback }))
        .then((items) => fillLater(similarBox, items.length > 0 && html`<section class="block"><div class="block-head"><h2>${t('listing.similar')}</h2><a href="#/danh-muc/${l.category}">${t('list.viewAll')}${icon('chevron-right')}</a></div><div class="row-list">${items.map(listingRow)}</div></section>`), () => {});
      if (!mine) rememberSeen(l.id);
      mountGallery(root.querySelector('.gallery'));
    },
  };
}
