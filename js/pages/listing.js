import { t, term } from '../core/i18n.js';
import { paintAnonAuthor } from '../services/admin.js';
import { html } from '../core/html.js';
import { autoText } from '../ui/dich-cong.js';
import { icon } from '../ui/icons.js';
import { openSheet, closeSheet } from '../ui/overlay.js';
import { readPrice } from '../core/amount.js';
import { areaName, shortAreaName, isDemo, hasShops, hasFeature } from '../core/config.js';
import { formatDate, formatNumber, formatPrice, timeAgo } from '../core/format.js';
import { getRates, vndPer } from '../services/rates.js';
import { todayHours } from '../core/hours.js';
import { tradeOf } from '../data/trades.js';
import { getCategory, availabilityOf, isAsked, isFree, isWanted, isOverdue, unitOf } from '../data/categories.js';
import { buildHash, parseHash, refresh } from '../core/router.js';
import { takeRow } from '../core/fresh.js';
import { getListing, searchListings } from '../services/marketplace.js';
import { placeUrl } from '../services/rules.js';
import { missingTips } from '../services/quick-rules.js';
import { alike } from '../services/ranking.js';
import { rememberSeen } from '../core/mine.js';
import { getUser } from '../services/session.js';
import { noteBox } from '../ui/mine.js';
import { getPost, getPerson } from '../services/social.js';
import { galleryNav, mountGallery, photoButton } from '../ui/viewer.js';
import { videoSlot } from '../ui/video.js';
import { openDirections } from '../ui/directions.js';
import { shareUrl } from '../ui/actions.js';
import { justPosted, toTell, leftToReview } from '../ui/post-types.js';
import { followAuthor } from '../ui/social.js';
import { offerBox, mountOffers, mountOfferStrip } from '../ui/goi-y.js';
import { moveInText, topBar, photo, priceText, statusLine, openState, favoriteButton, followButton, storeAvatar, storeName, listingRow, categoryNotes, scamLink, notFound, errorState, ownerStatus, laterBox, fillLater, face } from '../ui/components.js';

const THUMBS = 3;
function gallery(l, icon_) {
  const n = l.images.length;
  return html`<div class="gallery">
    <div class="gallery-track" data-photos tabindex="0" role="group" aria-label="${t('listing.photos')}">${n ? l.images.map((src, i) => { const name = t('listing.photoN', { title: l.title, n: i + 1 }); return photoButton(html`${photo(src, name, { emoji: icon_, eager: i === 0 })}${icon('maximize')}`, name, 'gallery-item'); }) : html`<div class="gallery-item">${photo(null, '', { emoji: icon_ })}</div>`}</div>
    ${galleryNav(n)}
    ${n > 1 && html`<div class="tin-thumbs">${l.images.slice(0, THUMBS).map((src, i) => html`<button type="button" data-thumb="${i}" aria-label="${t('listing.photoN', { title: l.title, n: i + 1 })}"><img src="${src}" alt="" loading="lazy" decoding="async"></button>`)}</div>`}
  </div>`;
}
/* Biểu tượng cho từng thông tin; thứ tự này cũng là thứ tự ưu tiên của các ô ở kiểu Nâng cao. */
const FACT_ICONS = { deposit: 'm-money', utilities: 'm-tool', moveIn: 'm-cal', people: 'm-people', size: 'm-home', amenities: 'm-sun', jobType: 'm-work', workHours: 'm-cal', board: 'm-food', dayOff: 'm-sun', experience: 'm-star', permit: 'm-list', position: 'm-work', condition: 'm-star', roomType: 'm-home', wantFrom: 'm-cal', wantPeople: 'm-people', serviceType: 'm-tool', dishType: 'm-food', direction: 'm-bus', schedule: 'm-cal', languages: 'm-chat', deadline: 'm-cal', productType: 'm-bag' };
const RANK = Object.keys(FACT_ICONS);
const rankOf = (f) => { const i = RANK.indexOf(f.key); return i < 0 ? RANK.length : i; };
const TILES = 6;

const fieldValue = (f, v) => (f.type === 'date' ? formatDate(v) : f.type === 'number' ? `${formatNumber(v)}${f.unit ? ` ${f.unit}` : ''}` : f.type === 'select' ? term(v) : f.type === 'checks' ? v.map(term).join(', ') : v);
export const rowValue = (f, a) => { const note = f.note && a[f.note]; return html`${f.key === 'moveIn' ? moveInText(a.moveIn) : fieldValue(f, a[f.key])}${note && html`<small>${note}</small>`}`; };

