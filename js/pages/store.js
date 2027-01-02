import { t, term } from '../core/i18n.js';
import { html, safeUrl } from '../core/html.js';
import { waNumber } from '../core/format.js';
import { icon } from '../ui/icons.js';
import { groupedHours, closedDays, todayHours } from '../core/hours.js';
import { getStore, getListing, getListingContacts, searchListings } from '../services/marketplace.js';
import { pageNumber } from '../core/router.js';
import { getUser } from '../services/session.js';
import { isDemo, hasShops } from '../core/config.js';
import { shopAction, shopToday, shopOwner, shopPrices, shopPhotos, shopRooms } from '../ui/shop.js';
import { tradeOf } from '../data/trades.js';
import { directionsUrl } from '../ui/actions.js';
import { logHit, weekStats } from '../services/shops.js';
import { topBar, photo, storeAvatar, storeName, openState, listingRow, emptyState, notFound, notice, sampleNotice, guestState, scamLink } from '../ui/components.js';
import { storeCard } from './listing.js';
import { menuOn, getMenu } from '../services/thuc-don.js';
import { menuCard, startLang, dishCount } from '../ui/thuc-don.js';

export async function storePage({ id }, query) {
  const page = pageNumber(query.page);
  const store = getStore(id);
  // Nhà trọ thì lấy hết tin một lượt để gom phòng theo nhà.
  // Hỏi tin cùng lúc với cửa hàng, không đợi biết loại cửa hàng: bớt một lượt đi về tới máy chủ. Chỉ nhà trọ mới phải hỏi lại.
  const first = /^[\da-f-]{36}$/i.test(id) ? searchListings({ storeId: id, page }) : null;
  first?.catch(() => {});
  const isRent = (x) => hasShops && x && tradeOf(x.storeType) === 'rent';
  const listings = store.then((x) => (first && !isRent(x) ? first : searchListings({ storeId: id, page, ...(isRent(x) && { pageSize: 100 }) })));
  listings.catch(() => {});
  const s = await store;
  if (!s) return { title: t('store.notFound'), nav: 'explore', body: html`${topBar({ title: t('store.label') })}${notFound(t('store.notFound'), t('store.notFoundText'))}` };
  const mine = s.ownerId === getUser()?.id;
  const sticker = s.isVerified && !s.isHidden && (mine || getUser()?.role === 'admin'); // tem dán cửa, xem pages/flyer.js
  const { items: all, total, hasMore } = await listings;
  // Thực đơn nhiều thứ tiếng (pages/thuc-don.js): trang cửa hàng hiện vài món đầu bằng tiếng của người xem; hỏng thì coi như chưa có, không làm hỏng trang.
  const menu = menuOn() ? await getMenu(s.id).catch(() => null) : null;
  const week = hasShops && mine && !s.isHidden ? await weekStats(s.id).catch(() => null) : null;
  const rents = hasShops && tradeOf(s.storeType) === 'rent';
  const isRoom = (l) => l.category === 'tim-tro' && l.attributes.roomKind !== 'Cần thuê';
  const items = rents ? all.filter((l) => !isRoom(l)) : all;
  return {
    title: s.name, nav: null,
    body: html`${topBar({ title: s.name, actions: html`<button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('share-2')}</button>` })}
      ${s.cover && html`<div class="store-cover">${photo(s.cover, '', { eager: true })}</div>`}
      ${s.isHidden && notice(t('store.hidden'))}
      ${storeCard(s)}
      <p class="trust-line store-trust" data-trust-owner hidden></p>
      ${hasShops && shopToday(s)}
      ${rents && shopRooms(s, all, mine && !s.isHidden)}
      ${hasShops && mine && !s.isHidden && shopOwner(s, week)}
      ${hasShops && shopPrices(s)}
      ${hasShops && shopPhotos(s)}
      ${menu && html`<section class="block td" data-store-menu><div class="block-head"><h2>${t(hasShops && s.prices?.length ? 'tdon.title' : 'tdon.short')}</h2></div>${menuCard(menu, { code: startLang(), limit: 6 })}
        <a class="btn btn-quiet btn-block" href="#/cua-hang/${s.id}/thuc-don">${icon('utensils')}${t('tdon.seeAll', { n: dishCount(menu) })}</a></section>`}
      ${menuOn() && mine && !s.isHidden && html`<nav class="card menu-list" aria-label="${t('tdon.title')}"><a href="#/cua-hang/${s.id}/thuc-don/sua">${icon('utensils')}<span>${t(menu ? 'tdon.edit' : 'tdon.title')}</span>${icon('chevron-right')}</a>
        ${menu && html`<a href="#/to-roi/thuc-don/${s.id}">${icon('qr-code')}<span>${t('tdon.qr')}</span>${icon('chevron-right')}</a>`}</nav>`}
      ${(!rents || items.length > 0) && html`<section class="block"><div class="block-head"><h2>${t('store.listings', { n: rents ? items.length : total })}</h2></div>
        ${items.length ? html`<div class="row-list">${items.map(listingRow)}</div>` : emptyState({ title: t('store.noListings'), text: t(mine ? 'store.noListingsMine' : 'store.noListingsText') })}
        ${hasMore && html`<a class="btn btn-quiet btn-block" data-replace href="#/cua-hang/${s.id}?page=${page + 1}">${t('list.more')}</a>`}</section>`}
      ${!isDemo && getUser()?.role === 'admin' && !(s.isHidden && !s.isVerified) && html`<nav class="card menu-list" aria-label="${t('admin.title')}"><button data-action="ask-verify" data-id="${s.id}" data-name="${s.name}" data-to="${s.isVerified ? '' : '1'}">${icon('badge-check')}<span>${t(s.isVerified ? 'admin.unverify' : 'admin.verify')}</span>${icon('chevron-right')}</button></nav>`}
      ${((mine && !s.isHidden) || sticker) && html`<nav class="card menu-list" aria-label="${t('flyer.title')}">${mine && html`<a href="#/to-roi/cua-hang/${s.id}">${icon('qr-code')}<span>${t('flyer.store')}</span>${icon('chevron-right')}</a>`}
        ${sticker && html`<a href="#/to-roi/tem-cua-hang/${s.id}">${icon('qr-code')}<span>${t('tem.link')}</span>${icon('chevron-right')}</a>`}</nav>`}
      ${!mine && html`<nav class="card menu-list" aria-label="${t('menu.options')}"><button data-action="report" data-type="store" data-id="${s.id}">${icon('flag')}<span>${t('report.store')}</span>${icon('chevron-right')}</button></nav>`}
      <div class="action-bar">${!s.areaOnly && html`<button class="btn btn-quiet" data-action="location" data-id="${s.id}">${icon('map-pin')}${t('store.location')}</button>`}${mine && !s.isHidden ? html`<a class="btn btn-primary" href="#/dang-tin?store=${s.id}">${icon('plus')}${t('nav.post')}</a>` : html`<a class="btn btn-primary" href="#/cua-hang/${s.id}/lien-he">${icon('phone')}${hasShops ? shopAction(s) : t('contact.title')}</a>`}</div>`,
    mount(root) {
      if (hasShops && !mine && !s.isHidden) logHit(s.id, 'view');
      const trust = root.querySelector('[data-trust-owner]');
      if (trust && !mine && s.ownerId && getUser()) {
        import('../core/config.js').then(({ hasFeature }) => {
          if (!hasFeature('banBe')) return;
          import('../services/friends.js').then((m) => m.getFriendStatus(s.ownerId)).then((st) => {
            if (!trust.isConnected) return;
            const label = st.state === 'friends' ? t('friends.trustFriend') : st.mutualCount > 0 ? t('friends.mutual', { n: st.mutualCount }) : '';
            if (label) { trust.innerHTML = String(html`${icon('users')} ${label}`); trust.hidden = false; }
          }).catch(() => {});
        });
      }
    },
  };
}

