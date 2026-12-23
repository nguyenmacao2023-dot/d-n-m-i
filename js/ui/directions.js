// Hộp "Chỉ đường": luôn hỏi rõ điểm đi rồi mới mở Google Maps.
// Vì sao: nếu liên kết không có điểm đi, Google tự đoán vị trí máy. Đoán ra ngoài Macao (tắt định vị, dùng VPN, mạng công ty) thì Google báo
// "nội dung tìm kiếm nằm ngoài phạm vi chỉ đường cho phương tiện công cộng" và hiện bản đồ một nơi khác.
import { t } from '../core/i18n.js';
import { html, raw } from '../core/html.js';
import { icon } from './icons.js';
import { openSheet } from './overlay.js';
import { loadBus, findBus, directRoutes, inMacao, readable } from '../services/bus.js';
import { findPlaces } from '../data/places.js';

const MODES = [['transit', 'bus'], ['walking', 'footprints'], ['driving', 'navigation']];
/* Nơi hay bắt đầu đi: chữ trên biển trạm, tọa độ lấy từ chính dữ liệu trạm. */
const STARTS = ['關閘總站', '外港碼頭', '澳門機場', '氹仔客運碼頭', '新馬路／大豐', '港珠澳大橋邊檢大樓'];
const point = ({ lat, lng }) => `${lat},${lng}`;
/** Xem một điểm: không cần điểm đi nên không bao giờ rơi vào lỗi ngoài phạm vi. */
export const spotUrl = (to) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(point(to))}`;
/** Chỉ đường: từ và tới đều phải có. `from` là tọa độ, hoặc chữ người dùng gõ (thêm "Macau" để Google không tìm sang nước khác). */
export function routeUrl(from, to, mode) {
  if (!inMacao(to)) return null;
  const origin = from?.text ? `${from.text}, Macau` : from && inMacao(from) ? point(from) : null;
  return origin && `https://www.google.com/maps/dir/?${new URLSearchParams({ api: '1', origin, destination: point(to), travelmode: mode })}`;
}