/* Nhãn ngắn cho trang chi tiết; biểu mẫu vẫn dùng nhãn đầy đủ. */
const SHORT = ['deposit', 'utilities', 'moveIn', 'people', 'board', 'workHours'];
const labelOf = (f) => (SHORT.includes(f.key) ? t(`ad.f.${f.key}`) : f.label);

/** brief: trang chi tiết đã có khu vực ở cạnh giá và ngày đăng ở thẻ người đăng nên không nhắc lại. between: phần chen giữa sáu ô đầu và các dòng còn lại. */
const TIP_KEYS = ['price', 'area', 'photos', 'morePhotos'];
/** Khung nhắc những mục còn thiếu; đủ rồi thì không hiện gì. */
export const tipsBox = (list) => (list.length ? html`<div class="tips-box" data-tips><h3>${icon('info')}${t('shelf.title')}</h3><ul>${list.map((x) => html`<li>${TIP_KEYS.includes(x.key) ? t(`shelf.${x.key}`) : x.label}</li>`)}</ul><p>${t('shelf.hint')}</p></div>` : '');

/** Xem trước khi gửi hay khi duyệt: thẻ trong danh sách và trang tin, dựng bằng đúng các khối của web.
    send: { label, run } thì có nút gửi ngay dưới; không có thì chỉ xem. */
export function openPreview(input, images, by, { send = null } = {}) {
  // Ô chọn nhiều mà chưa chọn gì thì không hiện thành dòng trống; tin thật cũng bỏ ô đó khi lưu.
  const attributes = Object.fromEntries(Object.entries(input.attributes ?? {}).filter(([, v]) => !Array.isArray(v) || v.length));
  // Chưa chọn loại tin thì dựng theo "rao vặt" để vẫn thấy được thẻ và giá.
  const l = { ...input, title: input.title?.trim() || t('preview.noTitle'), category: getCategory(input.category) ? input.category : 'rao-vat', attributes, images, price: readPrice(input.price).value, available: true, place: null, publishedAt: new Date().toISOString(),
    sellerName: input.proxy && input.seller ? input.seller : by, proxyBy: input.proxy && input.seller ? by : '' };
  const box = openSheet(t(send ? 'preview.title' : 'quick.preview'), html`<h3 class="preview-h">${t('preview.inList')}</h3>
    <div data-preview-card inert>${listingRow({ ...l, id: 'xem-truoc', store: null, favoriteCount: 0 })}</div><h3 class="preview-h">${t('preview.inside')}</h3>
    ${listingPreview(l)}
    ${send && html`${tipsBox(missingTips(input.category, { ...input, attributes }, images.length))}<div class="preview-foot"><button type="button" class="btn btn-quiet" data-action="close-sheet">${icon('pencil')}${t('preview.edit')}</button><button type="button" class="btn btn-primary" data-preview-send>${icon('check')}${send.label}</button></div>`}`, 'is-preview');
  box.querySelector('[data-preview-send]')?.addEventListener('click', () => { closeSheet(); send.run(); });
  const slides = box.querySelector('.gallery');
  if (slides) mountGallery(slides);
}
function listingPreview(l) {
  const category = getCategory(l.category);
  return html`<article class="detail is-tin" data-preview>
    ${gallery(l, category?.icon ?? '')}
    <div class="detail-main">
      <section class="tin-card"><h1>${l.title}</h1><div class="detail-price">${category && priceText(l)}</div><div class="tin-meta"><span>${l.area && shortAreaName(l.area)}</span></div></section>
      ${category && facts(l, category, { brief: true, between: html`<section class="card store-card tin-seller"><div class="store-head"><span class="store-avatar">${face(l.sellerName, null)}</span><div><b>${l.sellerName}</b><p>${l.proxyBy && t('listing.via', { name: l.proxyBy })}</p></div></div></section>` })}
      <p class="detail-desc">${l.description}</p>
    </div></article>`;
}

