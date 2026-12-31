// Thực đơn nhiều thứ tiếng từ một tấm ảnh.
//   #/thuc-don                    lối vào cho chủ quán: chọn cửa hàng để làm thực đơn
//   #/cua-hang/:id/thuc-don       trang công khai, cũng là nơi mã QR trên bàn dẫn tới: thực đơn bằng tiếng của người xem
//   #/cua-hang/:id/thuc-don/sua   chủ quán chụp tờ thực đơn, Sen đọc và dịch, chủ quán sửa, bấm "Tôi đã kiểm" rồi lưu
// Ảnh và danh sách đang sửa chỉ nằm trong bộ nhớ của trang (biến `now`); đăng xuất hoặc đóng ứng dụng là mất. Chỉ bản đã bấm Lưu mới được ghi lại.
// Mọi chữ AI trả về đều đi qua html`` hoặc gán vào .value/.textContent nên luôn là chữ thường; không dùng raw().
import { t, term } from '../core/i18n.js';
import { html } from '../core/html.js';
import { isDemo } from '../core/config.js';
import { navigate } from '../core/router.js';
import { MENU_LANGS, MENU_LANG_NAMES, MENU_CURRENCIES, MAX_ROWS, MAX_NAME, MAX_MENU_PHOTOS, MAX_MENU_PHOTO_CHARS, priceLabel, dishCount } from '../core/thuc-don.js';
import { getStore, listMyStores } from '../services/marketplace.js';
import { getUser, canOpenStore, onSessionChange } from '../services/session.js';
import { getMenu, scanMenu, saveMenu, dropMenu } from '../services/thuc-don.js';
import { directionsUrl } from '../ui/actions.js';
import { icon } from '../ui/icons.js';
import { shrinkImage } from '../ui/image.js';
import { pageHead } from '../ui/sketch.js';
import { photoButton } from '../ui/viewer.js';
import { toast, openSheet, closeSheet } from '../ui/overlay.js';
import { topBar, bellButton, storeAvatar, storeName, emptyState, guestState, notFound, notice } from '../ui/components.js';
import { menuCard, menuLangs, wordsIn, startLang } from '../ui/thuc-don.js';

const senIntro = () => html`<section class="qk is-sen ch-intro"><img src="assets/brand/sen-chao.svg" alt="" width="64" height="64"><div><h2>${t('tdon.lead')}</h2><p>${t('tdon.leadText')}</p></div></section>`;

/* ---------------------------------------------------------------- Lối vào: #/thuc-don */
export async function menuHomePage() {
  const title = t('tdon.title');
  const page = (content) => ({ title, nav: 'profile', body: html`${topBar({ title, back: '#/danh-muc' })}<div class="td">${senIntro()}${content}</div>` });
  const sample = isDemo && html`<a class="btn btn-quiet btn-block" href="#/cua-hang/pho-viet-nam/thuc-don">${icon('eye')}${t('tdon.sampleLink')}</a>`;
  if (!getUser()) return page(html`${guestState(t('tdon.guest'))}${sample}`);
  const stores = await listMyStores();
  if (!stores.length) return page(html`${emptyState({ iconName: 'store', title: t('store.none'), text: t('tdon.needStore'), action: html`<a class="btn btn-primary" href="${canOpenStore() ? '#/mo-cua-hang' : '#/xin-lam-thuong-gia'}">${t(canOpenStore() ? 'store.open' : 'merchant.title')}</a>` })}${sample}`);
  const menus = await Promise.all(stores.map((s) => getMenu(s.id).catch(() => null)));
  return page(html`<div class="row-list">${stores.map((s, i) => html`<div class="managed" data-menu-store="${s.id}"><article class="store-row">${storeAvatar(s)}
      <div class="store-row-body"><h2>${storeName(s)}</h2><p>${term(s.storeType)}${menus[i] && html` · ${t('tdon.count', { n: dishCount(menus[i]) })}`}</p></div></article>
      <div class="managed-actions"><a class="btn btn-small btn-primary" href="#/cua-hang/${s.id}/thuc-don/sua">${icon(menus[i] ? 'pencil' : 'camera')}${t(menus[i] ? 'tdon.edit' : 'tdon.make')}</a>
        ${menus[i] && html`<a class="btn btn-small btn-quiet" href="#/cua-hang/${s.id}/thuc-don">${icon('eye')}${t('tdon.view')}</a>`}</div></div>`)}</div>${sample}`);
}