let start = null; // điểm đi đã chọn, giữ trong lúc mở ứng dụng; không lưu, không gửi đi đâu
const away = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`);
const two = (stop) => (stop.name ? html`<b>${stop.name}</b> <small lang="zh-Hant">${stop.zh}</small>` : html`<b lang="zh-Hant">${stop.zh}</b>`);

export function openDirections(to, { mode = 'transit' } = {}) {
  if (!inMacao(to)) { openSheet(t('contact.directions'), html`<p class="notice notice-warn">${icon('alert')}<span>${t('dir.noPoint')}</span></p>`); return; }
  const state = { mode, note: '', busy: false };
  let bus = null;
  let offices = null; // cơ quan, bệnh viện, công viên: chỉ tải khi mở hộp này
  const sheet = openSheet(t('dir.title', { name: to.name }), html`<div class="dir" data-dir>
    <p class="dir-h" id="dir-from">${t('dir.from')}</p>
    <div class="chips dir-starts"><button class="chip is-near" data-dir-here>${icon('locate-fixed')}${t('dir.here')}</button><span data-dir-quick></span></div>
    <label class="bus-to">${icon('search')}<input type="search" data-dir-q placeholder="${t('dir.type')}" aria-labelledby="dir-from" autocomplete="off" maxlength="80"></label>
    <div data-dir-found aria-live="polite"></div>
    <div data-dir-out aria-live="polite"></div></div>`);
  const box = sheet.querySelector('[data-dir]');
  const alive = () => box.isConnected && sheet.open;
  const input = box.querySelector('[data-dir-q]');
  const found = box.querySelector('[data-dir-found]');

  const trips = () => {
    if (state.mode !== 'transit' || !start || start.text || !bus) return '';
    const list = directRoutes(bus, start, to);
    if (!list.length) return html`<p class="bus-hint">${t('dir.noDirect')}</p>`;
    return html`<h3 class="dir-h">${t('dir.direct')}</h3><ul class="dir-trips">${list.map((r) => html`<li><a class="bus-no" href="#/xe-buyt/tuyen/${encodeURIComponent(r.route.id)}${r.dir ? '?chieu=1' : ''}" data-action-close>${r.route.id}</a><span><span>${t('dir.on')} ${two(r.on)} <small>${r.on.bays.length > 1 ? `${r.bay} · ` : ''}${t('dir.walk', { m: away(r.walkOn) })}</small></span><span>${t('dir.off')} ${two(r.off)} <small>${t('bus.after', { n: r.stops })} · ${t('dir.walk', { m: away(r.walkOff) })}</small></span></span></li>`)}</ul><p class="bus-hint">${t('dir.directHint')}</p>`;
  };
  const paint = () => {
    if (!alive()) return;
    const url = start && routeUrl(start, to, state.mode);
    box.querySelector('[data-dir-out]').innerHTML = String(html`${state.note && html`<p class="notice notice-warn">${icon('alert')}<span>${state.note}</span></p>`}
      ${start && html`<p class="dir-start">${icon('map-pin')}<span>${t('dir.chosen')} <b>${start.name}</b></span></p>`}
      <div class="chips chips-fit" role="group" aria-label="${t('dir.mode')}">${MODES.map(([id, i]) => html`<button class="chip" data-dir-mode="${id}" ${id === state.mode ? raw('aria-current="true"') : ''}>${icon(i)}${t(`dir.${id}`)}</button>`)}</div>
      ${url ? html`<a class="btn btn-primary btn-block" data-dir-go href="${url}" target="_blank" rel="noopener noreferrer">${icon('navigation')}${t('dir.open')}${icon('external-link')}</a>${state.mode === 'transit' && html`<p class="bus-hint">${t('dir.ifNone')}</p>`}`
        : html`<p class="bus-hint">${t('dir.pick')}</p>`}
      ${trips()}
      <a class="btn btn-quiet btn-block" data-dir-spot href="${spotUrl(to)}" target="_blank" rel="noopener noreferrer">${icon('map-pin')}${t('dir.spot')}</a>`);
  };
  const choose = (next) => { start = next; state.note = ''; input.value = ''; found.innerHTML = ''; paint(); };

  /* Gợi ý lấy từ địa điểm và trạm có sẵn tọa độ; không khớp thì vẫn cho dùng nguyên chữ đã gõ. */
  const suggest = () => {
    const q = input.value.trim();
    if (!q) { found.innerHTML = ''; return; }
    const places = [...new Map([...findPlaces(q).slice(0, 3), ...(offices?.(q) ?? []).filter((p) => p.lat).slice(0, 3)].map((p) => [p.id, p])).values()];
    const stops = bus ? findBus(bus, q).stops.slice(0, 5) : [];
    found.innerHTML = String(html`<div class="dir-list">${places.map((p) => html`<button data-lat="${p.lat}" data-lng="${p.lng}" data-name="${p.name}">${icon('landmark')}<span><b>${p.name}</b> <small lang="zh-Hant">${p.names?.zh ?? p.zh}</small></span></button>`)}${stops.map((s) => html`<button data-lat="${s.lat}" data-lng="${s.lng}" data-name="${s.name || s.zh}">${icon('bus')}<span>${two(s)}</span></button>`)}<button data-text="${q}">${icon('search')}<span>${t('dir.useText', { q })}</span></button></div>`);
  };

  let timer;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(suggest, 150); });
  input.addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; e.preventDefault(); clearTimeout(timer); suggest(); found.querySelector('button')?.click(); });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button, a');
    if (!b) return;
    if (b.dataset.dirMode) { state.mode = b.dataset.dirMode; paint(); return; }
    if (b.dataset.text) { choose({ text: b.dataset.text, name: b.dataset.text }); return; }
    if (b.dataset.lat) { choose({ lat: Number(b.dataset.lat), lng: Number(b.dataset.lng), name: b.dataset.name }); return; }
    if ('actionClose' in b.dataset) { sheet.close(); return; }
    if (!('dirHere' in b.dataset)) return;
    const fail = (key) => { b.disabled = false; state.note = t(key); paint(); };
    if (!navigator.geolocation) { fail('dir.noGeo'); return; }
    b.disabled = true;
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const here = { lat: coords.latitude, lng: coords.longitude, name: t('dir.here') };
      if (!inMacao(here)) { if (start?.name === here.name) start = null; fail('dir.outside'); return; }
      b.disabled = false;
      choose({ ...here, lat: Number(here.lat.toFixed(5)), lng: Number(here.lng.toFixed(5)) });
    }, (error) => fail(error.code === 1 ? 'dir.denied' : 'dir.geoFailed'), { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
  });
  paint();
  import('../data/gov-places.js').then((m) => { offices = m.officesNamed; if (alive() && input.value) suggest(); }, () => {});
  loadBus().then((data) => {
    bus = data;
    if (!alive()) return;
    box.querySelector('[data-dir-quick]').outerHTML = String(html`${STARTS.map((zh) => bus.stops.find((s) => s.zh.startsWith(zh))).filter((s) => s && Math.abs(s.lat - to.lat) + Math.abs(s.lng - to.lng) > 0.002).map((s) => html`<button class="chip" data-lat="${s.lat}" data-lng="${s.lng}" data-name="${s.name || s.zh}">${(readable(s.zh.split('／')[0]) || s.zh).split(',')[0].replace(/ \(.*\)$/, '')}</button>`)}`);
    if (input.value) suggest();
    paint();
  }, () => {}); // không tải được tuyến xe: vẫn chọn điểm đi và mở Google Maps như thường
}

/* ---- Bản đồ một điểm. Nút chỉ đường mở hộp ở trên. ---- */
export function openMap({ lat, lng, name, text = '', mode }) {
  const d = 0.0035;
  const el = openSheet(name, html`<iframe class="map" src="https://www.openstreetmap.org/export/embed.html?bbox=${lng - d},${lat - d},${lng + d},${lat + d}&layer=mapnik&marker=${lat},${lng}" title="${t('store.mapOf', { name })}" loading="lazy" referrerpolicy="no-referrer"></iframe>
    <p class="sheet-text">${text && html`${text}<br>`}<small>${t('map.osm')}</small></p>
    <div class="btn-row"><a class="btn btn-quiet" href="https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}" target="_blank" rel="noopener noreferrer">${icon('map-pin')}${t('map.big')}</a><button class="btn btn-primary" data-directions>${icon('navigation')}${t('contact.directions')}</button></div>`);
  el.querySelector('[data-directions]').addEventListener('click', () => openDirections({ lat, lng, name }, { mode }));
}