export function facts(l, category, { brief = false, between = '' } = {}) {
  const rows = category.fields.filter((f) => !f.list && !f.isUnit && isAsked(f, l.attributes) && !(f.isNote && l.attributes[category.fields.find((x) => x.note === f.key).key]) && l.attributes[f.key] !== undefined && l.attributes[f.key] !== '');
  // Ô nhỏ chỉ nhận chữ ngắn; thông tin dài nằm ở bảng bên dưới để không bị cắt.
  const tiles = rows.filter((f) => String(rowValue(f, l.attributes)).replace(/<[^>]+>/g, '').length <= 24).sort((a, b) => rankOf(a) - rankOf(b)).slice(0, TILES);
  const row = (f) => html`<div><dt>${icon(FACT_ICONS[f.key] ?? 'm-list')}${labelOf(f)}</dt><dd>${f.key === 'people' && !f.unit ? t('ad.people', { n: formatNumber(l.attributes.people) }) : rowValue(f, l.attributes)}</dd></div>`;
  const rest = html`${rows.filter((f) => !tiles.includes(f)).map(row)}
    ${l.place && html`<div class="fact-place"><dt>${icon('m-map')}${t('form.place')}</dt><dd>${l.place.name}${l.place.near && html`<small>${t('listing.near')}</small>`}${placeUrl(l.place) && html`<a class="text-btn" href="${placeUrl(l.place)}" target="_blank" rel="noopener noreferrer nofollow">${icon('map-pin')}${t(l.place.near ? 'listing.openArea' : 'listing.openMap')}</a>`}</dd></div>`}
    ${!brief && html`${(l.area || !l.place) && html`<div><dt>${icon('m-map')}${t('field.area')}</dt><dd>${areaName(l.area)}</dd></div>`}<div><dt>${icon('m-cal')}${t('listing.posted')}</dt><dd>${timeAgo(l.publishedAt)}</dd></div>`}`;
  const box = (body) => (brief ? html`<div class="tin-facts">${body}</div>` : body);
  return html`${tiles.length > 0 && box(html`<dl class="facts fact-tiles">${tiles.map(row)}</dl>`)}${between}${String(rest).trim() && box(html`<dl class="facts">${rest}</dl>`)}`;
}

/** Lối sang công cụ hợp với tin: lương thì quy đổi, tiền phòng thì chia. Chỉ hiện khi tin ghi rõ giá và tính theo gì. */
function toolLink(l) {
  const per = l.price > 0 && unitOf(l);
  if (!per) return '';
  if (l.category === 'viec-lam' && l.currency !== 'VND') return html`<a class="text-btn tool-link" href="${buildHash('/tinh-luong', { luong: l.price, theo: per, tien: l.currency })}">${icon('calculator')}${t('listing.toPay')}</a>`;
  if (l.category === 'tim-tro' && !isWanted(l) && l.currency === 'MOP' && per === 'tháng') return html`<a class="text-btn tool-link" href="${buildHash('/chia-tien', { nha: l.price })}">${icon('coins')}${t('listing.toSplit')}</a>`;
  return '';
}

/** Tin cho thuê phòng: một dòng nhỏ sang Biên bản nhận phòng bằng ảnh, điền sẵn tên phòng. */
const roomRecordLink = (l) => l.category === 'tim-tro' && !isWanted(l) && hasFeature('bienBanPhong') && html`<a class="text-btn tool-link" href="${buildHash('/bien-ban-phong', { phong: l.title.slice(0, 60) })}">${icon('camera')}${t('bb.fromListing')}</a>`;

export function storeCard(s) {
  return html`<section class="card store-card" aria-label="${t('store.info')}">
    <div class="store-head">${storeAvatar(s)}<div><a href="#/cua-hang/${s.id}">${storeName(s)}</a><p>${[s.storeType && term(s.storeType), s.followerCount > 0 && t('store.followers', { n: s.followerCount })].filter(Boolean).join(' · ')}</p></div>${s.ownerId === getUser()?.id ? html`<a class="btn btn-small btn-quiet" href="#/cua-hang/${s.id}/sua">${icon('pencil')}${t('store.editShort')}</a>` : followButton(s)}</div>
    ${!(hasShops && !s.openingHours && tradeOf(s.storeType) === 'rent') && html`<p class="store-hours">${icon('clock')}${openState(s)}<span>${t('store.todayHours', { hours: todayHours(s.openingHours) })}</span></p>`}
    ${s.description && html`<p class="store-desc" ${autoText('store', s.id, 'text', s.description, true)}>${s.description}</p>`}
    ${s.areaOnly ? html`<p class="store-place" data-area-only>${icon('map-pin')}<span>${t('store.areaOnlyPlace', { area: areaName(s.area) })}</span></p>`
      : html`<button class="store-place" data-action="location" data-id="${s.id}">${icon('map-pin')}<span>${s.address || t('store.location')}</span>${icon('chevron-right')}</button>`}
  </section>`;
}

