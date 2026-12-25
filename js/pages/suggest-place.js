// Đề xuất địa điểm cho Bản đồ Macao (#/de-xuat-dia-diem). Quản trị viên duyệt rồi mới hiện.
import { t } from '../core/i18n.js';
import { html, setInvalid, star } from '../core/html.js';
import { AREAS, isDemo } from '../core/config.js';
import { timeAgo } from '../core/format.js';
import { refresh } from '../core/router.js';
import { getUser, AuthRequiredError } from '../services/session.js';
import { openLogin } from '../ui/auth.js';
import { inMacao } from '../services/bus.js';
import { areaAt } from '../services/rules.js';
import { SUGGEST_KINDS, PLACE_LIMITS, myPlaces, suggestPlace, validatePlace } from '../services/places.js';
import { createMap } from '../ui/map-view.js';
import { icon } from '../ui/icons.js';
import { quickCard } from '../ui/post-types.js';
import { toast } from '../ui/overlay.js';
import { topBar, guestState, emptyState, notice } from '../ui/components.js';

const field = (name, label, control, { hint = '', required = true } = {}) => html`<label class="field" data-field="${name}"><span>${label}${required && star(t('form.required'))}</span>${control}${hint && html`<small>${hint}</small>`}<em class="error" id="err-${name}"></em></label>`;
const choices = (name, list) => html`<select name="${name}" aria-describedby="err-${name}"><option value="">${t('form.choose')}</option>${list.map(([id, label]) => html`<option value="${id}">${label}</option>`)}</select>`;
const mineRow = (p) => html`<li><b>${p.name}</b><span class="vm-status is-sug-${p.status}">${t(`sug.is.${p.status}`)}</span><small>${t(`vm.kind.${p.kind}`)} · ${timeAgo(p.createdAt)}</small>
  ${p.status === 'rejected' && p.reply && html`<p>${t('sug.reason', { reply: p.reply })}</p>`}${p.status === 'approved' && html`<a class="text-btn" href="#/ban-do/${p.id}">${t('vm.details')}</a>`}</li>`;

export async function suggestPlacePage() {
  const title = t('sug.title');
  const page = (content, mount) => ({ title, nav: 'home', body: html`${topBar({ title, back: '#/ban-do' })}${content}`, mount });
  const off = () => page(emptyState({ iconName: 'map-pin', title: t('sug.off'), text: t('sug.offText') }));
  if (isDemo) return off();
  if (!getUser()) return page(html`${quickCard()}${guestState(t('sug.guest'))}`);
  const mine = await myPlaces();
  if (mine === null) return off();
  return page(html`${quickCard()}${mine.length > 0 && html`<details class="card sug-mine" ${mine.some((p) => p.status === 'pending') ? 'open' : ''}><summary>${t('sug.mine')} (${mine.length})${icon('chevron-down')}</summary><ul>${mine.map(mineRow)}</ul></details>`}
    <form class="form card" novalidate data-suggest>
      <p class="sheet-text">${t('sug.intro')}</p>
      ${field('name', t('sug.name'), html`<input name="name" maxlength="${PLACE_LIMITS.name}" autocomplete="off" aria-describedby="err-name">`)}
      ${field('kind', t('sug.kind'), choices('kind', SUGGEST_KINDS.map((k) => [k, t(`vm.kind.${k}`)])))}
      ${field('area', t('field.area'), choices('area', AREAS.map((a) => [a.id, a.name])))}
      ${field('address', t('contact.address'), html`<input name="address" maxlength="${PLACE_LIMITS.address}" autocomplete="off" aria-describedby="err-address">`, { hint: t('sug.addressHint') })}
      <div class="field" data-field="pin" role="group" aria-label="${t('sug.pin')}"><span>${t('sug.pin')}${star(t('form.required'))}</span><small>${t('sug.pinHint')}</small>
        <div class="vm-mapbox vm-pinbox"><div class="vm-map" data-map tabindex="-1"><p class="vm-wait" role="status">${t('state.loading')}</p></div>
          <div class="vm-tools"><button type="button" data-here>${icon('locate-fixed')}<span>${t('sug.here')}</span></button></div></div>
        <p class="muted small" data-tiles role="status" hidden>${t('sug.tilesBad')}</p>
        <p class="muted small" data-at role="status"></p><em class="error" id="err-pin"></em></div>
      ${field('about', t('sug.about'), html`<textarea name="about" rows="3" maxlength="${PLACE_LIMITS.about}" aria-describedby="err-about"></textarea>`, { required: false, hint: t('sug.aboutHint') })}
      ${notice(t('sug.privacy'))}
      <em class="error" role="alert" data-problem></em>
      <button class="btn btn-primary btn-block" type="submit">${t('sug.send')}</button></form>`, (root) => {
    const form = root.querySelector('[data-suggest]');
    const button = form.querySelector('[type=submit]');
    const problem = form.querySelector('[data-problem]');
    const draftId = crypto.randomUUID();
    let at = null;
    let guessed = ''; // khu vực do ghim điền, chưa phải người gửi chọn
    let view = null;
    const error = (name, message = '') => {
      const el = form.querySelector(`[data-field=${name}]`);
      el.querySelector('.error').textContent = message;
      setInvalid(el.querySelector('input, select, textarea'), Boolean(message));
    };
    const put = (spot, move = false) => {
      if (!inMacao(spot)) { error('pin', t('sug.error.outside')); return; }
      at = { lat: Number(spot.lat.toFixed(6)), lng: Number(spot.lng.toFixed(6)) };
      error('pin');
      const { area } = form.elements;
      if (!area.value || area.value === guessed) { guessed = areaAt(at); area.value = guessed; error('area'); }
      form.querySelector('[data-at]').textContent = t('sug.placed');
      view?.spot(at, move);
    };
    createMap(form.querySelector('[data-map]'), { onPick() {}, onTiles: (ok) => { form.querySelector('[data-tiles]').hidden = ok; }, onSpot: put }).then((made) => {
      if (!made) return;
      view = made;
      form.querySelector('.vm-wait')?.remove();
      if (at) view.spot(at, true);
    }).catch((e) => { console.error(e); if (form.isConnected) form.querySelector('.vm-wait').textContent = t('sug.mapBad'); });
    form.querySelector('[data-here]').addEventListener('click', (e) => {
      const b = e.currentTarget;
      const fail = () => { b.disabled = false; error('pin', t('sug.error.here')); };
      if (!navigator.geolocation) { fail(); return; }
      b.disabled = true;
      navigator.geolocation.getCurrentPosition(({ coords }) => { b.disabled = false; put({ lat: coords.latitude, lng: coords.longitude }, true); }, fail, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
    });
    form.addEventListener('input', (e) => { const f = e.target.closest('[data-field]'); if (f) error(f.dataset.field); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (button.disabled) return;
      const input = { ...Object.fromEntries(new FormData(form)), at, draftId };
      const errors = validatePlace(input);
      problem.textContent = '';
      ['name', 'kind', 'area', 'address', 'pin'].forEach((name) => error(name, errors[name]));
      const [first] = Object.keys(errors);
      if (first) { const el = form.querySelector(`[data-field=${first}]`); (el.querySelector('input, select, textarea') ?? el.querySelector('[data-map]')).focus(); return; }
      button.disabled = true;
      try {
        await suggestPlace(input);
        form.remove(); // form còn trên trang thì trang không tự vẽ lại
        toast(t('sug.sent'));
        refresh();
      } catch (err) { problem.textContent = err.message; button.disabled = false; if (err instanceof AuthRequiredError && form.isConnected) openLogin(); }
    });
  });
}
