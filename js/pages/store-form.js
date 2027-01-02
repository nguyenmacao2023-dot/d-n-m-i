// Cửa hàng của tôi (#/tai-khoan/cua-hang), mở cửa hàng (#/mo-cua-hang) và sửa cửa hàng (#/cua-hang/:id/sua).
import { t, term } from '../core/i18n.js';
import { html, setInvalid, star } from '../core/html.js';
import { AREAS, isDemo, hasShops, strictBadge } from '../core/config.js';
import { DAY_NAMES } from '../core/hours.js';
import { writeDraft, clearDraft, recallDraft } from '../core/draft.js';
import { navigate, goBack, refresh } from '../core/router.js';
import { getUser, loadProfile, canOpenStore, AuthRequiredError } from '../services/session.js';
import { getStore, listMyStores, saveStore } from '../services/marketplace.js';
import { tonguesOf, saveTongues } from '../services/noi-tieng.js';
import { tongueTicks, readTicks } from '../ui/noi-tieng.js';
import { validateStore, readPin, LIMITS, STORE_TYPES, STORE_LINKS } from '../services/rules.js';
import { formatDateTime, macaoToday } from '../core/format.js';
import { hasWeekReport } from '../services/quan.js';
import { weekStats } from '../services/shops.js';
import { menuOn } from '../services/thuc-don.js';
import { openLogin } from '../ui/auth.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/overlay.js';
import { photoPicker, mountPhotos } from '../ui/photos.js';
import { topBar, guestState, emptyState, notice, notFound, storeAvatar, storeName, openState } from '../ui/components.js';

const WEEK = [1, 2, 3, 4, 5, 6, 0]; // hiện từ thứ Hai, lưu theo chỉ số 0 = Chủ nhật
const NEW_SHIFT = ['09:00', '21:00'];

// Vai trò nhớ trên máy có thể cũ, nên hỏi lại database trước khi từ chối.
async function allowed() {
  if (!canOpenStore()) await loadProfile();
  return canOpenStore();
}
const onlyMerchants = () => emptyState({ iconName: 'store', title: t('store.onlyMerchant'), text: t('store.onlyMerchantText'), action: html`<a class="btn btn-primary" href="#/xin-lam-thuong-gia">${t('merchant.title')}</a>` });

export async function myStoresPage() {
  const title = t('store.mine');
  const page = (content) => ({ title, nav: 'profile', body: html`${topBar({ title, back: '#/tai-khoan' })}${content}` });
  if (!getUser()) return page(guestState(t('store.guest')));
  const [stores, can] = await Promise.all([listMyStores(), allowed()]);
  if (!stores.length) return page(can ? emptyState({ iconName: 'store', title: t('store.none'), text: t('store.noneText'), action: html`<a class="btn btn-primary" href="#/mo-cua-hang">${t('store.open')}</a>` }) : onlyMerchants());
  const weeks = await Promise.all(stores.map((s) => (hasShops && !s.isHidden ? weekStats(s.id).catch(() => null) : null)));
  return page(html`<div class="cvm-merchant-list">${stores.map((s, i) => {
    const w = weeks[i];
    const canBoost = hasShops && !s.isHidden && s.isVerified;
    const boostReady = canBoost && !s.boostUntil && s.boostDay !== macaoToday() && (s.hasMap || s.areaOnly);
    return html`<section class="cvm-merchant-card managed">
      <div class="cvm-merchant-head">${storeAvatar(s)}<div><h2><a href="#/cua-hang/${s.id}">${storeName(s)}</a></h2><p>${term(s.storeType)}${s.isOpen !== null && ' · '}${openState(s)}</p></div><a class="text-btn" href="#/cua-hang/${s.id}">${icon('chevron-right')}</a></div>
      ${s.isHidden && notice(t('store.hidden'))}
      ${canBoost && html`<div class="cvm-boost-bar"><div><b>${icon('sparkles')} ${t('shop.boost.title')}</b><small>${s.boostUntil ? t('shop.boost.until', { time: formatDateTime(s.boostUntil) }) : s.boostDay === macaoToday() ? t('shop.boost.none') : t('shop.boost.text')}</small></div>
        ${s.boostUntil ? html`<button class="btn btn-small btn-quiet is-danger" type="button" data-action="unboost" data-id="${s.id}">${t('shop.boost.off')}</button>`
          : boostReady ? html`<button class="btn btn-small btn-primary" type="button" data-action="boost" data-id="${s.id}">${t('shop.boost.go')}</button>`
          : html`<a class="btn btn-small btn-quiet" href="#/cua-hang/${s.id}">${t('admin.view')}</a>`}</div>`}
      ${w && html`<div class="cvm-merchant-kpis">${['views', 'contacts', 'directions'].map((k) => html`<a href="#/quan-cua-toi/tuan?quan=${s.id}"><b>${w[k]}</b><span>${t(`shop.stats.${k}`)}</span></a>`)}</div>`}
      ${hasShops && !s.isHidden && html`<div class="cvm-today-box"><div><small>${t('shop.today')}</small><p>${s.today || t('shop.edit')}</p></div><div class="cvm-today-actions">${menuOn() && html`<a class="btn btn-small btn-quiet" href="#/cua-hang/${s.id}/thuc-don/sua">${icon('utensils')}${t('tdon.short')}</a>`}<a class="btn btn-small btn-quiet" href="#/cua-hang/${s.id}/trang">${icon('pencil')}${t('store.editShort')}</a></div></div>`}
      <div class="managed-actions is-grid">
        ${!s.isHidden && html`<a class="btn btn-small btn-primary" href="#/dang-tin?store=${s.id}">${icon('plus')}${t('nav.post')}</a>`}
        <a class="btn btn-small btn-quiet" href="#/cua-hang/${s.id}/sua">${icon('pencil')}${t('store.edit')}</a>
        ${!s.isHidden && hasWeekReport() ? html`<a class="btn btn-small btn-quiet" href="#/quan-cua-toi/tuan?quan=${s.id}">${icon('chart-line')}${t('bq.link')}</a>` : !s.isHidden && hasShops && html`<a class="btn btn-small btn-quiet" href="#/cua-hang/${s.id}/trang">${icon('sparkles')}${t('shop.edit')}</a>`}
        ${!s.isHidden && html`<a class="btn btn-small btn-quiet" href="#/to-roi/cua-hang/${s.id}">${icon('qr-code')}${t('flyer.title')}</a>`}
      </div></section>`;
  })}</div>
    ${can && (stores.length < LIMITS.stores ? html`<a class="btn btn-primary btn-block" href="#/mo-cua-hang">${icon('plus')}${t('store.open')}</a>` : notice(t('store.limit')))}`);
}

