// Đăng tin (#/dang-tin) và sửa tin (#/tin/:id/sua).
import { askButtons, mountMine } from './quick.js';
import { t, term } from '../core/i18n.js';
import { html, setInvalid, star } from '../core/html.js';
import { AREAS, CURRENCIES, isDemo, hasFeature } from '../core/config.js';
import { videoField, mountVideoField } from '../ui/video-field.js';
import { hasVideo } from '../services/video.js';
// localAmount/localPrice: giá và số đo trong biểu mẫu đăng tin viết theo ngôn ngữ đang dùng (tiếng Việt 9.000),
// giống các công cụ tiền và giá hiện trên thẻ tin (formatPrice). Cách đọc số thì y như readAmount/readPrice.
import { localAmount as readAmount, localPrice as readPrice, amountError } from '../core/amount.js';
import { formatPrice } from '../core/format.js';
import { writeDraft, clearDraft, recallDraft, readDraft, writeGuestDraft, readGuestDraft, clearGuestDraft, markPosted, wasPosted, photoDraft, photosFromDraft } from '../core/draft.js';
import { navigate, goBack, refresh } from '../core/router.js';
import { CATEGORIES, getCategory, isAsked, wantedOf } from '../data/categories.js';
import { macaoToday } from '../core/format.js';
import { shrinkImage } from '../ui/image.js';
import { getUser, AuthRequiredError } from '../services/session.js';
import { openGate, openLogin } from '../ui/auth.js';
import { quickCard, typePicker, justPosted, toTell, leftToReview } from '../ui/post-types.js';
import { listCategories, getListing, getListingContacts, listMyStores, saveListing } from '../services/marketplace.js';
import { validateListing, LIMITS, splitPlace, withoutLinkName, cleanPlace, nearby, readPin, areaAt, hasListingText } from '../services/rules.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/overlay.js';
import { mountAmounts } from '../ui/amount-input.js';
import { listQuick, quickPhotos, draftQuick, readQuickDraft, draftOf } from '../services/quick.js';
import { composePage } from './compose.js';
import { prepareQuick, afterPublish, learn } from '../services/quick-publish.js';
import { guessQuick, duplicateWarnings, ageWarnings, approvedText } from '../services/quick-rules.js';
import { photoPicker, mountPhotos } from '../ui/photos.js';
import { lastCheck } from '../ui/last-check.js';
import { openWriter } from '../ui/viet-ho.js';
import { openPreview } from './listing.js';
import { topBar, guestState, notice, categoryNotes, notFound } from '../ui/components.js';

const field = (name, label, control, { required = false, hint = '', hidden = false } = {}) => html`<label class="field" data-field="${name}" ${hidden ? 'hidden' : ''}><span>${label}${required && star(t('form.required'))}</span>${control}${hint && html`<small>${hint}</small>`}<em class="error" id="err-${name}"></em></label>`;
const options = (list, value) => list.map(([v, label]) => html`<option value="${v}" ${v === value ? 'selected' : ''}>${label}</option>`);

function control(f, value = '') {
  const common = html`name="${f.key}" aria-describedby="err-${f.key}"`;
  if (f.type === 'select') return html`<select ${common}>${!(f.preset && f.fallback) && html`<option value="">${t('form.choose')}</option>`}${options(f.options.map((o) => [o, term(o)]), value || f.fallback && f.preset)}</select>`;
  if (f.type === 'textarea') return html`<textarea ${common} rows="3" maxlength="1000">${value}</textarea>`;
  // Số đo cũng đọc bằng bộ đọc số chung, để 1.500 không thành 1,5.
  if (f.type === 'number') return html`<input ${common} type="text" inputmode="decimal" autocomplete="off" maxlength="20" data-number value="${value}" placeholder="${f.placeholder ?? ''}">`;
  return html`<input ${common} type="${f.type}" maxlength="160" value="${value}" placeholder="${f.placeholder ?? ''}">`;
}

const checks = (f, value) => html`<fieldset class="field checks" data-field="${f.key}"><legend>${f.label}</legend>${f.options.map((o) => html`<label class="check"><input type="checkbox" name="${f.key}" value="${o}" ${[].concat(value ?? []).includes(o) ? 'checked' : ''}><span>${term(o)}</span></label>`)}<em class="error" id="err-${f.key}"></em></fieldset>`;

/** Người cần thuê ghi giá mình muốn trả, nên nhãn và lời nhắc của ô giá khác với tin cho thuê. */
const isAsking = (c, attributes) => Boolean(c?.variant?.priceLabel) && attributes?.[c.variant.key] === c.variant.value;
const priceHint = (c, attributes) => t(isAsking(c, attributes) ? 'form.budgetHint' : 'form.priceHint');
function categoryFields(c, v = {}, isNew = true) {
  if (!c) return '';
  const isGift = c.isFree && !isAsking(c, v.attributes) && readPrice(v.price ?? '').value === 0;
  const per = c.fields.find((f) => f.isUnit);
  const unit = per?.options.includes(v.attributes?.[per.key]) ? v.attributes[per.key] : isNew ? per?.preset : '';
  const need = c.fields.find((f) => f.key === c.variant?.key);
  return html`${categoryNotes(c)}${need && fieldOf(need, v, isNew)}${['gui-tien', 'thuoc-my-pham'].includes(c.slug) && notice(t(`post.rule.${c.slug}`))}
    ${c.isFree && html`<div class="field free-box" ${isAsking(c, v.attributes) ? 'hidden' : ''}><label class="check"><input type="checkbox" name="free" value="1" ${isGift ? 'checked' : ''}><span>${icon('gift')}${t('free.give')}</span></label><small data-free-note ${isGift ? '' : 'hidden'}>${t('free.giveNote')}</small></div>`}
    ${c.hasPrice && html`<div class="field-row" data-price-row ${isGift ? 'hidden' : ''}>${field('price', isAsking(c, v.attributes) ? c.variant.priceLabel : c.priceLabel, html`<input name="price" type="text" inputmode="decimal" autocomplete="off" maxlength="40" value="${v.price ?? ''}" aria-describedby="err-price price-read">`)}
      ${field('currency', t('field.currency'), html`<select name="currency">${options(CURRENCIES.map((x) => [x, x]), v.currency)}</select>`)}
      ${per && field(per.key, per.label, control(per, unit))}
      <small id="price-read" role="status">${priceHint(c, v.attributes)}\n${t('rates.hint')}</small></div>`}
    ${splitFields(c, isNew).main.filter((f) => f !== need).map((f) => fieldOf(f, v, isNew))}`;
}
/* Ô bắt buộc, ô đổi hẳn loại tin và ghi chú đi kèm nằm ở phần chính; ô còn lại nằm trong "Thêm chi tiết". */
const splitFields = (c, isNew) => { const list = (c?.fields ?? []).filter((f) => !f.isUnit); const main = list.filter((f) => f.required || (isNew && f.isNewOnly) || f.preset || f.fallback || f.isNote || f.key === c.variant?.key); return { main, more: list.filter((f) => !main.includes(f)) }; };
const fieldOf = (f, v, isNew) => (f.type === 'checks' ? checks(f, v.attributes?.[f.key]) : field(f.key, f.unit ? `${f.label} (${f.unit})` : f.label, control(f, v.attributes?.[f.key]), { ...f, required: f.required || (isNew && f.isNewOnly), hidden: !isAsked(f, v.attributes) }));
const moreFields = (c, v = {}, isNew = true) => html`${splitFields(c, isNew).more.map((f) => fieldOf(f, v, isNew))}`;

