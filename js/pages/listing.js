import { html } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { areaName } from '../core/config.js';
import { formatDate, formatNumber, timeAgo } from '../core/format.js';
import { todayHours } from '../core/hours.js';
import { getCategory } from '../data/categories.js';
import { getListing, searchListings } from '../services/marketplace.js';
import { getUser } from '../services/session.js';
import { getPost } from '../services/social.js';
import { topBar, photo, priceText, statusLine, openState, favoriteButton, followButton, storeAvatar, storeName, listingRow, notice, notFound } from '../ui/components.js';

function gallery(l, icon_) {
  const n = l.images.length;
  return html`<div class="gallery">
    <div class="gallery-track" tabindex="0" role="group" aria-label="Ảnh của tin">${(n ? l.images : [null]).map((src, i) => html`<div class="gallery-item">${photo(src, `${l.title}, ảnh ${i + 1}`, { emoji: icon_, eager: i === 0 })}</div>`)}</div>
    <div class="gallery-top"><button class="icon-btn" data-action="back" data-fallback="#/danh-muc/${l.category}" aria-label="Quay lại">${icon('chevron-left')}</button>
      <button class="icon-btn" data-action="share" aria-label="Chia sẻ">${icon('share-2')}</button></div>
    ${n > 1 && html`<button class="icon-btn gallery-nav prev" data-step="-1" aria-label="Ảnh trước">${icon('chevron-left')}</button>
      <button class="icon-btn gallery-nav next" data-step="1" aria-label="Ảnh sau">${icon('chevron-right')}</button>
      <span class="gallery-count" aria-live="polite">1/${n}</span>`}
  </div>`;
}

const fieldValue = (f, v) => (f.type === 'date' ? formatDate(v) : f.type === 'number' ? `${formatNumber(v)}${f.unit ? ` ${f.unit}` : ''}` : v);

function facts(l, category) {
  const rows = category.fields.filter((f) => !f.list && l.attributes[f.key] !== undefined && l.attributes[f.key] !== '');
  return html`<dl class="facts">${rows.map((f) => html`<div><dt>${f.label}</dt><dd>${fieldValue(f, l.attributes[f.key])}</dd></div>`)}
    <div><dt>Khu vực</dt><dd>${areaName(l.area)}</dd></div><div><dt>Đăng</dt><dd>${timeAgo(l.publishedAt)}</dd></div></dl>`;
}

export function storeCard(s) {
  return html`<section class="card store-card" aria-label="Thông tin cửa hàng">
    <div class="store-head">${storeAvatar(s)}<div><a href="#/cua-hang/${s.id}">${storeName(s)}</a><p>${s.storeType} · ${formatNumber(s.followerCount)} người theo dõi</p></div>${followButton(s)}</div>
    <p class="store-hours">${icon('clock')}${openState(s)}<span>Hôm nay ${todayHours(s.openingHours)}</span></p>
    <p class="store-desc">${s.description}</p>
    <button class="store-place" data-action="location" data-id="${s.id}">${icon('map-pin')}<span>${s.address}</span>${icon('chevron-right')}</button>
  </section>`;
}

export async function listingPage({ id }) {
  const l = await getListing(id);
  if (!l) return { title: 'Không tìm thấy tin', nav: 'explore', body: html`${topBar({ title: 'Chi tiết tin' })}${notFound()}` };
  const category = getCategory(l.category);
  const s = l.store;
  const { commentCount } = await getPost(`tin-${l.id}`);
  const more = s ? await searchListings({ storeId: s.id, excludeId: l.id, pageSize: 4 }) : { items: [], total: 0 };
  const tags = category.fields.filter((f) => f.list).flatMap((f) => l.attributes[f.key] ?? []);
  return {
    title: l.title, nav: null,
    body: html`<article class="detail">
      ${gallery(l, category.icon)}
      <div class="detail-main">
        <div class="detail-title"><h1>${l.title}</h1>${favoriteButton(l, { count: true })}</div>
        <div class="detail-price">${priceText(l)}</div>
        ${statusLine(l)}
        ${s?.isOpen === false && html`<p class="notice notice-warn">${icon('clock')}<span>${category.availability && l.available ? `Tin vẫn ghi “${category.availability[0].toLowerCase()}”, nhưng cửa hàng chưa mở cửa lúc này. ` : ''}Giờ mở cửa hôm nay: ${todayHours(s.openingHours)}.</span></p>`}
        <p class="detail-desc">${l.description}</p>
        ${tags.length > 0 && html`<ul class="tags">${tags.map((t) => html`<li>${t}</li>`)}</ul>`}
        ${facts(l, category)}
        ${category.notice && notice(category.notice)}
        ${s ? storeCard(s) : html`<section class="card store-card"><div class="store-head"><span class="store-avatar">${icon('user')}</span><div><b>${l.sellerName}</b><p>Người đăng tin</p></div></div></section>`}
        ${more.items.length > 0 && html`<section class="block"><div class="block-head"><h2>Tin khác của cửa hàng</h2><a href="#/cua-hang/${s.id}">Xem tất cả${icon('chevron-right')}</a></div><div class="row-list">${more.items.map(listingRow)}</div></section>`}
        <nav class="card menu-list" aria-label="Hỏi đáp và báo cáo">
          <a href="#/bai/tin-${l.id}?viet=1">${icon('message-circle')}<span>${commentCount ? `Xem ${commentCount} bình luận` : 'Hỏi công khai về tin này'}</span>${icon('chevron-right')}</a>
          ${l.ownerId !== getUser()?.id && html`<button data-action="report" data-type="listing" data-id="${l.id}">${icon('flag')}<span>Báo cáo tin</span>${icon('chevron-right')}</button>`}</nav>
        <p class="muted small">Giá và thông tin do người đăng cung cấp. Hãy tự kiểm tra trước khi giao dịch.</p>
      </div>
      <div class="action-bar">
        ${s && html`<button class="btn btn-quiet" data-action="location" data-id="${s.id}">${icon('map-pin')}Vị trí cửa hàng</button>`}
        <a class="btn btn-primary" href="${s ? `#/cua-hang/${s.id}/lien-he` : `#/tin/${l.id}/lien-he`}">${icon('phone')}Liên hệ</a>
      </div>
    </article>`,
    mount(root) {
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