/* ---------------------------------------------------------------- Trang công khai: #/cua-hang/:id/thuc-don */
export async function menuPage({ id }) {
  const s = await getStore(id);
  if (!s) return { title: t('store.notFound'), nav: null, body: html`${topBar({ title: t('tdon.short') })}${notFound(t('store.notFound'), t('store.notFoundText'))}` };
  const menu = await getMenu(id).catch((error) => { console.warn('Chưa đọc được thực đơn', error.code ?? error.name); return null; });
  const mine = s.ownerId === getUser()?.id;
  const shown = !s.isHidden || mine;
  const tools = mine && !s.isHidden && html`<p class="muted td-hint">${t('tdon.qrNote')}</p>
    <nav class="card menu-list" aria-label="${t('tdon.title')}"><a href="#/cua-hang/${s.id}/thuc-don/sua">${icon('pencil')}<span>${t(menu ? 'tdon.edit' : 'tdon.make')}</span>${icon('chevron-right')}</a>
      ${menu && html`<a href="#/to-roi/thuc-don/${s.id}">${icon('qr-code')}<span>${t('tdon.qr')}</span>${icon('chevron-right')}</a>`}</nav>`;
  const state = { code: startLang(), original: true };
  const view = (tt) => html`${menuLangs(state.code, state.original, tt)}${menuCard(menu, { ...state, tt })}
    <div class="btn-row td-acts"><a class="btn btn-primary" href="#/cua-hang/${s.id}/lien-he">${icon('message-circle')}${tt('contact.message')}</a>
      ${s.address && !s.areaOnly && html`<a class="btn btn-quiet" href="${directionsUrl(s)}" target="_blank" rel="noopener noreferrer">${icon('map-pin')}${tt('contact.directions')}</a>`}</div>`;
  return {
    title: `${t('tdon.short')} · ${s.name}`, nav: null,
    body: html`<div class="td">${pageHead(s.name, bellButton())}
      ${menu && shown ? html`<div data-menu-view>${view(t)}</div>` : emptyState({ iconName: 'utensils', title: t('tdon.none'), text: t(mine ? 'tdon.noneMine' : 'tdon.noneText'), action: !mine && html`<a class="btn btn-primary" href="#/cua-hang/${s.id}">${t('tdon.toStore')}</a>` })}
      ${tools}
      ${menu && shown && html`<a class="btn btn-quiet btn-block td-store" href="#/cua-hang/${s.id}">${icon('store')}${t('tdon.toStore')}</a>`}</div>`,
    mount(root) {
      const box = root.querySelector('[data-menu-view]');
      if (!box) return;
      box.addEventListener('click', async (e) => {
        const pick = e.target.closest('[data-menu-lang]');
        if (pick) state.code = pick.dataset.menuLang; else if (e.target.closest('[data-menu-original]')) state.original = !state.original; else return;
        const tt = await wordsIn(state.code);
        if (!box.isConnected) return;
        box.innerHTML = String(view(tt));
        box.querySelector(pick ? `[data-menu-lang="${state.code}"]` : '[data-menu-original]')?.focus({ preventScroll: true });
      });
    },
  };
}

/* ---------------------------------------------------------------- Màn sửa: #/cua-hang/:id/thuc-don/sua */
const fresh = (storeId = '') => ({ storeId, stage: 'pick', photos: [], rows: [], currency: 'MOP', unclear: [], sample: false, error: '', job: null, checked: false, saved: false });
let now = fresh();
onSessionChange(() => { now.job?.abort(); now = fresh(); }); // đăng xuất hay đổi người: bỏ ảnh và danh sách đang sửa ngay

/** Thu nhỏ tới khi vừa mức máy chủ nhận. Thực đơn cần nét để đọc chữ nên thử cỡ lớn trước. */
async function fitPhoto(file) {
  for (const side of [1600, 1280, 1000]) {
    const out = await shrinkImage(file, side);
    if (out.length <= MAX_MENU_PHOTO_CHARS) return out;
  }
  throw new Error(t('tdon.tooBig'));
}