const field = (name, label, control, { required = false, hint = '' } = {}) => html`<label class="field" data-field="${name}"><span>${label}${required && star(t('form.required'))}</span>${control}${hint && html`<small>${hint}</small>`}<em class="error" id="err-${name}"></em></label>`;
const input = (name, value = '', { max = 300, type = 'text', placeholder = '', mode = '' } = {}) => html`<input name="${name}" type="${type}" maxlength="${max}" value="${value}" placeholder="${placeholder}" ${mode && html`inputmode="${mode}"`} aria-describedby="err-${name}">`;
const choices = (name, list, value) => html`<select name="${name}" aria-describedby="err-${name}"><option value="">${t('form.choose')}</option>${list.map(([v, label]) => html`<option value="${v}" ${v === value ? 'selected' : ''}>${label}</option>`)}</select>`;
const picker = (name, label, hint) => html`<div class="field store-photo of-${name}" data-field="${name}" role="group" aria-label="${label}"><span>${label}</span>${hint && html`<small class="muted">${hint}</small>`}${photoPicker(t('store.pickPhoto'))}<em class="error" id="err-${name}"></em></div>`;

// Lưu 24:00 cho "tới hết ngày"; ô chọn giờ của trình duyệt chỉ có 00:00.
const shown = (time) => (time === '24:00' ? '00:00' : time);
const hoursRow = (days, d) => html`<div class="hours-day"><label class="hours-on"><input type="checkbox" data-day="${d}" ${days[d].length ? 'checked' : ''}><span>${DAY_NAMES[d]}</span></label>
  <div>${days[d].length ? days[d].map((shift, i) => html`<div class="hours-shift">${shift.map((time, k) => html`${k === 1 && html`<span aria-hidden="true">–</span>`}<input type="time" required data-time="${d}.${i}.${k}" value="${shown(time)}" aria-label="${t(k ? 'store.closesAt' : 'store.opensAt', { day: DAY_NAMES[d] })}${days[d].length > 1 && `, ${t('store.shiftN', { n: i + 1 })}`}">`)}
      ${i === 0 && days[d].length === 1 ? html`<button type="button" class="text-btn" data-add="${d}" aria-label="${t('store.addShift')}, ${DAY_NAMES[d]}">${t('store.addShift')}</button>` : i > 0 ? html`<button type="button" class="text-btn" data-drop="${d}" aria-label="${t('store.dropShift')}, ${DAY_NAMES[d]}">${t('store.dropShift')}</button>` : ''}</div>`)
    : html`<span class="muted">${t('hours.closed')}</span>`}</div></div>`;