// Tin đã lưu -> giá trị điền sẵn trong form.
function valuesOf(l, contacts) {
  const attributes = Object.fromEntries(getCategory(l.category).fields.filter((f) => l.attributes[f.key] !== undefined)
    .map((f) => [f.key, f.type === 'checks' ? l.attributes[f.key] : f.list ? l.attributes[f.key].join(', ') : f.type === 'number' ? readAmount(l.attributes[f.key]).text : l.attributes[f.key]]));
  return { anonymous: Boolean(l.isAnon), proxy: Boolean(l.proxyBy), category: l.category, storeId: l.storeId ?? '', title: l.title, description: l.description, area: l.area ?? '', place: l.place, seller: l.seller ?? '', source: l.source ?? '', price: l.price === null ? '' : readPrice(l.price).text, currency: l.currency, phone: contacts.phone ?? '', attributes };
}

/** Hai danh mục liên quan tới tiền và việc làm phải đứng tên thật, để người khác đỡ bị lừa. */
const NO_ANON = ['gui-tien', 'viec-lam'];
const GUEST = { id: 'khach', displayName: '' }; // khách viết trước, bấm Đăng tin mới cần tài khoản
async function listingForm({ title, user: author, listing = null, values: v, restored = false, wasSent = false, quick = null, copied = '', base = '', photos = null, photoNote = '' }) {
  let user = author ?? GUEST;
  const selected = getCategory(v.category);
  // Tin mới vẫn viết được khi chưa tải được danh sách cửa hàng. Sửa tin thì không, vì lưu lại sẽ làm tin rời cửa hàng.
  // Cửa hàng đang bị ẩn thì không nhận tin mới.
  const stores = !author ? [] : (await listMyStores().catch((error) => { if (listing) throw error; return []; })).filter((s) => !s.isHidden || s.id === listing?.storeId);
  // Tin trọ cần chọn cho xem vị trí tới đâu, và phần đã điền sẵn thì phải thấy được: khi đó mở sẵn.
  const moreOpen = selected?.slug === 'tim-tro' || Boolean(v.place?.name || v.place?.lat || v.place?.url || v.seller || v.source || splitFields(selected, !listing).more.some((f) => String(v.attributes?.[f.key] ?? '') !== ''));
  return {
    title, nav: 'post',
    body: html`${topBar({ title, back: listing ? `#/tin/${listing.id}` : '#/' })}
      ${!listing && !quick && html`<div data-mine-list></div>${hasFeature('dangNhanh') && html`<nav class="cvm-post-tabs" aria-label="${title}"><a href="#/dang-nhanh">${icon('sparkles')}${t('pw.cat')}</a><a href="#/dang-tin?cach=tu-dien" aria-current="true">${icon('pencil')}${t('compose.self')}</a></nav>${quickCard()}`}${typePicker(selected?.slug)}`}
      ${!author && html`<p class="notice">${icon('info')}<span>${t('post.guestFirst')}</span></p>`}<form class="form card" novalidate data-post>
      ${quick && html`<div class="notice notice-warn"><div>${quick.ai.basic && html`<p>${t('quick.aiFailed')}</p>`}${quick.ai.stale && html`<p data-stale>${t('quick.rewriteFailed')}</p>`}<b>${t(`quick.verdict.${quick.ai.verdict}`)}</b>${quick.ai.warnings.map((w) => html`<p>• ${w}</p>`)}${quick.ai.askMessage && html`<p><b>${t('quick.askThem')}</b><br>${quick.ai.askMessage}<br>${quick.phone || quick.ai.phone}</p>`}${askButtons(quick.ai.askMessage, quick.user_id)}${hasFeature('vietTin') && html`<p><a class="btn btn-small btn-quiet" data-rewrite href="#/dang-tin?nhanh=${quick.id}&lai=1">${t('quick.rewrite')}</a></p>`}<p class="small">${t('quick.sentAt', { time: new Date(quick.created_at).toLocaleString('vi-VN', { timeZone: 'Asia/Macau' }) })}${quick.ai.postedAt && html`<br>${t('quick.postedAt', { time: quick.ai.postedAt })}`}</p><details><summary>${t('quick.original')}</summary><p>${quick.body}</p>${(quick.shots ?? []).map((src) => html`<img src="${src}" alt="" style="max-width:100%">`)}</details></div></div>`}
      ${restored && html`<p class="notice draft-note"><span>${listing ? `${t('draft.editRestored')}${photoNote && ` ${t(`draft.editPhotos.${photoNote}`)}`}` : t('draft.restored')}</span><button type="button" class="text-btn" data-discard>${t(listing ? 'draft.editDiscard' : 'draft.discard')}</button></p>`}
      ${copied && notice(copied)}
      ${quick?.user_id && quick.user_id !== author.id && hasFeature('chuyenTin') && html`<div class="field"><label class="check anon-box"><input type="checkbox" name="handover" ${quick.seller ? '' : 'checked'}><span>${t('quick.handover')}</span></label>
        <small>${t('quick.handoverHint')} <a class="text-link" href="#/nguoi-dung/${quick.user_id}">${t('chat.viewProfile')}</a></small></div>`}
      ${!listing && !quick && !isDemo && hasFeature('anDanh') && html`<div class="field" data-anon><label class="check anon-box"><input type="checkbox" name="anonymous" value="1" ${v.anonymous ? 'checked' : ''}><span>${t('anon.post')}</span></label><small>${t('anon.listingHint')}</small></div>`}
      ${listing?.isAnon && notice(t('anon.editing'))}
      ${stores.length > 0 && field('storeId', t('form.postAs'), html`<select name="storeId" aria-describedby="err-storeId"><option value="">${t('form.postAsMe', { name: user.displayName })}</option>${options(stores.map((s) => [s.id, s.name]), v.storeId)}</select>`)}
      ${field('category', t('category.label'), html`<select name="category" aria-describedby="err-category"><option value="">${t('form.chooseCategory')}</option>${options((await listCategories()).map((c) => [c.slug, c.name]), selected?.slug)}</select>`, { required: true })}
      <div class="field" data-field="images"><span>${t('form.photos', { n: LIMITS.listingImages })}</span>${photoPicker()}<em class="error" id="err-images"></em></div>
      ${!quick && user !== GUEST && hasVideo() && videoField()}
      ${!isDemo && !quick && html`<div class="ai-help" data-help><button type="button" class="btn btn-quiet btn-block" data-help-write>${t('help.button')}</button>
        <small>${t('help.hint')}</small><div class="notice" role="status" data-help-note hidden><div></div><button type="button" class="text-btn" data-help-undo hidden>${t('help.undo')}</button></div></div>`}
      ${field('title', t('form.title'), html`<input name="title" maxlength="120" value="${v.title ?? ''}" aria-describedby="err-title">`, { required: true })}
      <div data-extra class="form-part">${categoryFields(selected, v, !listing)}</div>
      ${field('description', t('form.description'), html`<textarea name="description" rows="5" maxlength="3000" aria-describedby="err-description">${v.description ?? ''}</textarea>`, { required: true })}
      ${field('phone', t('form.phone'), html`<input name="phone" type="tel" autocomplete="tel" maxlength="20" value="${v.phone ?? ''}" aria-describedby="err-phone">`, { required: true, hint: t(isDemo ? 'form.phoneHintDemo' : 'form.phoneHint') })}
      <p class="notice" data-store-phone hidden>${icon('store')}<span>${t('form.storePhone')}</span></p>
      ${field('area', t('field.area'), html`<select name="area" aria-describedby="err-area"><option value="">${t('form.areaAny')}</option>${options(AREAS.map((a) => [a.id, a.name]), v.area)}</select>`, { hint: t('form.areaHint') })}
      <details class="more-fields" data-more-fields ${moreOpen ? 'open' : ''}><summary><span><b>${t('post.more')}</b><small>${t('post.moreText')}</small></span>${icon('chevron-down')}</summary>
      <div data-extra-more class="form-part">${moreFields(selected, v, !listing)}</div>
      <div class="field" data-field="place"><span id="place-label">${t('form.place')}</span>
        <input name="place" maxlength="1000" autocomplete="off" value="${v.place?.name ?? ''}" placeholder="${t('form.placeExample')}" aria-labelledby="place-label" aria-describedby="err-place place-hint">
        <small id="place-hint">${t('form.placeHint')}</small>
        <div class="place-mode" data-place-mode role="group" aria-label="${t('room.where')}" hidden><b>${t('room.where')}</b><div class="chips chips-fit">${['area', 'near', 'exact'].map((m) => html`<button type="button" class="chip" data-mode="${m}" aria-pressed="false">${t(`room.where.${m}`)}</button>`)}</div><small data-mode-note role="status"></small>
          <div class="notice notice-warn" data-exact-ask role="alert" hidden>${icon('alert')}<span>${t('room.exactAsk')}</span><div class="btn-row"><button type="button" class="btn btn-small btn-quiet" data-exact-no>${t('room.exactNo')}</button><button type="button" class="btn btn-small btn-primary" data-exact-yes>${t('room.exactYes')}</button></div></div></div>
        <div class="place-tools"><button type="button" class="btn btn-small btn-quiet" data-here>${icon('locate-fixed')}${t('form.placeHere')}</button><button type="button" class="btn btn-small btn-quiet" data-pick-map aria-expanded="false">${icon('map-pin')}${t('form.placeMap')}</button></div>
        <div class="vm-mapbox vm-pinbox" data-pinbox hidden><div class="vm-map" data-map tabindex="-1"></div></div><p class="muted small" role="status" hidden>${t('sug.tilesBad')}</p>
        <div class="place-set" data-place-set role="status"></div><em class="error" id="err-place"></em></div>
      ${field('seller', t('source.sellerField'), html`<input name="seller" maxlength="60" value="${v.seller ?? ''}" aria-describedby="err-seller">`)}
      ${field('source', t('source.link'), html`<input name="source" type="url" maxlength="500" placeholder="https://www.facebook.com/..." value="${v.source ?? ''}" aria-describedby="err-source">`, { hint: t('source.hint') })}</details>
      ${isDemo && notice(t('form.preview'))}
      ${!listing && html`<p class="muted small">${t('form.expiry')}</p>`}
      <button class="btn btn-quiet btn-block" type="button" data-see>${icon('eye')}${quick ? t('quick.preview') : t('compose.see')}</button>
      <button class="btn btn-primary btn-block" type="submit">${listing ? t('post.saveChanges') : t('nav.post')}</button></form>`,
    mount(root) {
      const mineBox = root.querySelector('[data-mine-list]');
      if (mineBox && !isDemo && author && hasFeature('dangNhanh')) mountMine(mineBox);
      const form = root.querySelector('[data-post]');
      const button = form.querySelector('[type=submit]');
      const label = button.textContent;
      const more = form.querySelector('[data-more-fields]');
      let draftId = v.draftId ?? crypto.randomUUID(); // nháp giữ luôn mã: lần gửi trước lỡ đã tới nơi thì gửi lại không sinh tin thứ hai
      const images = mountPhotos(form, photos ?? listing?.images ?? quick?.images ?? v.images ?? [], { max: LIMITS.listingImages, maxSide: 1280, button, cover: true, onAdd: () => { if (listing) keepDraft(); } });
      const video = mountVideoField(form, button, listing && { listing: listing.id });
      /* Địa điểm: tên tự đặt, kèm ghim từ GPS, bản đồ hoặc liên kết dán vào. */
      const placeField = form.querySelector('[data-field=place]');
      const { name: _, ...kept } = cleanPlace(v.place) ?? {};
      const wasRoom = v.category === 'tim-tro';
      const { name: _name, ...onAd } = cleanPlace(listing?.place) ?? {};
      const isPosted = listing?.category === 'tim-tro' && JSON.stringify(kept) === JSON.stringify(onAd); // đúng ghim của tin trọ đã đăng, không phải ghim trong phần sửa dở
      let spot = Object.keys(kept).length && !(wasRoom && !isPosted && !kept.near && !kept.exact) ? kept : null; // nháp tin trọ có điểm chính xác mà chưa xác nhận thì bỏ điểm
      const before = isPosted ? spot : null; // ghim cũ của tin đã đăng, giữ nguyên thì không hỏi lại
      let agreed = Boolean(spot?.exact);
      // Tên lấy từ liên kết, thường là số nhà: rời mức chính xác thì bỏ cùng với ghim. Tin đã đăng không nhớ tên do ai điền, nên có điểm chính xác thì coi như vậy.
      let linkName = v.linkName ?? (listing && spot && !spot.near ? v.place?.name : '') ?? '';
      const dropLinkName = () => { form.elements.place.value = withoutLinkName(form.elements.place.value, linkName); linkName = ''; };
      let view = null;
      let guessed = ''; // khu vực do ghim điền, chưa phải người đăng chọn
      const placeError = (message = '') => { placeField.querySelector('.error').textContent = message; setInvalid(form.elements.place, Boolean(message)); };
      /* Tin trọ: chủ nhà chọn cho người xem biết tới đâu. Mặc định chỉ khu vực. Gần đúng thì điểm thật bị bỏ ngay tại đây, không vào nháp và không gửi đi. */
      const modeBox = placeField.querySelector('[data-place-mode]');
      let mode = spot ? (spot.near ? 'near' : 'exact') : 'area'; // tin cũ đã ghim thì giữ nguyên lựa chọn cũ
      const isRoom = () => form.elements.category.value === 'tim-tro';
      const paintMode = () => {
        const isAreaOnly = isRoom() && mode === 'area';
        modeBox.hidden = !isRoom();
        modeBox.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
        modeBox.querySelector('[data-mode-note]').textContent = t(`room.whereNote.${mode}`);
        placeField.querySelector('.place-tools').hidden = isAreaOnly;
        if (isAreaOnly && !placeField.querySelector('[data-pinbox]').hidden) toggleMap(placeField.querySelector('[data-pick-map]'));
      };
      const askExact = (show) => { modeBox.querySelector('[data-exact-ask]').hidden = !show; };
      // Tin cũ có ghim chính xác từ trước khi có câu hỏi này: để nguyên cả ghim lẫn tên thì không hỏi. Đổi tên địa điểm là đăng lại vị trí, máy chủ chỉ giữ ghim khi chủ tin đã đồng ý (supabase/proposals/room_location.sql).
      const renamed = () => (cleanPlace({ name: form.elements.place.value })?.name ?? '') !== (cleanPlace(listing?.place)?.name ?? '');
      const needsYes = () => isRoom() && mode === 'exact' && spot && !agreed && (spot !== before || renamed());
      const setMode = (next) => {
        askExact(false);
        if (next !== 'exact') { agreed = false; dropLinkName(); }
        const lost = (next === 'area' && spot) || (next === 'near' && spot?.url) || (next === 'exact' && spot?.near); // điểm gần đúng không đổi ngược thành chính xác được
        mode = next;
        placeError();
        if (lost) { spot = null; view?.unspot(); } else if (next === 'near' && spot) { spot = nearby(spot); view?.spot(spot, true); }
        paintSpot();
        paintMode();
        if (lost && next !== 'area') placeError(t('room.whereAgain'));
        keepDraft();
      };
      const paintSpot = () => {
        placeField.querySelector('[data-place-set]').innerHTML = spot ? String(html`<p>${icon('check')}<span>${t(spot.url ? 'form.placeLinked' : spot.near ? 'room.nearSet' : 'form.placePinned')}</span><button type="button" class="text-btn" data-unpin>${t('form.placeRemove')}</button></p>${isRoom() ? '' : html`<small>${t(spot.near ? 'room.whereNote.near' : 'form.placePublic')}</small>`}`) : '';
      };
      const setSpot = (found, move = true) => {
        const area = form.elements.area;
        placeError();
        if (isRoom() && mode === 'area') { if (found?.lat !== undefined && !area.value) area.value = areaAt(found); placeError(t('room.whereDropped')); return; } // chỉ dùng để điền khu vực
        if (isRoom() && mode === 'near' && found?.url) { placeError(t('room.whereNoLink')); return; }
        const next = isRoom() && mode === 'near' && found ? nearby(found) : found;
        spot = next;
        paintSpot();
        if (next?.lat === undefined) { if (area.value === guessed) area.value = ''; guessed = ''; view?.unspot(); return; } // ghim cũ không còn đúng với liên kết mới
        if (!area.value || area.value === guessed) { guessed = areaAt(next); area.value = guessed; }
        view?.spot(next, move);
      };
      const setPin = (lat, lng, move) => {
        const at = { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) };
        const { error } = readPin(`${at.lat}, ${at.lng}`);
        if (error) placeError(error); else { setSpot(at, move); keepDraft(); }
      };
      const readPlaceText = () => {
        const { spot: found, error } = splitPlace(form.elements.place.value);
        placeError(error);
        // Tên trong liên kết thường là số nhà: chỉ lấy khi người đăng chọn cho xem chính xác.
        if (found) {
          const text = withoutLinkName(form.elements.place.value, linkName); // dán liên kết thứ hai thì tên của liên kết trước không phải chữ tự gõ
          const { name } = splitPlace(text);
          const own = text.replace(/https?:\/\/\S+/i, ' ').replace(/^[-\d.,;\s]+$/, '').replace(/\s+/g, ' ').trim();
          form.elements.place.value = isRoom() && mode !== 'exact' ? own : name;
          linkName = own ? '' : form.elements.place.value;
          setSpot(found);
        }
      };
      async function toggleMap(b) {
        const box = placeField.querySelector('[data-pinbox]');
        box.hidden = !box.hidden;
        b.setAttribute('aria-expanded', String(!box.hidden));
        if (box.hidden) box.nextElementSibling.hidden = true;
        if (box.hidden || view) { view?.resize(); return; }
        const canvas = box.querySelector('[data-map]');
        b.disabled = true; // đóng lại trong lúc đang tải thì bản đồ không biết khung rộng bao nhiêu
        canvas.innerHTML = String(html`<p class="vm-wait" role="status">${t('state.loading')}</p>`);
        try {
          const { createMap } = await import('../ui/map-view.js'); // phần bản đồ nặng, đa số người đăng không mở
          view = await createMap(canvas, { onPick() {}, onZone() {}, room: () => ({ top: 0, bottom: 0, left: 0 }), onTiles: (ok) => { box.nextElementSibling.hidden = ok; }, onSpot: ({ lat, lng }) => setPin(lat, lng, false) }); // bản đồ Việt đã chia khu
          view?.show([]);
          canvas.querySelector('.vm-wait')?.remove();
          if (spot?.lat !== undefined) view?.spot(spot, true);
        } catch (error) { console.error(error); box.hidden = true; b.setAttribute('aria-expanded', 'false'); placeError(t('form.placeMapBad')); }
        b.disabled = false;
      }
      function locate(b) {
        const failed = () => { b.disabled = false; if (form.isConnected) placeError(t('form.placeHereBad')); };
        if (!navigator.geolocation) { failed(); return; }
        b.disabled = true;
        navigator.geolocation.getCurrentPosition(({ coords }) => { b.disabled = false; if (form.isConnected) setPin(coords.latitude, coords.longitude, true); }, failed, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
      }
      placeField.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (b?.matches('[data-mode]')) { if (b.dataset.mode === mode) askExact(false); else if (b.dataset.mode === 'exact') askExact(true); else setMode(b.dataset.mode); }
        if (b?.matches('[data-exact-no]')) askExact(false);
        if (b?.matches('[data-exact-yes]')) { agreed = true; if (mode === 'exact') { askExact(false); placeError(); keepDraft(); } else setMode('exact'); }
        if (b?.matches('[data-here]')) locate(b);
        if (b?.matches('[data-pick-map]')) toggleMap(b);
        if (b?.matches('[data-unpin]')) { if (form.elements.area.value === guessed) form.elements.area.value = ''; guessed = ''; spot = null; view?.unspot(); paintSpot(); form.elements.place.focus(); keepDraft(); }
      });
      // Dán thì đọc ngay. Gõ từng chữ thì đợi rời ô, để liên kết đang gõ dở không bị báo lỗi.
      let typed = form.elements.place.value.length;
      form.elements.place.addEventListener('input', (e) => { const n = e.target.value.length; const pasted = e.inputType === 'insertFromPaste' || n - typed > 5 || (e.data?.length ?? 0) > 5; if (pasted && !e.isComposing) readPlaceText(); else placeError(); typed = form.elements.place.value.length; });
      form.elements.place.addEventListener('change', readPlaceText);
      if (isRoom() && mode !== 'exact') dropLinkName(); // nháp đã gỡ ghim mà còn địa chỉ của liên kết
      paintSpot();
      paintMode();
      const read = () => {
        const entries = new FormData(form);
        const data = Object.fromEntries(entries);
        const attributes = Object.fromEntries((getCategory(data.category)?.fields ?? []).map((f) => [f.key, f.type === 'checks' ? entries.getAll(f.key) : data[f.key]]));
        const { category, title: name, description, area, place, phone, seller, source, price = '', currency, storeId = '' } = data;
        return { anonymous: listing ? Boolean(listing.isAnon) : Boolean(data.anonymous) && !NO_ANON.includes(category), seller, proxy: Boolean(v.proxy), source, category, storeId, title: name, description, area, place: { name: place, ...spot, exact: isRoom() && mode === 'exact' && agreed }, draftId, isSent, linkName, phone, price, currency, attributes };
      };
      const show = (errors) => form.querySelectorAll('[data-field]').forEach((el) => {
        const message = errors[el.dataset.field] ?? '';
        el.querySelector('.error').textContent = message;
        setInvalid(el.querySelector('input,select,textarea'), Boolean(message));
        if (message && more.contains(el)) more.open = true;
      });
      // Sửa xong ô nào thì ô đó hết báo lỗi ngay, không phải bấm Đăng lại mới biết. Ô chưa báo thì không báo thêm giữa lúc đang gõ.
      const recheck = () => {
        const wrong = [...form.querySelectorAll('[data-field]')].filter((el) => el.querySelector('.error').textContent);
        if (!wrong.length) return;
        const errors = validateListing({ ...read(), images: [...images] }, { isNew: !listing, old: listing?.attributes });
        wrong.filter((el) => el.dataset.field !== 'place' && !errors[el.dataset.field]).forEach((el) => { el.querySelector('.error').textContent = ''; setInvalid(el.querySelector('input,select,textarea'), false); });
      };
      // Nhắc lại đúng giá sẽ hiện trên tin để người đăng thấy ngay nếu số bị hiểu khác ý mình.
      const paintPrice = () => {
        const { price: input, currency, payPer } = form.elements;
        if (!input) return;
        const { value, error } = readPrice(input.value);
        input.closest('.field').querySelector('.error').textContent = amountError(error, '', true);
        setInvalid(input, Boolean(error));
        const c = getCategory(form.elements.category.value);
        const picked = { [c.variant?.key]: form.elements[c.variant?.key]?.value };
        form.querySelector('#price-read').textContent = value === 0 ? t(isAsking(c, picked) ? 'room.openBudget' : c.noFree ? 'listing.askPrice' : 'free.label') : value !== null ? t('form.priceReading', { price: `${formatPrice(value)} ${currency.value}${payPer?.value ? ` / ${term(payPer.value)}` : ''}` }) : `${error ? '' : `${priceHint(c, picked)}\n`}${t('rates.hint')}`;
      };
      // Cho miễn phí: giá lưu là 0 và ô giá ẩn đi; bỏ chọn thì giá đã gõ trở lại.
      let asked = '';
      let gift = false; // ô miễn phí đang bật, nhớ cả khi ghé qua danh mục không có ô này
      let autoGift = false; // bật do chọn Cho tặng, không phải người đăng tự bật
      const setGift = (on) => {
        const { price: input } = form.elements;
        if (on && readPrice(input.value).value !== 0) asked = input.value;
        input.value = on ? '0' : asked;
        form.querySelector('[data-price-row]').hidden = on;
        form.querySelector('[data-free-note]').hidden = !on;
        paintPrice();
      };
      let timer;
      let isSent = v.isSent ?? false; // đã bấm gửi mà chưa rõ tới nơi hay chưa
      if (wasSent) { clearDraft('listing'); toast(t('draft.wasSent')); }
      let saved = false;
      // Sửa tin: chỉ giữ khi đã đổi gì đó, kèm nội dung tin lúc bắt đầu sửa (base) để biết tin có bị đổi ở nơi khác không.
      const keepDraft = () => {
        clearTimeout(timer);
        if (saved || quick) return;
        if (!listing) { if (user === GUEST) writeGuestDraft('listing', read()); else writeDraft('listing', user.id, read()); return; }
        const now = JSON.stringify(read());
        if (now === start && JSON.stringify(images) === startPhotos) { if (!restored) clearEdit(); return; }
        // Ảnh: chỉ ghi thứ tự và việc bỏ bớt các ảnh đã đăng, không ghi ảnh (xem photoDraft).
        writeDraft('listing-edit', user.id, { ...read(), draftId: undefined, isSent: false, id: listing.id, base, ...photoDraft(listing.images, images) });
      };
      if (listing) form.querySelector('[data-previews]').addEventListener('click', () => keepDraft()); // bỏ ảnh, đổi thứ tự, đặt ảnh bìa: ô ảnh đã tự sửa mảng trước khi tới đây
      const clearEdit = () => { if (readDraft('listing-edit', user.id)?.id === listing.id) clearDraft('listing-edit'); };
      form.addEventListener('input', (e) => {
        const c = getCategory(form.elements.category.value);
        if (e.target.name === 'free') setGift(e.target.checked);
        if (e.target.name === 'free') autoGift = false;
        if (e.target.name === 'adType') {
          const { free } = form.elements;
          if (e.target.value === 'Cho tặng') { if (!free.checked) { autoGift = true; free.checked = true; setGift(true); } } else if (autoGift) { autoGift = false; free.checked = false; setGift(false); }
        }
        if (c?.variant?.priceLabel && e.target.name === c.variant.key) {
          const asking = isAsking(c, { [c.variant.key]: e.target.value });
          if (form.elements.free) { form.querySelector('.free-box').hidden = asking; if (asking && form.elements.free.checked) { form.elements.free.checked = false; gift = false; setGift(false); } } // người cần mua thì không có gì để cho
          form.querySelector('[data-field=price] > span').textContent = isAsking(c, { [c.variant.key]: e.target.value }) ? c.variant.priceLabel : c.priceLabel; paintPrice(); }
        c?.fields.filter((f) => f.when?.[0] === e.target.name).forEach((f) => { form.querySelector(`[data-field=${f.key}]`).hidden = !isAsked(f, { [e.target.name]: e.target.value }); });
        if (['price', 'currency', 'payPer'].includes(e.target.name) && !e.isComposing) paintPrice();
        clearTimeout(timer);
        timer = setTimeout(() => { if (form.isConnected) keepDraft(); }, 300);
        recheck();
      });
      mountAmounts(form, (el) => (el.name === 'price' ? readPrice : el.matches('[data-number]') ? readAmount : null));
      form.addEventListener('focusout', () => { if (form.isConnected) keepDraft(); });
      form.addEventListener('compositionend', (e) => { if (e.target.name === 'price') paintPrice(); });
      // Chọn nhầm danh mục rồi chọn lại thì giá và các ô riêng đã điền vẫn còn. Ô trống sau khi người dùng xóa cũng được nhớ là trống.
      let extras = {};
      form.elements.category.addEventListener('change', (e) => {
        const box = form.querySelector('[data-extra]');
        const rest = form.querySelector('[data-extra-more]');
        const wasAsking = CATEGORIES.some((c) => c.need && box.querySelector('[name=needKind]')?.value === c.variant.value);
        for (const part of [box, rest]) {
          part.querySelectorAll('input:not([type=checkbox]),select,textarea').forEach((x) => { extras[x.name] = x.value; });
          part.querySelectorAll('fieldset').forEach((x) => { extras[x.dataset.field] = [...x.querySelectorAll(':checked')].map((c) => c.value); });
        }
        const { price, currency, ...attributes } = extras;
        const next = getCategory(e.target.value);
        if (next?.need) attributes.needKind = wasAsking ? next.variant.value : ''; // hàng và dịch vụ gọi tên khác nhau: đang đăng tin cần thì đổi mục vẫn là tin cần
        if (box.querySelector('[name=free]')) gift = box.querySelector('[name=free]').checked; else if (gift && box.querySelector('[name=price]')) asked = price;
        autoGift = false;
        box.innerHTML = String(categoryFields(next, { price: gift ? (next?.isFree ? '0' : asked) : price, currency, attributes }, !listing));
        rest.innerHTML = String(moreFields(next, { attributes }, !listing));
        if (isRoom()) more.open = true;
        paintTypes();
        show({});
        // Ghim đặt cho tin khác không tự thành ghim chỗ ở.
        if (isRoom() && (linkName || mode === 'exact' || (spot && !spot.near))) setMode('area');
        paintMode();
        paintPrice();
        keepDraft();
      });
      /* Viết hộ (ui/viet-ho.js): thay tiêu đề, mô tả (hoàn tác được); ô người đăng trả lời trong bảng thì theo họ, ô AI đoán chỉ điền khi còn trống. */
      const helpButton = form.querySelector('[data-help-write]');
      let filled = []; // ô nút này đã điền lần trước: ô nào người đăng chưa sửa thì trả lại trước khi điền tiếp
      const unfill = () => {
        for (const { el, was, set } of filled.reverse()) {
          if (!el.isConnected || el.value !== set) continue;
          el.value = was;
          el.dispatchEvent(new Event(el.name === 'category' ? 'change' : 'input', { bubbles: true }));
        }
        filled = [];
      };
      let byRules = false;
      const useWriting = (done) => {
        const note = form.querySelector('[data-help-note]');
        const undo = form.querySelector('[data-help-undo]');
        const { title: heading, description: body } = form.elements;
        unfill();
        const before = { title: heading.value, description: body.value };
        const put = (el, value, force = false) => { if (el && value && (force || !el.value)) { const was = el.value; el.value = value; filled.push({ el, was, set: el.value }); el.dispatchEvent(new Event('input', { bubbles: true })); } };
        const { values, answered = {} } = done;
        byRules = !done.ai;
        const select = form.elements.category;
        const kind = done.category || values.category;
        if (kind && (done.category || !select.value) && select.value !== kind) { const was = select.value; select.value = kind; filled.push({ el: select, was, set: kind }); select.dispatchEvent(new Event('change', { bubbles: true })); }
        if (select.value === kind) {
          // Ô người đăng tự trả lời trong bảng thắng ô AI đoán; ô AI đoán chỉ điền khi còn trống. Loại tin đổi thì các ô kèm theo mới hiện, nên điền nó trước.
          const all = Object.entries({ ...values.attributes, ...answered }).filter(([key]) => !['price', 'currency', 'area'].includes(key)).sort(([a], [b]) => /Kind$/.test(b) - /Kind$/.test(a));
          for (const [key, value] of all) {
            const mine = Array.isArray(answered[key]) ? answered[key].length > 0 : Boolean(answered[key]);
            const boxes = [...form.querySelectorAll(`[data-field="${key}"] input[type=checkbox]`)];
            const wanted = mine ? answered[key] : values.attributes?.[key];
            if (boxes.length) { if (wanted?.length && (mine || !boxes.some((b) => b.checked))) boxes.forEach((b) => { b.checked = wanted.includes(b.value); }); } else if (!(form.elements[key] instanceof RadioNodeList)) { put(form.elements[key], wanted, mine); if (/Kind$/.test(key)) form.elements[key]?.dispatchEvent(new Event('change', { bubbles: true })); }
          }
        }
        const price = answered.price || values.price;
        if (price && (answered.price || !form.elements.price?.value)) { put(form.elements.price, price, true); put(form.elements.currency, answered.price ? answered.currency : values.currency, true); }
        put(form.elements.area, answered.area || values.area, Boolean(answered.area));
        put(form.elements.phone, done.phone);
        put(heading, values.title, done.ai);
        put(body, values.description, done.ai);
        paintPrice();
        note.firstElementChild.textContent = [t(done.ai ? 'help.done' : 'help.basic'), ...done.warnings.map((w) => `• ${w}`)].join('\n');
        note.hidden = false;
        undo.hidden = !done.ai;
        undo.onclick = () => { filled = filled.filter((f) => f.el !== heading && f.el !== body); put(heading, before.title, true); put(body, before.description, true); heading.value = before.title; body.value = before.description; note.hidden = true; };
        keepDraft();
        note.scrollIntoView({ block: 'center' });
      };
      helpButton?.addEventListener('click', () => {
        if (!getUser()) { toast(t('help.login'), 'error'); return; }
        if (byRules) { unfill(); byRules = false; form.querySelector('[data-help-note]').hidden = true; } // lần trước chỉ đoán bằng quy tắc: bỏ phần đoán, tính lại từ chữ người đăng gõ
        const { title: heading, description: body, category: select, price, currency, area } = form.elements;
        const c = getCategory(select.value);
        const answers = { price: price?.value ?? '', currency: currency?.value || 'MOP', area: area?.value ?? '' };
        for (const f of c?.fields ?? []) {
          const el = form.elements[f.key];
          if (f.type === 'checks') answers[f.key] = [...form.querySelectorAll(`[data-field="${f.key}"] input:checked`)].map((b) => b.value); else if (el?.value) answers[f.key] = el.value;
        }
        openWriter({ start: { category: select.value, text: [heading.value, body.value].map((x) => x.trim()).filter(Boolean).join('\n'), answers }, images: [...images], onUse: useWriting });
      });
      const types = root.querySelector('.pt');
      const paintTypes = () => types?.querySelectorAll('[data-type]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.type === form.elements.category.value)));
      types?.addEventListener('click', (e) => {
        const b = e.target.closest('[data-type]');
        if (!b || button.disabled) return;
        const select = form.elements.category;
        if (select.value !== b.dataset.type) { select.value = b.dataset.type; select.dispatchEvent(new Event('change', { bubbles: true })); }
        form.scrollIntoView({ block: 'start', behavior: 'smooth' });
      });
      form.querySelector('[data-discard]')?.addEventListener('click', () => {
        saved = true; // không ghi lại nháp vừa bỏ
        clearTimeout(timer);
        if (listing) { clearEdit(); form.remove(); refresh(); return; } // form còn trên trang thì trang không tự vẽ lại
        if (user === GUEST) clearGuestDraft('listing'); else clearDraft('listing');
        form.reset();
        form.querySelectorAll('input:not([type=file]),textarea').forEach((x) => { x.value = ''; });
        form.elements.category.value = '';
        form.elements.area.value = '';
        guessed = ''; spot = null; linkName = ''; view?.unspot(); mode = 'area'; paintSpot(); placeError(); paintMode();
        extras = {}; gift = false; asked = '';
        form.querySelector('[data-extra]').innerHTML = '';
        form.querySelector('[data-extra-more]').innerHTML = '';
        more.open = false;
        paintTypes();
        form.querySelector('.draft-note').remove();
        draftId = crypto.randomUUID();
        isSent = false;
        paintStore(); // ô số điện thoại có thể đang ẩn theo cửa hàng đã chọn trước đó
        form.dispatchEvent(new Event('change'));
        paintPrice();
        saved = false;
      });
      paintPrice();
      // Người đăng xem trước thì gửi được ngay từ bảng đó; quản trị viên đang duyệt thì chỉ xem.
      form.querySelector('[data-see]')?.addEventListener('click', () => openPreview(read(), [...images], user.displayName,
        quick ? {} : { send: { label: form.querySelector('[type=submit]').textContent.trim(), run: () => form.requestSubmit() } }));
      // Tin của cửa hàng dùng thông tin liên hệ của cửa hàng, nên không hỏi số lần nữa.
      const storeOf = () => stores.find((s) => s.id === form.elements.storeId?.value);
      const paintStore = () => { const usesStore = Boolean(storeOf()?.contacts.phone); form.querySelector('[data-field=phone]').hidden = usesStore; form.querySelector('[data-store-phone]').hidden = !usesStore; };
      form.elements.storeId?.addEventListener('change', () => { paintStore(); if (storeOf()?.area) form.elements.area.value = storeOf().area; });
      // Ẩn danh: chỉ ở danh mục cho phép, không đăng dưới tên cửa hàng, không ghi tên người bán hay liên kết.
      const paintAnon = () => {
        const box = form.querySelector('[data-anon]');
        const allowed = !NO_ANON.includes(form.elements.category.value) && !form.elements.storeId?.value;
        if (box) box.hidden = !allowed;
        const on = listing ? Boolean(listing.isAnon) : allowed && Boolean(form.elements.anonymous?.checked);
        for (const name of ['seller', 'source']) form.querySelector(`[data-field=${name}]`).hidden = on;
        const store = form.querySelector('[data-field=storeId]');
        if (store) store.hidden = on;
        const clip = form.querySelector('[data-video-field]');
        if (clip) clip.hidden = on; // ẩn danh không kèm video
      };
      form.addEventListener('change', paintAnon);
      paintAnon();
      paintStore();
      const start = JSON.stringify(read());
      const startPhotos = JSON.stringify(images);
      if (!listing && !form.elements.area.value && storeOf()?.area) form.elements.area.value = storeOf().area;
      const send = () => { if (form.isConnected) form.requestSubmit(); };
      // Hỏi lại số điện thoại và vị trí ngay trước khi đăng tin mới. Sửa tin và duyệt tin người khác gửi thì không hỏi.
      let isChecked = Boolean(listing || quick);
      const checkFirst = async () => {
        if (view) { const box = placeField.querySelector('[data-pinbox]'); box.hidden = true; placeField.querySelector('[data-pick-map]').setAttribute('aria-expanded', 'false'); view = null; } // mỗi lúc chỉ có một bản đồ
        const done = await lastCheck({ phone: storeOf()?.contacts.phone ? null : form.elements.phone.value.trim(), place: spot?.url ? undefined : spot && { name: form.elements.place.value.trim(), ...spot }, send: label });
        if (!done || !form.isConnected) return;
        if (!storeOf()?.contacts.phone) form.elements.phone.value = done.phone.replace(/[.()]/g, ' ').replace(/\s+/g, ' ').trim(); // bảng hỏi lại nhận cả dấu chấm, ngoặc; máy chủ thì không
        if (done.place) {
          const { name = '', ...pinned } = done.place;
          spot = pinned;
          mode = spot.near ? 'near' : 'exact';
          agreed = !spot.near;
          if (!form.elements.place.value.trim()) form.elements.place.value = name;
          const area = form.elements.area;
          if (!area.value || area.value === guessed) { guessed = areaAt(spot); area.value = guessed; }
        } else if (spot && !spot.url) { spot = null; mode = 'area'; agreed = false; }
        paintSpot();
        paintMode();
        keepDraft();
        isChecked = true;
        send();
      };
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (button.disabled) return;
        readPlaceText();
        if (wasPosted(draftId)) draftId = crypto.randomUUID(); // tin mang mã này đã đăng xong (ở lần gửi trước hay ở tab khác): đây là tin mới, không ghi đè tin đó
        const input = { ...read(), images: [...images], draftId };
        if (storeOf()?.contacts.phone) input.phone = storeOf().contacts.phone;
        const errors = validateListing(input, { isNew: !listing, old: listing?.attributes });
        if (needsYes()) { errors.place ??= t('room.exactNeed'); askExact(true); }
        show(errors);
        const onlyPhone = !isChecked && Object.keys(errors).join() === 'phone'; // thiếu mỗi số thì điền ngay ở bảng hỏi lại
        if (Object.keys(errors).length && !onlyPhone) { const first = form.querySelector('[aria-invalid]'); first?.focus({ preventScroll: true }); first?.closest('.field').scrollIntoView({ block: 'center' }); toast(t('form.checkFields'), 'error'); return; }
        // Khách: giữ cả ảnh rồi mới mời đăng nhập, vào xong là đăng tiếp luôn. Đăng nhập bằng Google thì trang tải lại và mở đúng nháp này.
        if (!getUser() && user === GUEST) { writeGuestDraft('listing', input); openGate(t('post.gate'), send, '#/dang-tin'); return; }
        if (user === GUEST) user = getUser();
        if (!isChecked) { checkFirst(); return; }
        button.disabled = true;
        isSent = true;
        keepDraft();
        button.textContent = t(images.some((src) => src.startsWith('data:')) && !isDemo ? 'form.uploading' : 'form.saving');
        try {
          await video?.upload();
          const id = await saveListing(input, listing?.id);
          await video?.save({ listing: id });
          saved = true;
          clearTimeout(timer);
          if (listing) { clearEdit(); toast(t(isDemo ? 'post.changesSavedDemo' : 'post.changesSaved')); if (form.isConnected) goBack(`#/tin/${id}`); } else { markPosted(id, !quick); if (quick?.user_id && quick.user_id !== getUser().id) toTell.set(id, quick.user_id); if (quick) { leftToReview.set(id, quick.left); if (quick.draft && !approvedText(quick.body)) await learn(quick.prepared, input); for (const message of await afterPublish(id, quick, form.elements.handover?.checked)) toast(message, 'error'); } else { clearDraft('listing'); clearGuestDraft('listing'); justPosted.add(id); } toast(t('listing.published')); if (form.isConnected) navigate(`#/tin/${id}`); } // đã sang trang khác thì chỉ báo, không kéo về
        } catch (error) {
          if (error instanceof AuthRequiredError && form.isConnected) { keepDraft(); openLogin(t('post.gate'), send); } else toast(error.message, 'error');
          button.disabled = false;
          button.textContent = label;
        }
      });
    },
  };
}