const thumbs = (canDrop) => html`<ul class="ch-photos" data-photos aria-label="${t('tdon.photos')}">${now.photos.map((src, i) => html`<li>${photoButton(html`<img src="${src}" alt="${t('tdon.photoN', { n: i + 1 })}">`, t('tdon.photoN', { n: i + 1 }))}
  ${canDrop && html`<button type="button" class="icon-btn ch-drop" data-drop="${i}" aria-label="${t('tdon.drop', { n: i + 1 })}">${icon('x')}</button>`}</li>`)}</ul>`;
const picker = (name, label, iconName, cls, capture) => html`<label class="btn ${cls} ch-pick">${icon(iconName)}<span>${label}</span><input class="sr-only" type="file" accept="image/jpeg,image/png,image/webp" data-file="${name}" ${capture ? html`capture="environment"` : html`multiple`}></label>`;

function pickStage() {
  const n = now.photos.length;
  const full = n >= MAX_MENU_PHOTOS;
  return html`${n > 0 && thumbs(true)}
    ${now.error && html`<p class="notice notice-warn" role="alert">${icon('circle-alert')}<span>${now.error}</span></p>`}
    ${n > 0 && html`<button type="button" class="btn btn-primary btn-block ch-go" data-read>${icon('sparkles')}${t('tdon.read')}</button>`}
    ${!full && html`<div class="ch-picks">${picker('camera', t(n ? 'tdon.more' : 'tdon.take'), 'camera', n ? 'btn-quiet' : 'btn-primary', true)}${picker('library', t('tdon.choose'), 'image-plus', 'btn-quiet', false)}</div>`}
    <button type="button" class="btn btn-quiet btn-block" data-by-hand>${icon('pencil')}${t(now.rows.length ? 'tdon.backToList' : 'tdon.byHand')}</button>
    <p class="muted small only-here">${icon('lock')} ${t('tdon.keepNote')}</p>`;
}

const workStage = () => html`${thumbs(false)}<div class="card ch-wait" role="status"><img src="assets/brand/sen-chao.svg" alt="" width="56" height="56"><div><b>${t('tdon.working')}</b><p>${t('tdon.workingNote')}</p></div></div>
  <button type="button" class="btn btn-quiet btn-block" data-stop>${t('tdon.stop')}</button>`;

/** Một dòng trong màn sửa. Giá trị đều đặt vào thuộc tính value qua html`` (đã mã hóa). */
function editRow(r) {
  const group = r.k === 'g';
  const label = t(group ? 'tdon.groupName' : 'tdon.name');
  return html`<li class="td-row ${group ? 'is-group' : ''} ${r.unsure ? 'is-unsure' : ''}" data-row data-k="${group ? 'g' : 'm'}">
    ${r.unsure && html`<p class="td-unsure" data-unsure>${icon('alert')}<span>${t('tdon.unsure')}</span></p>`}
    <div class="td-main"><input name="n" maxlength="${MAX_NAME}" value="${r.n}" placeholder="${label}" aria-label="${label}" autocomplete="off">
      ${!group && html`<input name="p" maxlength="12" inputmode="decimal" value="${typeof r.p === 'string' ? r.p : priceLabel(r.p).replace(/,/g, '')}" placeholder="${t('tdon.price')}" aria-label="${t('tdon.price')}" autocomplete="off">`}</div>
    <details class="td-tr" ${r.unsure ? html`open` : ''}><summary>${t('tdon.translations')}</summary>
      ${MENU_LANGS.map((code) => html`<label class="td-lang"><span>${MENU_LANG_NAMES[code]}</span><input name="t-${code}" lang="${code}" maxlength="${MAX_NAME}" value="${r.t?.[code] ?? ''}" autocomplete="off"></label>`)}</details>
    <div class="td-tools">${!group ? html`<label class="tick td-pork"><input type="checkbox" name="heo" ${r.heo ? html`checked` : ''}><span>${t('tdon.pork')}</span></label>` : html`<span></span>`}
      <span class="td-moves"><button type="button" class="icon-btn" data-move="-1" aria-label="${t('tdon.up')}">${icon('arrow-up')}</button><button type="button" class="icon-btn td-down" data-move="1" aria-label="${t('tdon.down')}">${icon('arrow-up')}</button><button type="button" class="icon-btn" data-remove aria-label="${t('tdon.remove')}">${icon('trash-2')}</button></span></div></li>`;
}
const blank = (k) => ({ k, n: '', p: null, t: {}, heo: false, unsure: false });