const digits = (phone) => phone.replace(/[^\d+]/g, '');
// Mỗi kênh: đường dẫn hợp lệ hoặc null. Kênh không khai báo thì không hiện, không tự đoán đường dẫn.
const CHANNELS = [
  { key: 'phone', label: t('contact.phone'), icon: 'phone', action: t('contact.call'), href: (v) => `tel:${digits(v)}`, copy: true },
  { key: 'zalo', label: 'Zalo', icon: 'zalo', action: t('contact.open'), href: safeUrl },
  { key: 'whatsapp', label: 'WhatsApp', icon: 'whatsapp', action: t('contact.message'), href: (v) => `https://wa.me/${waNumber(v)}`, copy: true },
  { key: 'messenger', label: 'Messenger', icon: 'messenger', action: t('contact.message'), href: safeUrl },
  { key: 'facebook', label: 'Facebook', icon: 'facebook', action: t('contact.open'), href: safeUrl },
  { key: 'tiktok', label: 'TikTok', icon: 'tiktok', action: t('contact.open'), href: safeUrl },
  { key: 'website', label: 'Website', icon: 'globe', action: t('contact.open'), href: safeUrl },
];
const pretty = (value) => value.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

function contactRow({ kind, iconName, label, value, copy, href, action }) {
  return html`<li class="contact-row"><span class="contact-icon c-${kind}">${icon(iconName)}</span><div><b>${label}</b><span>${value}</span></div>
    ${copy && html`<button class="icon-btn" data-action="copy" data-text="${value}" aria-label="${t('action.copyName', { name: label })}">${icon('copy')}</button>`}
    <a class="btn btn-small btn-outline" href="${href}" ${href.startsWith('tel:') ? '' : html`target="_blank" rel="noopener noreferrer"`}>${action}</a></li>`;
}
const channelRows = (contacts) => CHANNELS.map((c) => {
  const href = contacts[c.key] && c.href(contacts[c.key]);
  return href && contactRow({ kind: c.key, iconName: c.icon, label: c.label, value: pretty(contacts[c.key]), copy: c.copy, href, action: c.action });
});