/** Nơi để chỉ đường: ghim của tin, hoặc địa chỉ cửa hàng. Tin chỉ có khu vực thì không có nút, vì không có điểm đến thật. */
const spotOf = (l) => (l.place?.lat ? { lat: l.place.lat, lng: l.place.lng, name: l.place.name || l.title } : null);
const statusText = (l) => { const labels = availabilityOf(l); return !labels ? '' : l.available && isOverdue(l) ? t('job.overdue') : labels[l.available ? 0 : 1]; };

/* Máy chủ ở xa: tin vừa thấy trong danh sách thì vẽ ngay bằng bản đó, cùng lúc hỏi bản mới. Bản mới khác thì vẽ lại; hỏi không được thì báo như mọi lần làm mới hỏng. */
let renewed = null; // { id, at, row } bản mới vừa về, hoặc { id, at, error } hỏi bản mới không được: dành cho lần vẽ lại ngay sau đó
export async function listingPage({ id }, query = {}) {
  const again = renewed?.id === id && Date.now() - renewed.at < 3000 ? renewed : null; // lần vẽ lại bị bỏ qua (đang có form mở) thì bản này không được dùng về sau
  renewed = null;
  const seen = again ? null : takeRow(id, getUser()?.id ?? '');
  const redo = (next) => { if (parseHash().path === `/tin/${id}`) { renewed = { id, at: Date.now(), ...next }; refresh(); } };
  if (seen) getListing(id).then((row) => { if (JSON.stringify(row) !== JSON.stringify(seen)) redo({ row }); }, (error) => redo({ error }));
  // Mất mạng: giữ bản vừa thấy và báo chưa có bản mới (js/main.js). Máy chủ lỗi: trang lỗi như khi mở thẳng, không đổ cho mạng.
  if (again?.error?.code === 'network') throw again.error;
  if (again?.error) return { title: t('page.error'), nav: null, body: html`${topBar({ title: t('page.error') })}${errorState(again.error)}`, failed: true };
  const l = again ? again.row : seen ?? await getListing(id);
  if (!l) return { title: t('listing.notFound'), nav: 'home', body: html`${topBar({ title: t('listing.detail') })}${notFound()}` };
  const category = getCategory(l.category);
  const s = l.store;
  const mine = l.ownerId === getUser()?.id;
  const { commentCount } = l.commentCount === undefined ? await getPost(`tin-${l.id}`) : l;
  const person = !l.proxyBy && !l.isAnon && (l.sellerIsPublic || mine);
  const isGift = isFree(l) && l.available; // đã tặng rồi thì chỉ còn nút chat thường
  const tags = category.fields.filter((f) => f.list).flatMap((f) => l.attributes[f.key] ?? []);
  const spot = spotOf(l);
  const status = statusText(l);
  const isRoom = l.category === 'tim-tro';
  const posted = [t('listing.postedAt', { time: timeAgo(l.publishedAt) }), l.favoriteCount > 0 && t('listing.saves', { n: l.favoriteCount })].filter(Boolean).join(' · ');
  const chatText = isGift ? t('free.want') : t('listing.message');
  return {
    title: l.title, nav: null,
    body: html`<article class="detail is-tin">
      <header class="tin-head"><button class="tin-back" data-action="back" data-fallback="#/danh-muc/${l.category}" aria-label="${t('action.back')}">${icon('chevron-left')}<b>${isRoom ? t('tile.rooms') : category.name}</b></button>
        <span><button class="icon-btn" data-action="share" aria-label="${t('action.share')}">${icon('m-share')}</button>${favoriteButton(l)}</span></header>
      ${toTell.has(l.id) && getUser()?.role === 'admin' && html`<section class="card posted-ok" role="status" data-tell><p><span>${icon('check')}</span><b>${t('quick.tellPosted')}</b></p><button type="button" class="btn btn-small btn-primary btn-block" data-action="chat" data-user="${toTell.get(l.id)}" data-text="${t('quick.postedText', { title: l.title, url: shareUrl(`#/tin/${l.id}`) })}">${icon('message-circle')}${t('quick.tell')}</button></section>`}
      ${leftToReview.get(l.id) > 0 && getUser()?.role === 'admin' && html`<a class="btn btn-small btn-quiet btn-block" href="#/duyet-tin" data-next-quick>${t('quick.nextOne', { n: leftToReview.get(l.id) })}</a>`}
      ${mine && justPosted.has(l.id) && html`<section class="card posted-ok" role="status"><p><span>${icon('check')}</span><b>${t('post.done')}</b></p><small>${t(isDemo ? 'post.doneDemo' : 'post.doneText')}</small><div class="btn-row"><button class="btn btn-small btn-primary" data-action="share">${icon('share-2')}${t('action.share')}</button><a class="btn btn-small btn-quiet" href="#/dang-tin">${icon('plus')}${t('post.another')}</a></div></section>`}
      ${gallery(l, category.icon)}
      ${videoSlot('listing', l.id)}
      <div class="detail-main">
        <section class="tin-card"><p class="tin-top">${status && html`<span class="pill ${l.available ? '' : 'is-off'}">${status}</span>`}${l.images.length > 1 && html`<span class="tin-count" aria-live="polite"><span data-photo-count>1 / ${l.images.length}</span> ${t('listing.photosUnit')}</span>`}</p>
          <h1 ${autoText('listing', l.id, 'title', l.title)}>${l.title}</h1>
          <div class="detail-price">${priceText(l)}<span class="tin-area">${l.area && shortAreaName(l.area)}</span></div>
          ${l.price > 0 && ['MOP', 'HKD'].includes(l.currency) && getRates().data && html`<p class="tin-vnd">≈ ${formatPrice(Math.round(l.price * vndPer(getRates().data, l.currency)))} VND · <a href="#/ty-gia">ExchangeRate-API</a></p>`}
          <div class="tin-meta"><span>${l.area && shortAreaName(l.area)}</span>${statusLine(l)}</div>${s && html`<p class="tin-posted">${posted}</p>`}</section>
        <div data-offer-strip></div>${mine && ownerStatus(l)}
        ${offerBox(l)}
        ${mine && l.status === 'published' && !l.isHidden && html`<section class="card spread"><h2>${t('ad.title')}</h2><p>${t('ad.text')}</p><div class="btn-row"><button class="btn btn-small btn-quiet" data-action="advert" data-id="${l.id}">${icon('copy')}${t('ad.copy')}</button><a class="btn btn-small btn-quiet" href="#/to-roi/tin/${l.id}">${icon('qr-code')}${t('flyer.title')}</a></div></section>`}
        ${s?.isOpen === false && html`<p class="notice notice-warn">${icon('clock')}<span>${availabilityOf(l) && l.available ? `${t('listing.closedNote', { status: availabilityOf(l)[0] })} ` : ''}${t('listing.hoursToday', { hours: todayHours(s.openingHours) })}</span></p>`}
        ${facts(l, category, { brief: true, between: html`${spot && html`<button type="button" class="tin-map" data-route><img src="assets/brand/ban-do-nho.svg" alt="" loading="lazy" decoding="async"><span>${t(isRoom ? 'listing.toRoom' : 'listing.toHere')}${icon('chevron-right')}</span></button>`}
        ${s ? storeCard(s) : html`<section class="card store-card tin-seller"><div class="store-head"><span class="store-avatar">${face(l.sellerName, l.sellerAvatar)}</span><div>${person ? html`<a href="#/nguoi-dung/${l.ownerId}"><b>${l.sellerName}</b></a>` : html`<b>${l.sellerName}</b>`}<p>${l.proxyBy && `${t('listing.via', { name: l.proxyBy })} · `}${posted}</p><p class="trust-line" data-trust-seller hidden></p></div><span data-follow-seller></span></div></section>`}` })}
        ${toolLink(l)}${roomRecordLink(l)}
        <p class="detail-desc" ${autoText('listing', l.id, 'text', l.description || l.title, true)}>${l.description}</p>
        ${l.isAnon && !isDemo && getUser()?.role === 'admin' && html`<p class="notice" data-anon-who hidden></p>`}
        ${l.seller && !l.proxyBy && html`<p>${t('source.seller')}: <b>${l.seller}</b></p>`}
        ${l.source && html`<p><a class="btn btn-quiet" href="${l.source}" target="_blank" rel="noopener noreferrer nofollow ugc">${t('source.open')}</a></p>`}
        ${tags.length > 0 && html`<ul class="tags">${tags.map((t) => html`<li>${t}</li>`)}</ul>`}
        ${!mine && html`<div class="for-me">${noteBox(l.id)}<a class="text-btn" href="${buildHash('/so-sanh', { chon: l.id })}">${icon('arrow-left-right')}${t('compare.with')}</a></div>`}
        ${categoryNotes(category)}${scamLink()}
        ${(s || person) && laterBox('more')}
        ${laterBox('similar')}
        <nav class="card menu-list" aria-label="${t('listing.qaReport')}">
          <a href="#/bai/tin-${l.id}?viet=1">${icon('message-circle')}<span>${commentCount ? t('listing.viewComments', { n: commentCount }) : t('listing.ask')}</span>${icon('chevron-right')}</a>
          ${!mine && html`<button data-action="report" data-type="listing" data-id="${l.id}">${icon('flag')}<span>${t('report.listing')}</span>${icon('chevron-right')}</button>`}</nav>
        <p class="muted small">${t('listing.disclaimer')}</p>
      </div>
      <div class="action-bar tin-bar">
        ${mine ? html`<a class="btn btn-quiet" href="#/tin/${l.id}/sua">${icon('pencil')}${t('listing.edit')}</a><button class="btn btn-primary" data-action="manage-listing" data-id="${l.id}">${icon('settings')}${t('listing.manageShort')}</button>`
    : html`${!l.proxyBy && !l.isAnon && html`<button class="btn btn-primary btn-chat" data-action="chat" data-listing="${l.id}" aria-label="${t(isGift ? 'free.want' : category.noFree ? 'chat.startPoster' : 'chat.start')}" ${isGift ? html`data-text="${t('free.wantText', { title: l.title })}"` : ''}>${icon(isGift ? 'gift' : 'm-chat')}${chatText}</button>`}
        <a class="btn ${l.proxyBy || l.isAnon ? 'btn-primary' : 'btn-quiet'}" href="${s ? `#/cua-hang/${s.id}/lien-he` : `#/tin/${l.id}/lien-he`}" aria-label="${t('contact.title')}">${icon('m-phone')}${t('contact.call')}</a>`}
        ${spot ? html`<button class="btn btn-quiet" type="button" data-route>${icon('m-map')}${t('listing.route')}</button>` : s && !s.areaOnly && html`<button class="btn btn-quiet" data-action="location" data-id="${s.id}" aria-label="${t('store.location')}">${icon('m-map')}${t('listing.route')}</button>`}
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
      mountOffers(root, l);
      mountOfferStrip(root.querySelector('[data-offer-strip]'), l, query['goi-y']);
      const box = root.querySelector('.gallery');
      mountGallery(box);
      const track = box.querySelector('.gallery-track');
      const thumbs = [...box.querySelectorAll('[data-thumb]')];
      const number = root.querySelector('[data-photo-count]');
      const mark = () => { const i = Math.round(track.scrollLeft / (track.clientWidth || 1)); if (number) number.textContent = `${i + 1} / ${l.images.length}`; thumbs.forEach((b, n) => b.toggleAttribute('aria-current', n === i)); };
      mark();
      track.addEventListener('scroll', mark, { passive: true });
      thumbs.forEach((b) => b.addEventListener('click', () => track.scrollTo({ left: Number(b.dataset.thumb) * track.clientWidth, behavior: 'smooth' })));
      if (spot) root.querySelectorAll('[data-route]').forEach((b) => b.addEventListener('click', () => openDirections(spot)));
      paintAnonAuthor(root.querySelector('[data-anon-who]'), 'listing', l.id, t('anon.who'));
      // Nút Theo dõi người đăng cần hồ sơ công khai của họ nên tải sau.
      const followBox = root.querySelector('[data-follow-seller]');
      if (followBox && l.sellerIsPublic && !mine) getPerson(l.ownerId).then((p) => { if (p && followBox.isConnected && !p.isBlocked) followBox.innerHTML = String(followAuthor({ kind: 'user', id: p.id, isFollowed: p.isFollowed, canFollow: true })); }, () => {});
      const trustBox = root.querySelector('[data-trust-seller]');
      if (trustBox && hasFeature('banBe') && getUser() && !mine && !l.isAnon && !l.proxyBy && l.ownerId) {
        import('../services/friends.js').then((m) => m.getFriendStatus(l.ownerId)).then((st) => {
          if (!trustBox.isConnected) return;
          const label = st.state === 'friends' ? t('friends.trustFriend') : st.mutualCount > 0 ? t('friends.mutual', { n: formatNumber(st.mutualCount) }) : '';
          if (label) { trustBox.innerHTML = String(html`${icon('users')} ${label}`); trustBox.hidden = false; }
        }).catch(() => {});
      }
    },
  };
}
