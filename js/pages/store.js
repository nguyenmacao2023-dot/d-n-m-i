import { html, safeUrl } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { groupedHours, closedDays, todayHours } from '../core/hours.js';
import { getStore, getListing, searchListings } from '../services/marketplace.js';
import { directionsUrl } from '../ui/actions.js';
import { topBar, photo, storeAvatar, storeName, openState, listingRow, emptyState, notFound, notice, sampleNotice } from '../ui/components.js';
import { storeCard } from './listing.js';

export async function storePage({ id }, query) {
  const s = await getStore(id);
  if (!s) return { title: 'Không tìm thấy cửa hàng', nav: 'explore', body: html`${topBar({ title: 'Cửa hàng' })}${notFound('Không tìm thấy cửa hàng', 'Cửa hàng có thể đã ngừng hoạt động.')}` };
  const page = Number(query.page) || 1;
  const { items, total, hasMore } = await searchListings({ storeId: s.id, page });
  return {
    title: s.name, nav: null,
    body: html`${topBar({ title: s.name, actions: html`<button class="icon-btn" data-action="share" aria-label="Chia sẻ">${icon('share-2')}</button>` })}
      ${s.cover && html`<div class="store-cover">${photo(s.cover, '', { eager: true })}</div>`}
      ${storeCard(s)}
      <section class="block"><div class="block-head"><h2>Tin của cửa hàng (${total})</h2></div>
        ${items.length ? html`<div class="row-list">${items.map(listingRow)}</div>` : emptyState({ title: 'Cửa hàng chưa có tin', text: 'Theo dõi cửa hàng để xem khi có tin mới.' })}
        ${hasMore && html`<a class="btn btn-quiet btn-block" data-replace href="#/cua-hang/${s.id}?page=${page + 1}">Tải thêm</a>`}</section>
      <div class="action-bar"><button class="btn btn-quiet" data-action="location" data-id="${s.id}">${icon('map-pin')}Vị trí cửa hàng</button><a class="btn btn-primary" href="#/cua-hang/${s.id}/lien-he">${icon('phone')}Liên hệ</a></div>`,
  };
}

const digits = (phone) => phone.replace(/[^\d+]/g, '');
// Mỗi kênh: đường dẫn hợp lệ hoặc null. Kênh không khai báo thì không hiện, không tự đoán đường dẫn.
const CHANNELS = [
  { key: 'phone', label: 'Điện thoại', icon: 'phone', action: 'Gọi', href: (v) => `tel:${digits(v)}`, copy: true },
  { key: 'zalo', label: 'Zalo', icon: 'zalo', action: 'Mở', href: safeUrl },
  { key: 'whatsapp', label: 'WhatsApp', icon: 'whatsapp', action: 'Nhắn tin', href: (v) => `https://wa.me/${digits(v).replace('+', '')}`, copy: true },
  { key: 'messenger', label: 'Messenger', icon: 'messenger', action: 'Nhắn tin', href: safeUrl },
  { key: 'facebook', label: 'Facebook', icon: 'facebook', action: 'Mở', href: safeUrl },
  { key: 'tiktok', label: 'TikTok', icon: 'tiktok', action: 'Mở', href: safeUrl },
  { key: 'website', label: 'Website', icon: 'globe', action: 'Mở', href: safeUrl },
];
const pretty = (value) => value.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

function contactRow({ kind, iconName, label, value, copy, href, action }) {
  return html`<li class="contact-row"><span class="contact-icon c-${kind}">${icon(iconName)}</span><div><b>${label}</b><span>${value}</span></div>
    ${copy && html`<button class="icon-btn" data-action="copy" data-text="${value}" aria-label="Sao chép ${label}">${icon('copy')}</button>`}
    <a class="btn btn-small btn-outline" href="${href}" ${href.startsWith('tel:') ? '' : html`target="_blank" rel="noopener noreferrer"`}>${action}</a></li>`;
}
const channelRows = (contacts) => CHANNELS.map((c) => {
  const href = contacts[c.key] && c.href(contacts[c.key]);
  return href && contactRow({ kind: c.key, iconName: c.icon, label: c.label, value: pretty(contacts[c.key]), copy: c.copy, href, action: c.action });
});

export async function storeContactPage({ id }) {
  const s = await getStore(id);
  if (!s) return { title: 'Liên hệ', nav: null, body: html`${topBar({ title: 'Liên hệ', closeIcon: true })}${notFound('Không tìm thấy cửa hàng', 'Cửa hàng có thể đã ngừng hoạt động.')}` };
  return {
    title: `Liên hệ ${s.name}`, nav: null,
    body: html`${topBar({ title: 'Liên hệ', back: `#/cua-hang/${s.id}`, closeIcon: true })}
      <section class="card contact-hero">${storeAvatar(s)}<div><h2>${storeName(s)}</h2><p>${s.storeType}</p><p>${openState(s)}</p></div></section>
      <ul class="contact-list">${channelRows(s.contacts)}
        ${contactRow({ kind: 'address', iconName: 'map-pin', label: 'Địa chỉ', value: s.address, copy: true, href: directionsUrl(s), action: 'Chỉ đường' })}</ul>
      <section class="card hours"><h2>${icon('clock')}Giờ mở cửa</h2>
        <dl><div class="today"><dt>Hôm nay</dt><dd>${todayHours(s.openingHours)}</dd></div>
          ${s.openingHours && groupedHours(s.openingHours).map((g) => html`<div><dt>${g.label}</dt><dd>${g.hours}</dd></div>`)}
          <div><dt>Ngày nghỉ</dt><dd>${closedDays(s.openingHours)}</dd></div></dl></section>
      ${sampleNotice()}`,
  };
}

export async function listingContactPage({ id }) {
  const l = await getListing(id);
  if (!l) return { title: 'Liên hệ', nav: null, body: html`${topBar({ title: 'Liên hệ', closeIcon: true })}${notFound()}` };
  return {
    title: 'Liên hệ người đăng', nav: null,
    body: html`${topBar({ title: 'Liên hệ', back: `#/tin/${l.id}`, closeIcon: true })}
      <section class="card contact-hero"><span class="store-avatar">${icon('user')}</span><div><h2>${l.sellerName}</h2><p>${l.title}</p></div></section>
      <ul class="contact-list">${channelRows(l.contacts)}</ul>
      ${notice('Không chuyển tiền trước khi gặp mặt hoặc kiểm tra hàng.')}`,
  };
}