async function copyPhoto(src) {
  if (isDemo) return src;
  const r = await fetch(src);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return shrinkImage(await r.blob(), 1280);
}
/** Đăng tin mới giống tin cũ của mình: chép chữ, giá, các ô riêng và ảnh. Ngày đã qua thì bỏ để người đăng chọn lại.
    Tin trọ từng cho xem địa chỉ chính xác thì bỏ địa điểm: tin mới phải được hỏi lại. */
async function copyOf(id, user) {
  const old = await getListing(id);
  if (old?.ownerId !== user.id) return null;
  const { attributes, place, ...v } = valuesOf(old, await getListingContacts(id).catch(() => ({})));
  const dates = getCategory(old.category).fields.filter((f) => f.type === 'date' && attributes[f.key] < macaoToday()).map((f) => f.key);
  dates.forEach((key) => { delete attributes[key]; });
  // Mỗi tin giữ ảnh riêng, để xóa tin này không làm mất ảnh của tin kia.
  const images = await Promise.all(old.images.map((src) => copyPhoto(src).catch((error) => { console.warn(error); return null; })));
  const lost = images.filter((x) => !x).length;
  return { values: { ...v, source: '', attributes, images: images.filter(Boolean), place: old.category === 'tim-tro' && place && !place.near ? null : place }, copied: `${t('copyAd.note', { title: old.title })}${lost ? ` ${t('copyAd.lost', { n: lost })}` : ''}` };
}

