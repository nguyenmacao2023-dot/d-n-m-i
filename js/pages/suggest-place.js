// Đề xuất địa điểm cho Bản đồ Macao (#/de-xuat-dia-diem). Quản trị viên duyệt rồi mới hiện.
import { t } from '../core/i18n.js';
import { html, setInvalid, star } from '../core/html.js';
import { AREAS, isDemo, hasFeature } from '../core/config.js';
import { timeAgo } from '../core/format.js';
import { refresh, navigate } from '../core/router.js';
import { getUser, AuthRequiredError } from '../services/session.js';
import { openLogin } from '../ui/auth.js';
import { areaAt } from '../services/rules.js';
import { SUGGEST_KINDS, PLACE_LIMITS, myPlaces, suggestPlace, validatePlace, askText, dropSpot } from '../services/places.js';
import { tonguesOf, saveTongues } from '../services/noi-tieng.js';
import { tongueTicks, readTicks } from '../ui/noi-tieng.js';
import { kindFace } from '../services/vn-map.js';
import { pinBox, mountPin } from '../ui/pin-box.js';
import { photoPicker, mountPhotos } from '../ui/photos.js';
import { icon } from '../ui/icons.js';
import { quickCard } from '../ui/post-types.js';
import { toast } from '../ui/overlay.js';
import { topBar, guestState, emptyState, notice } from '../ui/components.js';

const field = (name, label, control, { hint = '', required = true } = {}) => html`<label class="field" data-field="${name}"><span>${label}${required && star(t('form.required'))}</span>${control}${hint && html`<small>${hint}</small>`}<em class="error" id="err-${name}"></em></label>`;
const choices = (name, list) => html`<select name="${name}" aria-describedby="err-${name}"><option value="">${t('form.choose')}</option>${list.map(([id, label]) => html`<option value="${id}">${label}</option>`)}</select>`;
const mineRow = (p) => html`<li><b>${p.name}</b><span class="vm-status is-sug-${p.status}">${t(`sug.is.${p.status}`)}</span><small>${p.kindText || t(`vm.kind.${p.kind}`)} · ${timeAgo(p.createdAt)}</small>
  ${p.ask && html`<p class="notice">${icon('message-circle')}<span><b>${t('sug.asked')}</b> ${askText(p.ask)}</span></p><a class="btn btn-small btn-primary" href="#/de-xuat-dia-diem?sua=${p.id}">${t('sug.answer')}</a>`}
  ${p.status === 'rejected' && p.reply && html`<p>${t('sug.reason', { reply: p.reply })}</p>`}${p.status === 'approved' && html`<a class="text-btn" href="#/ban-do/${p.id}">${t('vm.details')}</a>`}${(p.isMine || (hasFeature('banDoViet') && p.status === 'pending')) && html` <button class="text-btn" data-drop="${p.id}">${t(p.isMine ? 'sug.dropMine' : 'sug.drop')}</button>`}</li>`;