function editStage(hasSaved) {
  return html`${now.sample && notice(t('tdon.sample'))}
    <p class="notice notice-warn">${icon('alert')}<span>${t('tdon.mayBeWrong')}</span></p>
    ${now.unclear.length > 0 && html`<section class="card td-unclear"><h3>${t('tdon.unclear')}</h3><ul>${now.unclear.map((x) => html`<li>${x}</li>`)}</ul></section>`}
    ${now.photos.length > 0 && html`<h2 class="bus-h">${t('tdon.compare')}</h2>${thumbs(false)}`}
    <label class="field td-currency"><span>${t('tdon.currency')}</span><select name="currency">${MENU_CURRENCIES.map((c) => html`<option value="${c}" ${c === now.currency ? html`selected` : ''}>${c}</option>`)}</select></label>
    <h2 class="bus-h">${t('tdon.rows')}</h2>
    <ul class="td-rows" data-rows>${now.rows.map(editRow)}</ul>
    <div class="btn-row td-add"><button type="button" class="btn btn-quiet" data-add="m">${icon('plus')}${t('tdon.addDish')}</button><button type="button" class="btn btn-quiet" data-add="g">${icon('plus')}${t('tdon.addGroup')}</button></div>
    <label class="tick td-check" data-field="checked"><input type="checkbox" name="checked" ${now.checked ? html`checked` : ''} aria-describedby="err-checked"><span><b>${t('tdon.checked')}</b><small>${t('tdon.checkedHint')}</small></span></label>
    <em class="error" id="err-checked" role="alert" data-problem></em>
    <button type="submit" class="btn btn-primary btn-block" data-save>${icon('check')}${t('tdon.save')}</button>
    <button type="button" class="btn btn-quiet btn-block" data-rescan>${icon('camera')}${t('tdon.rescan')}</button>
    ${hasSaved && html`<button type="button" class="btn btn-quiet btn-block is-danger" data-delete>${icon('trash-2')}${t('tdon.delete')}</button>`}`;
}

const ERRORS = { too_many: 'tdon.limit', not_ready: 'tdon.notReady', bad_photo: 'tdon.tooBig', too_big: 'tdon.tooBig', network: 'error.network', sign_in: 'error.auth', not_owner: 'error.ownStoreOnly' };
const SAVE_ERRORS = { unchecked: 'tdon.needCheck', no_name: 'tdon.needName', bad_price: 'tdon.badPrice', empty: 'tdon.empty', too_many: 'tdon.full', not_owner: 'error.ownStoreOnly', too_fast: 'tdon.limitSave' };