const EMPTY_WEEK = () => Array.from({ length: 7 }, () => []);
const valuesOf = (s) => ({ areaOnly: s.areaOnly, name: s.name, storeType: s.storeType, description: s.description, area: s.area ?? '', address: s.address, pin: s.hasMap ? `${s.latitude}, ${s.longitude}` : '', days: s.openingHours ?? EMPTY_WEEK(), ...s.contacts });

const opened = new Set(); // mã những cửa hàng đã mở xong trong lần mở trang này
function storeForm({ title, user, store = null, values: v, restored = false, wasSent = false, jump = '', tongues = [] }) {
  // Loại do bản cũ hoặc API ghi mà không có trong danh sách thì vẫn giữ.
  const types = [...new Set([...STORE_TYPES, v.storeType].filter(Boolean))].map((x) => [x, term(x)]);
  return {
    title, nav: 'profile',
    body: html`${topBar({ title, back: store ? `#/cua-hang/${store.id}` : '#/tai-khoan/cua-hang' })}<form class="form card" novalidate data-store>
      ${store?.isHidden && notice(t('store.hidden'))}
      ${restored && html`<p class="notice draft-note"><span>${t('draft.restored')}</span><button type="button" class="text-btn" data-discard>${t('draft.discard')}</button></p>`}
      <section class="cvm-form-sec"><h2 class="cvm-form-sec-title">${t('store.secBasic')}</h2>
      ${field('name', t('store.name'), input('name', v.name, { max: LIMITS.storeName }), { required: true, hint: store?.isVerified ? t(strictBadge ? 'store.editVerified' : 'store.nameVerified') : '' })}
      ${field('storeType', t('store.type'), choices('storeType', types, v.storeType), { required: true })}
      ${field('area', t('field.area'), choices('area', AREAS.map((a) => [a.id, a.name]), v.area), { required: true })}
      ${hasShops && html`<label class="tick" data-field="areaOnly"><input type="checkbox" name="areaOnly" ${v.areaOnly ? 'checked' : ''}><span><b>${t('store.areaOnly')}</b><small>${t('store.areaOnlyHint')}</small></span><em class="error" id="err-areaOnly"></em></label>`}
      ${field('address', t('contact.address'), input('address', v.address, { max: 200 }), { required: true, hint: t('store.addressHint') })}
      <div data-pin-box>${field('pin', t('store.pin'), input('pin', v.pin, { max: 1000 }), { hint: t('store.pinHint') })}
        <button type="button" class="btn btn-small btn-quiet pin-here" data-here>${icon('map-pin')}${t('store.pinHere')}</button></div>
      ${field('description', t('store.about'), html`<textarea name="description" rows="4" maxlength="${LIMITS.storeAbout}" aria-describedby="err-description">${v.description ?? ''}</textarea>`)}</section>
      <section class="cvm-form-sec"><h2 class="cvm-form-sec-title">${t('store.secMedia')}</h2>
      ${picker('logo', t('store.logo'))}${picker('cover', t('store.cover'), hasShops && t('store.coverMap'))}
      <fieldset class="form-group" data-field="hours"><legend>${t('hours.title')}</legend><p class="muted small">${t('store.hoursHint')}</p><div data-hours></div>
        <button type="button" class="btn btn-small btn-quiet same-hours" data-same>${icon('copy')}${t('store.sameHours')}</button><em class="error" id="err-hours" role="alert"></em></fieldset></section>
      <section class="cvm-form-sec"><h2 class="cvm-form-sec-title">${t('store.secContact')}</h2>
      <fieldset class="form-group form"><legend>${t('contact.title')}</legend>${notice(t(isDemo ? 'form.phoneHintDemo' : 'store.contactNote'))}
        ${field('phone', t('contact.phone'), input('phone', v.phone, { type: 'tel', max: 20 }), { required: true })}
        ${field('whatsapp', 'WhatsApp', input('whatsapp', v.whatsapp, { type: 'tel', max: 20 }), { hint: t('store.waHint') })}
        ${STORE_LINKS.map((l) => field(l.key, l.label, input(l.key, v[l.key], { placeholder: l.example, mode: 'url' }), { hint: l.key === 'zalo' ? t('store.zaloHint') : '' }))}</fieldset>
      ${tongueTicks(tongues)}</section>
      ${isDemo && notice(t('form.preview'))}
      <button class="btn btn-primary btn-block" type="submit">${t(store ? 'post.saveChanges' : 'store.open')}</button>
      ${store && !store.isHidden && html`<button class="btn btn-quiet btn-block is-danger" type="button" data-action="ask-delete-store" data-id="${store.id}" data-name="${store.name}">${icon('trash-2')}${t('store.delete')}</button>`}</form>`,
    mount(root) {
      const form = root.querySelector('[data-store]');
      const button = form.querySelector('[type=submit]');
      const label = button.textContent;
      let draftId = v.draftId ?? crypto.randomUUID(); // nháp giữ luôn mã, để gửi lại sau khi tải lại trang không sinh cửa hàng thứ hai
      let isSent = v.isSent ?? false; // đã bấm gửi mà chưa rõ tới nơi hay chưa
      const days = structuredClone(v.days ?? EMPTY_WEEK());
      const [logo, cover] = [['logo', 640], ['cover', 1280]].map(([key, maxSide]) => mountPhotos(form.querySelector(`[data-field=${key}]`), store?.[key] ? [store[key]] : [], { max: 1, maxSide, button }));
      const box = form.querySelector('[data-hours]');
      const draw = (focus) => {
        box.innerHTML = String(html`${WEEK.map((d) => hoursRow(days, d))}`);
        form.querySelector('[data-same]').hidden = !days.some((d) => d.length);
        if (focus) box.querySelector(focus)?.focus();
      };
      const read = () => ({ ...Object.fromEntries([...new FormData(form)].filter(([, x]) => typeof x === 'string')), days, draftId, isSent });
      const show = (errors) => form.querySelectorAll('[data-field]').forEach((el) => {
        const message = errors[el.dataset.field] ?? '';
        el.querySelector(`#err-${el.dataset.field}`).textContent = message;
        if (el.dataset.field !== 'hours') setInvalid(el.querySelector('input,select,textarea'), Boolean(message));
      });
      let timer;
      if (wasSent) { clearDraft('store'); toast(t('draft.wasSent')); }
      let saved = false;
      const keepDraft = () => { clearTimeout(timer); if (!store && !saved) writeDraft('store', user.id, read()); };
      const later = () => { clearTimeout(timer); timer = setTimeout(() => { if (form.isConnected) keepDraft(); }, 300); };
      form.addEventListener('input', later);
      form.addEventListener('focusout', () => { if (form.isConnected) keepDraft(); });

      box.addEventListener('input', (e) => { if (!e.target.dataset.time) return; const [d, i, k] = e.target.dataset.time.split('.'); days[d][i][k] = e.target.value; });
      box.addEventListener('change', (e) => {
        const d = e.target.dataset.day;
        if (d === undefined) return;
        // Ngày mới bật lấy theo giờ của ngày đã ghi, để khỏi gõ lại.
        days[d] = e.target.checked ? structuredClone(WEEK.map((x) => days[x]).find((x) => x.length) ?? [NEW_SHIFT]) : [];
        draw(`[data-day="${d}"]`);
        later();
      });
      form.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (b?.dataset.add) { const d = b.dataset.add; days[d].push(['', '']); draw(`[data-time="${d}.1.0"]`); later(); }
        if (b?.dataset.drop) { const d = b.dataset.drop; days[d].pop(); draw(`[data-add="${d}"]`); later(); }
        if (b?.matches('[data-same]')) { const first = WEEK.map((x) => days[x]).find((x) => x.length); if (first) { WEEK.forEach((d) => { days[d] = structuredClone(first); }); draw(); later(); } }
        if (b?.matches('[data-discard]')) { saved = true; clearTimeout(timer); clearDraft('store'); form.remove(); refresh(); }
        if (b?.matches('[data-here]')) locate(b);
      });
      function locate(b) {
        const failed = () => { b.disabled = false; toast(t('store.pinFail'), 'error'); };
        if (!navigator.geolocation) { failed(); return; }
        b.disabled = true;
        navigator.geolocation.getCurrentPosition(({ coords }) => {
          b.disabled = false;
          form.elements.pin.value = `${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`;
          form.querySelector('#err-pin').textContent = readPin(form.elements.pin.value).error;
          later();
        }, failed, { enableHighAccuracy: true, timeout: 15000 });
      }
      draw();

      const home = form.elements.areaOnly;
      const fitHome = () => { form.querySelector('[data-field=address]').hidden = form.querySelector('[data-pin-box]').hidden = Boolean(home?.checked); };
      home?.addEventListener('change', fitHome);
      // "Dịch vụ tại nhà" thì tích sẵn: người làm tại nhà không phải tự nhớ giấu địa chỉ.
      // Đổi sang nghề khác thì bỏ lại dấu đã tích giúp, không thì địa chỉ và ghim bị xóa khi lưu.
      let autoHome = false;
      home?.addEventListener('change', () => { autoHome = false; });
      form.elements.storeType.addEventListener('change', (e) => {
        if (!home) return;
        const atHome = e.target.value === 'Dịch vụ tại nhà';
        if (atHome && !home.checked) { home.checked = true; autoHome = true; } else if (!atHome && autoHome) { home.checked = false; autoHome = false; }
        fitHome();
      });
      fitHome();
      // Tới từ lời nhắc ảnh bìa: đưa đúng ô ra giữa màn hình (đợi một nhịp, vì bộ định tuyến cuộn lên đầu sau khi dựng trang).
      if (jump) setTimeout(() => form.querySelector(`[data-field=${jump}]`).scrollIntoView({ block: 'center' }), 0);

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (button.disabled) return;
        if (opened.has(draftId)) draftId = crypto.randomUUID(); // cửa hàng mang mã này vừa mở xong từ lần gửi trước: không ghi đè lên nó
        const data = { ...read(), logo: logo[0] ?? null, cover: cover[0] ?? null, draftId };
        const errors = validateStore(data);
        show(errors);
        if (Object.keys(errors).length) {
          const first = [...form.querySelectorAll('[data-field]')].find((el) => errors[el.dataset.field]);
          first.querySelector('[aria-invalid], input')?.focus({ preventScroll: true });
          first.scrollIntoView({ block: 'center' });
          toast(t('form.checkFields'), 'error');
          return;
        }
        button.disabled = true;
        isSent = true;
        keepDraft();
        button.textContent = t([data.logo, data.cover].some((src) => src?.startsWith('data:')) && !isDemo ? 'form.uploading' : 'form.saving');
        try {
          const id = await saveStore(data, store?.id);
          await saveTongues('store', id, readTicks(form)); // cờ noiTieng tắt hoặc máy chủ chưa có thì không làm gì; hỏng cũng không làm hỏng việc lưu cửa hàng
          saved = true;
          clearTimeout(timer);
          if (store) { toast(t(isDemo ? 'post.changesSavedDemo' : 'post.changesSaved')); if (form.isConnected) goBack(`#/cua-hang/${id}`); } else { opened.add(id); clearDraft('store'); toast(t('store.opened')); if (form.isConnected) navigate(`#/cua-hang/${id}`); }
        } catch (error) {
          if (error instanceof AuthRequiredError && form.isConnected) { keepDraft(); openLogin(); } else toast(error.message, 'error');
          button.disabled = false;
          button.textContent = label;
        }
      });
    },
  };
}

