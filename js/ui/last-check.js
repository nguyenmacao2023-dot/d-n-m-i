// Hỏi lại ngay trước khi gửi: số điện thoại đã đúng chưa, có muốn gắn vị trí không (biểu mẫu Đăng tin).
// Màn đăng cùng Sen chỉ mượn phần bản đồ, khi người đăng tự bấm gắn vị trí (only).
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { icon } from './icons.js';
import { openSheet, closeSheet } from './overlay.js';
import { nearby, readPin, cleanPlace } from '../services/rules.js';
import { zoneOf, zoneName, findZone } from '../services/vn-map.js';

const bare = (phone) => phone.replace(/[ .()-]/g, '');

/** phone: null thì không hỏi số. optional: được để trống số (ảnh chụp đã có số). found: số lấy từ trong bài, chưa phải người gửi điền vào ô.
    place: vị trí đã gắn sẵn (hoặc null); undefined thì không hỏi vị trí. only: chỉ chọn vị trí, mở bản đồ luôn.
    Trả về { phone, place }, hoặc null khi người gửi quay lại sửa. Chọn "Gần đúng" thì điểm thật không rời khỏi bảng này. */
export function lastCheck({ phone = null, optional = false, found = false, place, only = false, send }) {
  return new Promise((resolve) => {
    let answer = null;
    let raw = place?.lat !== undefined && !place.near ? { lat: place.lat, lng: place.lng } : null; // điểm vừa chọn, chỉ nằm trên máy
    let near = !raw; // đã ghim chính xác thì phải hiện đúng là chính xác, đừng ghi gần đúng
    let at = place?.lat !== undefined ? place : null;
    let view = null;
    const asksPlace = place !== undefined;
    const sheet = openSheet(t(only ? 'check.placeOnly' : 'check.title'), html`<form class="form last-check" novalidate data-last-check>
      ${phone !== null && html`<section class="card" data-check-phone><label class="field"><span>${icon('phone')}<b>${t('check.phone')}</b></span><small id="check-phone-note">${t(found ? 'check.phoneFound' : phone ? 'check.phoneRight' : optional ? 'check.phoneShot' : 'check.phoneNone')}</small>
        <input name="phone" type="tel" autocomplete="tel" maxlength="20" value="${phone}" placeholder="+853 6xxx xxxx" aria-describedby="check-phone-note"></label></section>`}
      ${asksPlace && html`<section class="card" data-check-place>${!only && html`<p class="last-check-head">${icon('map-pin')}<b>${t('check.place')}</b></p><small>${t('check.placeWhy')}</small>`}
        <button type="button" class="btn btn-quiet btn-block" data-yes>${icon('map-pin')}${t('check.placeYes')}</button>
        <div data-place-part hidden>
          <div class="place-mode" role="group" aria-label="${t('room.where')}"><div class="chips chips-fit">${['near', 'exact'].map((m) => html`<button type="button" class="chip" data-far="${m}" aria-pressed="false">${t(`room.where.${m}`)}</button>`)}</div><small data-far-note role="status"></small></div>
          <button type="button" class="btn btn-quiet btn-block" data-here>${icon('locate-fixed')}${t('form.placeHere')}</button>
          <p class="last-check-or">${t('check.tapMap')}</p>
          <div class="vm-mapbox vm-pinbox"><div class="vm-map" data-map tabindex="-1"></div></div><p class="muted small" data-tiles role="status" hidden>${t('sug.tilesBad')}</p>
          <div class="place-set" data-set role="status"></div>
          <button type="button" class="text-btn" data-no>${t('check.placeNo')}</button></div></section>`}
      <em class="error" role="alert"></em>
      <button class="btn btn-primary btn-block" type="submit" data-check-send>${send}</button>
      <button class="text-btn last-check-back" type="button" data-action="close-sheet">${t('check.back')}</button></form>`);
    const form = sheet.querySelector('[data-last-check]');
    const $ = (selector) => form.querySelector(selector);
    const say = (message = '') => { form.querySelector('.error').textContent = message; };
    const isOpen = () => asksPlace && !$('[data-place-part]').hidden;

    const paint = (move = false) => {
      form.querySelectorAll('[data-far]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.far === 'near') === near)));
      $('[data-far-note]').textContent = t(near ? 'check.nearNote' : 'form.placePublic');
      const zone = at && findZone(zoneOf(at));
      const name = zone ? zoneName(zone) : '';
      $('[data-set]').innerHTML = at ? String(html`<p>${icon('check')}<span>${t(near ? 'room.nearSet' : 'form.placePinned')}${name && `: ${name}`}</span></p>`) : '';
      if (at) view?.spot(at, move); else view?.unspot();
    };
    const put = (point, move) => {
      const spot = { lat: Number(point.lat.toFixed(5)), lng: Number(point.lng.toFixed(5)) };
      const { error } = readPin(`${spot.lat}, ${spot.lng}`);
      if (error) { say(error); return; }
      say();
      raw = spot;
      at = near ? nearby(raw) : raw;
      paint(move);
    };
    const openMap = async () => {
      $('[data-yes]').hidden = true;
      $('[data-place-part]').hidden = false;
      paint();
      if (view) { view.resize(); return; }
      const canvas = $('[data-map]');
      canvas.innerHTML = String(html`<p class="vm-wait" role="status">${t('state.loading')}</p>`);
      try {
        const { createMap } = await import('./map-view.js');
        if (!form.isConnected) return;
        view = await createMap(canvas, { onPick() {}, onZone() {}, room: () => ({ top: 0, bottom: 0, left: 0 }), onTiles: (ok) => { if (form.isConnected) $('[data-tiles]').hidden = ok; }, onSpot: (point) => put(point, false) });
        canvas.querySelector('.vm-wait')?.remove();
        view?.show([]);
        if (at) view?.spot(at, true);
      } catch (error) { console.error(error); canvas.innerHTML = ''; say(t('check.mapBad')); }
    };
    const locate = (b) => {
      const failed = () => { b.disabled = false; if (form.isConnected) say(t('form.placeHereBad')); };
      if (!navigator.geolocation) { failed(); return; }
      b.disabled = true;
      navigator.geolocation.getCurrentPosition(({ coords }) => { b.disabled = false; if (form.isConnected) put({ lat: coords.latitude, lng: coords.longitude }, true); }, failed, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
    };

    form.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b?.matches('[data-yes]')) openMap();
      if (b?.matches('[data-no]') && only) { answer = { phone: '', place: null }; closeSheet(); return; }
      if (b?.matches('[data-no]')) { raw = null; at = null; say(); paint(); $('[data-place-part]').hidden = true; $('[data-yes]').hidden = false; $('[data-yes]').focus(); }
      if (b?.matches('[data-here]')) locate(b);
      if (b?.matches('[data-far]')) {
        near = b.dataset.far === 'near';
        // Vị trí gần đúng có sẵn từ trước thì không biết điểm thật: phải chọn lại.
        const lost = !near && at && !raw;
        at = raw && (near ? nearby(raw) : raw);
        say(lost ? t('room.whereAgain') : '');
        paint(Boolean(at));
      }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const number = phone === null ? '' : form.elements.phone.value.trim();
      if (phone !== null && !(optional && !number) && !/^\+?\d{8,19}$/.test(bare(number))) { say(t(number ? 'error.phone' : 'quick.badPhone')); form.elements.phone.focus(); return; }
      if (isOpen() && !at) { say(t('check.placePick')); return; }
      const zone = at && findZone(zoneOf(at));
      answer = { phone: number, place: at ? cleanPlace({ name: place?.name || (zone ? zoneName(zone) : ''), ...at, ...(!near && { exact: true }) }) : null };
      closeSheet();
    });
    sheet.addEventListener('close', () => resolve(answer), { once: true });
    if (at || only) openMap();
  });
}