export async function menuEditPage({ id }) {
  const title = t('tdon.title');
  const page = (content, mount) => ({ title, nav: 'profile', body: html`${topBar({ title, back: `#/cua-hang/${id}` })}${content}`, mount });
  const user = getUser();
  if (!user) return page(guestState(t('tdon.guest')));
  const s = await getStore(id);
  if (s?.ownerId !== user.id) return page(notFound(t('store.cannotEdit'), t('error.ownStoreOnly')));
  const saved = await getMenu(id).catch(() => null);
  // Mở lại đúng cửa hàng đang sửa dở thì giữ nguyên; sang cửa hàng khác, hoặc vừa lưu xong, thì bắt đầu từ bản đã lưu.
  if (now.storeId !== id || now.saved) {
    now.job?.abort();
    now = fresh(id);
    if (saved) Object.assign(now, { stage: 'edit', currency: saved.currency, rows: saved.items.map((r) => ({ ...r, unsure: false })) });
  }
  return page(html`<div class="td">${senIntro()}<p class="td-for">${icon('store')}<span>${s.name}</span></p>
      <form class="form td-stage" novalidate data-stage></form></div>`,
  (root) => {
    const stage = root.querySelector('[data-stage]');
    let hasSaved = Boolean(saved);
    const STAGES = { pick: pickStage, work: workStage, edit: () => editStage(hasSaved) };
    const rowsBox = () => stage.querySelector('[data-rows]');
    /** Đọc lại danh sách từ các ô nhập, để vẽ lại hay lưu không làm mất chữ vừa gõ. */
    const collect = () => {
      const box = rowsBox();
      if (!box) return;
      now.rows = [...box.children].map((li) => ({
        k: li.dataset.k, n: li.querySelector('[name=n]').value, p: li.querySelector('[name=p]')?.value ?? '',
        t: Object.fromEntries(MENU_LANGS.map((code) => [code, li.querySelector(`[name="t-${code}"]`).value])), heo: li.querySelector('[name=heo]')?.checked === true, unsure: Boolean(li.querySelector('[data-unsure]')),
      }));
      now.currency = stage.querySelector('[name=currency]').value;
      now.checked = stage.querySelector('[name=checked]').checked;
    };
    const paint = (focus = false) => {
      if (!stage.isConnected) return;
      stage.innerHTML = String(STAGES[now.stage]());
      names();
      fit();
      if (focus) { const first = stage.querySelector('[role=status], [role=alert], .notice'); first?.setAttribute('tabindex', '-1'); first?.focus({ preventScroll: true }); window.scrollTo(0, 0); }
    };
    /** Tên nút lên, xuống, xóa đọc kèm tên món, để máy đọc màn hình không gặp một loạt nút trùng tên. */
    function names() {
      rowsBox()?.querySelectorAll('[data-row]').forEach((li, i) => {
        const name = li.querySelector('[name=n]').value.trim() || String(i + 1);
        li.querySelector('[data-move="-1"]').setAttribute('aria-label', `${t('tdon.up')}: ${name}`);
        li.querySelector('[data-move="1"]').setAttribute('aria-label', `${t('tdon.down')}: ${name}`);
        li.querySelector('[data-remove]').setAttribute('aria-label', `${t('tdon.remove')}: ${name}`);
      });
    }
    function fit() {
      const box = rowsBox();
      if (!box) return;
      const full = box.children.length >= MAX_ROWS;
      stage.querySelectorAll('[data-add]').forEach((b) => { b.disabled = full; });
      [...box.children].forEach((li, i) => { li.querySelector('[data-move="-1"]').disabled = i === 0; li.querySelector('[data-move="1"]').disabled = i === box.children.length - 1; });
    }

    async function addFiles(files) {
      now.error = '';
      const room = MAX_MENU_PHOTOS - now.photos.length;
      if (files.length > room) toast(t('tdon.max', { n: MAX_MENU_PHOTOS }), 'error');
      for (const file of files.slice(0, room)) {
        try { now.photos.push(await fitPhoto(file)); } catch (error) { toast(error.message, 'error'); }
      }
      paint();
    }

    async function run() {
      if (!now.photos.length || now.stage !== 'pick') return;
      const job = new AbortController();
      Object.assign(now, { stage: 'work', error: '', job });
      paint(true);
      const mine = () => now.job === job && !job.signal.aborted;
      try {
        const out = await scanMenu(s, now.photos, { signal: job.signal });
        if (!mine()) return;
        if (out.doc_duoc) Object.assign(now, { stage: 'edit', rows: out.rows, currency: out.currency, unclear: out.khong_ro, sample: out.isSample, checked: false, job: null });
        else Object.assign(now, { stage: 'pick', job: null, error: [t('tdon.unread'), t('tdon.unreadTip'), ...out.khong_ro].join(' ') });
      } catch (error) {
        if (!mine()) return;
        console.warn('Chưa đọc được thực đơn', error.code ?? error.name); // không ghi nội dung
        Object.assign(now, { stage: 'pick', job: null, error: t(ERRORS[error.code] ?? 'tdon.failed') });
      }
      paint(true);
    }

    async function save() {
      const button = stage.querySelector('[data-save]');
      if (button.disabled) return;
      collect();
      const problem = stage.querySelector('[data-problem]');
      problem.textContent = '';
      button.disabled = true;
      try {
        await saveMenu(s, { currency: now.currency, rows: now.rows, checked: now.checked });
        now.saved = true;
        toast(t('tdon.saved'));
        if (stage.isConnected) navigate(`#/cua-hang/${s.id}/thuc-don`);
      } catch (error) {
        button.disabled = false;
        const text = SAVE_ERRORS[error.code] ? t(SAVE_ERRORS[error.code], { n: MAX_ROWS }) : error.message;
        problem.textContent = text;
        if (error.code === 'unchecked') stage.querySelector('[name=checked]').focus();
        else if (['no_name', 'bad_price'].includes(error.code)) { const li = rowsBox().children[error.at]; const field = li?.querySelector(error.code === 'bad_price' ? '[name=p]' : '[name=n]'); field?.focus(); field?.scrollIntoView({ block: 'center' }); toast(text, 'error'); } else toast(text, 'error');
      }
    }

    function askDelete() {
      const sheet = openSheet(t('tdon.delete'), html`<p class="sheet-text">${t('tdon.deleteAsk')}</p>
        <div class="btn-row"><button type="button" class="btn btn-quiet" data-action="close-sheet">${t('tdon.keep')}</button><button type="button" class="btn btn-danger" data-yes>${t('tdon.delete')}</button></div>`);
      sheet.querySelector('[data-yes]').addEventListener('click', async (e) => {
        e.currentTarget.disabled = true;
        try { await dropMenu(s); hasSaved = false; now = fresh(id); closeSheet(); toast(t('tdon.deleted')); paint(true); } catch (error) { e.currentTarget.disabled = false; toast(SAVE_ERRORS[error.code] ? t(SAVE_ERRORS[error.code]) : error.message, 'error'); }
      });
    }

    stage.addEventListener('submit', (e) => { e.preventDefault(); if (now.stage === 'edit') save(); });
    stage.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input:not([type=checkbox])')) e.preventDefault(); }); // Enter trong ô tên món không được lưu luôn
    stage.addEventListener('input', (e) => { if (e.target.name === 'n') names(); });
    stage.addEventListener('change', (e) => {
      const input = e.target.closest('[data-file]');
      if (!input) return;
      const files = [...input.files];
      input.value = '';
      if (files.length) addFiles(files);
    });
    stage.addEventListener('click', (e) => {
      const hit = (name) => e.target.closest(`[data-${name}]`);
      if (hit('drop')) { now.photos.splice(Number(hit('drop').dataset.drop), 1); now.error = ''; paint(); } else if (hit('read')) run();
      else if (hit('stop')) { now.job?.abort(); Object.assign(now, { stage: 'pick', job: null }); paint(); } else if (hit('by-hand')) { if (!now.rows.length) now.rows = [blank('m')]; Object.assign(now, { stage: 'edit', error: '' }); paint(); stage.querySelector('[data-row] [name=n]')?.focus(); } else if (hit('rescan')) { collect(); Object.assign(now, { stage: 'pick', photos: [], error: '' }); paint(true); } else if (hit('delete')) askDelete();
      else if (hit('add')) {
        const box = rowsBox();
        if (box.children.length >= MAX_ROWS) { toast(t('tdon.full', { n: MAX_ROWS }), 'error'); return; }
        box.insertAdjacentHTML('beforeend', String(editRow(blank(hit('add').dataset.add))));
        names(); fit();
        box.lastElementChild.querySelector('[name=n]').focus();
      } else if (hit('remove')) { const li = hit('remove').closest('[data-row]'); const next = li.nextElementSibling ?? li.previousElementSibling; li.remove(); names(); fit(); (next?.querySelector('[name=n]') ?? stage.querySelector('[data-add]')).focus(); } else if (hit('move')) {
        const li = hit('move').closest('[data-row]');
        const up = hit('move').dataset.move === '-1';
        const other = up ? li.previousElementSibling : li.nextElementSibling;
        if (!other) return;
        if (up) other.before(li); else other.after(li);
        names(); fit();
        const again = li.querySelector(`[data-move="${up ? '-1' : '1'}"]`);
        (again.disabled ? li.querySelector(`[data-move="${up ? '1' : '-1'}"]`) : again).focus();
      }
    });
    paint();
  });
}