export async function newStorePage() {
  const title = t('store.open');
  const page = (content) => ({ title, nav: 'profile', body: html`${topBar({ title, back: '#/tai-khoan/cua-hang' })}${content}` });
  const user = getUser();
  if (!user) return page(guestState(t('store.guest')));
  const [stores, can] = await Promise.all([listMyStores(), allowed()]);
  if (!can) return page(onlyMerchants());
  if (stores.length >= LIMITS.stores) return page(emptyState({ iconName: 'store', title: t('store.limit'), text: t('store.limitText'), action: html`<a class="btn btn-primary" href="#/tai-khoan/cua-hang">${t('store.mine')}</a>` }));
  const { draft, wasSent } = await recallDraft('store', user.id, (id) => stores.find((s) => s.id === id), (sent, d) => sent.name === d.name.trim());
  const typed = Boolean(draft && (draft.name || draft.address || draft.description || draft.phone));
  return storeForm({ title, user, values: typed ? draft : {}, restored: typed, wasSent });
}

export async function editStorePage({ id }, query = {}) {
  const title = t('store.edit');
  const page = (content) => ({ title, nav: 'profile', body: html`${topBar({ title, back: '#/tai-khoan/cua-hang' })}${content}` });
  const user = getUser();
  if (!user) return page(guestState(t('store.guest')));
  const store = await getStore(id);
  if (store?.ownerId !== user.id) return page(notFound(t('store.cannotEdit'), t('error.ownStoreOnly')));
  return storeForm({ title, user, store, values: valuesOf(store), jump: query.muc === 'anh-bia' ? 'cover' : '', tongues: await tonguesOf('store', store.id) });
}
