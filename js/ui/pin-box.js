// Ô cắm vị trí trên bản đồ Việt đã chia khu, dùng ở form thêm chỗ và form Quanh đây. Vị trí của máy chỉ hỏi khi bấm nút.
import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { inMacao } from '../services/bus.js';
import { findZone } from '../services/vn-map.js';
import { createMap } from './map-view.js';
import { icon } from './icons.js';

export const pinBox = () => html`<div class="vm-mapbox vm-pinbox"><div class="vm-map" data-map tabindex="-1"><p class="vm-wait" role="status">${t('state.loading')}</p></div></div>
  <div class="pin-go"><button type="button" class="btn btn-quiet btn-block" data-here>${icon('locate-fixed')}${t('sug.here')}</button></div>
  <p class="muted small" data-tiles role="status" hidden>${t('sug.tilesBad')}</p><p class="muted small" data-at role="status"></p>`;

/** onPut(at, isMine): đã có điểm hợp lệ. onError(chữ): nói lỗi, chữ rỗng là hết lỗi. isNear(): vẽ một vùng thay cho ghim. */
export function mountPin(form, { at = null, onPut, onError, isNear = () => false }) {
  const $ = (s) => form.querySelector(s);
  let view = null;
  const paint = (move) => view?.spot({ ...at, near: isNear() }, move);
  const put = (spot, move = false) => {
    if (!inMacao(spot)) { onError(t('sug.error.outside')); return; }
    at = { lat: Number(spot.lat.toFixed(6)), lng: Number(spot.lng.toFixed(6)) };
    onError('');
    $('[data-at]').textContent = t('sug.placed');
    onPut(at);
    paint(move);
  };
  createMap($('[data-map]'), { onPick() {}, onZone(id) { const z = findZone(id); if (z) view?.look({ lat: z.at[0], lng: z.at[1] }, 16); }, // bấm tên khu thì phóng vào khu đó để cắm cho đúng
    room: () => ({ top: 0, bottom: 0, left: 0 }), onTiles: (ok) => { if (form.isConnected) $('[data-tiles]').hidden = ok; }, onSpot: (spot) => put(spot) }).then((made) => {
    if (!made) return;
    view = made;
    $('.vm-wait')?.remove();
    view.show([]);
    if (at) paint(true);
  }).catch((e) => { console.error(e); if (form.isConnected && $('.vm-wait')) $('.vm-wait').textContent = t('sug.mapBad'); });
  $('[data-here]').addEventListener('click', (e) => {
    const b = e.currentTarget;
    const fail = () => { b.disabled = false; onError(t('sug.error.here')); };
    if (!navigator.geolocation) { fail(); return; }
    b.disabled = true;
    navigator.geolocation.getCurrentPosition(({ coords }) => { b.disabled = false; if (form.isConnected) put({ lat: coords.latitude, lng: coords.longitude }, true); }, fail, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  });
  return { at: () => at, repaint: () => { if (at) paint(false); } };
}
