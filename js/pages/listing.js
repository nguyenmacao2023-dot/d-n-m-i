import { t, term } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { areaName } from '../core/config.js';
import { formatDate, formatNumber, timeAgo } from '../core/format.js';
import { todayHours } from '../core/hours.js';
import { getCategory, availabilityOf, isAsked, isFree } from '../data/categories.js';
import { getListing, searchListings } from '../services/marketplace.js';
import { placeUrl } from '../services/rules.js';
import { getUser } from '../services/session.js';
import { getPost } from '../services/social.js';
import { moveInText, topBar, photo, listingPhoto, priceText, statusLine, openState, favoriteButton, followButton, storeAvatar, storeName, listingRow, categoryNotes, notFound, ownerStatus, laterBox, fillLater } from '../ui/components.js';

function gallery(l) {
  const n = l.images.length;
  return html`<div class="gallery ${n ? '' : 'is-empty'}">
    <div class="gallery-track" tabindex="0" role="group" aria-label="${t('listing.photos')}">${(n ? l.images : [null]).map((src, i) => html`<div class="gallery-item">${listingPhoto(l, src, t('listing.photoN', { title: l.title, n: i + 1 }), { eager: i === 0 })}</div>`)}</div>
    <div class="gallery-top"><button class="icon-btn" data-action="back" data-fallback="#/danh-muc/${l.category}" aria-label="${t('action.back')}">${icon('chevron-left')}</button>
      <button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button></div>
    ${n > 1 && html`<button class="icon-btn gallery-nav prev" data-step="-1" aria-label="${t('listing.prevPhoto')}">${icon('chevron-left')}</button>
      <button class="icon-btn gallery-nav next" data-step="1" aria-label="${t('listing.nextPhoto')}">${icon('chevron-right')}</button>
      <span class="gallery-count" aria-live="polite">1/${n}</span>`}
  </div>`;
}

const fieldValue = (f, v) => (f.type === 'date' ? formatDate(v) : f.type === 'number' ? `${formatNumber(v)}${f.unit ? ` ${f.unit}` : ''}` : f.type === 'select' ? term(v) : f.type === 'checks' ? v.map(term).join(', ') : v);
const rowValue = (f, a) => { const note = f.note && a[f.note]; return html`${f.key === 'moveIn' ? moveInText(a.moveIn) : fieldValue(f, a[f.key])}${note && html`<small>${note}</small>`}`; };

function facts(l, category) {
  const rows = category.fields.filter((f) => !f.list && isAsked(f, l.attributes) && !(f.isNote && l.attributes[category.fields.find((x) => x.note === f.key).key]) && l.attributes[f.key] !== undefined && l.attributes[f.key] !== '');
  if (!rows.length && !l.place) return '';
  return html`<h2 class="detail-sub">${t('listing.detail')}</h2><dl class="facts">${rows.map((f) => html`<div><dt>${f.label}</dt><dd>${rowValue(f, l.attributes)}</dd></div>`)}
    ${l.place && html`<div class="fact-place"><dt>${t('form.place')}</dt><dd>${l.place.name}${l.place.near && html`<small>${t('listing.near')}</small>`}${placeUrl(l.place) && html`<a class="text-btn" href="${placeUrl(l.place)}" target="_blank" rel="noopener noreferrer nofollow">${icon('map-pin')}${t(l.place.near ? 'listing.openArea' : 'listing.openMap')}</a>`}</dd></div>`}</dl>`;
}