// Đếm lúc bấm gọi, mở Zalo, chép số… hoặc chỉ đường.
function countTaps(root, storeId) {
  for (const el of root.querySelectorAll('.contact-row a[href], .contact-row [data-action=copy]')) el.addEventListener('click', () => logHit(storeId, el.closest('.contact-row').querySelector('.c-address') ? 'direction' : 'contact'));
}

export async function storeContactPage({ id }) {
  const s = await getStore(id);
  if (!s) return { title: t('contact.title'), nav: null, body: html`${topBar({ title: t('contact.title'), closeIcon: true })}${notFound(t('store.notFound'), t('store.notFoundText'))}` };
  return {
    title: t('contact.of', { name: s.name }), nav: null,
    body: html`${topBar({ title: t('contact.title'), back: `#/cua-hang/${s.id}`, closeIcon: true })}
      <section class="card contact-hero">${storeAvatar(s)}<div><h2>${storeName(s)}</h2><p>${term(s.storeType)}</p><p>${openState(s)}</p></div></section>
      <ul class="contact-list">${channelRows(s.contacts)}
        ${s.address && contactRow({ kind: 'address', iconName: 'map-pin', label: t('contact.address'), value: s.address, copy: true, href: directionsUrl(s), action: t('contact.directions') })}</ul>
      <section class="card hours"><h2>${icon('clock')}${t('hours.title')}</h2>
        <dl><div class="today"><dt>${t('hours.today')}</dt><dd>${todayHours(s.openingHours)}</dd></div>
          ${s.openingHours && groupedHours(s.openingHours).map((g) => html`<div><dt>${g.label}</dt><dd>${g.hours}</dd></div>`)}
          <div><dt>${t('hours.dayOff')}</dt><dd>${closedDays(s.openingHours)}</dd></div></dl></section>
      ${sampleNotice()}`,
    mount(root) { if (hasShops) countTaps(root, s.id); },
  };
}

export async function listingContactPage({ id }) {
  const l = await getListing(id);
  if (!l) return { title: t('contact.title'), nav: null, body: html`${topBar({ title: t('contact.title'), closeIcon: true })}${notFound()}` };
  // Số điện thoại người đăng chỉ dành cho người đã đăng nhập; database cũng chặn đúng như vậy.
  const guest = !isDemo && !getUser();
  let limit = '';
  const contacts = guest ? {} : await getListingContacts(l.id).catch((error) => { if (error.code !== 'PT429') throw error; limit = error.message; return {}; });
  return {
    title: t('contact.poster'), nav: null,
    body: html`${topBar({ title: t('contact.title'), back: `#/tin/${l.id}`, closeIcon: true })}
      <section class="card contact-hero"><span class="store-avatar">${l.sellerAvatar ? photo(l.sellerAvatar, '') : icon('user')}</span><div><h2>${l.sellerName}</h2><p>${l.title}</p></div></section>
      ${guest ? guestState(t('contact.guest')) : Object.keys(contacts).length ? html`<ul class="contact-list">${channelRows(contacts)}</ul>` : limit ? emptyState({ iconName: 'clock', title: t('contact.limit'), text: limit }) : emptyState({ iconName: 'phone', title: t('contact.none'), text: t('contact.noneText') })}
      ${notice(t('contact.safety'))}${scamLink(contacts.phone)}`,
    // Phòng, món của cửa hàng: liên hệ từ tin cũng tính cho cửa hàng.
    mount(root) { if (hasShops && l.storeId && l.ownerId !== getUser()?.id) countTaps(root, l.storeId); },
  };
}