export async function postPage(_, query) {
  const title = t('nav.post');
  const user = getUser();
  const start = { category: query.category, ...(query.can && { attributes: wantedOf(query.category) ?? {} }) };
  const guest = readGuestDraft('listing');
  // Mở trống và không có bài viết dở: vào màn đăng tin cùng Sen (có tab chuyển nhanh sang Tự điền).
  if (hasFeature('dangNhanh') && !Object.keys(query).length && !hasListingText(guest) && !(user && hasListingText(readDraft('listing', user.id)))) return composePage(null, query);
  if (!user) return listingForm({ title, user: null, values: hasListingText(guest) ? { ...guest, ...(query.category && { category: query.category }) } : start, restored: hasListingText(guest) });
  // Duyệt tin đăng nhanh: điền sẵn form. Mã tin chờ là mã tin mới, bấm đăng hai lần cũng chỉ ra một tin.
  if (query.nhanh) {
    const rows = await listQuick();
    const quick = rows.find((r) => r.id === query.nhanh);
    if (quick) {
      Object.assign(quick, await quickPhotos(quick.id));
      // AI chưa sẵn sàng hoặc lỗi thì vẫn duyệt được bằng bài gốc.
      // lai=1: người duyệt nhờ AI viết lại. Viết lại hỏng thì giữ bản cũ.
      const written = quick.draft && !query.lai ? readQuickDraft(quick.draft) : await draftQuick(quick.id).catch((error) => { console.warn(error); return quick.draft ? { ...readQuickDraft(quick.draft), stale: true } : guessQuick(quick.body, { sentAt: quick.created_at }); }); // chưa có AI: bot đơn giản đoán từ phần chữ; viết lại hỏng thì nói rõ đây vẫn là bản cũ
      // Người đăng đã xem và đồng ý bản nào thì giữ đúng bản đó, trừ khi người duyệt bấm nhờ viết lại.
      const ai = written.split || written.writing || query.lai ? written : draftOf(quick, written);
      // Máy chủ đang viết ngầm tin này (người gửi vừa gửi xong): không viết lần hai, mời quay lại sau.
      if (ai.writing) return { title, nav: 'post', body: html`${topBar({ title, back: '#/duyet-tin' })}<p class="notice" data-still-writing>${t('quick.stillWriting')}</p><a class="btn btn-primary btn-block" href="#/duyet-tin">${t('quick.review')}</a>` };
      if (ai.split) return { title, nav: 'post', body: html`${topBar({ title, back: '#/duyet-tin' })}<p class="notice">${t('quick.split', { n: ai.split })}</p><a class="btn btn-primary btn-block" href="#/duyet-tin">${t('quick.review')}</a>` };
      ai.warnings = [...duplicateWarnings(quick, rows), ...ageWarnings(quick), ...ai.warnings];
      // Bài không có số (hay chỉ hẹn inbox): soạn sẵn lời xin số.
      if (!ai.askMessage && !quick.phone && !ai.phone && ['ready', 'ask'].includes(ai.verdict)) ai.askMessage = t('quick.askPhone', { title: ai.values.title });
      const { values, images } = await prepareQuick(quick, ai);
      return listingForm({ title, user, quick: { ...quick, ai, images, prepared: values, left: rows.length - 1 }, values });
    }
  }
  // Vừa viết lúc chưa đăng nhập (đăng nhập bằng Google thì trang đã tải lại): mở đúng phần vừa viết, kể cả ảnh.
  if (hasListingText(guest) && !query.tu) {
    clearGuestDraft('listing');
    const { images, ...text } = guest;
    writeDraft('listing', user.id, text);
    return listingForm({ title, user, values: guest, restored: true });
  }
  const source = query.tu && !hasListingText(readDraft('listing', user.id)) ? await copyOf(query.tu, user) : null;
  if (source) return listingForm({ title, user, ...source });
  const { draft, wasSent } = await recallDraft('listing', user.id, getListing, (sent, d) => sent.title === d.title.trim() && sent.description === d.description.trim());
  const typed = hasListingText(draft);
  // Bấm vào một loại tin mà nháp cũ thuộc loại khác: giữ chữ, đổi sang loại vừa chọn.
  return listingForm({ title, user, values: { ...(typed ? { ...draft, ...(query.category && { category: query.category }) } : start), ...(query.store && { storeId: query.store }) }, restored: typed, wasSent });
}

export async function editListingPage({ id }) {
  const title = t('listing.edit');
  const user = getUser();
  if (!user) return { title, nav: 'post', body: html`${topBar({ title })}${guestState(t('account.myPostsGuest'))}` };
  const listing = await getListing(id);
  if (listing?.ownerId !== user.id) return { title, nav: 'post', body: html`${topBar({ title })}${notFound(t('listing.cannotEdit'), t('error.ownListingOnly'))}` };
  const now = valuesOf(listing, await getListingContacts(id));
  // Lần trước đang sửa dở: mở lại chữ đã gõ, trừ khi tin đã được sửa ở nơi khác từ lúc đó.
  const base = JSON.stringify(now);
  const kept = readDraft('listing-edit', user.id);
  const restored = kept?.id === id && kept.base === base;
  const { photos, note } = restored ? photosFromDraft(listing.images, kept) : { photos: null, note: '' };
  return listingForm({ title, user, listing, base, restored, photos, photoNote: note, values: restored ? { ...now, ...kept } : now });
}