/** ?sua=mã: bổ sung một chỗ đang chờ duyệt mà chủ chợ hoặc Thổ địa hỏi thêm. */
export async function suggestPlacePage(_, query = {}) {
  const isWide = hasFeature('banDoViet');
  const title = t(isWide ? 'sug.titleNew' : 'sug.title');
  const page = (content, mount) => ({ title, nav: 'home', body: html`${topBar({ title, back: '#/ban-do' })}${content}`, mount });
  const off = () => page(emptyState({ iconName: 'map-pin', title: t('sug.off'), text: t('sug.offText') }));
  if (isDemo) return off();
  if (!getUser()) return page(html`${quickCard()}${guestState(t('sug.guest'))}`);
  const mine = await myPlaces();
  if (mine === null) return off();
  const old = mine.find((p) => p.id === query.sua && p.status === 'pending') ?? null;
  const kinds = SUGGEST_KINDS.map((k) => [k, t(`vm.kind.${k}`)]);
  const oldTongues = old ? await tonguesOf('place', old.id) : [];
  return page(html`${!old && quickCard()}${mine.length > 0 && !old && html`<details class="card sug-mine" ${mine.some((p) => p.status === 'pending') ? 'open' : ''}><summary>${t('sug.mine')} (${mine.length})${icon('chevron-down')}</summary><ul>${mine.map(mineRow)}</ul></details>`}
    <form class="form card" novalidate data-suggest>
      ${old?.ask ? html`<p class="notice">${icon('message-circle')}<span><b>${t('sug.asked')}</b> ${askText(old.ask)}</span></p>` : html`<p class="sheet-text">${t('sug.intro')}</p>`}
      ${isWide ? html`<div class="field" data-field="kind" role="radiogroup" aria-label="${t('sug.kind')}"><span>${t('sug.kind')}${star(t('form.required'))}</span><div class="pick-grid is-kinds">${kinds.map(([id, label]) => html`<label><input type="radio" name="kind" value="${id}"><span><i>${kindFace(id)}</i>${label}</span></label>`)}</div><em class="error" id="err-kind"></em></div>
        <div data-when="khac" hidden>${field('kindText', t('sug.kindText'), html`<input name="kindText" maxlength="${PLACE_LIMITS.kindText}" autocomplete="off" placeholder="${t('sug.kindTextHint')}" aria-describedby="err-kindText">`)}</div>
        <p class="notice notice-warn" data-when="chuyen-tien" hidden>${icon('alert')}<span>${t('land.moneyNote')}</span></p>
        <div class="field"><label class="check"><input type="checkbox" name="isMine"><span>${t('sug.isMine')}<small>${t('sug.isMineNote')}</small></span></label></div>
        <div data-when="mine" hidden><div class="field"><label class="check"><input type="checkbox" name="isHome"><span>${t('sug.isHome')}<small>${t('sug.isHomeNote')}</small></span></label></div></div>` : ''}
      ${field('name', t('sug.name'), html`<input name="name" maxlength="${PLACE_LIMITS.name}" autocomplete="off" aria-describedby="err-name">`)}
      ${!isWide && field('kind', t('sug.kind'), choices('kind', kinds))}
      ${field('about', t(isWide ? 'sug.aboutNew' : 'sug.about'), html`<textarea name="about" rows="3" maxlength="${PLACE_LIMITS.about}" aria-describedby="err-about"></textarea>`, { required: false, hint: t('sug.aboutHint') })}
      ${isWide && html`${field('price', t('land.price'), html`<input name="price" maxlength="${PLACE_LIMITS.price}" autocomplete="off" placeholder="${t('sug.priceHint')}" aria-describedby="err-price">`, { required: false })}${field('hours', t('land.hours'), html`<input name="hours" maxlength="${PLACE_LIMITS.hours}" autocomplete="off" placeholder="${t('sug.hoursHint')}" aria-describedby="err-hours">`, { required: false })}`}
      <div class="field" data-field="pin" role="group" aria-label="${t('sug.pin')}"><span>${t('sug.pin')}${star(t('form.required'))}</span><small>${t('sug.pinHint')}</small>${pinBox()}<em class="error" id="err-pin"></em></div>
      ${isWide && html`<div class="field" data-field="photo" role="group" aria-label="${t('sug.photo')}"><span>${t('sug.photo')}</span><small>${t('sug.photoHint')}</small>${photoPicker(t('sug.photoAdd'))}<em class="error" id="err-photo"></em></div>`}
      ${field('area', t('field.area'), choices('area', AREAS.map((a) => [a.id, a.name])))}
      ${field('address', t('contact.address'), html`<input name="address" maxlength="${PLACE_LIMITS.address}" autocomplete="off" aria-describedby="err-address">`, { required: !isWide, hint: t('sug.addressHint') })}
      ${isWide && tongueTicks(oldTongues, t('ntb.form.hintPlace'))}
      ${notice(t('sug.privacy'))}
      <em class="error" role="alert" data-problem></em>
      <button class="btn btn-primary btn-block" type="submit">${t(isWide ? 'sug.sendNew' : 'sug.send')}</button></form>`, (root, signal) => {
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-drop]');
      if (!b || b.disabled) return;
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = t('sug.dropSure'); return; } // bấm lần nữa mới gỡ
      b.disabled = true;
      try { await dropSpot(b.dataset.drop); toast(t('sug.dropped')); b.closest('li').remove(); } catch (error) { toast(error.message, 'error'); b.disabled = false; }
    }, { signal });
    const form = root.querySelector('[data-suggest]');
    const button = form.querySelector('[type=submit]');
    const problem = form.querySelector('[data-problem]');
    const draftId = old?.id ?? crypto.randomUUID();
    let guessed = ''; // khu vực do ghim điền, chưa phải người gửi chọn
    const error = (name, message = '') => {
      const el = form.querySelector(`[data-field=${name}]`);
      el.querySelector('.error').textContent = message;
      setInvalid(el.querySelector('input, select, textarea'), Boolean(message));
    };
    if (old) for (const name of ['name', 'kind', 'about', 'area', 'address', ...(isWide ? ['kindText', 'price', 'hours'] : [])]) form.elements[name].value = old[name];
    if (old && isWide) { form.elements.isMine.checked = old.isMine; form.elements.isHome.checked = old.isHome; }
    const isHome = () => Boolean(isWide && form.elements.isMine.checked && form.elements.isHome.checked);
    const photos = isWide ? mountPhotos(form, old?.photo ? [old.photo] : [], { max: 1, maxSide: 1280, button }) : [];
    const pin = mountPin(form, { isNear: isHome, at: old && { lat: old.lat, lng: old.lng }, onError: (message) => error('pin', message), onPut: (at) => {
      const { area } = form.elements;
      if (!area.value || area.value === guessed) { guessed = areaAt(at); area.value = guessed; error('area'); }
    } });
    /* Chỉ hỏi thêm phần đúng với lựa chọn: loại tự gõ, chuyển tiền, làm tại nhà. */
    const paintWhen = () => {
      if (!isWide) return;
      const { kind, isMine } = form.elements;
      form.querySelectorAll('[data-when]').forEach((x) => { x.hidden = x.dataset.when === 'mine' ? !isMine.checked : x.dataset.when !== kind.value; });
      form.querySelector('[data-field=address]').hidden = isHome();
    };
    paintWhen();
    form.addEventListener('input', (e) => { const f = e.target.closest('[data-field]'); if (f) error(f.dataset.field); if (['kind', 'isMine', 'isHome'].includes(e.target.name)) { paintWhen(); pin.repaint(); } });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (button.disabled) return;
      const input = { ...Object.fromEntries(new FormData(form)), at: pin.at(), photos, draftId };
      if (isHome()) input.address = '';
      const errors = validatePlace(input);
      problem.textContent = '';
      ['name', 'kind', ...(isWide ? ['kindText'] : []), 'area', 'address', 'pin'].forEach((name) => error(name, errors[name]));
      const first = [...form.querySelectorAll('[data-field]')].find((el) => errors[el.dataset.field]);
      if (first) { (first.querySelector('[data-map]') ?? first.querySelector('input, select, textarea')).focus(); return; }
      button.disabled = true;
      try {
        await suggestPlace(input);
        if (isWide) await saveTongues('place', input.draftId, readTicks(form)); // người mách tick; quản trị viên duyệt nơi này thì mới hiện (cờ noiTieng)
        form.remove(); // form còn trên trang thì trang không tự vẽ lại
        toast(t('sug.sent'));
        if (old) navigate('#/de-xuat-dia-diem'); else refresh();
      } catch (err) { problem.textContent = err.message; button.disabled = false; if (err instanceof AuthRequiredError && form.isConnected) openLogin(); }
    });
  });
}