/** about: kèm lời giới thiệu, dùng ở trang cửa hàng. */
export function storeCard(s, { about = true } = {}) {
  return html`<section class="card store-card" aria-label="${t('store.info')}">
    <div class="store-head">${storeAvatar(s)}<div><a href="#/cua-hang/${s.id}">${storeName(s)}</a><p>${s.storeType && `${term(s.storeType)} · `}${t('store.followers', { n: s.followerCount })}</p></div>${s.ownerId === getUser()?.id ? html`<a class="btn btn-small btn-quiet" href="#/cua-hang/${s.id}/sua">${icon('pencil')}${t('store.editShort')}</a>` : followButton(s)}</div>
    <p class="store-hours">${icon('clock')}${openState(s)}<span>${t('store.todayHours', { hours: todayHours(s.openingHours) })}</span></p>
    ${about && s.description && html`<p class="store-desc">${s.description}</p>`}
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
  const tags = category.fields.filter((f) => f.list).flatMap((f) => l.attributes[f.key] ?? []);
  return {
    title: l.title, nav: null,
    body: html`<article class="detail">
      ${gallery(l)}
      <div class="detail-head">
        <div class="detail-title"><h1>${l.title}</h1>${favoriteButton(l, { count: true })}</div>
        <div class="detail-price">${priceText(l)}</div>
        ${statusLine(l)}
        <p class="detail-where">${(l.area || !l.place) && html`<span>${icon('map-pin')}${areaName(l.area)}</span>`}<span>${icon('clock')}<time datetime="${l.publishedAt}">${timeAgo(l.publishedAt)}</time></span></p>
        ${mine && ownerStatus(l)}
        ${s?.isOpen === false && html`<p class="notice notice-warn">${icon('clock')}<span>${availabilityOf(l) && l.available ? `${t('listing.closedNote', { status: availabilityOf(l)[0] })} ` : ''}${t('listing.hoursToday', { hours: todayHours(s.openingHours) })}</span></p>`}
        ${s ? storeCard(s, { about: false }) : html`<section class="card store-card"><div class="store-head"><span class="store-avatar">${l.sellerAvatar ? photo(l.sellerAvatar, '') : icon('user')}</span><div>${person ? html`<a class="stretched" href="#/nguoi-dung/${l.ownerId}"><b>${l.sellerName}</b></a>` : html`<b>${l.sellerName}</b>`}<p>${t('listing.poster')}</p></div>${person && icon('chevron-right')}</div></section>`}
        <div class="action-bar">
          ${mine && html`<a class="btn btn-quiet" href="#/tin/${l.id}/sua">${icon('pencil')}${t('listing.edit')}</a><button class="btn btn-primary" data-action="manage-listing" data-id="${l.id}">${icon('settings')}${t('listing.manageShort')}</button>`}
          ${!mine && html`<a class="btn btn-quiet" href="${s ? `#/cua-hang/${s.id}/lien-he` : `#/tin/${l.id}/lien-he`}">${icon('phone')}${t('contact.title')}</a><button class="btn btn-primary btn-chat" data-action="chat" data-listing="${l.id}" ${isFree(l) ? html`data-text="${t('free.wantText', { title: l.title })}"` : ''}>${icon(isFree(l) ? 'gift' : 'message-circle')}${t(isFree(l) ? 'free.want' : 'chat.start')}</button>`}
        </div>
      </div>
      <div class="detail-main">
        <p class="detail-desc">${l.description}</p>
        ${tags.length > 0 && html`<ul class="tags">${tags.map((t) => html`<li>${t}</li>`)}</ul>`}
        ${facts(l, category)}
        ${categoryNotes(category)}
        ${(s || person) && laterBox('more')}
        <nav class="card menu-list" aria-label="${t('listing.qaReport')}">
          <a href="#/bai/tin-${l.id}?viet=1">${icon('message-circle')}<span>${commentCount ? t('listing.viewComments', { n: commentCount }) : t('listing.ask')}</span>${icon('chevron-right')}</a>
          ${!mine && html`<button data-action="report" data-type="listing" data-id="${l.id}">${icon('flag')}<span>${t('report.listing')}</span>${icon('chevron-right')}</button>`}</nav>
        <p class="muted small">${t('listing.disclaimer')}</p>
      </div>
    </article>`,
    mount(root) {
      const moreBox = root.querySelector('[data-later=more]');
      // Tin khác của cửa hàng hoặc người đăng nằm dưới nên tải sau, trang không phải chờ.
      if (s || person) searchListings({ ...(s ? { storeId: s.id } : { ownerId: l.ownerId }), excludeId: l.id, pageSize: 4 }).then((more) => fillLater(moreBox, more.items.length > 0 && html`<section class="block"><div class="block-head"><h2>${t(s ? 'listing.moreFromStore' : 'listing.moreFromSeller')}</h2><a href="${s ? `#/cua-hang/${s.id}` : `#/nguoi-dung/${l.ownerId}?tab=tin`}">${t('list.viewAll')}${icon('chevron-right')}</a></div><div class="row-list">${more.items.map(listingRow)}</div></section>`), () => {});
      const track = root.querySelector('.gallery-track');
      const count = root.querySelector('.gallery-count');
      if (!count) return;
      const n = l.images.length;
      const index = () => Math.round(track.scrollLeft / track.clientWidth);
      const step = (by) => track.scrollTo({ left: ((index() + by + n) % n) * track.clientWidth, behavior: 'smooth' });
      track.addEventListener('scroll', () => { count.textContent = `${index() + 1}/${n}`; }, { passive: true });
      track.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); } });
      root.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.step))));
    },
  };
}
